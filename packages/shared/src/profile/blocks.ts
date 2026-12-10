/**
 * Overload 2.0 B — the Blocks and Workouts tabs' words and rules (spec §7.5,
 * design §6.4, §6.5; RD-B-47, RD-B-48). Pure: the server and the clients pass
 * in the shipped plan library, the summary's finished-workout counts and a
 * calendar month's set counts.
 */
import type { MesocycleSummaryDto, PlanLibraryDto } from "../contracts/plan";
import {
  formatMonthDay,
  mesocycleWeekForDate,
  plannedEndDate,
} from "../plan/calendar";

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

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
