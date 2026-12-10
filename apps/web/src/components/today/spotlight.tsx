import type { ReactNode } from "react";
import Link from "next/link";
import { Sparkles, Trophy } from "lucide-react";
import type { SpotlightDto } from "@overload/shared/contracts/views";
import {
  SPOTLIGHT_COPY,
  spotlightCallLine,
  spotlightFigure,
  spotlightLockedLine,
  spotlightPill,
  spotlightSourceLine,
  type ChangeTone,
} from "@overload/shared/progression/spotlight-display";
import { LayeredCard } from "@/components/layered/card";
import { SectionLabel } from "@/components/layered/section-label";
import { Tag, type TagTone } from "@/components/layered/tag";
import { CallTag } from "@/components/progression/call-tag";
import { SpotlightSparkline } from "./spotlight-sparkline";
import { SpotlightRetry } from "./spotlight-retry";
import { cn } from "@/lib/utils";

/**
 * Overload 2.0 A3 — the Progress Spotlight on the web (design.md §10;
 * preview.spotlight.tsx; spec §14). One featured lift: no dots, swipe or
 * rotation (RD-A3-28). The whole card is one link to the lift's Exercise
 * history, named by the server's one sentence. Every Pro value is absent on
 * Free (the server withheld it); this component only lays out what came.
 */

const PILL_TONE: Record<ChangeTone, TagTone> = {
  up: "progress",
  down: "deload",
  flat: "neutral",
};

export function SpotlightCard({ spotlight }: { spotlight: SpotlightDto }) {
  const s = spotlight;
  const figure = spotlightFigure(s);
  const pill = spotlightPill(s);
  const call = spotlightCallLine(s);
  return (
    <Link
      href={s.historyHref}
      aria-label={s.accessibilityLabel}
      data-spotlight-state={s.state}
      className="block rounded-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <LayeredCard hero className="grid gap-2.5">
        <span className="flex items-start justify-between gap-3">
          <span className="text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase">
            {SPOTLIGHT_COPY.label}
          </span>
          <span className="text-right text-[13px] leading-4 text-text-secondary">
            {spotlightSourceLine(s)}
          </span>
        </span>
        {s.state === "new_best" ? (
          <span>
            <Tag tone="record" icon={<Trophy aria-hidden strokeWidth={2} />}>
              {SPOTLIGHT_COPY.newBest}
            </Tag>
          </span>
        ) : null}
        <span className="block text-xl leading-[26px] font-semibold">
          {s.exerciseName}
        </span>

        {s.state === "insufficient" ? (
          <span className="block text-[15px] leading-[21px] text-text-secondary">
            {SPOTLIGHT_COPY.insufficient}
          </span>
        ) : null}

        {figure ? (
          <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5 lg:flex-col lg:flex-nowrap">
            <span className="grid gap-0.5">
              <span
                data-testid="spotlight-figure"
                className="text-[44px] leading-[48px] font-semibold tracking-[-0.02em] tabular-nums"
              >
                {figure.big}
                {figure.unit ? (
                  <span className="ml-1 text-[15px] font-medium tracking-normal text-text-secondary">
                    {figure.unit}
                  </span>
                ) : null}
              </span>
              <span className="text-[13px] leading-[18px] text-text-secondary">
                {figure.caption}
              </span>
              {figure.previous ? (
                <span className="text-[13px] leading-[18px] text-text-secondary">
                  {figure.previous}
                </span>
              ) : null}
            </span>
            {pill ? (
              <Tag
                tone={PILL_TONE[pill.tone]}
                className="mt-2.5 tabular-nums lg:mt-0.5"
              >
                <span data-testid="spotlight-pill">{pill.text}</span>
              </Tag>
            ) : null}
          </span>
        ) : null}

        {s.sparkline && s.sparkline.length >= 2 ? (
          <SpotlightSparkline points={s.sparkline} />
        ) : null}

        {call ? (
          <span className="grid gap-1.5" data-testid="spotlight-call">
            <span className="flex flex-wrap items-center gap-2">
              <CallTag tag={call.tag} />
              <span className="text-base leading-[22px] font-semibold">
                {call.action}
              </span>
            </span>
            {call.reason ? (
              <span className="text-sm text-text-secondary">{call.reason}</span>
            ) : null}
          </span>
        ) : null}

        {s.locked ? (
          <span
            data-testid="spotlight-locked"
            className="flex items-start gap-2 rounded-xl bg-surface-raised px-3 py-2.5 text-sm text-text-secondary ring-1 ring-edge ring-inset"
          >
            <Sparkles
              aria-hidden
              strokeWidth={2}
              className="mt-0.5 size-4 shrink-0 text-accent-text"
            />
            {spotlightLockedLine(s)}
          </span>
        ) : null}

        <span className="mt-0.5 flex min-h-[34px] items-center justify-end border-t border-edge pt-2.5 text-[15px] font-medium text-accent-text">
          {SPOTLIGHT_COPY.footer} ›
        </span>
      </LayeredCard>
    </Link>
  );
}

