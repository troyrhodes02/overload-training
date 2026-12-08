import "server-only";
import { DomainError, isUuid } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import type { AccountTx } from "@/lib/data/account-db";
import { lockWorkoutForUpdate } from "@/lib/data/locks";
import { favoriteExerciseIds } from "@/lib/exercises/queries";
import { requiresExternalWeight } from "@overload/shared/exercises/loading-mode";
import {
  isMuscleGroup,
  muscleGroupLabel,
  type MuscleGroupValue,
} from "@overload/shared/exercises/taxonomy";
import { CORRECTION_COPY } from "@overload/shared/logging/corrections";
import type {
  CorrectExerciseResponseDto,
  CorrectionContextDto,
} from "@overload/shared/contracts/logging";
import { isShownOpenEnded } from "./wing-it";

type Db = AccountTx;

const NOT_FOUND = "That exercise isn't part of this workout.";
const UNAVAILABLE = "That exercise isn't available.";

/**
 * Whether a workout shows this exercise row: a planned one always does; an
 * open-ended (Wing-It) one unless it was removed (Pitch 25 RD-23).
 */
export function isShown(e: {
  plannedSets: number | null;
  skippedAt: Date | null;
  sets: readonly unknown[];
}): boolean {
  return e.plannedSets !== null || isShownOpenEnded(e);
}

/**
 * Workout Corrections & Recovery (OVE-319, spec §7.1): change which exercise
 * a logged exercise performed. Its sets move with it untouched — no LoggedSet
 * is written, so every weight, rep, RIR, set number, and time stays exactly
 * as logged — and no gym baseline is written (RD-4). Progression, records,
 * exercise history, and goal percentages are computed on read, so they follow.
 *
 * Rules, in order, under the workout lock (OVE-220):
 *  - the logged exercise must be the acting account's (else not found);
 *  - `requireStatus` (the runner's path) refuses a finished workout, which is
 *    changed only through Edit workout (RD-23);
 *  - the same exercise again is a no-op (an absolute write; RD-18);
 *  - the target must be active and visible (library or own custom);
 *  - with sets logged it must load the same way (RD-12);
 *  - it must not already be shown in this workout (no merging; RD-13).
 *    `deferDuplicateCheck` (Edit workout only) leaves that to the caller,
 *    which checks the workout once ALL of a save's changes are applied, so
 *    exercises can trade places within one save (review finding 1).
 *
 * A planned exercise keeps `plannedExerciseId` (the plan, RD-14); a Wing-It
 * exercise's follows the correction (RD-7). Goals are reconciled by the
 * caller after the commit (workflows.ts), never here.
 */
export async function correctLoggedExercise(
  account: Account,
  input: { loggedExerciseId: string; exerciseId: string },
  opts: { requireStatus?: "in_progress"; deferDuplicateCheck?: boolean } = {},
  tx?: Db,
): Promise<CorrectExerciseResponseDto> {
  if (!tx)
    return account.db.$transaction((t) =>
      correctLoggedExercise(account, input, opts, t),
    );

  await lockWorkoutForUpdate(account, tx, {
    loggedExerciseId: input.loggedExerciseId,
  });
  const le = isUuid(input.loggedExerciseId)
    ? await tx.loggedExercise.findUnique({
        where: { id: input.loggedExerciseId },
        select: {
          id: true,
          exerciseId: true,
          plannedSets: true,
          exercise: { select: { equipmentType: true } },
          _count: { select: { sets: true } },
          loggedSession: {
            select: {
              status: true,
              kind: true,
              loggedExercises: {
                select: {
                  id: true,
                  exerciseId: true,
                  plannedSets: true,
                  skippedAt: true,
                  sets: { select: { id: true }, take: 1 },
                },
              },
            },
          },
        },
      })
    : null;
  if (!le) throw new DomainError("not_found", NOT_FOUND);
  if (opts.requireStatus && le.loggedSession.status !== opts.requireStatus) {
    throw new DomainError(
      "invalid_state_transition",
      CORRECTION_COPY.finishedHint,
    );
  }
  const movedSets = le._count.sets;
  if (input.exerciseId === le.exerciseId) {
    return {
      loggedExerciseId: le.id,
      exerciseId: le.exerciseId,
      changed: false,
      movedSets,
    };
  }

  const target = isUuid(input.exerciseId)
    ? await tx.exercise.findFirst({
        where: { id: input.exerciseId, deletedAt: null },
        select: { id: true, name: true, equipmentType: true },
      })
    : null;
  if (!target) {
    throw new DomainError("validation_error", UNAVAILABLE, {
      exerciseId: UNAVAILABLE,
    });
  }
  if (
    movedSets > 0 &&
    requiresExternalWeight(target) !== requiresExternalWeight(le.exercise)
  ) {
    throw new DomainError("validation_error", CORRECTION_COPY.sameLoading, {
      exerciseId: CORRECTION_COPY.sameLoading,
    });
  }
  const duplicate = le.loggedSession.loggedExercises.some(
    (e) => e.id !== le.id && e.exerciseId === target.id && isShown(e),
  );
  if (duplicate && !opts.deferDuplicateCheck) {
    throw new DomainError("conflict", CORRECTION_COPY.alreadyIn(target.name));
  }

  // An open-ended exercise (a Wing-It workout's, or one added to a planned
  // workout, A3b) has no plan: the chosen exercise follows (RD-7).
  const openEnded = le.plannedSets === null;
  await tx.loggedExercise.update({
    where: { id: le.id },
    data: {
      exerciseId: target.id,
      ...(openEnded ? { plannedExerciseId: target.id } : {}),
    },
  });
  return {
    loggedExerciseId: le.id,
    exerciseId: target.id,
    changed: true,
    movedSets,
  };
}

