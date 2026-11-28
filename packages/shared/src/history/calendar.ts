import type { CardioState } from "../cardio/schedule";
import type { WeekDayState } from "../contracts/logging";
import type {
  CalendarEntryDto,
  HistoryCalendarDayDto,
} from "../contracts/history";
import { dateHeading, monthOf } from "./month";

/**
 * How a History Calendar date reads (Pitch 26, design §3). Pure functions of
 * the server's entries, shared by both clients so a date is marked, worded,
 * and spoken the same on the web and the iPhone. Nothing here decides a
 * state: every state comes from the History weeks (spec RD-16).
 */

/**
 * The History list's words for a day's state: one wording for both lists and
 * both calendars (Pitch 21h RD-3, spec RD-19). A past planned day with nothing
 * logged is "Upcoming" until OVE-239 is decided.
 */
export const HISTORY_STATE_LABEL: Record<WeekDayState, string> = {
  upcoming: "Upcoming",
  in_progress: "In progress",
  complete: "Done",
  skipped: "Skipped",
  shifted: "Shifted",
};

/** A cardio occurrence's state, as History words it. */
export const CARDIO_STATE_LABEL: Record<CardioState, string> = {
  complete: "Done",
  pending: "Today",
  upcoming: "Upcoming",
  missed: "Missed",
};

/** The small mark a date cell shows for an entry (design §3 "Day marks"). */
export type DayMarkKind =
  "workout" | "wing_it" | "in_progress" | "planned" | "skipped" | "cardio";

/** Each mark's name in the legend, in legend order. */
export const DAY_MARK_LEGEND: readonly { kind: DayMarkKind; label: string }[] =
  [
    { kind: "workout", label: "Workout" },
    { kind: "wing_it", label: "Wing-It" },
    { kind: "in_progress", label: "In progress" },
    { kind: "planned", label: "Planned" },
    { kind: "skipped", label: "Skipped or shifted" },
    { kind: "cardio", label: "Cardio" },
  ];

/** An entry's mark, or null (cardio that was only planned has none, RD-22). */
export function entryMark(entry: CalendarEntryDto): DayMarkKind | null {
  if (entry.type === "cardio")
    return entry.state === "complete" ? "cardio" : null;
  switch (entry.state) {
    case "complete":
      return entry.kind === "wing_it" ? "wing_it" : "workout";
    case "in_progress":
      return "in_progress";
    case "upcoming":
      return "planned";
    case "skipped":
    case "shifted":
      return "skipped";
  }
}

/** A cell shows at most three marks, in entry order, and "+" beyond them. */
export const MAX_DAY_MARKS = 3;

export function dayMarks(entries: CalendarEntryDto[]): {
  marks: DayMarkKind[];
  more: boolean;
} {
  const all = entries
    .map(entryMark)
    .filter((m): m is DayMarkKind => m !== null);
  return {
    marks: all.slice(0, MAX_DAY_MARKS),
    more: all.length > MAX_DAY_MARKS,
  };
}

/** The row's title: the list's name, or "Cardio · Run · 30 min". */
export function entryTitle(entry: CalendarEntryDto): string {
  return entry.type === "workout"
    ? entry.sessionName
    : `Cardio · ${entry.activity} · ${entry.durationMin} min`;
}

/** The row's state word: the list's word. */
export function entryStateLabel(entry: CalendarEntryDto): string {
  return entry.type === "workout"
    ? HISTORY_STATE_LABEL[entry.state]
    : CARDIO_STATE_LABEL[entry.state];
}

/** The row's second line: block, gym, exercises — whichever exist. */
export function entryContext(entry: CalendarEntryDto): string {
  if (entry.type !== "workout") return "";
  const parts: string[] = [];
  if (entry.kind === "planned" && entry.blockName) parts.push(entry.blockName);
  if (entry.gymName) parts.push(entry.gymName);
  if (entry.exerciseCount !== null && entry.exerciseCount > 0) {
    parts.push(
      `${entry.exerciseCount} ${entry.exerciseCount === 1 ? "exercise" : "exercises"}`,
    );
  }
  return parts.join(" · ");
}

/**
 * Whether the row opens the logged workout: the list's rule (a logged
 * workout that is complete or in progress). A planned day with nothing
 * logged, a skip, a shift, and cardio don't open anything here.
 */
export function isOpenable(entry: CalendarEntryDto): entry is Extract<
  CalendarEntryDto,
  { type: "workout" }
> & {
  loggedSessionId: string;
} {
  return (
    entry.type === "workout" &&
    entry.loggedSessionId !== null &&
    (entry.state === "complete" || entry.state === "in_progress")
  );
}

/**
 * What a screen reader says for a date cell: the date and every entry with
 * its word, e.g. "Friday, November 27: Upper A, Done; Wing-It workout, Done".
 */
export function dayAccessibilityLabel(
  dateIso: string,
  entries: CalendarEntryDto[],
): string {
  const heading = dateHeading(dateIso);
  if (entries.length === 0) return `${heading}: nothing logged`;
  return `${heading}: ${entries
    .map((e) => `${entryTitle(e)}, ${entryStateLabel(e)}`)
    .join("; ")}`;
}

/**
 * The date selected when a month opens (spec RD-27): today in this month;
 * otherwise the month's latest date with an entry; otherwise none.
 */
export function defaultSelectedDate(m: {
  month: string;
  todayIso: string;
  days: HistoryCalendarDayDto[];
}): string | null {
  if (monthOf(m.todayIso) === m.month) return m.todayIso;
  for (let i = m.days.length - 1; i >= 0; i--) {
    if (m.days[i].entries.length > 0) return m.days[i].dateIso;
  }
  return null;
}

/** A requested date, if it's a date of this month; else the default. */
export function selectedDateFor(
  m: { month: string; todayIso: string; days: HistoryCalendarDayDto[] },
  requested: string | null | undefined,
): string | null {
  if (requested && m.days.some((d) => d.dateIso === requested))
    return requested;
  return defaultSelectedDate(m);
}
