import "server-only";
import type { Account } from "@/lib/data/account";
import {
  editLoggedSet,
  logSet,
  type EditLoggedSetInput,
  type LogSetInput,
} from "@/lib/logging/logged-sets";
import { completeWorkout, editPlannedSets } from "@/lib/logging/sessions";
import { reconcileGoalCompletionsSafely } from "@/lib/goals/goals";
import { correctLoggedExercise } from "@/lib/logging/corrections";
import { saveWorkoutEdits } from "@/lib/logging/workout-edits";
import type {
  CorrectExerciseResponseDto,
  SaveWorkoutEditsResponseDto,
} from "@overload/shared/contracts/logging";

/**
 * Logging writes that can complete a goal (Pitch 21c spec §10; audit S-4 /
 * F-T12): each runs its write — in the write's own transaction — and THEN,
 * after that transaction has committed, the one goal-completion engine. This
 * is the only place that pairing lives, so the web's server actions and the
 * mobile handlers (21e) cannot forget it or run it inside a set's transaction.
 *
 * None of them takes a caller's transaction: the reconciliation must read the
 * committed write, so composing these inside a transaction would be wrong.
 *
 * Unchanged semantics: a failed write throws before any reconciliation; the
 * reconciliation is best-effort and never fails the write (Goals R30). A
 * static guard keeps `reconcileGoalCompletionsSafely` out of server actions.
 */

export async function logSetAndReconcile(
  account: Account,
  input: LogSetInput,
): Promise<Awaited<ReturnType<typeof logSet>>> {
  const set = await logSet(account, input);
  await reconcileGoalCompletionsSafely(account);
  return set;
}

export async function completeWorkoutAndReconcile(
  account: Account,
  input: { loggedSessionId: string },
): Promise<void> {
  await completeWorkout(account, input);
  await reconcileGoalCompletionsSafely(account);
}

export async function editLoggedSetAndReconcile(
  account: Account,
  input: EditLoggedSetInput,
): Promise<Awaited<ReturnType<typeof editLoggedSet>>> {
  const result = await editLoggedSet(account, input);
  await reconcileGoalCompletionsSafely(account);
  return result;
}

export async function editPlannedSetsAndReconcile(
  account: Account,
  input: { loggedExerciseId: string; plannedSets: number },
): Promise<void> {
  await editPlannedSets(account, input);
  await reconcileGoalCompletionsSafely(account);
}

/**
 * Change exercise in a workout in progress (OVE-319): the correction in its
 * own transaction, then goals from the committed sets. A finished workout is
 * refused here; it is changed through Edit workout (RD-23).
 */
export async function correctExerciseAndReconcile(
  account: Account,
  input: { loggedExerciseId: string; exerciseId: string },
): Promise<CorrectExerciseResponseDto> {
  const result = await correctLoggedExercise(account, input, {
    requireStatus: "in_progress",
  });
  if (result.changed) await reconcileGoalCompletionsSafely(account);
  return result;
}

/**
 * Edit workout's Save changes (OVE-320): the whole draft in one transaction,
 * then goals once, from the committed state (RD-5: a completed goal stays
 * completed; a goal reached by the saved edit completes exactly once; a draft
 * that fails reaches no goal, because nothing of it was committed).
 */
export async function saveWorkoutEditsAndReconcile(
  account: Account,
  input: { loggedSessionId: string; edits: unknown },
): Promise<SaveWorkoutEditsResponseDto> {
  const result = await saveWorkoutEdits(account, input);
  if (result.changed) await reconcileGoalCompletionsSafely(account);
  return result;
}

/**
 * Goals after a write that committed in a keyed (Idempotency-Key)
 * transaction of the mobile API — the same post-commit step as above, for
 * a handler whose write ran inside `withIdempotency`.
 */
export async function reconcileAfterKeyedWrite(
  account: Account,
): Promise<void> {
  await reconcileGoalCompletionsSafely(account);
}
