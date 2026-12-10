import Link from "next/link";
import {
  ChevronRight,
  CircleQuestionMark,
  Inbox,
  Lock,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlaceholderAvatar } from "@/components/layered/avatar";
import { requireAccount } from "@/lib/data/account";
import { getMySocial } from "@/lib/social/profiles";
import { getSocialCounts } from "@/lib/social/invitations";
import { privacyLine, SOCIAL_COPY } from "@overload/shared/social/copy";
import { YOU_COPY } from "@overload/shared/social/you";
import { tourAnchor, type TourAnchor } from "@/lib/tour/steps";

export const metadata = { title: "You · Overload" };

/**
 * You (Overload 2.0 A2, design.md §5; `p3s-me-*`, `p3w-mwYou-*`): the
 * profile-first root of the You destination. Tier 1 only — the account's own
 * name, username, bio and privacy choices, and the social counts the shell
 * already reads; nothing about any other account and no training data
 * (counts, highlights and blocks are Phase B). Settings is the gear and Help
 * the "?" in the header.
 */
export default async function YouPage() {
  const account = await requireAccount();
  const [me, counts] = await Promise.all([
    getMySocial(account),
    // A failed count read shows no badge, never an error (design.md §7).
    getSocialCounts(account).catch(() => undefined),
  ]);
  const name =
    me.displayName ?? (me.username ? `@${me.username}` : YOU_COPY.noName);

  const rows: {
    href: string;
    label: string;
    icon: LucideIcon;
    count: number;
    /** The Share with a friend tour's step on this row. */
    tourAnchor: TourAnchor;
  }[] = [
    {
      href: "/people",
      label: YOU_COPY.friendsRow,
      icon: Users,
      count: counts?.incomingRequests ?? 0,
      tourAnchor: "you-friends",
    },
    {
      href: "/shared",
      label: SOCIAL_COPY.sharedWithMe,
      icon: Inbox,
      count: counts?.pendingInvitations ?? 0,
      tourAnchor: "you-shared",
    },
  ];

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <header className="flex items-center justify-between gap-3">
        <h1
          className="text-[28px] leading-[34px] font-semibold tracking-[-0.02em]"
          {...tourAnchor("you-title")}
        >
          You
        </h1>
        <div className="flex gap-2">
          <Link
            href="/you/help"
            aria-label="Help"
            title="Help"
            {...tourAnchor("you-help")}
            className="grid size-11 place-items-center rounded-full border border-edge-strong bg-card text-text-secondary hover:text-foreground"
          >
            <CircleQuestionMark
              aria-hidden
              className="size-5"
              strokeWidth={1.75}
            />
          </Link>
          <Link
            href="/settings"
            aria-label="Settings"
            title="Settings"
            {...tourAnchor("you-settings")}
            className="grid size-11 place-items-center rounded-full border border-edge-strong bg-card text-text-secondary hover:text-foreground"
          >
            <Settings aria-hidden className="size-5" strokeWidth={1.75} />
          </Link>
        </div>
      </header>

      <div className="layered-card flex flex-col items-center gap-3 rounded-card p-6 text-center">
        <PlaceholderAvatar size={88} />
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-[22px] leading-7 font-semibold tracking-[-0.01em]">
            {name}
            {!me.displayName && me.username ? (
              <HiddenLock hidden={!me.discoverable} />
            ) : null}
          </p>
          {/* The handle under a display name; with none, the name is it. */}
          {me.displayName && me.username ? (
            <p className="flex items-center justify-center gap-1 text-[15px] text-text-secondary">
              @{me.username}
              <HiddenLock hidden={!me.discoverable} />
            </p>
          ) : null}
          {!me.username ? (
            <p className="text-[15px] text-text-secondary">
              {SOCIAL_COPY.needUsername}
            </p>
          ) : null}
        </div>
        {me.bio ? (
          <p className="max-w-prose text-[15px] whitespace-pre-line">
            {me.bio}
          </p>
        ) : null}
        <p className="text-[13px] text-text-secondary">
          {privacyLine(me.discoverable, me.incomingShares)}
        </p>
        <div className="flex w-full max-w-sm gap-2 pt-1">
          <Button asChild variant="secondary" className="flex-1">
            <Link href="/settings/privacy">{SOCIAL_COPY.editProfile}</Link>
          </Button>
          <Button asChild className="flex-1">
            <Link href="/people">{YOU_COPY.findFriends}</Link>
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-card border border-edge-strong bg-card">
        <ul className="divide-y divide-edge">
          {rows.map((r) => {
            const Icon = r.icon;
            return (
              <li key={r.href}>
                <Link
                  href={r.href}
                  {...tourAnchor(r.tourAnchor)}
                  className="flex min-h-12 items-center gap-3 px-4 text-[15px] hover:bg-surface-raised focus-visible:-outline-offset-2"
                >
                  <Icon
                    aria-hidden
                    className="size-5 text-text-secondary"
                    strokeWidth={1.75}
                  />
                  <span className="flex-1">{r.label}</span>
                  {r.count > 0 ? (
                    <span className="inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground tabular-nums">
                      {r.count > 99 ? "99+" : r.count}
                      <span className="sr-only"> new</span>
                    </span>
                  ) : null}
                  <ChevronRight
                    aria-hidden
                    className="size-4 text-text-secondary"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <p className="text-center text-[13px] text-text-secondary">
        {YOU_COPY.ownerNote}
      </p>
    </section>
  );
}

/** The lock beside the handle when the profile is hidden from search. */
function HiddenLock({ hidden }: { hidden: boolean }) {
  if (!hidden) return null;
  return (
    <>
      <Lock
        aria-hidden
        className="size-3.5 text-text-secondary"
        strokeWidth={2}
      />
      <span className="sr-only">{YOU_COPY.hiddenLabel}</span>
    </>
  );
}
