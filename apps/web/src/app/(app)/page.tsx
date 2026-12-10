import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LayeredCard } from "@/components/layered/card";
import { TodayHeader } from "@/components/today/today-header";
import { WorkoutCard } from "@/components/today/workout-card";
import { TodayGoals } from "@/components/today/today-goals";
import { TodayRecent } from "@/components/today/today-recent";
import {
  SpotlightSectionSkeleton,
  SpotlightSlot,
  TodaySpotlight,
} from "@/components/today/spotlight";
import {
  CallsFailedLine,
  PlanCheckFailed,
} from "@/components/billing/plan-check-failed";
import { MissedDayPrompt } from "@/components/logging/missed-day-prompt";
import { UnfinishedWorkouts } from "@/components/logging/unfinished-workouts";
import type { DashboardTodayDto } from "@/lib/logging/queries";
import type {
  PlannedProgressionDto,
  SessionProgressionSummaryDto,
} from "@/lib/progression/queries";
import type { SessionGoalRowDto } from "@overload/shared/contracts/goals";
import type { TodayDto } from "@overload/shared/contracts/views";
import { ProgressTag } from "@/components/progression/progress-tag";
import { Recommendation } from "@/components/progression/recommendation";
import { UpgradeNote } from "@/components/billing/upgrade-note";
import { SessionGoalRows } from "@/components/goals/session-goal-rows";
import { dashboardShowsGoals } from "@overload/shared/goals/dashboard";
import { CardioCards, CardioFocal } from "@/components/cardio/cardio-today";
import { requireAccount } from "@/lib/data/account";
import { checkPlan, logViewFailure } from "@/lib/entitlements/plan-check";
import { getTodaySpotlight, getTodayView } from "@/lib/views/today";
import { getThisWeek } from "@/lib/logging/this-week";
import { ThisWeekStrip } from "@/components/logging/this-week-strip";
import { tourAnchor } from "@/lib/tour/steps";
import { WingItToday } from "@/components/logging/wing-it-today";
import { WING_IT_COPY } from "@overload/shared/logging/wing-it";
import { InvitationCard } from "@/components/today/invitation-card";
import { getOverload2Invitation } from "@/lib/tour/invitation";
import { getTourAutoStart } from "@/lib/tour/progress";
import { todayWorkoutInProgress } from "@overload/shared/help/invitation";

export const metadata = { title: "Today · Overload" };

/**
 * Post-session progression summary on the day-complete state (OVE-28; R52).
 * Each lift done today says what to do next time and why (Smarter &
 * Explainable Progression, design Screen 3; spec R24).
 */
