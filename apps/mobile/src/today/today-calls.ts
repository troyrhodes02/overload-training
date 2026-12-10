import type { DashboardDto } from "@overload/shared/contracts/logging";
import { PRO_NOTE } from "@overload/shared/entitlements/copy";
import type { PlannedProgressionDto } from "@overload/shared/contracts/progression";
import type { TodayDto } from "@overload/shared/contracts/views";
import type { InsightReadState } from "../workout/insight-model";

/**
 * Today's planned-list calls (Pitch 21g OVE-230, web parity), from the
 * separate gated Today read. No I/O and no rule: it only decides whether the
 * calls that read returned belong to the day the core read is showing.
 *
 * Calls show only for a day still to train (pending or in progress), and only
 * when the full read's day is the SAME day as the core read's — same session,
 * same date, same exercises in the same order — so a call can never be
 * attached to the wrong lift. A read in flight with no answer yet, failed,
 * waiting for a connection, or invalidated by a write shows no calls (never a
 * stale one); an ordinary re-check keeps the shown ones until it lands.
 */
export function plannedCalls(
  core: DashboardDto,
  read: InsightReadState,
  full: TodayDto | undefined,
): PlannedProgressionDto[] | null {
  if (read.isPaused || read.isError || read.isInvalidated) return null;
  if (read.isFetching && !read.hasData) return null;
  if (!full) return null;
  if (core.kind !== "pending" && core.kind !== "in_progress") return null;
  const f = full.dashboard;
  if (f.kind !== core.kind) return null;
  if (f.sessionId !== core.sessionId || f.scheduledFor !== core.scheduledFor)
    return null;
  const ids = core.exercises.map((e) => e.exerciseId);
  if (
    f.exercises.length !== ids.length ||
    f.exercises.some((e, i) => e.exerciseId !== ids[i]) ||
    full.plannedProgression.length !== ids.length ||
    full.plannedProgression.some((p, i) => p.exerciseId !== ids[i])
  ) {
    return null;
  }
  return full.plannedProgression.map((p) => p.progression);
}

/**
 * Whether Today's calls read could not answer (Overload 2.0 A6 spec §6.3,
 * §9.1; RD-A6-13): its latest fetch failed, or it is waiting for a
 * connection. `plannedCalls` already shows no call and no note then; this
 * says so, with the `todayCalls` line and Retry, instead of nothing. It
 * stays "failed" while a Retry runs (the line reads "Retrying…"), and
 * clears when an answer lands.
 *
 * `retryingAfterFailure` covers a Retry with nothing cached: TanStack then
 * reports the read as a first load (`isError` false), so without it the line,
 * and the button just pressed, would vanish until the answer (RD-A6-82).
 */
export function todayCallsState(
  read: Pick<InsightReadState, "isError" | "isPaused"> & {
    /** A fetch is in flight and the last settled outcome was a failure. */
    retryingAfterFailure?: boolean;
  },
): "failed" | "ok" {
  return read.isError || read.isPaused || read.retryingAfterFailure
    ? "failed"
    : "ok";
}

/** Today's Pro note words: the shared `PRO_NOTE` (A6), name kept for the tests. */
export const TODAY_PRO_NOTE = PRO_NOTE.todayPlan.message;
