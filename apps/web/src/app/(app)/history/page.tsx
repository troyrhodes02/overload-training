import Link from "next/link";
import { getHistoryWeek } from "@/lib/logging/history-week";
import { getLoggedWorkoutDetail } from "@/lib/logging/queries";
import { accountToday, requireAccount } from "@/lib/data/account";
import { getHistoryMonth } from "@/lib/logging/history-month";
import { monthOf } from "@overload/shared/history/month";
import { HISTORY_COPY } from "@overload/shared/progression/logged-exercise-list";
import { HistoryHeader } from "@/components/history/history-header";
import { HistoryCalendar } from "@/components/history/history-calendar";
import { calendarHref } from "@/components/history/calendar-links";
import { HistoryWeeks } from "@/components/history/history-weeks";
import { EarlierBlocks } from "@/components/history/earlier-blocks";
import { WorkoutRecord } from "@/components/history/workout-record";
import { latestFinished, weekRows } from "@/components/history/week-rows";

export const metadata = { title: "History · Overload" };

function NoHistory({
  segment,
  calendar,
}: {
  segment: "workouts" | "calendar";
  calendar: string;
}) {
  return (
    <section className="grid gap-6">
      <HistoryHeader segment={segment} calendarHref={calendar} />
      <div className="layered-card grid gap-1 rounded-card p-6 text-center">
        <p className="text-base font-semibold">{HISTORY_COPY.neverTitle}</p>
        <p className="text-[15px] text-text-secondary">
          {HISTORY_COPY.neverBody}
        </p>
        <Link
          href="/plan"
          className="mt-2 inline-flex min-h-11 items-center justify-center self-center text-[15px] font-medium text-accent-text hover:underline"
        >
          Plan →
        </Link>
      </div>
    </section>
  );
}

/**
 * History (Overload 2.0 A4 design.md §6 H1, H2; RD-A4-1, RD-A4-6, RD-A4-25):
 * Workouts · Calendar · Exercises. Workouts is all-time history (OVE-141–146)
 * as one continuous scroll of weeks, each read one week at a time; a week of
 * the active block shows its plan (planned, missed, logged, cardio), any
 * other only what was logged. From 1024 px it is list and detail: the weeks
 * (380 px) beside the most recent finished workout of the first week.
 */
export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    week?: string;
    view?: string;
    month?: string;
    date?: string;
  }>;
}) {
  const account = await requireAccount();
  const sp = await searchParams;

  // Pitch 26: the month calendar, a second view of the same History.
  if (sp.view === "calendar") {
    const month = await getHistoryMonth(account, sp.month ?? null);
    if (!month.hasAnyHistory) {
      return <NoHistory segment="calendar" calendar="/history?view=calendar" />;
    }
    return (
      <section className="grid gap-4">
        <HistoryHeader
          segment="calendar"
          calendarHref="/history?view=calendar"
        />
        <HistoryCalendar
          key={month.month}
          month={month}
          requestedDate={typeof sp.date === "string" ? sp.date : null}
        />
      </section>
    );
  }

  const week = await getHistoryWeek(account, sp.week ?? null);
  // The calendar opens on the month of the week being looked at.
  const toCalendar = week.isThisWeek
    ? "/history?view=calendar"
    : calendarHref(monthOf(week.weekStart));

  if (!week.hasAnyHistory) {
    return <NoHistory segment="workouts" calendar={toCalendar} />;
  }

  const today = accountToday(account);
  // Desktop detail (RD-A4-25): the first week's most recent finished workout.
  const defaultId = latestFinished(weekRows(week, today));
  const detail = defaultId
    ? await getLoggedWorkoutDetail(account, defaultId)
    : null;

  return (
    <section data-wide-page className="grid gap-6">
      <HistoryHeader segment="workouts" calendarHref={toCalendar} />
      <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
        <div className="grid min-w-0 gap-6">
          <HistoryWeeks
            key={week.weekStart}
            initial={week}
            todayIso={today}
            selectedId={detail ? detail.loggedSessionId : null}
            selectedWide
          />
          <EarlierBlocks blocks={week.earlierBlocks} />
        </div>
        <div className="hidden min-w-0 lg:block">
          {detail ? (
            <WorkoutRecord detail={detail} pane />
          ) : (
            <p className="layered-card rounded-card p-6 text-center text-[15px] text-text-secondary">
              {HISTORY_COPY.chooseWorkout}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
