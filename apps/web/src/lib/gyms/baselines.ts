import "server-only";
import { Prisma } from "@prisma/client";
import type { Account } from "@/lib/data/account";
import type { AccountTx } from "@/lib/data/account-db";
import { isGymVariable } from "@overload/shared/exercises/gym-variable";
import { requiresExternalWeight } from "@overload/shared/exercises/loading-mode";

/**
 * Gym-specific weight baselines (Guided Workout Logging, Resolved Decisions
 * 42–48). A baseline is the current working weight for one gym-variable
 * Exercise at one Gym, keyed `(gymId, exerciseId)` and isolated: a log at Gym A
 * never touches Gym B.
 *
 * It is written ONLY from the logging completion path (applyBaselineOnCompletion,
 * called inside the same transaction as the set write that completes the
 * exercise). It never rewrites a LoggedSet, and editing history never replays it.
 */

type Db = AccountTx;

/**
 * Bucket C tunable product default (NOT PRD-derived). Correct the baseline when
 * the session's median working weight deviates from it by this percentage or
 * more; smaller differences are ordinary training noise. Expected to be
 * re-tuned from lived data (the Architecture Doc's identified top risk).
 */
export const BASELINE_CORRECTION_THRESHOLD_PERCENT = 15;

/** Median of the completed working-set weights. Odd → middle; even → mean of two middle. */
export function medianWeight(weights: Prisma.Decimal[]): Prisma.Decimal {
  const sorted = [...weights].sort((a, b) => a.comparedTo(b));
  const n = sorted.length;
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) return sorted[mid];
  return sorted[mid - 1].plus(sorted[mid]).dividedBy(2);
}

/**
 * Float-safe deviation test: correct iff
 *   |median − baseline| × 100 ≥ baseline × THRESHOLD
 * (all Decimal arithmetic; no floating-point rounding ambiguity).
 */
export function shouldCorrect(
  median: Prisma.Decimal,
  baseline: Prisma.Decimal,
): boolean {
  const deviation = median.minus(baseline).abs().times(100);
  const bar = baseline.times(BASELINE_CORRECTION_THRESHOLD_PERCENT);
  return deviation.greaterThanOrEqualTo(bar);
}

/**
 * Establish or correct the baseline for a completed LoggedExercise, in the
 * caller's transaction. No-op unless the PERFORMED exercise is gym-variable, the
 * workout has a gym, and every planned working set is present (for an
 * open-ended Wing-It exercise: at least one loaded set). The first
 * collection at a gym ESTABLISHES (never a "correction"); later ones correct
 * only at/above the threshold. Scoped to this (gymId, exerciseId) only — and,
 * because it runs on the acting account's scoped transaction, to that
 * account's own gym (Multi-User Foundation).
 */
export async function applyBaselineOnCompletion(
  account: Account,
  loggedExerciseId: string,
  tx: Db,
): Promise<void> {
  const le = await tx.loggedExercise.findUniqueOrThrow({
    where: { id: loggedExerciseId },
    include: { exercise: true, sets: true },
  });
  if (!le.gymId) return;
  // Bodyweight exercises carry no external load and are never gym-variable.
  if (!requiresExternalWeight(le.exercise)) return;
  if (!isGymVariable(le.exercise)) return;

  // An open-ended exercise of a Wing-It workout (Pitch 25 RD-24) has no plan:
  // every logged set is a working set and the exercise counts as complete
  // once it has one, so its baseline is established or corrected by each set,
  // in that set's transaction, with the same median and threshold.
  const planned = le.plannedSets;
  const workingWeights = le.sets
    .filter(
      (s) => s.setNumber >= 1 && (planned === null || s.setNumber <= planned),
    )
    .map((s) => s.weightLbs)
    .filter((w): w is Prisma.Decimal => w !== null);
  // Only act once the exercise is complete (all planned working sets present,
  // each with a load — a missing load never feeds a baseline).
  if (workingWeights.length === 0) return;
  if (planned !== null && workingWeights.length < planned) return;

  const median = medianWeight(workingWeights);
  const existing = await tx.gymExerciseBaseline.findUnique({
    where: { gymId_exerciseId: { gymId: le.gymId, exerciseId: le.exerciseId } },
  });

  if (!existing) {
    // First log at this gym establishes the baseline; not a correction.
    await tx.gymExerciseBaseline.create({
      data: {
        userId: account.userId,
        gymId: le.gymId,
        exerciseId: le.exerciseId,
        weightLbs: median,
      },
    });
    return;
  }

  if (shouldCorrect(median, existing.weightLbs)) {
    await tx.gymExerciseBaseline.update({
      where: { id: existing.id },
      data: { weightLbs: median },
    });
  }
}

/**
 * DISPLAY ONLY. Never use this value as an offer, progression, or deload
 * weight, and never feed it to the engine (Prescription-Aware Intelligence
 * RD-9); `baseline-read-guard.test.ts` lets only History → Exercises
 * (`lib/progression/logged-exercise-list.ts`) import it.
 *
 * The stored working weight for each requested (gym, exercise) pair, for
 * display only (Overload 2.0 A4, RD-A4-3: History → Exercises shows a
 * machine's working weight at its last gym). One scoped read of exactly
 * those pairs: it never reads another gym's row, never recomputes, and is
 * never a progression, offer or deload number (Prescription-Aware
 * Intelligence RD-9). Keyed `${gymId}|${exerciseId}`.
 */
export async function readWorkingWeights(
  account: Account,
  pairs: { gymId: string; exerciseId: string }[],
): Promise<Map<string, number>> {
  if (pairs.length === 0) return new Map();
  const rows = await account.db.gymExerciseBaseline.findMany({
    where: { OR: pairs },
    select: { gymId: true, exerciseId: true, weightLbs: true },
  });
  return new Map(
    rows.map((b) => [`${b.gymId}|${b.exerciseId}`, Number(b.weightLbs)]),
  );
}
