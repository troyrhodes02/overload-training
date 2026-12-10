import "server-only";
import type { Account } from "@/lib/data/account";
import { monthWorkouts } from "@overload/shared/profile/blocks";
import { PROFILE_COPY } from "@overload/shared/profile/copy";
import { ReadFailedLine } from "@/components/profile/read-failed-line";
import { WorkoutsPanel } from "@/components/profile/workout-grid";
import { earliestWorkoutMonth, readWorkoutMonths, settle } from "./reads";

/** "Show November": the Workouts tab, loaded down to that month. */
export function showMonthHref(month: string): string {
  return `/you?tab=workouts&through=${month}`;
}

/**
 * The Workouts tab's panel (spec §10.1; design §6.5; RD-B-76, RD-B-79,
 * RD-B-81): its own async server component, streamed inside `<Suspense>` so
 * the History months never hold up the rest of You. It reads the months for
 * this account only (the shipped owner-only calendar read, at most twelve,
 * three at a time) and fails on its own line.
 *
 * `finishedWorkouts` is the profile summary's count, or null when the
 * summary failed. Zero means nothing was ever finished: the empty state,
 * with no month read at all. With no count, the months decide it (nothing in
 * any loaded month and no month before them).
 */
export async function YouWorkouts({
  account,
  through,
  todayIso,
  finishedWorkouts,
}: {
  account: Account;
  through: unknown;
  todayIso: string;
  finishedWorkouts: number | null;
}) {
  if (finishedWorkouts === 0) {
    return (
      <WorkoutsPanel
        months={[]}
        prevMonth={null}
        neverFinished
        todayIso={todayIso}
        showHref={showMonthHref}
      />
    );
  }
  const months = await settle("months", readWorkoutMonths(account, through));
  if (!months.ok) {
    return (
      <ReadFailedLine
        message={PROFILE_COPY.workoutsFailed}
        testId="workouts-failed"
      />
    );
  }
  const loaded = months.value.map((m) => ({
    month: m.month,
    workouts: monthWorkouts(m),
  }));
  const oldest = months.value[months.value.length - 1];
  const before = oldest?.prevMonth ?? null;
  const floor = months.value[0]
    ? earliestWorkoutMonth(months.value[0].thisMonth)
    : null;
  const neverFinished =
    finishedWorkouts === null
      ? before === null && loaded.every((m) => m.workouts.length === 0)
      : false;
  return (
    <WorkoutsPanel
      months={loaded}
      prevMonth={
        before !== null && floor !== null && before >= floor ? before : null
      }
      neverFinished={neverFinished}
      todayIso={todayIso}
      showHref={showMonthHref}
    />
  );
}
