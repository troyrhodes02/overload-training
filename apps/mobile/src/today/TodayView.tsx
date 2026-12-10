import { Fragment, use, useCallback, useRef, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import type {
  DashboardDto,
  DashboardTodayDto,
  MissedDayInfo,
} from "@overload/shared/contracts/logging";
import type { CardioOccurrenceDto } from "@overload/shared/contracts/cardio";
import {
  cardioHref,
  cardioLabel,
  cardioTarget,
  plannedComparison,
} from "../cardio/cardio-model";
import type { TodayDto } from "@overload/shared/contracts/views";
import {
  TRAINING_KEYS,
  useInsightReadState,
  useRefetchWhenFocused,
  useRefetchWhenInvalidatedWhileFocused,
  useResolveMissedDay,
  useToday,
  useTodayInsights,
} from "../api/training";
import { ApiError } from "../api/errors";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { Eyebrow, SectionHeader } from "../ui/ScreenHeader";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Chip, Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { TabScreen } from "../ui/TabScreen";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { loggedWorkoutHref, summaryHref } from "../workout/routes";
import { HelpButton } from "../help/HelpButton";
import { DeloadWeekBanner } from "../insights/DeloadWeekBanner";
import { longDateLabel, weekdayLabel } from "./date";
import { useStartOrResume, type StartState } from "./useStartWorkout";
import { TourAnchor } from "../tour/anchors";
import type { ThisWeekDto } from "@overload/shared/contracts/schedule";
import { SCHEDULE_KEYS, useThisWeek } from "../api/schedule";
import {
  ChangeFailure,
  DayPreview,
  SwapSheet,
  todayQuietActions,
  WeekStrip,
  useWeekChanges,
} from "./WeekSchedule";
import { UnfinishedWorkouts } from "./UnfinishedWorkouts";
import { QuietActions, QuietActionsContext } from "./quiet-actions";
import { TodayHeader } from "./TodayHeader";
import { InvitationCard } from "./InvitationCard";
import { todayWorkoutInProgress } from "@overload/shared/help/invitation";
import { TodayGoals, TodayRecent } from "./TodaySections";
import { TodayProgress } from "./Spotlight";
import { Ring } from "../ui/Ring";
import {
  setRing,
  workoutGymName,
  workoutMetaLine,
} from "@overload/shared/today/today";
import { WingItSection, type WingItPlacement } from "./WingItSection";
import { WING_IT_COPY, WING_IT_NAME } from "@overload/shared/logging/wing-it";
import { useStartWingItWorkout } from "./useStartWingIt";
import { plannedCalls, TODAY_PRO_NOTE, todayCallsState } from "./today-calls";
import { CallsFailedLine } from "../insights/CallsFailedLine";
import { ProNote } from "../insights/ProNote";
import { PLAN_CHECK_COPY } from "@overload/shared/entitlements/copy";
import { ProgressChip } from "../insights/ProgressChip";
import { chipFor, type InsightReadState } from "../workout/insight-model";
import { suggestedLoadLabel } from "@overload/shared/progression/suggested-load";
import type { PlannedProgressionDto } from "@overload/shared/contracts/progression";

/**
 * T1 Today (Pitch 21e design §6, §15; Checkpoint A RD-23, RD-24): the
 * server's dashboard, rendered. Every state comes from the dashboard's
 * `kind`; nothing about the schedule is derived here. A missed day is settled
 * here with the web's three choices, through the server's own resolver. No
 * progression calls, goals, or Pro note (21g/21i).
 */
export function TodayView() {
  const today = useToday();
  // Today's planned-list calls (Pitch 21g OVE-230): a separate gated read,
  // so Today opens on the core read as fast as before.
  const todayInsights = useTodayInsights();
  const insightRead = useInsightReadState(
    todayInsights,
    TRAINING_KEYS.todayInsights,
  );
  // A6 RD-A6-76: a write made on Today (a missed day settled, a workout moved
  // or skipped in the week strip) marks the calls stale while Today stays in
  // view; re-read them then, so the Spotlight never waits on a skeleton.
  useRefetchWhenInvalidatedWhileFocused(TRAINING_KEYS.todayInsights);
  useRefetchWhenFocused(TRAINING_KEYS.today);
  // This week's strip (OVE-241): its own read, so Today never waits on it.
  const thisWeek = useThisWeek();
  useRefetchWhenFocused(SCHEDULE_KEYS.thisWeek);
  const starter = useStartOrResume();
  const clearNoGym = starter.clearNoGym;
  useFocusEffect(useCallback(() => clearNoGym(), [clearNoGym]));
  // Pitch 25: the Wing-It start, beside (never instead of) the day's workout.
  const wingItStarter = useStartWingItWorkout();
  const clearWingItNoGym = wingItStarter.clearNoGym;
  useFocusEffect(useCallback(() => clearWingItNoGym(), [clearWingItNoGym]));
  // What a resolution did, for the day it was made on (RD-23).
  const [resolved, setResolved] = useState<{
    note: string;
    on: string;
  } | null>(null);

  const body = (() => {
    if (today.data) {
      return (
        <TodayContent
          calls={plannedCalls(
            today.data.dashboard,
            insightRead,
            todayInsights.data,
          )}
          callsFailed={
            todayCallsState({
              ...insightRead,
              retryingAfterFailure:
                todayInsights.isFetching &&
                todayInsights.errorUpdatedAt > todayInsights.dataUpdatedAt,
            }) === "failed"
              ? {
                  retrying: todayInsights.isFetching,
                  onRetry: () => void todayInsights.refetch(),
                }
              : null
          }
          view={today.data}
          read={insightRead}
          full={todayInsights}
          week={thisWeek.data?.week ?? null}
          onReloadWeek={() => {
            void thisWeek.refetch();
            void today.refetch();
          }}
          stale={today.isError}
          starter={starter}
          wingItStarter={wingItStarter}
          resolvedNote={
            resolved?.on === today.data.today ? resolved.note : null
          }
          onResolved={(note) => setResolved({ note, on: today.data!.today })}
        />
      );
    }
    if (today.isError) {
      return (
        <LoadErrorState
          error={today.error}
          subject="Today"
          request="GET /today"
          onRetry={() => void today.refetch()}
          retrying={today.isFetching}
        />
      );
    }
    return <SkeletonCard />;
  })();

  const view = today.data;
  return (
    <TabScreen
      title="Today"
      // Overload 2.0 A3: the mark and date row, then the greeting.
      header={<TodayHeader greeting={view?.greeting} today={view?.today} />}
      // The calls and the Spotlight too (A6 RD-A6-77): a pull re-reads every
      // read Today shows.
      onRefresh={() =>
        Promise.all([
          today.refetch(),
          thisWeek.refetch(),
          todayInsights.refetch(),
        ])
      }
    >
      {body}
    </TabScreen>
  );
}

type Starter = ReturnType<typeof useStartOrResume>;
type WingItStarter = ReturnType<typeof useStartWingItWorkout>;

/** Which helper the Wing-It section shows for the day's state (Pitch 25). */
function wingItPlacement(dashboard: DashboardDto): WingItPlacement {
  if (dashboard.kind === "no_plan") return "no_plan";
  if (dashboard.kind === "rest") return "rest";
  return "planned";
}

/** Today's calls read failed or is paused: the line's Retry (RD-A6-13). */
type CallsFailed = { retrying: boolean; onRetry: () => void } | null;

function TodayContent({
  calls,
  callsFailed,
  view,
  read,
  full,
  week,
  onReloadWeek,
  stale,
  starter,
  wingItStarter,
  resolvedNote,
  onResolved,
}: {
  calls: PlannedProgressionDto[] | null;
  callsFailed: CallsFailed;
  wingItStarter: WingItStarter;
  view: TodayDto;
  /** The full read's state, shared by the calls and the Spotlight (A6). */
  read: InsightReadState;
  /** The full `GET /today` (the gated read): the Spotlight comes from it. */
  full: {
    data: TodayDto | undefined;
    refetch: () => unknown;
  };
  /** This block week (OVE-241), or null with none (no strip then). */
  week: ThisWeekDto | null;
  onReloadWeek: () => void;
  stale: boolean;
  starter: Starter;
  resolvedNote: string | null;
  onResolved: (note: string) => void;
}) {
  const { spacing } = useTheme();
  // The note belongs to the moment just after a resolution: once Today
  // shows another missed day it would describe the wrong one.
  const showNote = resolvedNote && view.dashboard.kind !== "missed_day";
  // Every start from Today (the day's workout, or a missed day logged late)
  // first asks about an earlier unfinished workout (Pitch 21g OVE-228).
  // Pitch 25: the open Wing-It workout shows in its own section, so it is
  // not listed twice; with saved sets it is still named first by the
  // planned start's warning (RD-21: warn, never forbid).
  const openWingIt = view.wingIt?.open ?? null;
  const listed = (view.unfinishedWorkouts ?? []).filter(
    (w) => w.loggedSessionId !== openWingIt?.loggedSessionId,
  );
  const unfinished =
    openWingIt && openWingIt.setsLogged > 0
      ? [
          {
            loggedSessionId: openWingIt.loggedSessionId,
            kind: "wing_it" as const,
            sessionName: WING_IT_NAME,
            scheduledFor: openWingIt.startedOn,
            gymName: openWingIt.gymName,
            setsLogged: openWingIt.setsLogged,
          },
          ...listed,
        ]
      : listed;
  const checked: Starter = {
    ...starter,
    run: (day) => starter.run(day, unfinished, view.today),
  };
  // Overload 2.0 A3: with a workout to start and nothing Wing-It to show,
  // Wing-It's start is the workout card's third quiet action instead of a
  // section (the web's rule).
  const w = view.wingIt;
  const planned = wingItPlacement(view.dashboard) === "planned";
  const wingItQuiet =
    planned &&
    view.dashboard.kind !== "missed_day" &&
    view.dashboard.kind !== "complete" &&
    !w?.open &&
    !w?.blockedBy &&
    (w?.finishedToday ?? []).length === 0 &&
    // A start that needs a gym or failed shows the section, with its words.
    (wingItStarter.state.kind === "idle" ||
      wingItStarter.state.kind === "busy");
  const quiet = {
    week: [],
    wingIt: wingItQuiet
      ? {
          key: "wingIt" as const,
          label: "Wing-It",
          spoken: WING_IT_COPY.start,
          hint: "Starts a workout with no plan",
          disabled: stale || wingItStarter.state.kind === "busy",
          onPress: () => void wingItStarter.run(view.wingIt),
        }
      : null,
  };
  return (
    <View style={{ gap: spacing.xl }}>
      {stale ? (
        <Banner
          tone="info"
          message="Can't reach Overload. Showing what was last loaded."
        />
      ) : null}
      {showNote ? <Banner tone="info" message={resolvedNote} /> : null}
      {/* Overload 2.0 A5 INV1: between the greeting and the block card while
          it is offered (RD-A5-14); hidden over a workout, a tour or What's
          New (spec §7.6). */}
      <InvitationCard workoutInProgress={todayWorkoutInProgress(view)} />
      {/* Earlier days' workouts still in progress (Pitch 21g OVE-228). */}
      <UnfinishedWorkouts workouts={listed} />
      {(() => {
        // The tour's "today's plan" (Pitch 21k): the day's block itself.
        const dashboard = (
          <TourAnchor name="today-day">
            <DashboardBlock
              dashboard={view.dashboard}
              stale={stale}
              starter={checked}
              onResolved={onResolved}
              calls={calls}
              callsFailed={callsFailed}
            />
          </TourAnchor>
        );
        // The week strip only for the account's current day: a week read
        // from before midnight would describe another day.
        return (
          <QuietActionsContext value={quiet}>
            {week && week.today === view.today ? (
              <WeekSection
                week={week}
                starter={checked}
                onReload={onReloadWeek}
              >
                {dashboard}
              </WeekSection>
            ) : (
              dashboard
            )}
          </QuietActionsContext>
        );
      })()}
      {/* Pitch 25: on every state, outside the dimmed missed-day block. */}
      {wingItQuiet ? null : (
        <WingItSection
          wingIt={view.wingIt}
          placement={wingItPlacement(view.dashboard)}
          state={wingItStarter.state}
          stale={stale}
          onStart={() => void wingItStarter.run(view.wingIt)}
        />
      )}
      {/* Overload 2.0 A3 Spotlight: under the workout, above Goals, from the
          full read (the web's right column; design.md §10.1). */}
      <TodayProgress view={view} read={read} full={full} />
      {/* Overload 2.0 A3: Goals (not while a missed day waits) and Recent. */}
      {view.dashboard.kind === "missed_day" ? null : <TodayGoals />}
      <TodayRecent recent={view.recent} />
    </View>
  );
}

function DashboardBlock({
  dashboard,
  stale,
  starter,
  onResolved,
  calls,
  callsFailed,
}: {
  dashboard: DashboardDto;
  stale: boolean;
  starter: Starter;
  onResolved: (note: string) => void;
  calls: PlannedProgressionDto[] | null;
  callsFailed: CallsFailed;
}) {
  const { colors, spacing } = useTheme();
  switch (dashboard.kind) {
    case "no_plan":
      return (
        <StateView
          icon="list.bullet.rectangle"
          title="No active plan."
          message="Build a block in Plan, or add one a friend shares. Activate it, and its workouts show up here."
          action={{
            label: "Go to Plan",
            onPress: () => router.navigate("/plan"),
          }}
        />
      );
    case "rest":
      // A cardio-only day: the cardio is the day's training, so it is the
      // focal block with the primary action (Pitch 21f; the web's layout).
      if (dashboard.cardio.length > 0) {
        return <CardioDay entries={dashboard.cardio} week={dashboard.week} />;
      }
      return (
        <Surface style={{ gap: spacing.md }}>
          <Eyebrow>{`Week ${dashboard.week}`}</Eyebrow>
          <View style={{ flexDirection: "row", gap: spacing.md }}>
            <Symbol name="moon.zzz" size={24} color={colors.mutedForeground} />
            <View style={{ flex: 1, gap: spacing.xxs }}>
              <Text size="lg" weight="semibold" accessibilityRole="header">
                Rest day
              </Text>
              <Text size="sm" tone="muted">
                No lifting planned today.
              </Text>
            </View>
          </View>
        </Surface>
      );
    case "missed_day":
      return (
        <View style={{ gap: spacing.xl }}>
          <MissedDayCard
            missed={dashboard.missed}
            stale={stale}
            starter={starter}
            onResolved={onResolved}
          />
          {dashboard.below ? (
            // Dimmed and inert until the missed day is settled, as on the
            // web (RD-5).
            <View
              pointerEvents="none"
              style={{ opacity: 0.55 }}
              accessibilityState={{ disabled: true }}
            >
              <WorkoutCard
                day={dashboard.below}
                waitingOn={missedDayLabel(dashboard.missed)}
              />
            </View>
          ) : null}
          <CardioSection entries={dashboard.cardio} />
        </View>
      );
    default:
      return (
        <View style={{ gap: spacing.xl }}>
          {/* Planned recovery across the split (Pitch 21g RD-11): the server's
              flag for the day, every plan, until the day is done. */}
          {dashboard.scheduledDeloadWeek && dashboard.kind !== "complete" ? (
            <DeloadWeekBanner help="page" />
          ) : null}
          <WorkoutCard day={dashboard} calls={calls} callsFailed={callsFailed}>
            <DayActions day={dashboard} stale={stale} starter={starter} />
          </WorkoutCard>
          <CardioSection entries={dashboard.cardio} />
        </View>
      );
  }
}

function DayActions({
  day,
  stale,
  starter,
}: {
  day: DashboardTodayDto;
  stale: boolean;
  starter: Starter;
}) {
  const { spacing } = useTheme();
  if (day.kind === "complete") {
    return day.loggedSessionId ? (
      <View style={{ gap: spacing.xs }}>
        <Button
          label="View workout"
          variant="secondary"
          onPress={() => router.push(loggedWorkoutHref(day.loggedSessionId!))}
        />
        {/* The finished day's summary (Pitch 21g): a read, never a finish. */}
        <Button
          label="View summary"
          variant="text"
          onPress={() => router.push(summaryHref(day.loggedSessionId!))}
        />
      </View>
    ) : null;
  }
  return (
    <View style={{ gap: spacing.md }}>
      <StartNote state={starter.state} />
      <TourAnchor name="today-start">
        <Button
          label={
            day.kind === "in_progress" ? "Resume workout" : "Start workout"
          }
          loading={starter.state.kind === "busy"}
          // A start needs the server; Resume only opens what it already has.
          disabled={stale && day.kind === "pending"}
          onPress={() => void starter.run(day)}
        />
      </TourAnchor>
      {/* Overload 2.0 A3: Swap day · Skip workout · Wing-It, under Start. */}
      <QuietActions />
    </View>
  );
}

function StartNote({ state }: { state: StartState }) {
  const { spacing } = useTheme();
  if (state.kind === "no_gym") {
    return (
      <View style={{ gap: spacing.sm }}>
        <Banner tone="info" message="Add the gym you train at to start." />
        {/* Pitch 21h: gyms are added on the phone now (G3). */}
        <Button
          label="Add a gym"
          variant="secondary"
          onPress={() => router.push("/gym-new?from=today")}
        />
      </View>
    );
  }
  if (state.kind === "error") return <Banner message={state.message} />;
  return null;
}

/** The size of a day: "2 exercises", or "1 of 2 exercises logged". */
export function dayMeta(day: DashboardTodayDto): string {
  const total = day.exercises.length;
  const noun = total === 1 ? "exercise" : "exercises";
  if (day.kind === "pending") return `${total} ${noun}`;
  const done = day.exercises.filter((e) => e.done).length;
  return `${done} of ${total} ${noun} logged`;
}

/**
 * The day's workout (Overload 2.0 A3; design.md §5.2 WorkoutCard,
 * r3c-today-*, p3t-today-*): the gym line, the session name in `title1`, the
 * meta line and the set ring; the planned list with each lift's call (the
 * engine's own words) or its gym-weight line; then the card's action and the
 * quiet schedule actions (`children`). `waitingOn` shows it held behind a
 * missed day, with no action.
 */
/** The tour's Calls step target (Overload 2.0 A5): the first call line. */
function CallAnchor({
  on,
  children,
}: {
  on: boolean;
  children: React.ReactNode;
}) {
  if (!on) return <>{children}</>;
  return (
    <TourAnchor name="today-call" style={{ alignSelf: "flex-start" }}>
      {children}
    </TourAnchor>
  );
}

export function WorkoutCard({
  day,
  waitingOn,
  calls = null,
  callsFailed = null,
  children,
}: {
  day: DashboardTodayDto;
  waitingOn?: string;
  /** Each planned exercise's gated call, in list order (OVE-230), or null. */
  calls?: PlannedProgressionDto[] | null;
  /**
   * Overload 2.0 A6 (RD-A6-13): the calls read failed or is paused. The
   * card says so in the Pro note's place, for a day still to train.
   */
  callsFailed?: CallsFailed;
  children?: React.ReactNode;
}) {
  const { colors, spacing } = useTheme();
  const ring = setRing(day);
  const gym = workoutGymName(day);
  // Overload 2.0 A5: the tour's Calls step points at the first call shown.
  const firstCall = (calls ?? []).findIndex(
    (c) => c.locked === null && chipFor(c.tag) !== null,
  );
  return (
    <Surface style={{ gap: spacing.lg }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          gap: spacing.md,
        }}
      >
        <View style={{ flex: 1, gap: spacing.xxs }}>
          {gym ? (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <Symbol name="mappin" size={14} color={colors.accentText} />
              <Text
                variant="body"
                numberOfLines={1}
                style={{ color: colors.accentText, flexShrink: 1 }}
              >
                {gym}
              </Text>
            </View>
          ) : null}
          <Text variant="title1" accessibilityRole="header">
            {day.sessionName}
          </Text>
          <Text variant="caption" tone="muted">
            {waitingOn
              ? `${dayMeta(day)} · opens once ${waitingOn} is settled`
              : day.kind === "complete"
                ? dayMeta(day)
                : workoutMetaLine(day)}
          </Text>
        </View>
        {waitingOn ? (
          <Chip label="Waiting" />
        ) : day.kind === "complete" ? (
          <Chip label="Done" tone="progress" />
        ) : ring.planned > 0 ? (
          <Ring
            value={ring.done / ring.planned}
            label={ring.value}
            sublabel={ring.of}
            accessibilityLabel={ring.ariaLabel}
          />
        ) : null}
      </View>
      {waitingOn ? null : (
        <View>
          {day.exercises.map((e, i) => {
            const call = calls?.[i] ?? null;
            const open = call && call.locked === null ? call : null;
            const chip = open ? chipFor(open.tag) : null;
            const load = open ? suggestedLoadLabel(open.suggestion) : null;
            const action =
              open?.tag && open.recommendation
                ? open.recommendation.action
                : null;
            // The second line: the call (tag and action), a machine's wait
            // for the gym, the load to use, or a hold's plain words.
            const detail = open?.gymVariable
              ? "Weight set once the gym is chosen"
              : chip
                ? null
                : (load ?? open?.recommendation?.action ?? null);
            return (
              <View
                key={`${e.exerciseId}-${i}`}
                accessible
                accessibilityLabel={[
                  `${e.name}, ${e.scheme}${e.done ? ", logged" : ""}`,
                  chip?.label,
                  action,
                  detail,
                ]
                  .filter(Boolean)
                  .join(". ")}
                style={{
                  borderTopWidth: 1,
                  borderTopColor: colors.edge,
                  paddingVertical: spacing.sm,
                  gap: 6,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "baseline",
                    gap: spacing.sm,
                  }}
                >
                  {e.done ? (
                    <Symbol
                      name="checkmark"
                      size={13}
                      color={colors.accentText}
                      weight="semibold"
                    />
                  ) : null}
                  <Text
                    variant="bodyStrong"
                    tone={e.done ? "muted" : "default"}
                    style={{ flex: 1 }}
                  >
                    {e.name}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {e.scheme}
                  </Text>
                </View>
                {chip ? (
                  <CallAnchor on={i === firstCall}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: spacing.sm,
                      }}
                    >
                      <ProgressChip chip={chip} />
                      {action ? (
                        <Text variant="bodyStrong" style={{ flexShrink: 1 }}>
                          {action}
                        </Text>
                      ) : null}
                    </View>
                  </CallAnchor>
                ) : detail ? (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    {open?.gymVariable ? (
                      <Symbol
                        name="mappin"
                        size={12}
                        color={colors.textSecondary}
                      />
                    ) : null}
                    <Text variant="caption" tone="muted">
                      {detail}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
      {!waitingOn &&
      callsFailed &&
      (day.kind === "pending" || day.kind === "in_progress") &&
      day.exercises.length > 0 ? (
        <CallsFailedLine
          testID="today-calls-failed"
          message={PLAN_CHECK_COPY.todayCalls}
          retryHint={PLAN_CHECK_COPY.todayCallsRetryHint}
          retrying={callsFailed.retrying}
          onRetry={callsFailed.onRetry}
        />
      ) : !waitingOn && calls?.some((c) => c.locked !== null) ? (
        <ProNote surface="today-plan" message={TODAY_PRO_NOTE} />
      ) : null}
      {children}
    </Surface>
  );
}

/** "Wednesday" within the week, else "Wednesday, November 4". */
export function missedDayLabel(missed: MissedDayInfo): string {
  return missed.daysAgo < 7
    ? weekdayLabel(missed.missedOn)
    : longDateLabel(missed.missedOn);
}

/** A failed resolution, worded for a write that may not have reached the server. */
export function resolveFailureMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "network") {
      return "Couldn't save — Overload needs a connection. Nothing was changed.";
    }
    if (error.temporary) {
      return "Couldn't save — Overload isn't responding. Try again.";
    }
    return error.message;
  }
  return "Couldn't save. Nothing was changed.";
}

type Choice = "late" | "shift" | "skip";

/**
 * The missed-day card (Checkpoint A, RD-23): the web's three choices with
 * the web's wording. Log it late starts the missed date's workout like
 * Start; Shift and Skip ask once, then go to the server's resolver. Only the
 * server's answer changes Today: the card stays until the refetch moves on.
 */
function MissedDayCard({
  missed,
  stale,
  starter,
  onResolved,
}: {
  missed: MissedDayInfo;
  stale: boolean;
  starter: Starter;
  onResolved: (note: string) => void;
}) {
  const { colors, radius, spacing } = useTheme();
  const resolve = useResolveMissedDay();
  const [failure, setFailure] = useState<string | null>(null);
  // A second tap before the re-render can't send twice.
  const busy = useRef(false);
  const day = missedDayLabel(missed);
  const working = resolve.isPending || starter.state.kind === "busy";
  const disabled = stale || working;

  async function send(outcome: "shifted" | "skipped") {
    if (busy.current) return;
    busy.current = true;
    setFailure(null);
    try {
      await resolve.mutateAsync({
        mesocycleId: missed.mesocycleId,
        missedOn: missed.missedOn,
        outcome,
      });
      void haptic.success();
      onResolved(
        outcome === "skipped"
          ? `Skipped ${missed.sessionName}. Past weeks stay as planned.`
          : "This week shifted forward a day.",
      );
    } catch (error) {
      void haptic.warning();
      setFailure(resolveFailureMessage(error));
    } finally {
      busy.current = false;
    }
  }

  function confirmShift() {
    Alert.alert(
      "Shift the rest of this week?",
      "Remaining days this week each move forward one day. Next week is unchanged. A day pushed past the end of the week is dropped. You can't undo this.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Shift the week", onPress: () => void send("shifted") },
      ],
    );
  }

  function confirmSkip() {
    Alert.alert(
      `Skip ${missed.sessionName}?`,
      `${day}'s ${missed.sessionName} is marked skipped and won't come back. The rest of your plan stays as it is. You can't undo this.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Skip it",
          style: "destructive",
          onPress: () => void send("skipped"),
        },
      ],
    );
  }

  function choose(kind: Choice) {
    if (kind === "shift") return confirmShift();
    if (kind === "skip") return confirmSkip();
    setFailure(null);
    void starter.run({
      sessionId: missed.sessionId,
      scheduledFor: missed.missedOn,
      loggedSessionId: null,
    });
  }

  const choices: { kind: Choice; title: string; detail: string }[] = [
    {
      kind: "late",
      title: "Log it late",
      detail: `Record the sets you did on ${day}`,
    },
    {
      kind: "shift",
      title: "Shift the week",
      detail: "Move the rest of this week forward one day",
    },
    { kind: "skip", title: "Skip it", detail: "Mark it missed and move on" },
  ];

  return (
    <Surface tone="attention" style={{ gap: spacing.lg }}>
      <View style={{ flexDirection: "row", gap: spacing.md }}>
        <Symbol
          name="calendar.badge.exclamationmark"
          size={24}
          color={colors.attention}
        />
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <Text size="lg" weight="semibold" accessibilityRole="header">
            {`${missed.sessionName} was missed on ${day}`}
          </Text>
          <Text size="sm" tone="muted">
            {"Choose what happens to it. Today's workout opens after."}
          </Text>
        </View>
        {/* A5 CX3: what each of the three choices does. */}
        <View style={{ margin: -spacing.sm }}>
          <HelpButton context="today.missedDay" place="page" />
        </View>
      </View>
      <View
        style={{
          backgroundColor: colors.secondary,
          borderRadius: radius.lg,
          overflow: "hidden",
        }}
      >
        {choices.map((c, i) => (
          <Fragment key={c.title}>
            {i > 0 ? (
              <View
                style={{
                  height: 1,
                  marginLeft: spacing.md,
                  backgroundColor: colors.border,
                }}
              />
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={c.title}
              accessibilityHint={c.detail}
              accessibilityState={{ disabled }}
              disabled={disabled}
              onPress={() => choose(c.kind)}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.md,
                minHeight: 60,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
                opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
              })}
            >
              <View style={{ flex: 1, gap: spacing.xxs }}>
                <Text weight="medium">{c.title}</Text>
                <Text size="sm" tone="muted">
                  {c.detail}
                </Text>
              </View>
              <Symbol
                name="chevron.right"
                size={14}
                color={colors.mutedForeground}
              />
            </Pressable>
          </Fragment>
        ))}
      </View>
      <StartNote state={starter.state} />
      {failure ? <Banner message={failure} /> : null}
      <Text size="xs" tone="muted">
        Shift and Skip ask once more before they change your week.
      </Text>
    </Surface>
  );
}

const openCardio = (entry: CardioOccurrenceDto) => {
  const target = cardioTarget(entry);
  if (target) router.push(cardioHref(target));
};

/**
 * One cardio line (Pitch 21f design T1): the plan with a Log action, or the
 * record (and the plan, when it differs) which opens for correction. Type and
 * minutes only: no tag, total, or timer.
 */
function CardioRow({
  entry,
  first,
  showLog,
}: {
  entry: CardioOccurrenceDto;
  first: boolean;
  /** False on a cardio-only day, where the primary button logs it. */
  showLog: boolean;
}) {
  const { colors, spacing } = useTheme();
  const shown = entry.log ?? entry.planned;
  const comparison = plannedComparison(entry);
  const content = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        minHeight: 60,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.border,
      }}
    >
      <Symbol
        name={entry.log ? "checkmark" : "figure.run"}
        size={18}
        color={entry.log ? colors.progress : colors.mutedForeground}
      />
      <View style={{ flex: 1, gap: spacing.xxs }}>
        <Text>{cardioLabel(shown)}</Text>
        <Text size="sm" tone="muted">
          {entry.log ? (comparison ?? "Cardio · logged") : "Planned cardio"}
        </Text>
      </View>
      {entry.log ? (
        <Symbol name="chevron.right" size={13} color={colors.mutedForeground} />
      ) : showLog ? (
        <Button
          label="Log"
          variant="secondary"
          size="md"
          accessibilityLabel={`Log cardio: ${entry.planned.type}, ${entry.dateLabel}`}
          onPress={() => openCardio(entry)}
        />
      ) : null}
    </View>
  );
  if (!entry.log) return content;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Cardio logged: ${entry.log.type}, ${entry.log.durationMin} minutes, ${entry.dateLabel}`}
      accessibilityHint="Opens this cardio to correct it"
      onPress={() => openCardio(entry)}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      {content}
    </Pressable>
  );
}

/** Cardio beside the day's lifting: lifting keeps the primary action. */
function CardioSection({ entries }: { entries: CardioOccurrenceDto[] }) {
  const { spacing } = useTheme();
  if (entries.length === 0) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title="Also today" />
      <Surface padded={false}>
        {entries.map((c, i) => (
          <CardioRow
            key={`${c.mesocycleId}-${c.scheduledFor}`}
            entry={c}
            first={i === 0}
            showLog
          />
        ))}
      </Surface>
    </View>
  );
}

