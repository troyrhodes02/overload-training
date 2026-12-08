import { notFound } from "next/navigation";
import { getAddExerciseContext } from "@/lib/logging/wing-it";
import { AddExercisePicker } from "@/components/logging/add-exercise-picker";
import { requireAccount } from "@/lib/data/account";

export const metadata = { title: "Add an exercise · Overload" };

/**
 * Add an exercise to an open workout: Wing-It (Pitch 25), or planned, where
 * it is added to this workout only (Overload 2.0 A3b). Another account's
 * workout, a finished one, or a missing one is not found. The muscle filter
 * is URL state; anything unrecognized lists every group.
 */
export default async function AddExercisePage({
  params,
  searchParams,
}: {
  params: Promise<{ loggedSessionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const account = await requireAccount();
  const { loggedSessionId } = await params;
  const { muscle } = await searchParams;
  const context = await getAddExerciseContext(
    account,
    loggedSessionId,
    typeof muscle === "string" ? muscle : null,
  );
  if (!context) notFound();
  return <AddExercisePicker context={context} />;
}
