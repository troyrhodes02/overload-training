/**
 * Overload 2.0 A3 — Today's presentation rules, shared by the web page and
 * the iPhone screen so both word and draw the same day the same way. Pure:
 * every input is the server's own answer (`TodayDto`, `ThisWeekDto`); nothing
 * about training is computed here.
 */
import type { DashboardTodayDto } from "../contracts/logging";
import type { ThisWeekDto } from "../contracts/schedule";
import { formatPlanDate, parseIsoDate } from "../plan/calendar";

const LONG_DATE = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

/** "Monday, December 7": the brand row's date (the server's calendar date). */
export function longDateLabel(iso: string): string {
  const date = parseIsoDate(iso);
  return date ? LONG_DATE.format(date) : iso;
}

/**
 * The greeting's two clauses (design.md §3 `greeting`): the first in `text`,
 * the rest in `textSecondary`. "Good evening, Sam. Upper B is up." →
 * ["Good evening, Sam.", "Upper B is up."]. One sentence → [it, null].
 */
export function splitGreeting(greeting: string): [string, string | null] {
  const m = /^([^]+?[.!?])\s+(\S[^]*)$/.exec(greeting.trim());
  return m ? [m[1], m[2]] : [greeting.trim(), null];
}

/** The workout card's set ring: saved working sets of the planned total. */
export function setRing(day: DashboardTodayDto): {
  done: number;
  planned: number;
  label: string;
  /** The ring's two lines: "0" over "of 12". */
  value: string;
  of: string;
  ariaLabel: string;
} {
  // An older server sends no per-exercise counts: fall back to the logged total.
  const planned = day.exercises.reduce((n, e) => n + (e.plannedSets ?? 0), 0);
  const done =
    day.exercises.every((e) => e.setsDone !== undefined) &&
    day.exercises.length > 0
      ? day.exercises.reduce((n, e) => n + (e.setsDone ?? 0), 0)
      : day.setsLogged;
  return {
    done,
    planned,
    label: `${done} of ${planned}`,
    value: String(done),
    of: `of ${planned}`,
    ariaLabel: `${done} of ${planned} sets logged`,
  };
}

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/** "4 exercises · last trained Mon, Nov 30" (or the in-progress count). */
export function workoutMetaLine(day: DashboardTodayDto): string {
  const total = day.exercises.length;
  if (day.kind === "in_progress") {
    const done = day.exercises.filter((e) => e.done).length;
    return `${done} of ${total} exercises logged`;
  }
  const parts = [plural(total, "exercise")];
  if (day.lastTrained) {
    parts.push(`last trained ${formatPlanDate(day.lastTrained.on)}`);
  }
  return parts.join(" · ");
}

/** The gym line above the session name: today's gym, or where it was last trained. */
export function workoutGymName(day: DashboardTodayDto): string | null {
  return day.gymName ?? day.lastTrained?.gymName ?? null;
}

export type BlockSegment = {
  week: number;
  state: "past" | "current" | "future";
  deload: boolean;
};

/** The block card's week segments, one per block week (design.md §5.2). */
export function blockSegments(week: ThisWeekDto): BlockSegment[] {
  const deload = new Set(week.deloadWeeks ?? []);
  return Array.from({ length: week.lengthWeeks }, (_, i) => {
    const n = i + 1;
    return {
      week: n,
      state:
        n < week.weekNumber
          ? "past"
          : n === week.weekNumber
            ? "current"
            : "future",
      deload: deload.has(n),
    };
  });
}

/**
 * The Deload tag's line: "This week" in a scheduled-deload week, otherwise
 * "Week 6 · Mon, Dec 21" for the next one, or null with none left (or from an
 * older server that doesn't say).
 */
export function deloadLine(week: ThisWeekDto): string | null {
  if (week.scheduledDeloadWeek) return "This week";
  const next = week.nextDeload;
  if (!next) return null;
  return `Week ${next.week} · ${formatPlanDate(next.startsOn)}`;
}

/** The block card's title: the block's own name ("Strength Block 2"). */
export function blockTitle(week: ThisWeekDto): string {
  return week.blockName?.trim() || "This block";
}

/** A Recent row's second line: "Northside Strength" or nothing. */
export function recentSetsLabel(sets: number): string {
  return plural(sets, "set");
}