/** A cardio-only day: the cardio is the day, with the primary action. */
function CardioDay({
  entries,
  week,
}: {
  entries: CardioOccurrenceDto[];
  week: number;
}) {
  const { spacing } = useTheme();
  const pending = entries.filter((e) => !e.log);
  return (
    <View style={{ gap: spacing.lg }}>
      <Surface padded={false}>
        <View
          style={{
            gap: spacing.xxs,
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.lg,
            paddingBottom: spacing.sm,
          }}
        >
          <Eyebrow>{`Week ${week}`}</Eyebrow>
          <Text size="lg" weight="semibold" accessibilityRole="header">
            {pending.length === 0 ? "Cardio complete" : "Cardio"}
          </Text>
          <Text size="sm" tone="muted">
            No lifting planned today.
          </Text>
        </View>
        {entries.map((c, i) => (
          <CardioRow
            key={`${c.mesocycleId}-${c.scheduledFor}`}
            entry={c}
            first={i === 0}
            showLog={false}
          />
        ))}
      </Surface>
      {pending.map((c) => (
        <Button
          key={`${c.mesocycleId}-${c.scheduledFor}`}
          label={pending.length > 1 ? `Log ${c.planned.type}` : "Log cardio"}
          accessibilityLabel={`Log cardio: ${c.planned.type}, ${c.dateLabel}`}
          onPress={() => openCardio(c)}
        />
      ))}
    </View>
  );
}

