import "server-only";
import { Prisma } from "@prisma/client";
import { DomainError, isUniqueViolation, isUuid } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import type { AccountTx } from "@/lib/data/account-db";
import { lockWorkoutForUpdate } from "@/lib/data/locks";
import {
  CORRECTION_COPY,
  parseWorkoutEdits,
} from "@overload/shared/logging/corrections";
import type { WorkoutEdit } from "@overload/shared/contracts/requests";
import type { SaveWorkoutEditsResponseDto } from "@overload/shared/contracts/logging";
import { correctLoggedExercise, isShown } from "./corrections";
import { addSetToFinishedWorkout, editLoggedSet } from "./logged-sets";
import { addOpenEndedExerciseInTx, isShownOpenEnded } from "./wing-it";

type Db = AccountTx;

const NOT_FOUND = "That workout doesn't exist.";
const EXERCISE_NOT_HERE = "That exercise isn't part of this workout.";
const SET_NOT_HERE = "That set isn't part of this workout.";

type Kind<K extends WorkoutEdit["kind"]> = Extract<WorkoutEdit, { kind: K }>;

/**
 * Edit workout's Save changes (Workout Corrections & Recovery, OVE-320, spec
 * §7.1): a finished workout's whole draft, applied as ONE change.
 *
 * - The workout must be finished; one in progress is changed in the workout
 *   (RD-11). It stays finished: the LoggedSession row is never written, so
 *   its status, completedAt, and dates are exactly as they were (RD-27).
 * - Every edit runs in this one transaction, under the workout lock taken
 *   first (OVE-220). Any refusal throws and rolls back every edit — a failed
 *   or conflicting save changes nothing (RD-9).
 * - Every row an edit names must be this workout's (and so the acting
 *   account's): anything else reads as not found.
 * - Edits apply in a fixed order whatever order they arrive in (RD-15):
 *   change exercise → add exercise → edit set → add set (by
 *   exercise, then set number).
 * - No set is deleted, no existing set's number or time changes, and no gym
 *   baseline is written (RD-4, RD-6). Sets are written only by logged-sets.ts.
 * - Every edit is absolute or keyed by a natural key, so saving the same
 *   draft again changes nothing (`changed: false`; RD-18).
 *
 * Goals are reconciled by the caller after the commit (workflows.ts), from
 * the committed state only — never from a half-applied draft.
 */
export async function saveWorkoutEdits(
  account: Account,
  input: { loggedSessionId: string; edits: unknown },
  tx?: Db,
): Promise<SaveWorkoutEditsResponseDto> {
  const parsed = parseWorkoutEdits(input.edits);
  if (!parsed.ok) throw new DomainError("validation_error", parsed.message);
  const args = { loggedSessionId: input.loggedSessionId, edits: parsed.edits };
  if (tx) return applyEdits(account, args, tx);
  const run = () =>
    account.db.$transaction((t) => applyEdits(account, args, t));
  try {
    return await run();
  } catch (error) {
    // Two identical saves raced past the lock-free read of a set number
    // (cannot happen under the lock, kept as logSet's belt and braces): the
    // re-run answers like a replay.
    if (isUniqueViolation(error)) return run();
    throw error;
  }
}

