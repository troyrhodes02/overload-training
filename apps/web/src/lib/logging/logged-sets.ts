import "server-only";
import { Prisma, type LoggedSet } from "@prisma/client";
import { DomainError, isUniqueViolation, isUuid } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import type { AccountTx } from "@/lib/data/account-db";
import { lockWorkoutForUpdate } from "@/lib/data/locks";
import { applyBaselineOnCompletion } from "@/lib/gyms/baselines";
import { isGymVariable } from "@overload/shared/exercises/gym-variable";
import { requiresExternalWeight } from "@overload/shared/exercises/loading-mode";
import type { EquipmentValue } from "@overload/shared/exercises/taxonomy";
import { checkLoggedReps } from "@overload/shared/logging/reps";
import { isRir } from "@overload/shared/logging/rir";
import { checkWeightLbs } from "@overload/shared/logging/weight";
import { isAllowedOpenEndedSetNumber } from "@overload/shared/logging/wing-it";
import { MAX_EXTRA_SETS } from "@overload/shared/logging/corrections";
import type {
  LogSetInput,
  EditLoggedSetInput,
} from "@overload/shared/contracts/requests";
export type {
  LogSetInput,
  EditLoggedSetInput,
} from "@overload/shared/contracts/requests";

/**
 * The ONLY path that writes a LoggedSet (CLAUDE.md Layer 1; Resolved Decision 9).
 * Nothing else in the application calls prisma.loggedSet.create/update/delete —
 * a static guard test enforces this. LoggedSet deletion does not exist (Decision
 * 52). The set is stored exactly as entered: no tag, no e1RM, no derived value.
 *
 * Every function accepts an optional transaction client so callers can compose;
 * when none is given it opens its own transaction, because a set write and any
 * baseline change it triggers must succeed or fail together (Decision 57).
 *
 * Multi-User Foundation: every function takes the acting Account and runs on
 * its scoped client, so a set can only be written to, or edited on, the
 * account's own logged exercise — another account's id is "not found".
 */

type Db = AccountTx;

/**
 * Validates against the PERFORMED exercise's loading mode (Decision 11, extended
 * for bodyweight). External load: weight > 0 and reps > 0. Bodyweight: reps > 0
 * and no weight at all — a supplied weight (including 0) is rejected rather
 * than silently dropped. RIR, when given, must be on the 0..4 scale; its
 * absence is never an error. Returns the weight to store.
 */
function validateValues(
  exercise: { equipmentType: EquipmentValue },
  weightLbs: number | null | undefined,
  reps: number,
  rir: number | null | undefined,
): Prisma.Decimal | null {
  const details: Record<string, string> = {};
  const external = requiresExternalWeight(exercise);
  if (external) {
    // One shared rule: above 0, at most 9,999.99, at most two decimals
    // (OVE-135 / audit F-D3) — never silently rounded by the database.
    const checked = checkWeightLbs(weightLbs);
    if (!checked.ok) details.weightLbs = checked.message;
  } else if (weightLbs !== null && weightLbs !== undefined) {
    details.weightLbs = "This is a bodyweight exercise — log reps only.";
  }
  // One shared rule: a whole number from 1 to 1,000 (Pitch 21b, audit D-13).
  const checkedReps = checkLoggedReps(reps);
  if (!checkedReps.ok) details.reps = checkedReps.message;
  if (rir !== undefined && rir !== null && !isRir(rir)) {
    details.rir = "Choose an RIR from 0 to 4+.";
  }
  if (Object.keys(details).length > 0) {
    throw new DomainError(
      "validation_error",
      "Check the highlighted fields.",
      details,
    );
  }
  return external ? new Prisma.Decimal(weightLbs as number) : null;
}

function sameWeight(
  stored: Prisma.Decimal | null,
  next: Prisma.Decimal | null,
): boolean {
  if (stored === null || next === null) return stored === next;
  return stored.equals(next);
}

/** At most this many sets beyond the plan in one exercise (input sanity). */
export { MAX_EXTRA_SETS };

/**
 * Planned working sets are 1..plannedSets, in any order. An EXTRA set (one the
 * lifter did beyond the plan) is allowed only once every planned set is
 * logged, and only as the next number in sequence — so extras are always
 * plannedSets+1, +2, … with no gaps. Extras are recorded facts; the
 * progression rule, e1RM, goals, and baselines keep evaluating the planned
 * working sets 1..plannedSets only (the plan's set count stays meaningful).
 * (Amends Guided Workout Logging Decision 12, which allowed no extra sets.)
 *
 * An open-ended exercise of a Wing-It workout (Pitch 25) has no plan
 * (`plannedSets` NULL): every set is a working set, numbered 1, 2, 3, … with
 * no gaps, as many as the lifter does — the shared rule both clients
 * pre-check.
 */
