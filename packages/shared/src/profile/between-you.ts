/**
 * Overload 2.0 B — Between you (spec §7.4; RD-B-13, RD-B-15, RD-B-45,
 * RD-B-49): on a person's profile, the viewer's OWN invitations with that
 * person, from the shipped `listInvitations` answer (`GET /invitations`),
 * which Shared already shows. Nothing about the other account is read here:
 * the input is the viewer's inbox and outbox, filtered by username.
 *
 * Pending and accepted only (declined, withdrawn and unavailable stay in
 * Shared), both directions, newest first, at most ten. The input holds at
 * most the newest 50 invitations per direction; anything older is reached
 * through "All in Shared". Dates are the invitation's own (sent, added),
 * never a training date.
 */
import type { WorkoutShareKindValue } from "../enums";
import type {
  InvitationSummaryDto,
  InvitationsResponseDto,
} from "../contracts/social";
import { formatMonthDay, isoDateInZone } from "../plan/calendar";
import { INVITATION_KIND_LABEL } from "../social/copy";
import { personName } from "./copy";

export const BETWEEN_YOU_MAX = 10;

export type BetweenYouRow = {
  id: string;
  direction: "in" | "out";
  kind: WorkoutShareKindValue;
  title: string;
  subtitle: string;
  /** Incoming pending: "Open"; incoming accepted: a chevron; your sends: none. */
  action: "open" | "view" | null;
};

/** An invitation instant as "Dec 4" in the viewer's zone (year when not this year). */
function dateLabel(
  instantIso: string,
  todayIso: string,
  timeZone: string,
): string {
  const instant = new Date(instantIso);
  if (Number.isNaN(instant.getTime())) return instantIso;
  return formatMonthDay(isoDateInZone(instant, timeZone), todayIso);
}

/**
 * An incoming invitation's "from" line: "Training block from Jordan Lee".
 * Between you and You's Shared with me card both say it this way (RD-B-49).
 */
export function invitationFromLine(inv: InvitationSummaryDto): string {
  return `${INVITATION_KIND_LABEL[inv.kind]} from ${personName(inv.person)}`;
}

/** A pending incoming invitation: "Training block from Jordan Lee · waiting for you". */
export function waitingSubtitle(inv: InvitationSummaryDto): string {
  return `${invitationFromLine(inv)} · waiting for you`;
}

function row(
  inv: InvitationSummaryDto,
  direction: "in" | "out",
  todayIso: string,
  timeZone: string,
): BetweenYouRow {
  const kind = INVITATION_KIND_LABEL[inv.kind];
  const pending = inv.status === "pending";
  if (direction === "in") {
    const from = invitationFromLine(inv);
    return {
      id: inv.id,
      direction,
      kind: inv.kind,
      title: inv.title,
      subtitle: pending
        ? waitingSubtitle(inv)
        : inv.respondedAt
          ? `${from} · added ${dateLabel(inv.respondedAt, todayIso, timeZone)}`
          : `${from} · added`,
      action: pending ? "open" : "view",
    };
  }
  return {
    id: inv.id,
    direction,
    kind: inv.kind,
    title: inv.title,
    subtitle: `You sent the ${kind.toLowerCase()} · ${dateLabel(inv.createdAt, todayIso, timeZone)} · ${pending ? "waiting" : "added"}`,
    action: null,
  };
}

/**
 * The Between you rows for `username` (matched exactly, as stored).
 * `todayIso` decides when a date shows its year; `timeZone`, the viewer's
 * account zone, decides which calendar day an invitation instant falls on
 * (required: no fixed zone stands in for the account's, RD-B-55).
 */
export function betweenYou(
  inv: InvitationsResponseDto,
  username: string,
  todayIso: string,
  timeZone: string,
): BetweenYouRow[] {
  const keep = (i: InvitationSummaryDto) =>
    i.person.username === username &&
    (i.status === "pending" || i.status === "accepted");
  const tagged = [
    ...inv.incoming.filter(keep).map((i) => ({ i, d: "in" as const })),
    ...inv.outgoing.filter(keep).map((i) => ({ i, d: "out" as const })),
  ];
  return tagged
    .sort((a, b) => {
      const at = Date.parse(a.i.createdAt) || 0;
      const bt = Date.parse(b.i.createdAt) || 0;
      if (at !== bt) return bt - at;
      return a.i.id < b.i.id ? -1 : a.i.id > b.i.id ? 1 : 0;
    })
    .slice(0, BETWEEN_YOU_MAX)
    .map(({ i, d }) => row(i, d, todayIso, timeZone));
}