function CompleteBlock({
  state,
  summary,
  sessionGoals,
}: {
  state: DashboardTodayDto;
  summary: SessionProgressionSummaryDto | null;
  sessionGoals: SessionGoalRowDto[];
}) {
  return (
    <LayeredCard hero className="md:p-6" {...tourAnchor("today-day")}>
      <p className="text-[22px] leading-7 font-semibold tracking-[-0.02em]">
        ✓ {state.sessionName} complete
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {state.gymName ? `${state.gymName} · ` : ""}
        {state.exercises.length} exercises · {state.setsLogged} working sets
        logged
      </p>
      {summary?.scheduledDeloadWeek ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Deload week — recovery, not a verdict.
        </p>
      ) : summary && summary.exercises.length > 0 ? (
        <ul className="mt-4 space-y-3.5">
          {summary.exercises.map((e) => (
            <li key={e.performedExerciseId} className="text-sm">
              <div className="flex items-start justify-between gap-2">
                <span className="flex items-center gap-2">
                  {e.performedExerciseName}
                  <ProgressTag state={e.tag} />
                </span>
                {e.historyHref ? (
                  <Link href={e.historyHref} className="shrink-0 text-primary">
                    history ›
                  </Link>
                ) : null}
              </div>
              <Recommendation
                recommendation={e.recommendation}
                className="mt-0.5"
              />
              {e.loggedWorkingSets < e.plannedSets ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {e.loggedWorkingSets} of {e.plannedSets} planned sets — counts
                  toward your strength trend, not your progress check. Meant to
                  do fewer? Adjust it under View workout.
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {summary?.locked ? (
        <UpgradeNote
          surface="day-complete"
          message="What to do next time on each lift, and why, is part of Pro."
        />
      ) : null}
      {state.loggedSessionId ? <SessionGoalRows rows={sessionGoals} /> : null}
      <div className="mt-4 flex items-center gap-4 text-sm">
        {state.loggedSessionId ? (
          <Button asChild variant="secondary" size="sm">
            <Link href={`/history/${state.loggedSessionId}`}>View workout</Link>
          </Button>
        ) : null}
        <Link href="/history" className="text-muted-foreground">
          History →
        </Link>
      </div>
    </LayeredCard>
  );
}

function TodayBlock({
  state,
  view,
  wingItHref,
}: {
  state: DashboardTodayDto;
  view: TodayDto;
  /** Overload 2.0 A3: Wing-It as the third quiet action, when it starts here. */
  wingItHref: string | null;
}) {
  if (state.kind === "complete") {
    return (
      <div className="space-y-4">
        <CompleteBlock
          state={state}
          summary={view.sessionSummary}
          sessionGoals={view.sessionGoals}
        />
        <CardioCards entries={state.cardio} />
      </div>
    );
  }

  // Derived tags for the planned list (OVE-28), one per exercise in list order
  // (the Today view, Pitch 21c). Free-weight exercises show their global call
  // now; gym-variable exercises defer until the workout gym is chosen
  // (R14/R15). During a scheduled-deload week reactive tags are suppressed and
  // the 90% load is shown instead (R37).
  const progression: PlannedProgressionDto[] = view.plannedProgression.map(
    (p) => p.progression,
  );

  return (
    <div className="space-y-4">
      <WorkoutCard
        day={state}
        progression={progression}
        wingItHref={wingItHref}
      />
      {/* Cardio sits beneath the lifting workflow; lifting keeps the floor. */}
      <CardioCards entries={state.cardio} />
    </div>
  );
}

export default async function TodayPage() {
  const account = await requireAccount();
  // The one Today composition (Pitch 21c): the greeting, the dashboard, each
  // exercise's call, the summary, and the goals — reconciled before goals are
  // read (Goals R54) — exactly what GET /api/mobile/v1/today returns.
  // This week's strip (OVE-240): the same effective schedule, read alongside.
  // The Spotlight (Overload 2.0 A3) streams in its own Suspense boundary, so
  // the view leaves it out and the page starts its read right after, on the
  // request's one entitlement.
  const now = new Date();
  // Overload 2.0 A5 (spec §6.1): the one-time invitation's eligibility, for
  // the acting account only (computed on read, RD-A5-12).
  // Overload 2.0 A6 (spec §8.2; RD-A6-7, RD-A6-44): the plan is checked
  // first. When it can't be, Today reads every Free part (goals reconciled
  // first, as always) and no Pro part, and says so once in the Spotlight's
  // place instead of failing to the error page.
  const [plan, week, invited] = await Promise.all([
    checkPlan(account, { route: "today", now }),
    getThisWeek(account),
    getOverload2Invitation(account),
  ]);
  const withoutPro = () =>
    getTodayView(account, { now, withoutPro: true, spotlight: false });
  let view: TodayDto;
  // The one line Today shows in the Spotlight's place, if any.
  let line: "plan" | "calls" | null = null;
  if (plan.status === "unknown") {
    view = await withoutPro();
    line = "plan";
  } else {
    try {
      view = await getTodayView(account, {
        now,
        spotlight: false,
        entitlement: plan.entitlement,
      });
    } catch (error) {
      // RD-A6-10: a Pro read failed after the plan resolved. Read Today again
      // without Pro (once); a failure there is a Free read and still reaches
      // the error page.
      logViewFailure("calls", "today", error);
      view = await withoutPro();
      line = "calls";
    }
  }
  // Only for an invited account: the layout's own read, memoized per request.
  // What's New needs no read here: eligibility already read the same
  // memoized getWhatsNewDialog in this request, and an invited account has
  // none pending (spec §5.2), so it is always false on the web's Today.
  const tourDue = invited ? await getTourAutoStart(account) : false;
  // Only with a finished workout: without one there is nothing to feature.
  const spotlight =
    plan.status === "resolved" &&
    line === null &&
    (view.recent ?? []).length > 0
      ? getTodaySpotlight(account, view, plan.entitlement)
      : null;
  const dash = view.dashboard;
  // Today's own block sits under the week strip; another selected day shows
  // its preview there instead. No strip with no active block week.
  const withWeek = (content: ReactNode) =>
    week ? <ThisWeekStrip week={week}>{content}</ThisWeekStrip> : content;
  // Server-rendered text, deterministic per account + local date + situation:
  // it cannot change between renders or between server and browser.
  // Earlier days' workouts still in progress (Pitch 21g OVE-228): under the
  // heading in every dashboard state, so none is ever hidden by today's plan.
  // Pitch 25: the open Wing-It workout shows in its own section, so it is
  // not listed twice among the unfinished ones.
  const openWingIt = view.wingIt?.open?.loggedSessionId ?? null;
  const header = (
    <>
      <TodayHeader today={view.today} greeting={view.greeting} />
      {/* Overload 2.0 A5 INV1: between the greeting and the block card, while
          it is offered (RD-A5-14); hidden over a workout, a tour or What's
          New (spec §7.6). */}
      {invited ? (
        <InvitationCard
          eligible={invited}
          workoutInProgress={todayWorkoutInProgress(view)}
          tourDue={tourDue}
          whatsNewPending={false}
        />
      ) : null}
      <UnfinishedWorkouts
        workouts={(view.unfinishedWorkouts ?? []).filter(
          (w) => w.loggedSessionId !== openWingIt,
        )}
      />
    </>
  );
  // Pitch 25 (RD-3): on every state, beside — never instead of — the plan.
  // Overload 2.0 A3: with a planned workout and nothing Wing-It to show, its
  // start is the workout card's third quiet action instead of a section.
  const w = view.wingIt;
  const wingItQuiet =
    !w?.open && !w?.blockedBy && (w?.finishedToday ?? []).length === 0;
  const wingItHref = wingItQuiet ? "/log/wing-it" : null;
  const wingIt = (placement: "no_plan" | "rest" | "planned") =>
    placement === "planned" && wingItQuiet ? null : (
      <WingItToday wingIt={view.wingIt} placement={placement} />
    );

  // Overload 2.0 A3 (superseding Goals R42/R43): goals and Recent sit under
  // the workout on every state but a missed day; on desktop they form the
  // right column (p3w-dToday-*).
  const showGoals = dashboardShowsGoals(dash.kind);
  // The Spotlight needs a finished workout, so Recent is never empty when it
  // has something to show; without one there is no Progress section at all.
  const hasFinished = (view.recent ?? []).length > 0;
  // No empty landmark when there is nothing to show (A3 review).
  const hasSide =
    (showGoals && view.goals !== null) || hasFinished || line !== null;
  const side = (
    <>
      {/* Overload 2.0 A6: with the plan unknown (or the calls unread) the one
          line stands in the Spotlight's place, and nothing Pro is read. */}
      {line ? (
        <SpotlightSlot>
          {line === "plan" ? <PlanCheckFailed /> : <CallsFailedLine />}
        </SpotlightSlot>
      ) : null}
      {/* Overload 2.0 A3: the Progress Spotlight under the workout (phone)
          and at the top of the right column (desktop, p3w-dToday-*). */}
      {spotlight ? (
        <Suspense fallback={<SpotlightSectionSkeleton />}>
          <TodaySpotlight load={spotlight} />
        </Suspense>
      ) : null}
      {showGoals && view.goals ? <TodayGoals goals={view.goals} /> : null}
      <TodayRecent recent={view.recent ?? []} />
    </>
  );
  // Today's columns: the day on the left, Progress, Goals and Recent on the
  // right at lg+; one column below (DOM order is the phone order).
  const layout = (main: ReactNode) => (
    <div
      data-wide-page
      className="mx-auto w-full max-w-screen-sm space-y-6 lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6 lg:space-y-0 xl:grid-cols-[minmax(0,1fr)_24rem]"
    >
      <section className="space-y-6">{main}</section>
      {hasSide ? (
        <aside
          aria-label="Progress, goals and recent workouts"
          className="space-y-6"
        >
          {side}
        </aside>
      ) : null}
    </div>
  );

  if (dash.kind === "no_plan") {
    return layout(
      <>
        {header}
        <LayeredCard className="md:p-6" {...tourAnchor("today-day")}>
          <p className="text-[17px] font-semibold">No active plan.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {WING_IT_COPY.noPlan}{" "}
            <Link href="/plan" className="underline">
              Plan →
            </Link>
          </p>
        </LayeredCard>
        {wingIt("no_plan")}
      </>,
    );
  }

  if (dash.kind === "rest" && dash.cardio.length > 0) {
    // Cardio-only day: a real training day, no fake workout (Cardio R16).
    return layout(
      <>
        {header}
        {withWeek(
          <div {...tourAnchor("today-day")}>
            <CardioFocal entries={dash.cardio} week={dash.week} />
          </div>,
        )}
        {wingIt("rest")}
      </>,
    );
  }

  if (dash.kind === "rest") {
    return layout(
      <>
        {header}
        {withWeek(
          <LayeredCard className="md:p-6" {...tourAnchor("today-day")}>
            <p className="text-[17px] font-semibold">
              No lifting planned today.
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Rest up.{" "}
              <Link href="/history" className="underline">
                History →
              </Link>
            </p>
          </LayeredCard>,
        )}
        {wingIt("rest")}
      </>,
    );
  }

  if (dash.kind === "missed_day") {
    return layout(
      <>
        {header}
        <div {...tourAnchor("today-day")}>
          <MissedDayPrompt missed={dash.missed} />
        </div>
        {withWeek(
          dash.below ? (
            <div inert className="opacity-50">
              <TodayBlock state={dash.below} view={view} wingItHref={null} />
            </div>
          ) : dash.cardio.length > 0 ? (
            // Cardio never prompts; it waits, dimmed, until the lifting
            // missed day is resolved (Cardio R35, R67).
            <div inert className="opacity-50">
              <CardioCards entries={dash.cardio} />
            </div>
          ) : null,
        )}
        {/* Outside the inert block: Wing-It never waits on the missed day
            (its section shows here, since the dimmed card's actions can't). */}
        <WingItToday wingIt={view.wingIt} placement="planned" />
      </>,
    );
  }

  return layout(
    <>
      {header}
      {withWeek(
        dash.kind === "complete" ? (
          <TodayBlock state={dash} view={view} wingItHref={null} />
        ) : (
          <div {...tourAnchor("today-day")}>
            <TodayBlock state={dash} view={view} wingItHref={wingItHref} />
          </div>
        ),
      )}
      {dash.kind === "complete" ? (
        // The finished day has no workout card, so no quiet action row.
        <WingItToday wingIt={view.wingIt} placement="planned" />
      ) : (
        wingIt("planned")
      )}
    </>,
  );
}