function isAllowedSetNumber(
  setNumber: number,
  le: { plannedSets: number | null; sets: { setNumber: number }[] },
): boolean {
  if (le.plannedSets === null) {
    return isAllowedOpenEndedSetNumber(
      setNumber,
      le.sets.map((s) => s.setNumber),
    );
  }
  if (!Number.isInteger(setNumber) || setNumber < 1) return false;
  const planned = le.plannedSets;
  if (setNumber <= planned) return true;
  if (setNumber > planned + MAX_EXTRA_SETS) return false;
  const logged = new Set(le.sets.map((s) => s.setNumber));
  // Retry of an extra already logged → let the idempotency check decide.
  if (logged.has(setNumber)) return true;
  for (let n = 1; n < setNumber; n++) if (!logged.has(n)) return false;
  return true;
}

export async function logSet(
  account: Account,
  input: LogSetInput,
  tx?: Db,
): Promise<LoggedSet> {
  if (tx) return logSetInTx(account, input, tx);
  const run = () =>
    account.db.$transaction((t) => logSetInTx(account, input, t));
  try {
    return await run();
  } catch (error) {
    // A concurrent submit of the same set won the unique key
    // (loggedExerciseId, setNumber) (OVE-134 / audit F-T9). Postgres aborted
    // this transaction, so re-run it: the up-front check now sees the winner's
    // row and answers exactly like a replay (the same row if identical, a
    // conflict if different) — never an internal_error.
    if (isUniqueViolation(error)) return run();
    throw error;
  }
}

function logSetInTx(
  account: Account,
  input: LogSetInput,
  tx: Db,
): Promise<LoggedSet> {
  return writeSetInTx(account, input, tx, "live");
}

/**
 * Edit workout (Workout Corrections & Recovery, OVE-320): add a set to a
 * FINISHED workout, as one edit of a Save changes. The same value, set-number,
 * and replay rules as logging it live, with three differences:
 *  - the workout must be finished (a workout in progress logs with logSet);
 *  - an exercise marked not done is no longer not done once a set is added
 *    to it (the mark is cleared in the same transaction);
 *  - no gym baseline is written (RD-4, extending Decisions 53/54): a
 *    correction never re-tunes the stored baseline.
 * Always composed into the caller's transaction (saveWorkoutEdits), which
 * holds the workout lock; the lock is taken again here, which is free.
 */
export function addSetToFinishedWorkout(
  account: Account,
  input: LogSetInput,
  tx: Db,
): Promise<LoggedSet> {
  return writeSetInTx(account, input, tx, "finished_edit");
}

