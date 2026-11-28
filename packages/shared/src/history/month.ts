import { addDays, isoWeekday, parseIsoDate } from "../plan/calendar";

/**
 * Month math for the History Calendar (Pitch 26). Pure, framework-free, and
 * shared by the server's month read and both clients, so a month has the
 * same dates, grid, and words everywhere. A month is "YYYY-MM" in the
 * account's calendar; dates are "YYYY-MM-DD" calendar dates (no time zone:
 * the account's "today" is computed by the caller with todayIso).
 */

const MONTH_RE = /^(\d{4})-(\d{2})$/;

/** "2026-11" when `raw` is a real month, else null. */
export function parseMonth(raw: unknown): string | null {
  // Anything but a string (a repeated ?month= arrives as an array) is no month.
  if (typeof raw !== "string") return null;
  const m = MONTH_RE.exec(raw.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (year < 1900 || month < 1 || month > 12) return null;
  return `${m[1]}-${m[2]}`;
}

/** The month a calendar date falls in: "2026-11-27" → "2026-11". */
export function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

/** `month` moved by `n` months (negative: earlier), across years. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + n;
  const year = Math.floor(index / 12);
  const mm = (index % 12) + 1;
  return `${String(year).padStart(4, "0")}-${String(mm).padStart(2, "0")}`;
}

export function firstDayOf(month: string): string {
  return `${month}-01`;
}

/** The month's last date, leap years included. */
export function lastDayOf(month: string): string {
  return addDays(firstDayOf(addMonths(month, 1)), -1);
}

/** Every date of the month, in order. */
export function monthDays(month: string): string[] {
  const out: string[] = [];
  const last = lastDayOf(month);
  for (let d = firstDayOf(month); d <= last; d = addDays(d, 1)) out.push(d);
  return out;
}

const MONTH_LABEL = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "November 2026". */
export function monthLabel(month: string): string {
  const date = parseIsoDate(firstDayOf(month));
  return date ? MONTH_LABEL.format(date) : month;
}

const DATE_HEADING = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

/** "Friday, November 27". */
export function dateHeading(iso: string): string {
  const date = parseIsoDate(iso);
  return date ? DATE_HEADING.format(date) : iso;
}

/** The grid's column headings, Monday first (spec RD-18). */
export const WEEKDAY_HEADINGS = [
  { short: "Mon", letter: "M", long: "Monday" },
  { short: "Tue", letter: "T", long: "Tuesday" },
  { short: "Wed", letter: "W", long: "Wednesday" },
  { short: "Thu", letter: "T", long: "Thursday" },
  { short: "Fri", letter: "F", long: "Friday" },
  { short: "Sat", letter: "S", long: "Saturday" },
  { short: "Sun", letter: "S", long: "Sunday" },
] as const;

/**
 * The month as Monday-first rows of seven; `null` pads the cells before the
 * 1st and after the last date (4 to 6 rows).
 */
export function monthGrid(month: string): (string | null)[][] {
  const days = monthDays(month);
  const cells: (string | null)[] = [
    ...Array.from({ length: isoWeekday(days[0]) - 1 }, () => null),
    ...days,
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}
