import { Suspense } from "react";
import Link from "next/link";
import { requireAccount } from "@/lib/data/account";
import { getMySocial } from "@/lib/social/profiles";
import { listFriends } from "@/lib/social/friends";
import { getSocialCounts, listInvitations } from "@/lib/social/invitations";
import { getProfileSummary } from "@/lib/profile/summary";
import { listMesocyclesForHome } from "@/lib/plan/queries";
import { todayIso } from "@overload/shared/plan/calendar";
import { orderBlocks } from "@overload/shared/profile/blocks";
import { PROFILE_COPY } from "@overload/shared/profile/copy";
import { YOU_COPY } from "@overload/shared/social/you";
import { SectionLabel } from "@/components/layered/section-label";
import { Button } from "@/components/ui/button";
import { AchievementsSection } from "@/components/profile/achievements";
import { BlocksList } from "@/components/profile/blocks-list";
import { HighlightTiles } from "@/components/profile/highlight-tile";
import {
  InboxRows,
  pendingIncoming,
  type InboxData,
} from "@/components/profile/inbox-rows";
import { SideCards } from "@/components/profile/side-cards";
import { OwnerNote } from "@/components/profile/notes";
import {
  ProfileHeader,
  ProfileTopBar,
} from "@/components/profile/profile-header";
import { ProfileTabs } from "@/components/profile/profile-tabs";
import { ReadFailedLine } from "@/components/profile/read-failed-line";
import { WorkoutsSkeleton } from "@/components/profile/workout-grid";
import { settle } from "./reads";
import { YouWorkouts } from "./workouts-section";

export const metadata = { title: "You · Overload" };

/**
 * You (Overload 2.0 B, spec §10.1; design §6.1–§6.5, §6.11, §8, §9;
 * `p3s-me-*`, `p3s-meWorkouts-*`, `p3w-mwYou-*`, `p3w-dProfile-*`): your
 * profile, owner-only. Every value is read on the server, for this account
 * only, through the scoped reads: your own fields (`getMySocial`), the
 * profile summary (counts, achievements, Highlights and finished workouts
 * per block; RD-B-43, no Pro value), the plan library, the History months,
 * and the shipped friends, invitations and badge counts. Nothing about any
 * other account appears except your own friend count and the names of the
 * people who sent you requests and invitations, as Friends and Shared
 * already show them.
 *
 * Each read fails on its own (RD-B-32): its part shows a line with Retry,
 * and a failed summary never shows zeros, with one Retry for it (RD-B-82).
 * Every tab's panel is rendered here and stays mounted, so choosing a tab
 * fetches nothing (RD-B-69, RD-B-80); the Workouts panel streams in its own
 * `<Suspense>`, so its History months never hold up the page (RD-B-79).
 */
export default async function YouPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string | string[];
    through?: string | string[];
  }>;
}) {
  const account = await requireAccount();
  const sp = await searchParams;
  const today = todayIso(account.timeZone);
  const [me, summary, home, friends, invitations, counts] = await Promise.all([
    settle("social", getMySocial(account)),
    settle("summary", getProfileSummary(account)),
    settle("library", listMesocyclesForHome(account)),
    settle("friends", listFriends(account)),
    settle("invitations", listInvitations(account)),
    settle("counts", getSocialCounts(account)),
  ]);

  if (!me.ok) {
    return (
      <section
        data-wide-page
        className="mx-auto grid w-full max-w-[720px] gap-4"
      >
        <div className="relative grid gap-4">
          <ProfileTopBar me={null} />
          <h1 className="sr-only">{YOU_COPY.title}</h1>
        </div>
        <ReadFailedLine
          message={PROFILE_COPY.profileFailed}
          testId="profile-failed"
        />
      </section>
    );
  }

  const profile = me.value;
  const summaryValue = summary.ok ? summary.value : null;
  const inbox: InboxData = {
    requests: friends.ok ? friends.value.incoming : null,
    pending: invitations.ok
      ? pendingIncoming(invitations.value.incoming)
      : null,
    counts: counts.ok ? counts.value : null,
  };
  const blocks = home.ok
    ? orderBlocks({
        today,
        active: home.value.active,
        drafts: home.value.drafts,
        archived: home.value.previous,
      })
    : null;
  const blockWorkouts = summaryValue?.blockWorkouts ?? null;

  const blocksContent =
    blocks === null ? (
      <ReadFailedLine
        message={PROFILE_COPY.blocksFailed}
        testId="blocks-failed"
      />
    ) : (
      <BlocksList
        blocks={blocks}
        todayIso={today}
        blockWorkouts={blockWorkouts}
      />
    );

  const highlights = (
    <>
      {summaryValue === null ? (
        // The summary's one Retry is the header's (RD-B-82); here, the line.
        <p
          role="status"
          data-testid="highlights-failed"
          className="flex min-h-11 items-center text-sm leading-5 text-text-secondary"
        >
          {PROFILE_COPY.highlightsFailed}
        </p>
      ) : summaryValue.highlights.length === 0 ? (
        <div className="grid justify-items-center gap-3.5 px-2 py-7 text-center">
          <p className="text-sm leading-5 text-text-secondary">
            {PROFILE_COPY.highlightsEmpty}
          </p>
          <Button asChild size="sm">
            <Link href="/">{PROFILE_COPY.goToToday}</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-2">
          <HighlightTiles items={summaryValue.highlights} todayIso={today} />
          <Link
            href="/history/exercises"
            className="inline-flex min-h-11 items-center justify-self-end rounded-md px-1 text-[13.5px] font-semibold text-accent-text hover:underline"
          >
            {PROFILE_COPY.allExercises} ›
          </Link>
        </div>
      )}
      {/* Desktop: the tiles, then BLOCKS, then Achievements (RD-B-24). */}
      {blocks && blocks.length > 0 ? (
        <div className="hidden gap-2 lg:grid" data-testid="highlights-blocks">
          <SectionLabel>{PROFILE_COPY.blocksSection}</SectionLabel>
          {blocksContent}
        </div>
      ) : null}
      {summaryValue ? (
        <AchievementsSection
          achievements={summaryValue.achievements}
          todayIso={today}
        />
      ) : null}
    </>
  );

  const workouts = (
    <Suspense fallback={<WorkoutsSkeleton />}>
      <YouWorkouts
        account={account}
        through={sp.through}
        todayIso={today}
        finishedWorkouts={summaryValue?.counts.workouts ?? null}
      />
    </Suspense>
  );

  return (
    <section
      data-wide-page
      className="mx-auto grid w-full gap-4 md:max-w-[720px] md:gap-5 lg:max-w-[1200px] lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:gap-x-6"
    >
      <div className="relative grid gap-4 md:gap-5 lg:col-start-1 lg:row-start-1">
        <ProfileTopBar me={profile} />
        <ProfileHeader
          me={profile}
          counts={summaryValue?.counts ?? null}
          countsFailed={summaryValue === null}
        />
        <InboxRows data={inbox} className="md:hidden" />
      </div>
      <div className="hidden gap-3.5 md:grid lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
        <SideCards data={inbox} />
        <OwnerNote className="hidden lg:flex" />
      </div>
      <div className="grid content-start gap-5 lg:col-start-1 lg:row-start-2">
        <ProfileTabs
          panels={{
            highlights,
            blocks: blocksContent,
            workouts,
          }}
        />
        <OwnerNote className="lg:hidden" />
      </div>
    </section>
  );
}