async function writeSetInTx(
  account: Account,
  input: LogSetInput,
  tx: Db,
  mode: "live" | "finished_edit",
): Promise<LoggedSet> {
  // The workout's lock first (OVE-220): a swap, skip, gym change, or finish
  // of this workout either completes before this set's checks run or waits
  // until the set is committed, so the set is always stored against the
  // exercise, gym, and open workout it was performed in.
  await lockWorkoutForUpdate(account, tx, {
    loggedExerciseId: input.loggedExerciseId,
  });
  const loggedExercise = isUuid(input.loggedExerciseId)
    ? await tx.loggedExercise.findUnique({
        where: { id: input.loggedExerciseId },
        select: {
          id: true,
          plannedSets: true,
          skippedAt: true,
          loggedSession: { select: { status: true } },
          exercise: { select: { equipmentType: true } },
          sets: { select: { setNumber: true } },
        },
      })
    : null;
  if (!loggedExercise) {
    throw new DomainError(
      "not_found",
      "That exercise isn't part of this workout.",
    );
  }
  // A finished workout is a historical record: new sets are refused and
  // nothing is written (OVE-129 / audit F-T1). Correcting a past set goes
  // through editLoggedSet, which stays allowed on finished workouts, and
  // adding one through Edit workout (OVE-320).
  if (
    mode === "live" &&
    loggedExercise.loggedSession.status !== "in_progress"
  ) {
    throw new DomainError(
      "invalid_state_transition",
      "This workout is already finished. Edit it from History.",
    );
  }
  if (
    mode === "finished_edit" &&
    loggedExercise.loggedSession.status !== "complete"
  ) {
    throw new DomainError(
      "invalid_state_transition",
      "This workout is still in progress. Log the set in the workout.",
    );
  }
  // Mode comes from the PERFORMED exercise (swap is locked once a set exists).
  const weight = validateValues(
    loggedExercise.exercise,
    input.weightLbs,
    input.reps,
    input.rir,
  );
  const rir = input.rir ?? null;
  if (loggedExercise.skippedAt && mode === "live") {
    throw new DomainError(
      "invalid_state_transition",
      "This exercise is marked as not done. Undo that to log a set.",
    );
  }
  if (!isAllowedSetNumber(input.setNumber, loggedExercise)) {
    throw new DomainError(
      "validation_error",
      "That set isn't part of this exercise.",
      {
        setNumber: "Out of range.",
      },
    );
  }

  // Retry conflict on (loggedExerciseId, setNumber): idempotent if identical
  // (weight, reps, and RIR — a retry carries the same draft), otherwise a
  // conflict — deliberate changes go through editLoggedSet (Decision 14,
  // RIR Logging R10). Checked up front because catching a unique violation would abort the
  // surrounding transaction (Postgres cannot continue an errored transaction).
  // Only a set number the read above already holds can be a replay, so the
  // row is fetched only then. A concurrent first insert of the same number
  // still meets the unique key, which logSet's retry answers like a replay.
  const existing = loggedExercise.sets.some(
    (s) => s.setNumber === input.setNumber,
  )
    ? await tx.loggedSet.findUnique({
        where: {
          loggedExerciseId_setNumber: {
            loggedExerciseId: input.loggedExerciseId,
            setNumber: input.setNumber,
          },
        },
      })
    : null;
  if (existing) {
    if (
      sameWeight(existing.weightLbs, weight) &&
      existing.reps === input.reps &&
      existing.rir === rir
    ) {
      return existing;
    }
    throw new DomainError(
      "conflict",
      "That set is already logged. Edit it from history to change it.",
      { setNumber: "Already logged." },
    );
  }

  // Edit workout: a set added to an exercise marked not done means it was
  // done after all (OVE-320 RD-16), so the mark goes in the same step.
  if (mode === "finished_edit" && loggedExercise.skippedAt) {
    await tx.loggedExercise.update({
      where: { id: loggedExercise.id },
      data: { skippedAt: null },
    });
  }

  const created = await tx.loggedSet.create({
    data: {
      userId: account.userId,
      loggedExerciseId: input.loggedExerciseId,
      setNumber: input.setNumber,
      weightLbs: weight,
      reps: input.reps,
      rir,
    },
  });

  // Same transaction: establish/correct the gym baseline if this set completes a
  // gym-variable exercise at a gym (Decisions 18, 46, 57). No-op otherwise.
  // A bodyweight set has no load to baseline, so it never reaches that path,
  // and neither does a set of an exercise that isn't gym-variable: the
  // baseline step would re-read the exercise and its sets only to return on
  // that same rule (three round trips per set, the bulk of a long seed).
  // When this calls it, it still applies every one of its own checks.
  // An Edit workout set never writes a baseline (OVE-320 RD-4).
  if (
    mode === "live" &&
    weight !== null &&
    isGymVariable(loggedExercise.exercise)
  ) {
    await applyBaselineOnCompletion(account, input.loggedExerciseId, tx);
  }

  return created;
}

/**
 * Correct a historical set's weight/reps (Decision 51) and its RIR (RIR Logging
 * & Autoregulation R8–R9). Values only — never the exercise, gym, set number,
 * or date. No baseline replay (Decisions 53/54):
 * the stored baseline stays the latest value established/corrected by live logging.
 */
export async function editLoggedSet(
  account: Account,
  input: EditLoggedSetInput,
  tx?: Db,
): Promise<LoggedSet> {
  if (!tx)
    return account.db.$transaction((t) => editLoggedSet(account, input, t));
  if (!isUuid(input.loggedSetId)) {
    throw new DomainError("not_found", "That set doesn't exist.");
  }
  const existing = await tx.loggedSet.findUnique({
    where: { id: input.loggedSetId },
    select: {
      id: true,
      loggedExercise: {
        select: { exercise: { select: { equipmentType: true } } },
      },
    },
  });
  if (!existing) {
    throw new DomainError("not_found", "That set doesn't exist.");
  }
  const weight = validateValues(
    existing.loggedExercise.exercise,
    input.weightLbs,
    input.reps,
    input.rir,
  );
  return tx.loggedSet.update({
    where: { id: input.loggedSetId },
    data: {
      weightLbs: weight,
      reps: input.reps,
      ...(input.rir !== undefined ? { rir: input.rir } : {}),
    },
  });
}