async function applyEdits(
  account: Account,
  input: { loggedSessionId: string; edits: WorkoutEdit[] },
  tx: Db,
): Promise<SaveWorkoutEditsResponseDto> {
  const locked = await lockWorkoutForUpdate(account, tx, {
    loggedSessionId: input.loggedSessionId,
  });
  if (!locked || !isUuid(input.loggedSessionId)) {
    throw new DomainError("not_found", NOT_FOUND);
  }
  const ls = await tx.loggedSession.findUnique({
    where: { id: input.loggedSessionId },
    select: {
      id: true,
      kind: true,
      status: true,
      gymId: true,
      loggedExercises: {
        select: {
          id: true,
          sets: {
            select: { id: true, weightLbs: true, reps: true, rir: true },
          },
        },
      },
    },
  });
  if (!ls) throw new DomainError("not_found", NOT_FOUND);
  if (ls.status !== "complete") {
    throw new DomainError(
      "invalid_state_transition",
      "Finish this workout first. A workout in progress is changed in the workout.",
    );
  }

  const rows = new Set(ls.loggedExercises.map((e) => e.id));
  const setsBefore = new Map(
    ls.loggedExercises.flatMap((e) => e.sets.map((s) => [s.id, s] as const)),
  );
  const of = <K extends WorkoutEdit["kind"]>(kind: K) =>
    input.edits.filter((e): e is Kind<K> => e.kind === kind);
  const changes = of("change_exercise");
  const adds = of("add_exercise");
  const setEdits = of("edit_set");
  const newSets = of("add_set");

  // Every named row is this workout's — checked before anything is written.
  for (const e of changes) {
    if (!rows.has(e.loggedExerciseId)) {
      throw new DomainError("not_found", EXERCISE_NOT_HERE);
    }
  }
  for (const e of newSets) {
    if (e.loggedExerciseId && !rows.has(e.loggedExerciseId)) {
      throw new DomainError("not_found", EXERCISE_NOT_HERE);
    }
  }
  for (const e of setEdits) {
    if (!setsBefore.has(e.loggedSetId)) {
      throw new DomainError("not_found", SET_NOT_HERE);
    }
  }
  // Adds (OVE-320) on a Wing-It workout, and since A3b on a planned one,
  // where the exercise is added to this workout only, never to the plan.

  let changed = false;

  // 1. Change exercise: the sets move untouched (corrections.ts). No merging
  //    (RD-13) is checked once, on the result of every change in the save,
  //    not after each one: so two exercises can trade places, in any order.
  for (const e of changes) {
    const r = await correctLoggedExercise(
      account,
      { loggedExerciseId: e.loggedExerciseId, exerciseId: e.exerciseId },
      { deferDuplicateCheck: true },
      tx,
    );
    changed ||= r.changed;
  }
  if (changes.length > 0) {
    const after = await tx.loggedExercise.findMany({
      where: { loggedSessionId: ls.id },
      select: {
        id: true,
        exerciseId: true,
        plannedSets: true,
        skippedAt: true,
        sets: { select: { id: true }, take: 1 },
        exercise: { select: { name: true } },
      },
    });
    const shownRows = after.filter(isShown);
    const changedIds = new Set(changes.map((c) => c.loggedExerciseId));
    for (const row of shownRows) {
      if (!changedIds.has(row.id)) continue;
      if (
        shownRows.some(
          (o) => o.id !== row.id && o.exerciseId === row.exerciseId,
        )
      ) {
        throw new DomainError(
          "conflict",
          CORRECTION_COPY.alreadyIn(row.exercise.name),
        );
      }
    }
  }

  // 2. Add exercise (Wing-It, or since A3b a planned workout, where it is
  //    marked added): an exercise already shown returns its card.
  for (const e of adds) {
    const r = await addOpenEndedExerciseInTx(account, tx, ls, e.exerciseId);
    changed ||= r.added;
  }

  // 3. Edit set: values only, and only when they differ from what is stored
  //    (an identical value is a replay and leaves the row untouched).
  for (const e of setEdits) {
    const stored = setsBefore.get(e.loggedSetId)!;
    const weight = e.weightLbs ?? null;
    const same =
      (stored.weightLbs === null
        ? weight === null
        : weight !== null &&
          stored.weightLbs.equals(new Prisma.Decimal(weight))) &&
      stored.reps === e.reps &&
      (e.rir === undefined || stored.rir === e.rir);
    if (same) continue;
    await editLoggedSet(
      account,
      {
        loggedSetId: e.loggedSetId,
        weightLbs: weight,
        reps: e.reps,
        ...(e.rir !== undefined ? { rir: e.rir } : {}),
      },
      tx,
    );
    changed = true;
  }

  // 4. Add set: to a row, or to the card an exercise now has in this workout
  //    (one added above, or one corrected to it). Ordered so set numbers
  //    arrive in sequence.
  // Position order, so an exercise with two cards (a swap) answers with the
  // same card the add answered with (RD-A3b-9).
  const current = await tx.loggedExercise.findMany({
    where: { loggedSessionId: ls.id },
    orderBy: { position: "asc" },
    select: {
      id: true,
      exerciseId: true,
      plannedSets: true,
      skippedAt: true,
      sets: { select: { id: true }, take: 1 },
    },
  });
  const targetOf = (e: Kind<"add_set">): string => {
    if (e.loggedExerciseId) return e.loggedExerciseId;
    const same = current.filter((r) => r.exerciseId === e.exerciseId);
    const shown = same.find(
      (r) => r.plannedSets !== null || isShownOpenEnded(r),
    );
    const row = shown ?? same[0];
    if (!row) throw new DomainError("not_found", EXERCISE_NOT_HERE);
    return row.id;
  };
  const ordered = newSets
    .map((e) => ({ e, target: targetOf(e) }))
    .sort((a, b) =>
      a.target === b.target
        ? a.e.setNumber - b.e.setNumber
        : a.target < b.target
          ? -1
          : 1,
    );
  for (const { e, target } of ordered) {
    const set = await addSetToFinishedWorkout(
      account,
      {
        loggedExerciseId: target,
        setNumber: e.setNumber,
        weightLbs: e.weightLbs ?? null,
        reps: e.reps,
        rir: e.rir ?? null,
      },
      tx,
    );
    // A set that was already there (an identical replay) changes nothing.
    if (!setsBefore.has(set.id)) changed = true;
  }

  return { loggedSessionId: ls.id, changed };
}
