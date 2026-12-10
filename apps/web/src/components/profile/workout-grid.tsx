import Link from "next/link";
import { Calendar } from "lucide-react";
import { PROFILE_COPY } from "@overload/shared/profile/copy";
import {
  profileMonthName,
  workoutTile,
  workoutTileDate,
  type ProfileWorkout,
} from "@overload/shared/profile/blocks";
import { calendarHref } from "@/components/history/calendar-links";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * A Workouts tile (design §4 "Workout tile", §6.5, §10; `p3s-meWorkouts-*`;
 * RD-B-47): "Fri · Dec 4", the session's name, a dot row of working sets
 * against planned (filled `accent`, empty `surfaceInset`, hidden from
 * assistive technology) and its label ("9 sets", "14 sets, 12 planned").
 * One link to the logged workout, read as "Friday, Dec 4, Lower A, 9 of 12
 * planned sets".
 */
export function WorkoutTile({
  workout,
  todayIso,
}: {
  workout: ProfileWorkout;
  todayIso: string;
}) {
  const tile = workoutTile(workout.working, workout.planned);
  const date = workoutTileDate(workout.dateIso, todayIso);
  return (
    <Link
      href={`/history/${workout.loggedSessionId}`}
      aria-label={`${date.spoken}, ${workout.sessionName}, ${tile.a11y}`}
      data-testid="workout-tile"
      className="layered-card grid min-h-[118px] content-between gap-2.5 rounded-panel px-2.5 pt-2.5 pb-3 text-card-foreground hover:bg-surface-raised"
    >
      <span className="grid gap-2.5">
        <span className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
          {date.label}
        </span>
        <span className="text-[17px] leading-[22px] font-semibold tracking-[-0.01em] break-words">
          {workout.sessionName}
        </span>
      </span>
      <span className="grid gap-1.5">
        <span
          aria-hidden
          data-testid="workout-dots"
          className="flex flex-wrap gap-[3px]"
        >
          {Array.from({ length: tile.dots }, (_, i) => (
            <span
              key={i}
              data-filled={i < tile.filled || undefined}
              className={cn(
                "size-1.5 rounded-full",
                i < tile.filled ? "bg-primary" : "bg-surface-inset",
              )}
            />
          ))}
        </span>
        <span className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
          {tile.label}
        </span>
      </span>
    </Link>
  );
}

/** One loaded month of the Workouts tab. */
export type WorkoutMonth = {
  /** "2026-12". */
  month: string;
  workouts: ProfileWorkout[];
};

/**
 * The Workouts tab (design §6.5; `p3s-meWorkouts-*`; RD-B-11, RD-B-12,
 * RD-B-76): each loaded month, newest first, as "December · 4 workouts" with
 * Calendar (History's calendar at that month) over a grid of tiles (three
 * columns on a phone, five from 768 px, two at 200 % zoom), or "No workouts
 * finished in December yet." for a month with none. "Show November" loads
 * the earlier month below while there is one within the twelve-month cap.
 * With nothing ever finished (`neverFinished`, decided by the page from the
 * profile summary's count, RD-B-81): "Finished workouts show here." and Go
 * to Today.
 */
export function WorkoutsPanel({
  months,
  prevMonth,
  neverFinished,
  todayIso,
  showHref,
}: {
  months: readonly WorkoutMonth[];
  /** The month "Show" loads next; null at the first month or the cap. */
  prevMonth: string | null;
  /** No finished workout ever: the empty state instead of month lines. */
  neverFinished: boolean;
  todayIso: string;
  /** The URL that loads down to a month (`?tab=workouts&through=`). */
  showHref: (month: string) => string;
}) {
  if (neverFinished) {
    return (
      <div className="grid justify-items-center gap-3.5 px-2 py-7 text-center">
        <p className="text-sm leading-5 text-text-secondary">
          {PROFILE_COPY.workoutsEmpty}
        </p>
        <Button asChild size="sm">
          <Link href="/">{PROFILE_COPY.goToToday}</Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="grid gap-5">
      {months.map((m) => {
        const name = profileMonthName(m.month, todayIso);
        if (m.workouts.length === 0) {
          return (
            <p key={m.month} className="text-sm leading-5 text-text-secondary">
              {PROFILE_COPY.monthEmpty(name)}
            </p>
          );
        }
        return (
          <section
            key={m.month}
            aria-labelledby={`profile-month-${m.month}`}
            className="grid gap-3"
          >
            <div className="flex items-center justify-between gap-3">
              <h2
                id={`profile-month-${m.month}`}
                className="text-sm leading-5 font-normal text-text-secondary"
              >
                {PROFILE_COPY.monthLine(name, m.workouts.length)}
              </h2>
              <Link
                href={calendarHref(m.month)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-sm leading-5 text-text-secondary hover:text-foreground"
              >
                <Calendar aria-hidden strokeWidth={2} className="size-4" />
                {PROFILE_COPY.calendar}
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 min-[340px]:grid-cols-3 md:grid-cols-5">
              {m.workouts.map((w) => (
                <WorkoutTile
                  key={w.loggedSessionId}
                  workout={w}
                  todayIso={todayIso}
                />
              ))}
            </div>
          </section>
        );
      })}
      {prevMonth ? (
        <div className="flex justify-center">
          <Button asChild size="sm" variant="secondary">
            <Link href={showHref(prevMonth)} scroll={false}>
              {PROFILE_COPY.showMonth(profileMonthName(prevMonth, todayIso))}
            </Link>
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The Workouts tab while its months load (RD-B-79): a month line and a row of
 * tile shapes, hidden from assistive technology; the panel is marked busy.
 */
export function WorkoutsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label={PROFILE_COPY.tabs.workouts}
      data-testid="workouts-loading"
      className="grid gap-3"
    >
      <Skeleton aria-hidden className="h-5 w-40" />
      <div
        aria-hidden
        className="grid grid-cols-2 gap-2 min-[340px]:grid-cols-3 md:grid-cols-5"
      >
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[104px] w-full rounded-card" />
        ))}
      </div>
    </div>
  );
}
