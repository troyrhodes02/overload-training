import { connection } from "next/server";
import { notFound } from "next/navigation";
import { requireAccount } from "@/lib/data/account";
import { getSetCardSource } from "@/lib/cards/sources";
import { ProgressCardComposer } from "@/components/cards/progress-card-composer";
import { CardNotice } from "@/components/cards/card-notice";
import { CARD_COPY } from "@overload/shared/cards/copy";

export const metadata = { title: "Progress card · Overload" };

/** W4 for one saved set of a finished workout (Pitch 28). */
export default async function SetCardPage({
  params,
}: {
  params: Promise<{ loggedSetId: string }>;
}) {
  await connection();
  const account = await requireAccount();
  const { loggedSetId } = await params;
  const result = await getSetCardSource(account, loggedSetId);
  if (result.kind === "not_found") notFound();
  if (result.kind === "not_eligible") {
    return (
      <CardNotice
        text={CARD_COPY.notFinished}
        backHref="/history"
        backLabel="History"
      />
    );
  }
  return (
    <ProgressCardComposer
      initialSource={result.source}
      backHref={`/cards/workout/${result.source.loggedSessionId}`}
      backLabel={CARD_COPY.pickerTitle}
    />
  );
}