/** A skeleton in the card's shape (static: nothing moves under Reduce Motion). */
export function SpotlightSkeleton() {
  const bar = (className: string) => (
    <span className={cn("block rounded-md bg-surface-inset", className)} />
  );
  return (
    <LayeredCard
      role="status"
      aria-label={SPOTLIGHT_COPY.loading}
      className="grid gap-3"
    >
      <span className="flex justify-between">
        {bar("h-3 w-32")}
        {bar("h-3 w-24")}
      </span>
      {bar("h-[22px] w-48")}
      <span className="flex items-start justify-between">
        <span className="grid gap-1.5">
          {bar("h-11 w-28 rounded-[10px]")}
          {bar("h-3 w-20")}
        </span>
        {bar("h-6 w-32 rounded-full")}
      </span>
      {bar("h-[84px] w-full rounded-xl")}
      {bar("h-4 w-56")}
      {bar("h-3 w-[90%]")}
    </LayeredCard>
  );
}

/** The failed read (RD-A3-36): one line and a 44 px Retry; never an empty card. */
export function SpotlightFailed() {
  return (
    <LayeredCard
      role="alert"
      className="flex min-h-14 items-center gap-3 py-1.5 pr-2 pl-4"
    >
      <span className="flex-1 text-[15px] leading-[21px]">
        {SPOTLIGHT_COPY.failed}
      </span>
      <SpotlightRetry />
    </LayeredCard>
  );
}

/**
 * Today's Progress section: the label (with "All exercises", phone and
 * tablet; the desktop column shows the card alone, p3w-dToday-*) and the
 * card. Nothing at all with no finished workout (null); the failed line when
 * the read failed (undefined).
 */
export function SpotlightSection({
  spotlight,
}: {
  spotlight: SpotlightDto | null | undefined;
}) {
  if (spotlight === null) return null;
  return (
    <SpotlightSlot>
      {spotlight ? (
        <SpotlightCard spotlight={spotlight} />
      ) : (
        <SpotlightFailed />
      )}
    </SpotlightSlot>
  );
}

/**
 * The Progress section's frame: the label (phone and tablet) over what
 * stands in the Spotlight's place. Overload 2.0 A6 (RD-A6-39) puts the
 * plan-check line, or the calls-failed line, in it when Today could not read
 * its Pro part, so the page shows one line where the Spotlight would be.
 */
export function SpotlightSlot({ children }: { children: ReactNode }) {
  return (
    <section aria-label={SPOTLIGHT_COPY.section} className="space-y-3">
      <div className="lg:hidden">
        <SectionLabel
          action={{
            label: `${SPOTLIGHT_COPY.allExercises} ›`,
            // A4: every logged lift lives in History → Exercises.
            // The web route (the API path happens to match; it is not this).
            href: "/history/exercises",
          }}
        >
          {SPOTLIGHT_COPY.section}
        </SectionLabel>
      </div>
      {children}
    </section>
  );
}

/** The streamed section: awaits the Spotlight read inside the page's Suspense. */
export async function TodaySpotlight({
  load,
}: {
  load: Promise<SpotlightDto | null | undefined>;
}) {
  return <SpotlightSection spotlight={await load} />;
}

/** The Suspense fallback: the section's shape while the read streams in. */
export function SpotlightSectionSkeleton() {
  return (
    <div className="space-y-3">
      <div className="lg:hidden">
        <SectionLabel>{SPOTLIGHT_COPY.section}</SectionLabel>
      </div>
      <SpotlightSkeleton />
    </div>
  );
}
