/**
 * Overload 2.0 B — the Blocks and Workouts tabs' words and rules (spec §7.5,
 * design §6.4, §6.5; RD-B-47, RD-B-48). Pure: the server and the clients pass
 * in the shipped plan library, the summary's finished-workout counts and a
 * calendar month's set counts.
 */
import type { HistoryMonthDto } from "../contracts/history";
import type { MesocycleSummaryDto, PlanLibraryDto } from "../contracts/plan";
import { monthLabel } from "../history/month";
import {
  dayName,
  dayShort,
  formatMonthDay,
  isoWeekday,
  mesocycleWeekForDate,
  plannedEndDate,
} from "../plan/calendar";
import { plural } from "../words";

/**
 * A Blocks row's meta line (design §6.4):
 *
 * - active: "Week 4 of 6 · Upper/lower · 4 sessions" ("1 session"; the
 *   block's sessions, not scheduled days, RD-B-48). The week runs from the
 *   start date to today and is clamped to 1…L.
 * - draft: "4 weeks · not started".
 * - archived: "Oct 5 – Nov 15 · 6 weeks · 22 workouts", the count omitted
 *   when unknown, the range omitted for a block that never had a start date.
 */
export function blockMetaLine(
  summary: MesocycleSummaryDto,
  todayIso: string,
  finishedWorkouts: number | undefined,
): string {
  const weeks = plural(summary.lengthWeeks, "week", "weeks");
  if (summary.status === "draft") return `${weeks} · not started`;
  if (summary.status === "active") {
    const raw = summary.startDate
      ? (mesocycleWeekForDate(summary.startDate, todayIso) ?? 1)
      : 1;
    const week = Math.min(Math.max(raw, 1), Math.max(summary.lengthWeeks, 1));
    return [
      `Week ${week} of ${summary.lengthWeeks}`,
      summary.splitLabel,
      plural(summary.sessionCount, "session", "sessions"),
    ].join(" · ");
  }
  const parts: string[] = [];
  if (summary.startDate) {
    const end =
      summary.endDate ?? plannedEndDate(summary.startDate, summary.lengthWeeks);
    parts.push(
      `${formatMonthDay(summary.startDate, todayIso)} – ${formatMonthDay(end, todayIso)}`,
    );
  }
  parts.push(weeks);
  if (finishedWorkouts !== undefined)
    parts.push(plural(finishedWorkouts, "workout", "workouts"));
  return parts.join(" · ");
}

/**
 * The Blocks tab's order: the active block, then drafts newest first (the
 * plan library's own order), then archived newest first (latest start date
 * first; the library's order within one date).
 */
export function orderBlocks(lib: PlanLibraryDto): MesocycleSummaryDto[] {
  const archived = [...lib.archived].sort((a, b) =>
    (b.startDate ?? "").localeCompare(a.startDate ?? ""),
  );
  return [...(lib.active ? [lib.active] : []), ...lib.drafts, ...archived];
}

/** The most dots a Workouts tile draws. */
export const WORKOUT_TILE_MAX_DOTS = 12;

/**
 * A Workouts tile's dot row and label (spec §6.2 "Workout tile dots",
 * RD-B-47). With a plan: `min(12, max(working, planned))` dots, of which
 * `min(working, dots)` are filled, so sets above the plan fill every dot.
 * With no plan (Wing-It, or a planned sum of 0): one filled dot per set, at
 * most 12. Label "9 sets", or "14 sets, 12 planned" above the plan.
 */
export function workoutTile(
  working: number,
  planned: number | null,
): { dots: number; filled: number; label: string; a11y: string } {
  const sets = plural(working, "set", "sets");
  if (planned === null || planned <= 0) {
    const dots = Math.min(WORKOUT_TILE_MAX_DOTS, working);
    return { dots, filled: dots, label: sets, a11y: sets };
  }
  const dots = Math.min(WORKOUT_TILE_MAX_DOTS, Math.max(working, planned));
  const filled = Math.min(working, dots);
  if (working > planned) {
    const above = `${sets}, ${planned} planned`;
    return { dots, filled, label: above, a11y: above };
  }
  return {
    dots,
    filled,
    label: sets,
    a11y: `${working} of ${plural(planned, "planned set", "planned sets")}`,
  };
}

/** One finished workout on the Workouts tab (design §6.5). */
export type ProfileWorkout = {
  loggedSessionId: string;
  dateIso: string;
  /** The shipped name: the session's, or "Wing-It" for a Wing-It workout. */
  sessionName: string;
  /** Working sets logged (extras never count); 0 from an older server. */
  working: number;
  /** Planned working sets; null for Wing-It or from an older server. */
  planned: number | null;
};

/**
 * The month's finished workouts, newest first (design §6.5; RD-B-11): the
 * calendar's complete logged workouts, each once, latest date first and in
 * the calendar's own order within a date. Planned days with nothing logged,
 * workouts in progress and cardio are not workouts here.
 */
export function monthWorkouts(month: HistoryMonthDto): ProfileWorkout[] {
  const seen = new Set<string>();
  const out: ProfileWorkout[] = [];
  for (const day of [...month.days].reverse()) {
    for (const e of day.entries) {
      if (e.type !== "workout" || e.loggedSessionId === null) continue;
      if (e.state !== "complete" || seen.has(e.loggedSessionId)) continue;
      seen.add(e.loggedSessionId);
      out.push({
        loggedSessionId: e.loggedSessionId,
        dateIso: day.dateIso,
        sessionName: e.sessionName,
        working: e.workingSetCount ?? 0,
        planned: e.kind === "wing_it" ? null : (e.plannedSetCount ?? null),
      });
    }
  }
  return out;
}

const MONTH_NAME = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
});

/**
 * A month's name on the Workouts tab: "December" in this year, "December
 * 2025" otherwise (the year shows when it is not this year, as RD-B-56).
 */
export function profileMonthName(month: string, todayIso: string): string {
  if (month.slice(0, 4) !== todayIso.slice(0, 4)) return monthLabel(month);
  const date = new Date(`${month}-01T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? month : MONTH_NAME.format(date);
}

/**
 * A Workouts tile's date (design §6.5, §10): "Fri · Dec 4" on the tile,
 * "Friday, Dec 4" spoken; the year shows when it is not this year.
 */
export function workoutTileDate(
  dateIso: string,
  todayIso: string,
): { label: string; spoken: string } {
  const weekday = isoWeekday(dateIso);
  const date = formatMonthDay(dateIso, todayIso);
  return {
    label: `${dayShort(weekday)} · ${date}`,
    spoken: `${dayName(weekday)}, ${date}`,
  };
}
