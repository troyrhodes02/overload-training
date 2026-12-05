import "server-only";
import type { Account } from "@/lib/data/account";
import { DomainError, isUuid } from "@/lib/actions/result";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { goalPerformances } from "@/lib/goals/queries";
import { getLoggedWorkoutDetail } from "@/lib/logging/queries";
import { computeGoalProgress } from "@overload/shared/goals/progress";
import { isoDateInZone } from "@overload/shared/plan/calendar";
import type {
  CardIdentityDto,
  GoalCardSourceDto,
  SetCardSourceDto,
  WorkoutCardSetsDto,
} from "@overload/shared/contracts/cards";

/**
 * Shareable Progress Cards — card sources (Pitch 28 spec §11). READ-ONLY:
 * nothing in this module writes, and it never runs goal reconciliation
 * (RD-5), so making, previewing, or exporting a card cannot change a goal,
 * a set, a baseline, a block, or a profile (guarded by
 * tests/unit/cards-guards.test.ts).
 *
 * Every read goes through the acting account's scoped client: another
 * account's id, a missing id, and a malformed id are the same `not_found`.
 * Eligibility uses only existing state: a goal the completion engine
 * archived as `completed`, and a workout whose status is `complete`.
 */

export type CardSourceResult<T> =
  | { kind: "ok"; source: T }
  | { kind: "not_found" }
  | {
      kind: "not_eligible";
      reason: "goal_not_reached" | "workout_not_finished";
    };

const NOT_FOUND = { kind: "not_found" } as const;

/** The acting account's own display name and username (never first/last name or email). */
async function myIdentity(account: Account): Promise<CardIdentityDto> {
  const p = await account.db.profile.findUnique({
    where: { userId: account.userId },
    select: { displayName: true, username: true },
  });
  return {
    displayName: p?.displayName ?? null,
    username: p?.username ?? null,
  };
}

/**
 * A reached goal (spec RD-4): the target, the completion date on the
 * account's calendar, and the earliest qualifying performance dated on or
 * before it that meets the target — through the ONE goal scope rule and the
 * ONE goal progress function, so a card can never disagree with Goals.
 */
export async function getGoalCardSource(
  account: Account,
  goalId: string,
): Promise<CardSourceResult<GoalCardSourceDto>> {
  if (!isUuid(goalId)) return NOT_FOUND;
  const goal = await account.db.goal.findUnique({
    where: { id: goalId },
    include: { exercise: { select: { name: true, equipmentType: true } } },
  });
  if (!goal) return NOT_FOUND;
  if (
    goal.status !== "archived" ||
    goal.archiveReason !== "completed" ||
    !goal.archivedAt
  ) {
    return { kind: "not_eligible", reason: "goal_not_reached" };
  }

  const reachedOnIso = isoDateInZone(goal.archivedAt, account.timeZone);
  const target = {
    targetWeightLbs: Number(goal.targetWeightLbs),
    targetReps: goal.targetReps,
  };
  // Chronological (Pitch 5's order); the first that reaches the target.
  const performances = await goalPerformances(account, goal);
  const reaching = performances.find(
    (p) =>
      p.dateIso <= reachedOnIso && computeGoalProgress(target, [p]).reached,
  );

  return {
    kind: "ok",
    source: {
      kind: "goal",
      goalId: goal.id,
      exerciseName: goal.exercise.name,
      targetWeightLbs: target.targetWeightLbs,
      targetReps: target.targetReps,
      achieved: reaching
        ? {
            weightLbs: reaching.bestSet.weightLbs,
            reps: reaching.bestSet.reps,
          }
        : null,
      reachedOnIso,
      identity: await myIdentity(account),
    },
  };
}

/**
 * A finished workout's sets to choose from, built from History's own detail
 * (the same exercise names, set values, and date — including a moved day and
 * a swap), so the picker, the set card, and History always agree.
 */
export async function getWorkoutCardSets(
  account: Account,
  loggedSessionId: string,
): Promise<CardSourceResult<WorkoutCardSetsDto>> {
  const detail = await getLoggedWorkoutDetail(account, loggedSessionId);
  if (!detail) return NOT_FOUND;
  if (!detail.finished) {
    return { kind: "not_eligible", reason: "workout_not_finished" };
  }
  return {
    kind: "ok",
    source: {
      loggedSessionId: detail.loggedSessionId,
      title: detail.sessionName,
      dateIso: detail.dateIso,
      exercises: detail.exercises
        .filter((e) => e.sets.length > 0)
        .map((e) => ({
          loggedExerciseId: e.loggedExerciseId,
          exerciseName: e.performedName,
          sets: e.sets.map((s) => ({
            loggedSetId: s.loggedSetId,
            setNumber: s.setNumber,
            weightLbs: s.weightLbs,
            reps: s.reps,
          })),
        })),
      identity: await myIdentity(account),
    },
  };
}

/** One saved set of a finished workout (planned or Wing-It). */
export async function getSetCardSource(
  account: Account,
  loggedSetId: string,
): Promise<CardSourceResult<SetCardSourceDto>> {
  if (!isUuid(loggedSetId)) return NOT_FOUND;
  const set = await account.db.loggedSet.findUnique({
    where: { id: loggedSetId },
    select: { loggedExercise: { select: { loggedSessionId: true } } },
  });
  if (!set) return NOT_FOUND;
  const workout = await getWorkoutCardSets(
    account,
    set.loggedExercise.loggedSessionId,
  );
  if (workout.kind !== "ok") return workout;
  for (const e of workout.source.exercises) {
    const s = e.sets.find((x) => x.loggedSetId === loggedSetId);
    if (!s) continue;
    return {
      kind: "ok",
      source: {
        kind: "set",
        loggedSetId: s.loggedSetId,
        loggedSessionId: workout.source.loggedSessionId,
        exerciseName: e.exerciseName,
        weightLbs: s.weightLbs,
        reps: s.reps,
        performedOnIso: workout.source.dateIso,
        identity: workout.source.identity,
      },
    };
  }
  return NOT_FOUND;
}

/**
 * A source, or the one error each failure is (spec RD-20): not found (also
 * another account's id) → `not_found`; not reached / not finished →
 * `invalid_state_transition`, with the design's words.
 */
export function cardSourceOrThrow<T>(result: CardSourceResult<T>): T {
  if (result.kind === "ok") return result.source;
  if (result.kind === "not_found") {
    throw new DomainError("not_found", CARD_COPY.gone);
  }
  throw new DomainError(
    "invalid_state_transition",
    result.reason === "goal_not_reached"
      ? CARD_COPY.notReached
      : CARD_COPY.notFinished,
  );
}
