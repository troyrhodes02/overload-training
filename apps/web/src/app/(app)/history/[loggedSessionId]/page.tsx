import { notFound } from "next/navigation";
import { getLoggedWorkoutDetail } from "@/lib/logging/queries";
import { getHistoryWeek } from "@/lib/logging/history-week";
import { accountToday, requireAccount } from "@/lib/data/account";
import { historyBackHref } from "@/components/history/calendar-links";
import { HistoryWeeks } from "@/components/history/history-weeks";
import { WorkoutRecord } from "@/components/history/workout-record";

export const metadata = { title: "Workout · Overload" };

/**
 * One workout as recorded (A4 design.md §6 H4). From 1024 px the workout's
 * own week list sits on the left with this row selected (RD-A4-25: one URL
 * per item, so the back button and a shared link both land here).
 */
export default async function LoggedWorkoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ loggedSessionId: string }>;
  searchParams: Promise<{
    from?: string;
    month?: string;
    date?: string;
    saved?: string;
  }>;
}) {
  const account = await requireAccount();
  const { loggedSessionId } = await params;
  const sp = await searchParams;
  const detail = await getLoggedWorkoutDetail(account, loggedSessionId);
  if (!detail) notFound();
  const today = accountToday(account);
  const week = await getHistoryWeek(account, detail.dateIso);

  return (
    <section
      data-wide-page
      className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start"
    >
      <div className="hidden min-w-0 lg:block">
        <HistoryWeeks
          key={week.weekStart}
          initial={week}
          todayIso={today}
          selectedId={detail.loggedSessionId}
        />
      </div>
      <div className="min-w-0">
        <WorkoutRecord
          detail={detail}
          backHref={historyBackHref(detail.dateIso, sp)}
          savedNotice={sp.saved === "1"}
          todayIso={today}
        />
      </div>
    </section>
  );
}
