import Link from "next/link";
import {
  CircleQuestionMark,
  Lock,
  Settings,
  ShieldCheck,
  SquarePen,
  UserPlus,
} from "lucide-react";
import type { MySocialDto } from "@overload/shared/contracts/social";
import type { ProfileCountsDto } from "@overload/shared/contracts/profile";
import { PROFILE_COPY } from "@overload/shared/profile/copy";
import { SOCIAL_COPY } from "@overload/shared/social/copy";
import { YOU_COPY } from "@overload/shared/social/you";
import { PlaceholderAvatar } from "@/components/layered/avatar";
import { Button } from "@/components/ui/button";
import { tourAnchor } from "@/lib/tour/steps";
import { cn } from "@/lib/utils";
import { ReadFailedLine } from "./read-failed-line";

/** Your own profile fields, as `getMySocial` returns them. */
export type OwnProfile = Pick<
  MySocialDto,
  "username" | "displayName" | "bio" | "discoverable"
>;

/** Where each count goes (design §6.1 "Counts are links"; §7). */
export const COUNT_HREF = {
  // The Workouts tab on this page, scrolled to the tabs.
  workouts: "/you?tab=workouts#profile-sections",
  friends: "/people",
  goalsReached: "/goals/history",
} as const;

/** Find friends (design §6.1): Find people. PR 4 moves it to /people/find. */
export const FIND_FRIENDS_HREF = "/people";
export const PROFILE_PRIVACY_HREF = "/settings/privacy";
export const ACCOUNT_DETAILS_HREF = "/settings/account";

const CAPSULE =
  "grid size-11 place-items-center rounded-full border border-edge-strong bg-card text-text-secondary hover:text-foreground";

/** The name line: the display name, `@username`, or "Your profile". */
export function profileName(me: OwnProfile): string {
  return (
    me.displayName ??
    (me.username ? `@${me.username}` : PROFILE_COPY.noUsernameName)
  );
}

/** The lock beside a handle when the profile is hidden from search. */
function HiddenLock({ className }: { className?: string }) {
  return (
    <>
      <Lock
        aria-hidden
        strokeWidth={2}
        className={cn("size-3.5 shrink-0 text-text-secondary", className)}
      />
      <span className="sr-only">{PROFILE_COPY.privateProfileLabel}</span>
    </>
  );
}

/**
 * The header row (design §6.1 item 1; `p3s-me-*`, `p3w-mwYou-*`): the
 * handle (with the lock when hidden from search), or "You" with no username,
 * then Help ("?") and Settings (the gear), 44 px capsules. The handle is not
 * a heading on the web: the name is the page's `h1` (design §10). From
 * 768 px (the desktop header, design §6.2; `p3w-dProfile-*`) the handle sits
 * beside the name and the "?" goes: the rail and the sidebar carry Help &
 * guides. The gear stays at the top right on the rail (768–1023), which has
 * no Settings link, and goes from 1024, where the sidebar's gear carries
 * Settings and the tour's Settings step (RD-B-78).
 */
export function ProfileTopBar({ me }: { me: OwnProfile | null }) {
  return (
    <div className="flex items-center gap-2 md:absolute md:top-0 md:right-0 lg:hidden">
      <p
        className="flex min-w-0 flex-1 items-center gap-1.5 text-[17px] leading-[22px] font-semibold tracking-[-0.01em] md:hidden"
        data-testid="profile-handle"
        {...tourAnchor("you-title")}
      >
        <span className="truncate">
          {me?.username ? `@${me.username}` : YOU_COPY.title}
        </span>
        {me?.username && !me.discoverable ? <HiddenLock /> : null}
      </p>
      <Link
        href="/you/help"
        aria-label="Help"
        title="Help"
        {...tourAnchor("you-help")}
        className={cn(CAPSULE, "md:hidden")}
      >
        <CircleQuestionMark aria-hidden className="size-5" strokeWidth={1.75} />
      </Link>
      <Link
        href="/settings"
        aria-label="Settings"
        title="Settings"
        {...tourAnchor("you-settings")}
        className={CAPSULE}
      >
        <Settings aria-hidden className="size-5" strokeWidth={1.75} />
      </Link>
    </div>
  );
}

