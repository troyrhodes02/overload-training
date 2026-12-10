import Link from "next/link";
import { PROFILE_COPY, personName } from "@overload/shared/profile/copy";
import { waitingSubtitle } from "@overload/shared/profile/between-you";
import { PlaceholderAvatar } from "@/components/layered/avatar";
import {
  IconTile,
  ROW_SHELL,
  ROW_TITLE,
} from "@/components/layered/grouped-list";
import { SectionLabel } from "@/components/layered/section-label";
import { tourAnchor } from "@/lib/tour/steps";
import { cn } from "@/lib/utils";
import {
  FRIENDS_HREF,
  KIND_ICON,
  SHARED_HREF,
  type InboxData,
} from "./inbox-rows";
import { RequestActions } from "./request-actions";

const SIDE_CARD =
  "layered-card grid content-start gap-1 rounded-card px-1 pt-3.5 pb-1";

/**
 * The desktop side column's two cards (design §6.2; `p3w-dProfile-*`):
 * FRIEND REQUESTS with All friends and up to three requests with Accept and
 * ×, and SHARED WITH ME with Inbox and up to two pending invitations with
 * Open. From 1024 px they stack beside the profile; from 768 px they sit side
 * by side under the header. A failed read keeps the card's title and shows
 * no rows, never an empty line (design §8).
 */
export function SideCards({
  data,
  className,
}: {
  data: InboxData;
  className?: string;
}) {
  const requests = data.requests?.slice(0, 3) ?? null;
  const pending = data.pending?.slice(0, 2) ?? null;
  return (
    <div
      data-testid="side-cards"
      className={cn("grid gap-3.5 md:grid-cols-2 lg:grid-cols-1", className)}
    >
      <section className={SIDE_CARD} {...tourAnchor("you-friends")}>
        <div className="px-3">
          <SectionLabel
            action={{ label: PROFILE_COPY.allFriends, href: FRIENDS_HREF }}
          >
            {PROFILE_COPY.friendRequestsSection}
          </SectionLabel>
        </div>
        {requests === null ? null : requests.length === 0 ? (
          <p className="px-3 pt-1 pb-3 text-sm leading-5 text-text-secondary">
            {PROFILE_COPY.noRequestsSentence}
          </p>
        ) : (
          <ul className="[&>li+li]:border-t [&>li+li]:border-edge">
            {requests.map((p) => {
              const name = personName(p);
              return (
                <li key={p.username} className={cn(ROW_SHELL, "px-3 py-2")}>
                  <Link
                    href={`/people/${p.username}`}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-md"
                  >
                    <PlaceholderAvatar size={40} />
                    <span className="grid min-w-0 gap-0.5">
                      <span className={cn(ROW_TITLE, "truncate")}>{name}</span>
                      <span className="truncate text-[13px] leading-[18px] text-text-secondary">
                        @{p.username}
                      </span>
                    </span>
                  </Link>
                  <RequestActions username={p.username} name={name} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section className={SIDE_CARD} {...tourAnchor("you-shared")}>
        <div className="px-3">
          <SectionLabel
            action={{ label: PROFILE_COPY.inbox, href: SHARED_HREF }}
          >
            {PROFILE_COPY.sharedWithMeSection}
          </SectionLabel>
        </div>
        {pending === null ? null : pending.length === 0 ? (
          <p className="px-3 pt-1 pb-3 text-sm leading-5 text-text-secondary">
            {PROFILE_COPY.nothingWaitingSentence}
          </p>
        ) : (
          <ul className="[&>li+li]:border-t [&>li+li]:border-edge">
            {pending.map((inv) => (
              <li key={inv.id} className={cn(ROW_SHELL, "px-3 py-2")}>
                <IconTile icon={KIND_ICON[inv.kind]} />
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className={cn(ROW_TITLE, "truncate")}>{inv.title}</span>
                  <span className="truncate text-[13px] leading-[18px] text-text-secondary">
                    {waitingSubtitle(inv)}
                  </span>
                </span>
                <Link
                  href={`/shared/${inv.id}`}
                  aria-label={PROFILE_COPY.openLabel(inv.title)}
                  className="relative inline-flex h-9 shrink-0 items-center rounded-full bg-accent-soft px-3.5 text-sm font-semibold text-accent-text after:absolute after:-inset-1 after:content-[''] hover:ring-1 hover:ring-accent-edge hover:ring-inset"
                >
                  {PROFILE_COPY.open}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
