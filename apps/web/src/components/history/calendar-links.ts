import { parseMonth } from "@overload/shared/history/month";
import { parseIsoDate } from "@overload/shared/plan/calendar";

/**
 * History Calendar links (Pitch 26). A plain module (no "use client"), so the
 * server pages and the calendar island build the same URLs.
 */

/** The calendar's own URL for a month (and optionally a date). */
export function calendarHref(month: string, date?: string | null): string {
  return `/history?view=calendar&month=${month}${date ? `&date=${date}` : ""}`;
}

/** A logged workout opened from the calendar, with the way back to it. */
export function workoutFromCalendarHref(
  loggedSessionId: string,
  month: string,
  date: string,
): string {
  return `/history/${loggedSessionId}?from=calendar&month=${month}&date=${date}`;
}

/**
 * The logged workout's back link: the calendar's month and date when it was
 * opened from the calendar, else the workout's own week, however long ago
 * (OVE-143). Only well-formed values are echoed back into the URL.
 */
export function historyBackHref(
  dateIso: string,
  sp: { from?: unknown; month?: unknown; date?: unknown },
): string {
  if (sp.from === "calendar") {
    const month = parseMonth(sp.month);
    const date =
      typeof sp.date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(sp.date) &&
      parseIsoDate(sp.date)
        ? sp.date
        : null;
    if (month) return calendarHref(month, date);
  }
  return `/history?week=${dateIso}`;
}
