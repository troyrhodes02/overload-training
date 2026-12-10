import type { TodayDto } from "../contracts/views";
import { orderedReleaseNotes } from "../release-notes/catalog";
import type { ReleaseNoteEntry } from "../release-notes/types";
import { INVITATION_TOUR, tourDefinition } from "../tour/tours";

/**
 * The one-time "Overload 2.0 is here" invitation (Overload 2.0 A5, spec §5,
 * §7.6; design §14; `p3h-invite-*`). Pure and shared: its words, the cutover,
 * whether an account is eligible (the server's read, `GET /me`'s
 * `tour.overload2Invitation`) and whether a client draws the card.
 *
 * Nothing here is stored (RD-A5-12): eligibility is computed on read from the
 * profile's creation time, the tour outcome time and the What's New state,
 * and the invitation is spent by the shipped tour-outcome write. Any tour
 * outcome on or after the cutover spends it, on either client (RD-A5-39).
 */

/**
 * The release note whose date is the cutover (spec §5.1, RD-A5-38): A5's
 * "Help & guides" entry. Provisional: re-dated (with its id, and this
 * constant) to the Production day in the promotion PR, which moves the
 * cutover with it. A test fails if this id names no entry.
 */
export const OVERLOAD_2_NOTE_ID = "2026-12-09-help-and-guides";

/**
 * The cutover: 00:00 UTC on the date of the entry `OVERLOAD_2_NOTE_ID` names
 * (RD-A5-38), from the validated release-note catalog (or `entries`, for a
 * test). Null when no entry has that id (a broken promotion) or the catalog
 * is invalid, which the server reads as "never eligible": no invitation
 * rather than a wrong one.
 */
export function overload2Cutover(
  entries?: readonly ReleaseNoteEntry[],
): Date | null {
  let catalog: readonly ReleaseNoteEntry[];
  try {
    // The validated catalog (the release notes' one reader): an invalid
    // list means no cutover, never a wrong one.
    catalog = entries ?? orderedReleaseNotes();
  } catch {
    return null;
  }
  const entry = catalog.find((e) => e.id === OVERLOAD_2_NOTE_ID);
  if (!entry || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) return null;
  const at = new Date(`${entry.date}T00:00:00.000Z`);
  return Number.isNaN(at.getTime()) ? null : at;
}

/**
 * Spec §5.2: the account existed before Overload 2.0 reached its environment,
 * no What's New dialog is pending, and no tour outcome has been recorded on
 * or after the cutover. An account created at or after the cutover is never
 * eligible (RD-A5-13).
 */
export function overload2InvitationEligible(s: {
  createdAt: Date;
  whatsNewPending: boolean;
  /** Null when there is no tour row or no outcome yet. */
  tourOutcomeAt: Date | null;
  cutover: Date;
}): boolean {
  return (
    s.createdAt < s.cutover &&
    !s.whatsNewPending &&
    (s.tourOutcomeAt === null || s.tourOutcomeAt < s.cutover)
  );
}

/**
 * Spec §7.6: whether a client draws the card. Never over a workout in
 * progress, a tour that is due (and will start) or running, or a pending
 * What's New dialog (RD-A5-41). Showing it spends nothing.
 */
export function invitationVisible(s: {
  /** Web: getOverload2Invitation; iPhone: me.tour.overload2Invitation === true. */
  eligible: boolean;
  workoutInProgress: boolean;
  tourDueOrActive: boolean;
  whatsNewPending: boolean;
}): boolean {
  return (
    s.eligible &&
    !s.workoutInProgress &&
    !s.tourDueOrActive &&
    !s.whatsNewPending
  );
}

/**
 * The iPhone's `tourDueOrActive` (RD-A5-42): a running tour always counts;
 * the first-run tour counts as due only when the phone will actually start
 * it, which needs `app-config.tourAutoStart` on as well as `me.tour.autoStart`
 * (21k RD-15). The web always starts a due tour, so its input is the server's
 * own due flag.
 */
export function nativeTourDueOrActive(s: {
  tourActive: boolean;
  meAutoStart: boolean;
  configAutoStart: boolean;
}): boolean {
  return s.tourActive || (s.meAutoStart && s.configAutoStart);
}

/**
 * "A workout is in progress" as Today already knows it: today's own workout
 * shows Resume, an earlier day's workout is still unfinished, or a Wing-It
 * workout is open. Both clients pass the Today view they already hold.
 */
export function todayWorkoutInProgress(
  view: Pick<TodayDto, "dashboard" | "unfinishedWorkouts" | "wingIt">,
): boolean {
  const d = view.dashboard;
  if (d.kind === "in_progress") return true;
  if (d.kind === "missed_day" && d.below?.kind === "in_progress") return true;
  if ((view.unfinishedWorkouts ?? []).length > 0) return true;
  return (view.wingIt?.open ?? null) !== null;
}

/** The card's words (spec §7.5; RD-A5-40: "We'll only ask once."). */
export const INVITATION_COPY = {
  title: "Overload 2.0 is here",
  caption: `See what moved in ${tourDefinition(INVITATION_TOUR).seconds} seconds. We'll only ask once.`,
  takeTour: "Take the tour",
  notNow: "Not now",
  /** The ✕ (the preview's label). */
  dismiss: "Dismiss",
} as const;
