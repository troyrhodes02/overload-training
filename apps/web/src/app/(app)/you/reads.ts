import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { Account } from "@/lib/data/account";
import { getHistoryMonth } from "@/lib/logging/history-month";
import { addMonths, parseMonth } from "@overload/shared/history/month";
import { monthWorkouts } from "@overload/shared/profile/blocks";
import type { HistoryMonthDto } from "@overload/shared/contracts/history";

/**
 * Overload 2.0 B — your profile's reads (spec §10.1; design §8; RD-B-32).
 * Each read on You fails on its own: the page shows that part's line with
 * Retry and renders every other part. Framework control flow (a redirect,
 * not-found, a dynamic-rendering bailout) is rethrown, never swallowed.
 */

/** A read's outcome: its value, or that it failed. */
export type Settled<T> = { ok: true; value: T } | { ok: false };

/** The fixed name of a read in the log line; never an id or a value. */
export type ProfileRead =
  | "social"
  | "summary"
  | "library"
  | "friends"
  | "invitations"
  | "counts"
  | "months";

/** An error's class name, reduced to identifier characters (never a message). */
function errorName(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  return /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name) ? name : "Error";
}

/**
 * Runs one read. A failure logs `[o2b] read <name> <error name>` (never the
 * account, an id, a URL, an email or the error's message: CLAUDE.md
 * personal data) and settles as `{ ok: false }`.
 */
export async function settle<T>(
  read: ProfileRead,
  run: Promise<T>,
): Promise<Settled<T>> {
  try {
    return { ok: true, value: await run };
  } catch (error) {
    unstable_rethrow(error);
    console.error(`[o2b] read ${read} ${errorName(error)}`);
    return { ok: false };
  }
}

/**
 * The Workouts tab's months (spec §10.1; RD-B-11, RD-B-12): this month,
 * then each earlier month down to `?through=YYYY-MM` (which "Show {month}"
 * sets). An invalid, current or future `through` is ignored, and none goes
 * earlier than the calendar's first month: `through` is read first, and
 * `getHistoryMonth` clamps it to that month. With no `through`, a month with
 * nothing finished loads the previous month at once. Every month is the
 * shipped owner-only calendar read; newest first.
 */
export async function readWorkoutMonths(
  account: Account,
  rawThrough: unknown,
): Promise<HistoryMonthDto[]> {
  const top = await getHistoryMonth(account);
  const through = parseMonth(rawThrough);
  let bottomMonth: string | null = null;
  if (through !== null && through < top.month) {
    if (top.prevMonth) bottomMonth = through;
  } else if (monthWorkouts(top).length === 0 && top.prevMonth) {
    bottomMonth = top.prevMonth;
  }
  if (bottomMonth === null) return [top];
  const bottom = await getHistoryMonth(account, bottomMonth);
  const between: string[] = [];
  for (
    let m = addMonths(top.month, -1);
    m > bottom.month;
    m = addMonths(m, -1)
  ) {
    between.push(m);
  }
  const middle = await Promise.all(
    between.map((m) => getHistoryMonth(account, m)),
  );
  return bottom.month < top.month ? [top, ...middle, bottom] : [top];
}
