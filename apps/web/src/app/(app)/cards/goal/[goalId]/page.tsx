import { connection } from "next/server";
import { notFound } from "next/navigation";
import { requireAccount } from "@/lib/data/account";
import { getGoalCardSource } from "@/lib/cards/sources";
import { ProgressCardComposer } from "@/components/cards/progress-card-composer";
import { CardNotice } from "@/components/cards/card-notice";
import { CARD_COPY } from "@overload/shared/cards/copy";

export const metadata = { title: "Progress card · Overload" };

/** W4 for a reached goal (Pitch 28). Read-only: nothing here completes or changes a goal. */
export default async function GoalCardPage({
  params,
}: {
  params: Promise<{ goalId: string }>;
}) {
  await connection();
  const account = await requireAccount();
  const { goalId } = await params;
  const result = await getGoalCardSource(account, goalId);
  if (result.kind === "not_found") notFound();
  const backHref = `/goals/${goalId}`;
  if (result.kind === "not_eligible") {
    return (
      <CardNotice
        text={CARD_COPY.notReached}
        backHref={backHref}
        backLabel="Goal"
      />
    );
  }
  return (
    <ProgressCardComposer
      initialSource={result.source}
      backHref={backHref}
      backLabel="Goal"
    />
  );
}
