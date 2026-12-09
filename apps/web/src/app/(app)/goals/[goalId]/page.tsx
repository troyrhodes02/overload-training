import { connection } from "next/server";
import { notFound } from "next/navigation";
import { CreatedToast } from "@/components/feedback/created-toast";
import { GoalDetailView } from "@/components/goals/goal-detail";
import { reconcileGoalCompletionsSafely } from "@/lib/goals/goals";
import { getGoalDetail } from "@/lib/goals/queries";
import { requireAccount } from "@/lib/data/account";

export const metadata = { title: "Goal · Overload" };

type PageProps = {
  params: Promise<{ goalId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Goal detail (design Screen 4; Overload 2.0 A4 design.md §8 G2): the
 * target, one floored percentage on its ring, and the best qualifying session
 * behind it — all derived on this read. Completion is reconciled first (R54),
 * so a met target shows its "Goal reached" card rather than an active 100%.
 * An archived goal shows its lifecycle outcome and NO re-derived percentage
 * (R60).
 */
export default async function GoalDetailPage({
  params,
  searchParams,
}: PageProps) {
  const account = await requireAccount();
  const [{ goalId }, sp] = await Promise.all([params, searchParams]);
  // Request-time only: reconciliation may write a completion, which must
  // never happen during a build-time prerender (and reads the clock).
  await connection();
  await reconcileGoalCompletionsSafely(account);
  const goal = await getGoalDetail(account, goalId);
  if (!goal) notFound();

  return (
    <>
      <CreatedToast show={sp.created === "1"} message="Goal set" />
      <GoalDetailView goal={goal} />
    </>
  );
}
