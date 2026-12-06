import { notFound, redirect } from "next/navigation";
import { requireAccount } from "@/lib/data/account";
import { getLoggedWorkoutDetail } from "@/lib/logging/queries";
import { listEditCandidates } from "@/lib/logging/corrections";
import { WorkoutEditor } from "@/components/history/workout-editor";

export const metadata = { title: "Edit workout · Overload" };

/**
 * Edit workout (Workout Corrections & Recovery, OVE-320, design §6.6): a
 * finished workout's draft, saved as one change. A workout still in
 * progress is changed in the workout (RD-11); a missing or another
 * account's id is not found. The pickers' list is rendered here (RD-21).
 */
export default async function EditWorkoutPage({
  params,
}: {
  params: Promise<{ loggedSessionId: string }>;
}) {
  const account = await requireAccount();
  const { loggedSessionId } = await params;
  const detail = await getLoggedWorkoutDetail(account, loggedSessionId);
  if (!detail) notFound();
  if (detail.finished === false) redirect(`/log/${detail.loggedSessionId}`);
  const candidates = await listEditCandidates(account);
  return (
    <WorkoutEditor
      key={detail.loggedSessionId}
      detail={detail}
      candidates={candidates}
    />
  );
}
