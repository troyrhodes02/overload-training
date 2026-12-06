import { notFound, redirect } from "next/navigation";
import { getCorrectionContext } from "@/lib/logging/corrections";
import { ChangeExercisePicker } from "@/components/logging/change-exercise-picker";
import { requireAccount } from "@/lib/data/account";

export const metadata = { title: "Change exercise · Overload" };

/**
 * Change exercise on a card with logged sets (OVE-319). A finished workout
 * is changed through Edit workout instead (RD-23); another account's (or a
 * malformed) id is not found.
 */
export default async function ChangeExercisePage({
  params,
  searchParams,
}: {
  params: Promise<{ loggedSessionId: string; loggedExerciseId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const account = await requireAccount();
  const { loggedSessionId, loggedExerciseId } = await params;
  const { muscle } = await searchParams;
  const context = await getCorrectionContext(
    account,
    loggedExerciseId,
    typeof muscle === "string" ? muscle : null,
  );
  // The path's workout must be this exercise's, or the page is not found.
  if (!context || context.loggedSessionId !== loggedSessionId) notFound();
  if (context.finished) redirect(`/history/${loggedSessionId}/edit`);
  return <ChangeExercisePicker context={context} />;
}
