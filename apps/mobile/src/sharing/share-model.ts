import { addDays, dayName, isoWeekday } from "@overload/shared/plan/calendar";
import { parseShareInput } from "@overload/shared/sharing/code";
import type { WorkoutShareKindValue } from "@overload/shared/enums";

/**
 * Friends & Workout Sharing on the iPhone (Pitch 27 design §15): the pure
 * pieces the screens share — where each screen lives, the Record my workout
 * date list, and the link a signed-out lifter opened.
 */

/** M1 Share: a modal over the screen that opened it. */
export function shareWorkoutHref(
  kind: WorkoutShareKindValue,
  id: string,
): string {
  return `/share-workout?kind=${kind}&id=${encodeURIComponent(id)}`;
}

/** M3 Shared workout (the deep link `…://share/<code>` resolves here too). */
export function sharedWorkoutHref(code: string): string {
  return `/share/${encodeURIComponent(code)}`;
}

export function sharedPlanHref(code: string): string {
  return `${sharedWorkoutHref(code)}/plan`;
}

export function sharedRecordHref(code: string): string {
  return `${sharedWorkoutHref(code)}/workout`;
}

/** Pitch 27B N6: Send in Overload, a modal over the share screen. */
export function shareSendHref(
  kind: WorkoutShareKindValue,
  id: string,
  title: string,
): string {
  return `/share-send?kind=${kind}&id=${encodeURIComponent(id)}&title=${encodeURIComponent(title)}`;
}

/** Pitch 27B N8: one invitation addressed to this account. */
export function invitationHref(id: string): string {
  return `/invitation/${encodeURIComponent(id)}`;
}

export function invitationPlanHref(id: string): string {
  return `${invitationHref(id)}/plan`;
}

export function invitationRecordHref(id: string): string {
  return `${invitationHref(id)}/workout`;
}

/** Pitch 27B N4: a person's profile, on the More stack. */
export function personHref(username: string): string {
  return `/more/person/${encodeURIComponent(username)}`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "Tue, Nov 25" for an ISO date (no time zone involved: it is a calendar date). */
export function shortDateLabel(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${dayName(isoWeekday(iso)).slice(0, 3)}, ${MONTHS[m - 1]} ${d}`;
}

/**
 * The dates Record my workout offers (M4b): today, then each earlier day back
 * to the earliest the server allows, newest first — one check list, no date
 * picker (which would need a native module and a new build).
 */
export function recordDateOptions(
  today: string,
  earliest: string,
): { iso: string; label: string }[] {
  const out: { iso: string; label: string }[] = [];
  for (let iso = today; iso >= earliest; iso = addDays(iso, -1)) {
    const label =
      iso === today
        ? `Today, ${shortDateLabel(iso).split(", ")[1]}`
        : iso === addDays(today, -1)
          ? `Yesterday, ${shortDateLabel(iso).split(", ")[1]}`
          : shortDateLabel(iso);
    out.push({ iso, label });
    if (out.length > 31) break;
  }
  return out;
}

/* A link opened while signed out: kept in memory until sign-in, then opened. */
let pending: string | null = null;

/** Remember a share link (or code) that arrived signed out; anything else is ignored. */
export function rememberPendingShare(url: string | null | undefined): boolean {
  const code = url ? parseShareInput(url) : null;
  if (code) pending = code;
  return code !== null;
}

/** The remembered share code, once (null when there is none). */
export function takePendingShare(): string | null {
  const code = pending;
  pending = null;
  return code;
}
