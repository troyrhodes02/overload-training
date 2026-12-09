import { connection } from "next/server";
import { GoalsOverview } from "@/components/goals/goals-overview";
import { reconcileGoalCompletionsSafely } from "@/lib/goals/goals";
import {
  countGoalHistory,
  listActiveGoals,
  listUnacknowledgedCompletions,
} from "@/lib/goals/queries";
import { requireAccount } from "@/lib/data/account";

export const metadata = { title: "Goals · Overload" };

/**
 * Goals overview (design Screen 1; Overload 2.0 A4 design.md §8 G1): every
 * target being pursued and how close, nothing else. Completion is reconciled
 * first (spec §11b, R54), so a goal the history has met appears as its
 * one-time "Goal reached" card — never as an active 100% GoalCard.
 * Percentages are derived on this read; the list keeps the order the goals
 * were set in (R64). History is one row below.
 */
export default async function GoalsPage() {
  const account = await requireAccount();
  // Request-time only: reconciliation may write a completion, which must
  // never happen during a build-time prerender (and reads the clock).
  await connection();
  await reconcileGoalCompletionsSafely(account);
  const [reached, goals, historyCount] = await Promise.all([
    listUnacknowledgedCompletions(account),
    listActiveGoals(account),
    countGoalHistory(account),
  ]);

  return (
    <GoalsOverview
      reached={reached}
      goals={goals}
      historyCount={historyCount}
    />
  );
}
