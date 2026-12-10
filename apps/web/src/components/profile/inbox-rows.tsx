import {
  CalendarCheck,
  Copy,
  Inbox,
  Layers,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import type {
  InvitationSummaryDto,
  PersonDto,
} from "@overload/shared/contracts/social";
import type { WorkoutShareKindValue } from "@overload/shared/enums";
import { PROFILE_COPY, personName } from "@overload/shared/profile/copy";
import { SOCIAL_COPY } from "@overload/shared/social/copy";
import { CountBadge } from "@/components/layered/avatar";
import { GroupedList, IconTile, Row } from "@/components/layered/grouped-list";
import { tourAnchor } from "@/lib/tour/steps";

export const FRIENDS_HREF = "/people";
export const SHARED_HREF = "/shared";

/** An invitation kind's tile (design §6.8; icon map `blocks`, `sharedTemplate`, `workouts`). */
export const KIND_ICON: Record<WorkoutShareKindValue, LucideIcon> = {
  block: Layers,
  template: Copy,
  structure: CalendarCheck,
};

/**
 * What the two rows and the side column know. Each part is null when its
 * read failed: the row keeps its title with no subtitle and no badge
 * (design §8).
 */
export type InboxData = {
  /** Incoming friend requests (`listFriends().incoming`). */
  requests: PersonDto[] | null;
  /** Pending incoming invitations, newest first (`listInvitations`). */
  pending: InvitationSummaryDto[] | null;
  /** The shipped badge counts (`getSocialCounts`). */
  counts: { incomingRequests: number; pendingInvitations: number } | null;
};

/** Pending incoming invitations, newest first. */
export function pendingIncoming(
  incoming: readonly InvitationSummaryDto[],
): InvitationSummaryDto[] {
  return incoming
    .filter((i) => i.status === "pending")
    .sort(
      (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0),
    );
}

function requestCount(d: InboxData): number | null {
  if (d.requests === null) return null;
  return d.counts?.incomingRequests ?? d.requests.length;
}

function pendingCount(d: InboxData): number | null {
  if (d.pending === null) return null;
  return d.counts?.pendingInvitations ?? d.pending.length;
}

/**
 * The two rows under your header on a phone (design §6.1 item 3;
 * `p3s-me-*`, `p3w-mwYou-*`; RD-B-20, RD-B-49): Friend requests (the first
 * two requesters named, a badge) or, with none waiting, "Friends · No
 * requests waiting"; and Shared with me (the newest pending title and
 * sender, a badge) or "Nothing waiting". Both keep their destinations and
 * tour anchors whatever they say.
 */
export function InboxRows({
  data,
  className,
}: {
  data: InboxData;
  className?: string;
}) {
  const requests = requestCount(data);
  const hasRequests = (requests ?? data.counts?.incomingRequests ?? 0) > 0;
  const friendsSubtitle =
    data.requests === null
      ? undefined
      : hasRequests
        ? PROFILE_COPY.requestNames(
            data.requests.map(personName),
            requests ?? data.requests.length,
          )
        : PROFILE_COPY.noRequests;

  const pending = pendingCount(data);
  const newest = data.pending?.[0] ?? null;
  const sharedSubtitle =
    data.pending === null
      ? undefined
      : newest
        ? PROFILE_COPY.sharedNewest(newest.title, personName(newest.person))
        : PROFILE_COPY.nothingWaiting;

  return (
    <GroupedList className={className}>
      <Row
        href={FRIENDS_HREF}
        data={tourAnchor("you-friends")}
        lead={<IconTile icon={UserPlus} />}
        title={
          hasRequests ? PROFILE_COPY.friendRequests : PROFILE_COPY.friendsRow
        }
        subtitle={friendsSubtitle}
        trail={
          requests ? (
            <CountBadge
              count={requests}
              label={PROFILE_COPY.badgeLabel(requests)}
            />
          ) : null
        }
        className="min-h-[60px] py-2"
      />
      <Row
        href={SHARED_HREF}
        data={tourAnchor("you-shared")}
        lead={<IconTile icon={Inbox} />}
        title={SOCIAL_COPY.sharedWithMe}
        subtitle={sharedSubtitle}
        trail={
          pending ? (
            <CountBadge
              count={pending}
              label={PROFILE_COPY.badgeLabel(pending)}
            />
          ) : null
        }
        className="min-h-[60px] py-2"
      />
    </GroupedList>
  );
}
