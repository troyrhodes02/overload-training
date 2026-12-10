import type { SpotlightDto, TodayDto } from "@overload/shared/contracts/views";
import type { InsightReadState } from "../workout/insight-model";

/**
 * What Today's Progress section shows (Overload 2.0 A6 spec §6.3, §9.1;
 * RD-A6-41). Pure and with no I/O: the Spotlight is the server's gated
 * answer, and this only decides whether the answer on hand may be shown as
 * current, in `insightFor`'s order (Pitch 21g RD-6):
 *
 *  1. waiting for a connection → failed;
 *  2. a fetch in flight with no answer yet, or after the read was marked
 *     stale (TanStack marks a failed read invalidated too, so a Retry shows
 *     loading) → loading;
 *  3. the latest fetch failed → failed, even with a cached answer;
 *  4. marked stale by a write and not re-read yet → loading;
 *  5. no answer yet → loading;
 *  6. the server said there is nothing to feature (`null`) → none;
 *  7. an answer without the field (an older server) → failed, as shipped;
 *  8. otherwise the card.
 *
 * The failure checks come before "nothing to feature", so a cached null never
 * hides a failure. A failed or paused read therefore never shows the cached
 * card, its value, trend, call or lock line: a Pro value is never shown from
 * a read that couldn't happen (RD-A6-7, RD-A6-12).
 */
export type SpotlightView =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "none" }
  | { kind: "card"; spotlight: SpotlightDto };

export function spotlightView(
  read: InsightReadState,
  data: TodayDto | undefined,
): SpotlightView {
  if (read.isPaused) return { kind: "failed" };
  if (read.isFetching && (!read.hasData || read.isInvalidated)) {
    return { kind: "loading" };
  }
  if (read.isError) return { kind: "failed" };
  if (read.isInvalidated) return { kind: "loading" };
  if (!read.hasData || !data) return { kind: "loading" };
  const s = data.spotlight;
  if (s === null) return { kind: "none" };
  if (s === undefined) return { kind: "failed" };
  return { kind: "card", spotlight: s };
}