/**
 * This week's strip over Today (OVE-241; chore spec §3): today selected
 * first, and Today's own block under it as always; another day shows its
 * preview there instead. Nothing changes until the lifter confirms, and the
 * server's answer is what the strip then shows.
 */
function WeekSection({
  week,
  starter,
  onReload,
  children,
}: {
  week: ThisWeekDto;
  starter: Starter;
  onReload: () => void;
  children: React.ReactNode;
}) {
  const { spacing } = useTheme();
  const quiet = use(QuietActionsContext);
  const [selectedIso, setSelectedIso] = useState(week.today);
  const [note, setNote] = useState<string | null>(null);
  const changes = useWeekChanges({
    week,
    onDone: (n) => {
      setNote(n);
      setSelectedIso(week.today);
    },
    startMoved: (w) =>
      void starter.run({
        sessionId: w.sessionId,
        scheduledFor: w.scheduledFor,
        loggedSessionId: null,
      }),
  });
  // After midnight (or a refresh into another week) fall back to today.
  const selected =
    week.days.find((d) => d.dateIso === selectedIso) ??
    week.days.find((d) => d.isToday) ??
    week.days[0];
  return (
    <View style={{ gap: spacing.lg }}>
      {/* Overload 2.0 A5: the tours' "Your block" step points here. */}
      <TourAnchor name="today-block">
        <WeekStrip
          week={week}
          selectedIso={selected.dateIso}
          onSelect={(iso) => {
            setNote(null);
            changes.clearFailure();
            setSelectedIso(iso);
          }}
        />
      </TourAnchor>
      {note ? <Banner tone="info" message={note} /> : null}
      {changes.swapFrom ? null : (
        <ChangeFailure failure={changes.failure} onReload={onReload} />
      )}
      {selected.isToday ? (
        // Overload 2.0 A3: today's swap and skip sit in the workout card.
        <QuietActionsContext
          value={{ ...quiet, week: todayQuietActions(week, changes) }}
        >
          {children}
        </QuietActionsContext>
      ) : (
        <DayPreview
          week={week}
          day={selected}
          changes={changes}
          onBackToToday={() => setSelectedIso(week.today)}
        />
      )}
      <SwapSheet week={week} changes={changes} onReload={onReload} />
    </View>
  );
}