const COUNT_KEYS = ["workouts", "friends", "goalsReached"] as const;

/**
 * The three counts (design §6.1, §6.2, §10): each one link read as "86
 * workouts". `stacked` is the phone row (number over label, evenly across
 * beside the avatar); otherwise one inline line, as the desktop draws it.
 * The numbers are tabular so nothing jumps when they arrive.
 */
export function ProfileCounts({
  counts,
  stacked,
  className,
}: {
  counts: ProfileCountsDto;
  stacked: boolean;
  className?: string;
}) {
  return (
    <ul
      className={cn(
        stacked
          ? "grid flex-1 grid-cols-3 gap-1"
          : "flex flex-wrap gap-x-5 gap-y-1",
        className,
      )}
    >
      {COUNT_KEYS.map((key) => (
        <li key={key} className="min-w-0">
          <Link
            href={COUNT_HREF[key]}
            aria-label={PROFILE_COPY.countLabel(key, counts[key])}
            className={cn(
              "rounded-md",
              stacked
                ? "grid min-h-11 justify-items-center gap-0.5 text-center"
                : "inline-flex min-h-11 items-center gap-1 text-sm leading-5 text-text-secondary hover:text-foreground",
            )}
          >
            <span
              className={cn(
                "font-semibold text-foreground tabular-nums",
                stacked
                  ? "text-[22px] leading-7 tracking-[-0.02em]"
                  : "text-[15px]",
              )}
            >
              {counts[key]}
            </span>
            <span
              className={cn(
                stacked
                  ? "text-[13px] leading-[18px] text-text-secondary"
                  : "lowercase",
              )}
            >
              {PROFILE_COPY.counts[key]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * The ProfileHeader (design §6.1 item 2, §6.2; contract §5.2; `p3s-me-*`,
 * `p3w-dProfile-*`): your avatar with its accent ring, the three counts, the
 * name (the page's `h1`), the handle line, the bio, and Edit profile and
 * Find friends (and Privacy from 768 px).
 *
 * - Phone: the avatar (88) beside the counts, then the name,
 *   "@sam_lifts · Private profile", the bio and two equal buttons.
 * - From 768 px (the desktop header, design §6.2): the avatar (112) beside the name with the handle and lock
 *   inline, the counts in one line, the bio and three pills.
 *
 * `counts` null with `countsFailed` hides the counts and says so with Retry,
 * never zeros (RD-B-32). `counts` null without it draws their skeleton.
 */
export function ProfileHeader({
  me,
  counts,
  countsFailed = false,
  headingLevel = 1,
}: {
  me: OwnProfile;
  counts: ProfileCountsDto | null;
  countsFailed?: boolean;
  /** The name is the page's h1; the gallery draws it as an h3. */
  headingLevel?: 1 | 3;
}) {
  const Heading = headingLevel === 1 ? "h1" : "h3";
  const name = profileName(me);
  const hidden = !me.discoverable;
  // The handle line is left out when the name already is the handle and the
  // profile is findable (design §6.1).
  const showHandleLine =
    me.username !== null && (me.displayName !== null || hidden);
  // A failed summary has one line with Retry, under the name at every
  // width (RD-B-82); the counts' places stay empty, never zeros.
  const failed = countsFailed ? (
    <ReadFailedLine
      message={PROFILE_COPY.countsFailed}
      testId="counts-failed"
    />
  ) : null;
  return (
    <div
      data-testid="profile-header"
      className="grid gap-3 md:flex md:items-center md:gap-6"
    >
      <div className="flex items-center gap-4 md:contents">
        <PlaceholderAvatar size={88} wideSize={112} ring="accent" />
        <div className="flex min-w-0 flex-1 md:hidden">
          {counts ? (
            <ProfileCounts counts={counts} stacked />
          ) : countsFailed ? null : (
            <CountsSkeleton />
          )}
        </div>
      </div>
      <div className="grid min-w-0 gap-3 md:flex-1 md:gap-2 md:pr-14 lg:pr-0">
        <div className="grid gap-0.5 md:flex md:flex-wrap md:items-baseline md:gap-x-2.5">
          <Heading
            className="text-[22px] leading-7 font-semibold tracking-[-0.02em] break-words md:text-[28px] md:leading-[34px]"
            {...(headingLevel === 1 ? tourAnchor("you-title") : {})}
          >
            {name}
          </Heading>
          {showHandleLine && me.username ? (
            <>
              <p className="text-sm leading-5 text-text-secondary md:hidden">
                {PROFILE_COPY.handleLine(me.username, hidden)}
              </p>
              <p className="hidden items-center gap-1.5 text-sm leading-5 text-text-secondary md:inline-flex">
                @{me.username}
                {hidden ? <HiddenLock /> : null}
              </p>
            </>
          ) : null}
          {me.username === null ? (
            <Link
              href={ACCOUNT_DETAILS_HREF}
              // A 44 px target around the one-line link (RD-B-83).
              className="relative w-fit rounded-sm text-sm leading-5 font-medium text-accent-text after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] hover:underline"
            >
              {PROFILE_COPY.chooseUsername}
            </Link>
          ) : null}
        </div>
        {failed}
        {countsFailed ? null : (
          <div className="hidden md:block">
            {counts ? (
              <ProfileCounts counts={counts} stacked={false} />
            ) : (
              <CountsSkeleton inline />
            )}
          </div>
        )}
        {me.bio ? (
          <p className="text-sm leading-5 whitespace-pre-line">{me.bio}</p>
        ) : null}
        {/* Phone: two equal 44 px buttons. From 768 px: three small pills,
            each with the 44 px hit area of size sm (RD-B-83). */}
        <div className="flex gap-2.5 pt-1 md:hidden">
          <Button asChild variant="secondary" className="flex-1">
            <Link href={PROFILE_PRIVACY_HREF}>
              <SquarePen aria-hidden />
              {SOCIAL_COPY.editProfile}
            </Link>
          </Button>
          <Button asChild variant="secondary" className="flex-1">
            <Link href={FIND_FRIENDS_HREF}>
              <UserPlus aria-hidden />
              {PROFILE_COPY.findFriends}
            </Link>
          </Button>
        </div>
        <div className="hidden gap-2 pt-0.5 md:flex">
          <Button asChild variant="secondary" size="sm">
            <Link href={PROFILE_PRIVACY_HREF}>
              <SquarePen aria-hidden />
              {SOCIAL_COPY.editProfile}
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href={FIND_FRIENDS_HREF}>
              <UserPlus aria-hidden />
              {PROFILE_COPY.findFriends}
            </Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href={PROFILE_PRIVACY_HREF}>
              <ShieldCheck aria-hidden />
              {PROFILE_COPY.privacy}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

/** The counts' loading shape: three blocks that hold their width. */
function CountsSkeleton({ inline = false }: { inline?: boolean }) {
  if (inline) {
    return (
      <div aria-hidden className="flex gap-5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-5 w-20 rounded-md bg-surface-inset" />
        ))}
      </div>
    );
  }
  return (
    <div aria-hidden className="grid flex-1 grid-cols-3 gap-1">
      {[0, 1, 2].map((i) => (
        <span key={i} className="grid justify-items-center gap-1.5">
          <span className="h-6 w-9 rounded-md bg-surface-inset" />
          <span className="h-3 w-16 rounded-md bg-surface-inset" />
        </span>
      ))}
    </div>
  );
}