/**
 * The Change exercise picker's list (spec §7.1): active, visible exercises in
 * one muscle group (default: the current exercise's), favorites first. Leaves
 * out the current exercise, any other exercise this workout shows, and — when
 * sets are logged — any that loads differently. Read only; null when the
 * logged exercise isn't the account's.
 */
export async function getCorrectionContext(
  account: Account,
  loggedExerciseId: string,
  muscle?: string | null,
): Promise<CorrectionContextDto | null> {
  if (!isUuid(loggedExerciseId)) return null;
  const le = await account.db.loggedExercise.findUnique({
    where: { id: loggedExerciseId },
    select: {
      id: true,
      exerciseId: true,
      loggedSessionId: true,
      exercise: {
        select: { name: true, primaryMuscle: true, equipmentType: true },
      },
      _count: { select: { sets: true } },
      loggedSession: {
        select: {
          status: true,
          loggedExercises: {
            select: {
              id: true,
              exerciseId: true,
              plannedSets: true,
              skippedAt: true,
              sets: { select: { id: true }, take: 1 },
            },
          },
        },
      },
    },
  });
  if (!le) return null;
  const currentMuscle = le.exercise.primaryMuscle;
  const selectedMuscle = isMuscleGroup(muscle) ? muscle : currentMuscle;
  const shownElsewhere = le.loggedSession.loggedExercises
    .filter((e) => e.id !== le.id && isShown(e))
    .map((e) => e.exerciseId);
  const [rows, favorites] = await Promise.all([
    account.db.exercise.findMany({
      where: {
        deletedAt: null,
        primaryMuscle: selectedMuscle,
        id: { notIn: [le.exerciseId, ...shownElsewhere] },
      },
      select: { id: true, name: true, equipmentType: true },
      orderBy: { name: "asc" },
    }),
    favoriteExerciseIds(account),
  ]);
  const loggedSetCount = le._count.sets;
  const weighted = requiresExternalWeight(le.exercise);
  return {
    loggedExerciseId: le.id,
    loggedSessionId: le.loggedSessionId,
    finished: le.loggedSession.status !== "in_progress",
    currentExerciseName: le.exercise.name,
    currentMuscle,
    currentMuscleLabel: muscleGroupLabel(currentMuscle),
    loggedSetCount,
    selectedMuscle,
    selectedMuscleLabel: muscleGroupLabel(selectedMuscle),
    candidates: rows
      .filter(
        (r) => loggedSetCount === 0 || requiresExternalWeight(r) === weighted,
      )
      .map((r) => ({
        id: r.id,
        name: r.name,
        isFavorite: favorites.has(r.id),
        requiresExternalWeight: requiresExternalWeight(r),
      }))
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite)),
  };
}

/** One exercise Edit workout's pickers can offer (spec §9, RD-21). */
export type EditCandidate = {
  id: string;
  name: string;
  primaryMuscle: MuscleGroupValue;
  requiresExternalWeight: boolean;
  isFavorite: boolean;
};

/**
 * Edit workout's picker list (OVE-320): every active exercise the account can
 * use — the shared library and its own custom exercises, never another
 * account's — with its muscle group, loading mode, and favorite mark. Server
 * rendered into the edit page; the editor filters it, so there is no client
 * fetch (RD-21). Archived exercises are never offered.
 */
export async function listEditCandidates(
  account: Account,
): Promise<EditCandidate[]> {
  const [rows, favorites] = await Promise.all([
    account.db.exercise.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        name: true,
        primaryMuscle: true,
        equipmentType: true,
      },
      orderBy: { name: "asc" },
    }),
    favoriteExerciseIds(account),
  ]);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    primaryMuscle: r.primaryMuscle as MuscleGroupValue,
    requiresExternalWeight: requiresExternalWeight(r),
    isFavorite: favorites.has(r.id),
  }));
}
