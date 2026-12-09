import { connection } from "next/server";
import { GOALS_COPY } from "@overload/shared/goals/goal-card";
import { GoalHistoryList } from "@/components/goals/goal-history-list";
import { BackLink } from "@/components/plan/plan-bits";
import { reconcileGoalCompletionsSafely } from "@/lib/goals/goals";
import { listGoalHistory } from "@/lib/goals/queries";
import { requireAccount } from "@/lib/data/account";

export const metadata = { title: "Goal history · Overload" };

/**
 * Goal history (design Screen 5; R46, R47; Overload 2.0 A4 design.md G2):
 * reached and manually archived goals, most recently archived first,
 * secondary to the active list.
 */
export default async function GoalHistoryPage() {
  const account = await requireAccount();
  // Request-time only: reconciliation may write a completion, which must
  // never happen during a build-time prerender (and reads the clock).
  await connection();
  await reconcileGoalCompletionsSafely(account);
  const history = await listGoalHistory(account);

  return (
    <section className="grid gap-4">
      <div>
        <BackLink href="/goals" label="Goals" />
        <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em]">
          {GOALS_COPY.history}
        </h1>
      </div>
      <GoalHistoryList goals={history} />
    </section>
  );
}
