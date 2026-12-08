import Link from "next/link";
import { MapPin, Play, TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { DashboardTodayDto } from "@overload/shared/contracts/logging";
import type { PlannedProgressionDto } from "@/lib/progression/queries";
import { LayeredCard } from "@/components/layered/card";
import { Ring } from "@/components/layered/ring";
import { Tag } from "@/components/layered/tag";
import { Button } from "@/components/ui/button";
import { SuggestedLoad } from "@/components/progression/suggested-load";
import { UpgradeNote } from "@/components/billing/upgrade-note";
import { ScheduledDeloadBanner } from "@/components/progression/scheduled-deload-banner";
import { TodayScheduleActions } from "@/components/logging/this-week-strip";
import { tourAnchor } from "@/lib/tour/steps";
import {
  setRing,
  workoutGymName,
  workoutMetaLine,
} from "@overload/shared/today/today";
import type { ProgressionTag } from "@overload/shared/progression/types";
import { cn } from "@/lib/utils";

/** The engine's call as a Layered tag (icons from the shared map). */
function CallTag({ tag }: { tag: ProgressionTag | null }) {
  if (tag === "progress")
    return (
      <Tag tone="progress" icon={<TrendingUp aria-hidden strokeWidth={2} />}>
        Progress
      </Tag>
    );
  if (tag === "deload")
    return (
      <Tag tone="deload" icon={<TrendingDown aria-hidden strokeWidth={2} />}>
        Deload
      </Tag>
    );
  if (tag === "stalled")
    return (
      <Tag tone="deload" icon={<Minus aria-hidden strokeWidth={2} />}>
        Hold — trend flat
      </Tag>
    );
  return null;
}

/**
 * Today's workout card (Overload 2.0 A3; design.md §5.2 WorkoutCard,
 * references r3c-today-*, p3t-today-*, p3w-dToday-*): the gym line, the
 * session name, the meta line and the set ring; the exercise list with each
 * lift's call (or its gym weight line); Start or Resume; then the quiet
 * schedule actions directly under it. Every word of a call is the engine's
 * own (`recommendation.action`); a Free account's calls arrive locked and
 * show the one quiet upgrade note. Server-rendered; the actions are the only
 * client island.
 */
export function WorkoutCard({
  day,
  progression,
  wingItHref,
}: {
  day: DashboardTodayDto;
  /** One per exercise, in list order (gated on the server). */
  progression: PlannedProgressionDto[];
  /** Wing-It's start link for the actions row, or null when it lives elsewhere. */
  wingItHref: string | null;
}) {
  const resuming = day.kind === "in_progress";
  const href = resuming
    ? `/log/${day.loggedSessionId}`
    : `/log/start?sessionId=${day.sessionId}&scheduledFor=${day.scheduledFor}`;
  const ring = setRing(day);
  const gym = workoutGymName(day);

  return (
    <LayeredCard
      hero
      // Rows space by their own top margins, so an absent banner or note
      // leaves no gap (A3 review). Phone: title and ring, the list, Start,
      // the actions. Desktop
      // (p3w-dToday-*): ring, title and Start in one row, the list as
      // columns, the actions as outlined pills with their note.
      className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0 [grid-template-areas:'banner_banner'_'title_ring'_'list_list'_'note_note'_'start_start'] md:p-6 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:[grid-template-areas:'banner_banner_banner'_'ring_title_start'_'list_list_list'_'note_note_note'_'actions_actions_actions']"
    >
      {day.scheduledDeloadWeek ? (
        <div className="mb-4 [grid-area:banner]">
          <ScheduledDeloadBanner />
        </div>
      ) : null}
      <div className="min-w-0 space-y-1 [grid-area:title]">
        {gym ? (
          <p className="flex items-center gap-1.5 text-[15px] text-accent-text">
            <MapPin
              aria-hidden
              className="size-4 shrink-0"
              strokeWidth={1.75}
            />
            <span className="truncate">{gym}</span>
          </p>
        ) : null}
        <h2 className="text-[28px] leading-[34px] font-semibold tracking-[-0.02em]">
          {day.sessionName}
        </h2>
        <p className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
          {workoutMetaLine(day)}
        </p>
      </div>
      {ring.planned > 0 ? (
        <div className="self-start [grid-area:ring] lg:self-center">
          <Ring
            value={ring.done / ring.planned}
            label={ring.value}
            sublabel={ring.of}
            ariaLabel={ring.ariaLabel}
          />
        </div>
      ) : null}

      <div className="mt-4 [grid-area:list]">
        <div
          aria-hidden
          className="hidden border-t border-edge py-2 text-[13px] text-text-secondary lg:grid lg:grid-cols-[minmax(0,1.2fr)_6rem_minmax(0,1.6fr)] lg:gap-4"
        >
          <span>Exercise</span>
          <span>Target</span>
          <span>Today&apos;s call</span>
        </div>
        <ul className="divide-y divide-edge border-t border-edge tabular-nums">
          {day.exercises.map((e, i) => {
            const p = progression[i];
            const action = p?.tag ? p.recommendation?.action : null;
            return (
              <li
                key={i}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-2.5 lg:grid-cols-[minmax(0,1.2fr)_6rem_minmax(0,1.6fr)] lg:items-center lg:gap-4 lg:py-3.5"
              >
                <span
                  className={cn(
                    "min-w-0 text-[15px] leading-[21px] font-medium",
                    e.done && "text-text-secondary",
                  )}
                >
                  {e.done ? <span className="sr-only">Done: </span> : null}
                  {e.name}
                </span>
                <span className="text-right text-[13px] text-text-secondary lg:text-left lg:text-[15px] lg:text-foreground">
                  {e.scheme}
                </span>
                <div className="col-span-2 lg:col-span-1">
                  {p ? (
                    p.tag ? (
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <CallTag tag={p.tag} />
                          {action ? (
                            <span className="text-[15px] font-medium">
                              {action}
                            </span>
                          ) : null}
                        </div>
                        {p.recommendation?.evidence ? (
                          <p className="hidden text-[13px] text-text-secondary lg:block">
                            {p.recommendation.evidence}
                          </p>
                        ) : null}
                      </div>
                    ) : p.gymVariable ? (
                      <p className="flex items-center gap-1.5 text-[13px] text-text-secondary">
                        <MapPin
                          aria-hidden
                          className="size-3.5"
                          strokeWidth={2}
                        />
                        Weight set once the gym is chosen
                      </p>
                    ) : p.suggestion ? (
                      <SuggestedLoad suggestion={p.suggestion} />
                    ) : p.recommendation ? (
                      <p className="text-[13px] text-text-secondary">
                        {p.recommendation.action}
                      </p>
                    ) : null
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {progression.some((p) => p.locked) ? (
        <div className="mt-4 [grid-area:note]">
          <UpgradeNote
            surface="today-plan"
            message="Progress, hold, and deload calls, with the weight to try, are part of Pro."
          />
        </div>
      ) : null}

      <div className="mt-4 space-y-2 [grid-area:start] lg:mt-0 lg:self-center">
        <Button
          asChild
          size="xl"
          className="w-full lg:w-auto"
          {...tourAnchor("today-start")}
        >
          <Link href={href}>
            <Play aria-hidden className="fill-current" />
            {resuming ? "Resume workout" : "Start workout"}
          </Link>
        </Button>
        <div className="lg:hidden">
          <TodayScheduleActions wingItHref={wingItHref} />
        </div>
      </div>
      <div className="mt-4 hidden [grid-area:actions] lg:block">
        <TodayScheduleActions wingItHref={wingItHref} pills />
      </div>
    </LayeredCard>
  );
}
