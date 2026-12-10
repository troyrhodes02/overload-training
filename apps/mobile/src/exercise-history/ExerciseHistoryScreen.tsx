import { useCallback, useState } from "react";
import { ActionSheetIOS, Pressable, ScrollView, View } from "react-native";
import { PullRefresh } from "../ui/PullRefresh";
import { Stack, router, useFocusEffect } from "expo-router";
import type {
  ExerciseHistoryViewDto,
  ExerciseRecordsDto,
} from "@overload/shared/contracts/exercise-history";
import type { ExerciseGoalsDto } from "@overload/shared/contracts/goals";
import { icons } from "@overload/shared/design/icons";
import { formatRepTarget } from "@overload/shared/plan/rep-target";
import { formatLoad } from "@overload/shared/progression/history-format";
import { useExerciseHistory } from "../api/goals";
import { ApiError } from "../api/errors";
import { useExercise } from "../api/resources";
import { useRefetchWhenFocused } from "../api/training";
import { goalHref } from "../goals/GoalsScreen";
import { newGoalHref } from "../goals/goal-model";
import { InsightBlock } from "../insights/InsightBlock";
import { CallsFailedLine } from "../insights/CallsFailedLine";
import { ProNote } from "../insights/ProNote";
import { PLAN_CHECK_COPY, PRO_NOTE } from "@overload/shared/entitlements/copy";
import { ProgressChip } from "../insights/ProgressChip";
import { classificationLine } from "../library/library-model";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { clearNotice, useNotice } from "../ui/notice-store";
import { RecordTile } from "../ui/RecordTile";
import { SectionLabel } from "../ui/SectionLabel";
import { Symbol } from "../ui/Symbol";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Chip, Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { useLargeText } from "../ui/dynamic-type";
import { callView } from "../workout/insight-model";
import { TrendChart } from "./TrendChart";
import { HelpButton } from "../help/HelpButton";
import { TrendCard } from "./TrendCard";
import {
  exerciseDetailHrefIn,
  historySections,
  isNoGymScope,
  loggedWorkoutHrefIn,
  recordTiles,
  scopeName,
  scopeOptions,
  sessionCall,
  sessionLines,
  tileRows,
  withoutProParts,
  type HistoryStack,
} from "./history-model";

/** The Pro note's words: the shared `PRO_NOTE` (A6), name kept for the tests. */
export const HISTORY_PRO_NOTE = PRO_NOTE.exerciseHistory.message;

/**
 * X2 Exercise history (Pitch 21i design §6, §15): what this lift has done,
 * in the web page's order — Next time, the Pro note, Records, Trend,
 * Sessions, Goals. Everything is the server's gated answer; a Free account
 * gets the plain history and one quiet note. Read-only: nothing here starts,
 * changes, or reorders a workout. `stack` keeps every link in the stack the
 * lifter is in (RD-12); over a workout (`root`) session dates aren't links.
 */
export function ExerciseHistoryScreen({
  exerciseId,
  initialScope,
  stack,
}: {
  exerciseId: string;
  initialScope: string | null;
  stack: HistoryStack;
}) {
  const { colors, spacing } = useTheme();
  const [scope, setScope] = useState<string | null>(initialScope);
  const [all, setAll] = useState(false);
  const query = useExerciseHistory(exerciseId, { scope, all });
  const exercise = useExercise(exerciseId);
  useRefetchWhenFocused(["exercise-history", exerciseId]);
  const notice = useNotice("exercise-history");
  useFocusEffect(useCallback(() => () => clearNotice("exercise-history"), []));
  const data = query.data;
  const notFound =
    query.error instanceof ApiError && query.error.code === "not_found";

  const body = (() => {
    if (!data) {
      if (notFound) {
        return (
          <StateView
            icon="questionmark.circle"
            title="This exercise isn't available"
            action={{ label: "Go back", onPress: () => router.back() }}
          />
        );
      }
      return query.isError ? (
        <LoadErrorState
          error={query.error}
          subject="This exercise's history"
          request="GET /exercises/{id}/history"
          byId
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <SkeletonCard rows={5} />
      );
    }
    // Overload 2.0 A6 (RD-A6-12): a cached answer whose latest refresh
    // failed or is waiting for a connection keeps its Free parts under the
    // stale banner, and never its Pro parts.
    const stale = query.isError || query.isPaused;
    return (
      <HistoryBody
        view={stale ? withoutProParts(data) : data}
        stack={stack}
        stale={stale}
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
        changing={query.isPlaceholderData}
        onScope={(key) => {
          void haptic.selection();
          setScope(key);
        }}
        showAll={() => setAll(true)}
        showRecent={() => setAll(false)}
      />
    );
  })();

  const e = exercise.data;
  return (
    <>
      {/* A4 (design H5): the nav title is the exercise's name, truncated. */}
      <Stack.Screen options={{ title: e?.name ?? "History" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.xl }}
        refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}
      >
        {notice ? (
          <Banner
            tone="info"
            announce
            message={notice.message}
            action={
              notice.viewHref && stack !== "root"
                ? {
                    label: "View",
                    onPress: () => {
                      const href = notice.viewHref!;
                      clearNotice("exercise-history");
                      router.push(href);
                    },
                  }
                : undefined
            }
          />
        ) : null}
        <View style={{ gap: spacing.xs, paddingHorizontal: spacing.xs }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: spacing.xs,
            }}
          >
            <Text
              variant="title2"
              tone={e?.isArchived ? "muted" : "default"}
              accessibilityRole="header"
              style={{ flex: 1 }}
            >
              {e?.name ?? " "}
            </Text>
            {/* A5 CX3: how this page reads (records, trend, the call). */}
            <View style={{ marginVertical: -spacing.sm }}>
              <HelpButton context="exercise.header" place="page" />
            </View>
          </View>
          {e ? (
            <Text variant="caption" tone="muted">
              {classificationLine(e)}
            </Text>
          ) : null}
          {e && (e.isCustom || e.isArchived) ? (
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              {e.isCustom ? <Chip label="Custom" /> : null}
              {e.isArchived ? <Chip label="Archived" /> : null}
            </View>
          ) : null}
        </View>
        {body}
        <View style={{ gap: spacing.sm }}>
          <SectionLabel>About</SectionLabel>
          <GroupedList>
            <ListRow
              title="About this exercise"
              accessory="chevron"
              onPress={() =>
                router.push(exerciseDetailHrefIn(stack, exerciseId))
              }
            />
          </GroupedList>
        </View>
      </ScrollView>
    </>
  );
}

/** The gym pill (A4 design H5): the selected gym, opening the others. */
function GymPill({
  label,
  options,
  selected,
  onScope,
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: string;
  onScope: (key: string) => void;
}) {
  const { colors, spacing, radius } = useTheme();
  const many = options.length > 1;
  const choose = () => {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: "Records and trend for",
        options: [...options.map((o) => o.label), "Cancel"],
        cancelButtonIndex: options.length,
      },
      (index) => {
        const chosen = options[index];
        if (chosen && chosen.value !== selected) onScope(chosen.value);
      },
    );
  };
  const face = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        minHeight: 36,
        paddingHorizontal: spacing.md,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: colors.edge,
        backgroundColor: colors.surfaceRaised,
      }}
    >
      <Symbol
        name={icons.gym.sf as never}
        size={13}
        color={colors.textSecondary}
      />
      <Text variant="callout" weight="medium">
        {label}
      </Text>
      {many ? (
        <Symbol
          name={icons.moveDown.sf as never}
          size={11}
          color={colors.textSecondary}
        />
      ) : null}
    </View>
  );
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: spacing.sm,
      }}
    >
      {many ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Gym: ${label}`}
          accessibilityHint="Chooses the gym whose records and trend are shown"
          onPress={choose}
          hitSlop={4}
          style={({ pressed }) => ({
            minHeight: 44,
            justifyContent: "center",
            opacity: pressed ? 0.7 : 1,
          })}
        >
          {face}
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={`Gym: ${label}`}>
          {face}
        </View>
      )}
      <Text variant="caption" tone="muted" style={{ flexShrink: 1 }}>
        Records and trend for this gym
      </Text>
    </View>
  );
}

function HistoryBody({
  view,
  stack,
  stale,
  retrying,
  onRetry,
  changing,
  onScope,
  showAll,
  showRecent,
}: {
  view: ExerciseHistoryViewDto;
  stack: HistoryStack;
  /** The latest read failed or is paused: `view` holds Free parts only. */
  stale: boolean;
  retrying: boolean;
  onRetry: () => void;
  changing: boolean;
  onScope: (key: string) => void;
  showAll: () => void;
  showRecent: () => void;
}) {
  const { spacing } = useTheme();
  const h = view.history;
  const s = historySections(view);
  const gymName = scopeName(h);
  const noGym = isNoGymScope(h);
  const [expanded, setExpanded] = useState<number | null>(null);

  return (
    <View style={{ gap: spacing.xl, opacity: changing ? 0.5 : 1 }}>
      {stale ? (
        <Banner
          tone="info"
          message="Can't reach Overload. Showing what was last loaded."
        />
      ) : null}
      {h.gymVariable && h.selectedScope ? (
        <GymPill
          label={h.selectedScope.label}
          options={scopeOptions(h)}
          selected={h.selectedScope.key}
          onScope={onScope}
        />
      ) : null}

      {s.empty ? (
        <StateView
          icon="clock"
          title="No sets logged yet."
          message="Log it in a workout and its sessions, records, and trend show up here."
        />
      ) : s.next.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionLabel>Next time</SectionLabel>
          <Surface style={{ gap: spacing.md }}>
            {s.next.map((line, i) => (
              <View key={i} style={{ gap: spacing.xs }}>
                {line.label ? (
                  <Text variant="bodyStrong">{line.label}</Text>
                ) : null}
                {line.kind === "no_gym" ? (
                  <Text variant="callout" tone="muted">
                    Calls for machines are made per gym.
                  </Text>
                ) : line.next.recommendation ? (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "flex-end",
                      gap: spacing.xs,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <InsightBlock
                        view={{
                          kind: "call",
                          ...callView(line.next.recommendation, line.next.tag),
                        }}
                        expanded={expanded === i}
                        onToggle={() =>
                          setExpanded((x) => (x === i ? null : i))
                        }
                        onRetry={() => {}}
                      />
                    </View>
                    {/* A5 CX1: only beside the call the server returned
                        (withheld on Free). The page's call has no RIR
                        qualifier in its answer, so the sheet uses the
                        general Hold and Progress words (RD-A5-96,
                        RD-A5-109); with several lines each "?" names its
                        own (RD-A5-112). */}
                    <View style={{ margin: -spacing.sm }}>
                      <HelpButton
                        context="exercise.call"
                        place="page"
                        labelSuffix={line.spokenLabel}
                        call={{
                          recommendation: line.next.recommendation,
                          tag: line.next.tag,
                          rirEffect: "unknown",
                          repTarget: line.repRange
                            ? formatRepTarget(
                                line.repRange.min,
                                line.repRange.max,
                              )
                            : null,
                          when: "next",
                          externalLoad: h.externalLoad,
                        }}
                      />
                    </View>
                  </View>
                ) : line.next.insufficientNote ? (
                  <Text variant="callout" tone="muted">
                    {line.next.insufficientNote}
                  </Text>
                ) : null}
              </View>
            ))}
          </Surface>
        </View>
      ) : null}

      {stale && !s.empty ? (
        // In the Pro note's place: no cached call, record, trend or note.
        <Surface>
          <CallsFailedLine
            testID="insights-failed"
            message={PLAN_CHECK_COPY.insights}
            retrying={retrying}
            onRetry={onRetry}
          />
        </Surface>
      ) : s.locked ? (
        <ProNote surface="exerciseHistory" />
      ) : null}

      {s.records ? <Records records={s.records} planUnknown={stale} /> : null}

      {!s.empty ? (
        <TrendCard
          history={h}
          scopeName={gymName}
          noGymScope={noGym}
          planUnknown={stale}
          chart={(v) => (
            <TrendChart
              // A new scope or series starts on its own newest point (review 5c).
              key={`${h.selectedScope?.key ?? "none"}:${v.series}:${v.trend.points.length}`}
              points={v.trend.points}
              unit={v.unit}
              title={v.title}
            />
          )}
        />
      ) : null}

      {!s.empty ? (
        <View style={{ gap: spacing.sm }}>
          <SectionLabel>Sessions</SectionLabel>
          <Text variant="caption" tone="muted">
            {noGym
              ? "Machine calls are made per gym, so these sessions have none."
              : "The call each session led to, from your sets as they are now."}
          </Text>
          <Surface padded={false}>
            {s.sessions.rows.map((row, i) => (
              <SessionRow
                key={row.loggedExerciseId}
                row={row}
                first={i === 0}
                externalLoad={h.externalLoad}
                href={loggedWorkoutHrefIn(stack, row.loggedSessionId)}
              />
            ))}
          </Surface>
          {s.sessions.total > s.sessions.rows.length ? (
            <Button
              label={`View all ${s.sessions.total} sessions`}
              variant="text"
              onPress={showAll}
            />
          ) : s.sessions.showingAll && s.sessions.total > 10 ? (
            <Button
              label="Show recent only"
              variant="text"
              onPress={showRecent}
            />
          ) : null}
        </View>
      ) : null}

      <Goals
        goals={s.goals}
        overWorkout={stack === "root"}
        exerciseId={h.exerciseId}
        gym={
          h.gymVariable && h.selectedScope && h.selectedScope.key !== "none"
            ? { id: h.selectedScope.key, archived: h.selectedScope.archived }
            : null
        }
      />
    </View>
  );
}

function SessionRow({
  row,
  first,
  externalLoad,
  href,
}: {
  row: ExerciseHistoryViewDto["history"]["sessions"]["rows"][number];
  first: boolean;
  externalLoad: boolean;
  href: string | null;
}) {
  const { colors, spacing } = useTheme();
  const lines = sessionLines(row, externalLoad);
  const call = sessionCall(row.call);
  const content = (
    <View style={{ gap: spacing.xxs }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: spacing.sm,
        }}
      >
        <Text
          size="sm"
          tone={href ? "primary" : "default"}
          style={{ flexShrink: 1 }}
        >
          {lines.head}
        </Text>
        {call?.kind === "chip" ? (
          <ProgressChip chip={call.chip} />
        ) : call?.kind === "word" ? (
          <Text size="xs" tone="muted">
            {call.word}
          </Text>
        ) : null}
      </View>
      <Text>{lines.sets}</Text>
      {lines.rir ? (
        <Text size="sm" tone="muted">
          {lines.rir}
        </Text>
      ) : null}
      {lines.notCounted ? (
        <Text size="sm" tone="muted">
          {lines.notCounted}
        </Text>
      ) : null}
      {lines.swap ? (
        <Text size="sm" tone="muted">
          {lines.swap}
        </Text>
      ) : null}
    </View>
  );
  const frame = {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: first ? 0 : 1,
    borderTopColor: colors.border,
  };
  if (!href) {
    return (
      <View accessible accessibilityLabel={lines.label} style={frame}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={lines.label}
      accessibilityHint="Opens this workout"
      onPress={() => router.push(href)}
      style={({ pressed }) => [frame, { opacity: pressed ? 0.7 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

/**
 * Records as tiles (A4 design H5, RD-A4-10): two by two; a Pro value the
 * server withheld is a locked tile, never a number. "All rep records" (Pro
 * only: the server sent the table) opens the full list in place.
 */
function Records({
  records,
  planUnknown,
}: {
  records: ExerciseRecordsDto;
  /** A6: the Pro tiles are not drawn (no number, no lock). */
  planUnknown: boolean;
}) {
  const { spacing } = useTheme();
  const large = useLargeText();
  const [allReps, setAllReps] = useState(false);
  const tiles = recordTiles(records, { planUnknown });
  // Two across, or one per row at accessibility sizes (A6 RD-A6-31).
  const pairs = tileRows(tiles, large);
  const reps =
    records.kind === "loaded" && records.repRecords !== null
      ? records.repRecords
      : null;
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionLabel>Records</SectionLabel>
      <View style={{ gap: spacing.sm }}>
        {pairs.map((pair, i) => (
          <View
            key={i}
            testID="record-tile-row"
            style={{ flexDirection: "row", gap: spacing.sm }}
          >
            {pair.map((t) => (
              <RecordTile
                key={t.key}
                label={t.label}
                value={t.value}
                unit={t.unit}
                note={t.note}
                locked={t.locked}
                spoken={t.spoken}
              />
            ))}
            {pair.length === 1 && tiles.length > 1 && !large ? (
              <View style={{ flex: 1 }} />
            ) : null}
          </View>
        ))}
      </View>
      {reps && reps.length > 0 ? (
        <View style={{ alignItems: "flex-start" }}>
          <Button
            label={allReps ? "Hide rep records" : "All rep records"}
            variant="text"
            accessibilityState={{ expanded: allReps }}
            onPress={() => setAllReps((v) => !v)}
          />
        </View>
      ) : null}
      {reps && allReps ? (
        <GroupedList footer="Most reps at this weight or heavier">
          {reps.map((r) => (
            <ListRow
              key={`${r.weightLbs}-${r.reps}`}
              title={`${formatLoad(r.weightLbs)} lb`}
              value={`× ${r.reps}`}
            />
          ))}
        </GroupedList>
      ) : null}
      <Text variant="caption" tone="muted">
        {"Working sets of finished workouts. Deload weeks don't count."}
      </Text>
    </View>
  );
}

function Goals({
  goals,
  overWorkout,
  exerciseId,
  gym,
}: {
  goals: ExerciseGoalsDto;
  /**
   * Over a live workout (root stack), goal rows aren't links: a goal lives in
   * the Goals tab, and opening it would leave the workout (review 5b).
   */
  overWorkout: boolean;
  exerciseId: string;
  gym: { id: string; archived: boolean } | null;
}) {
  const { spacing } = useTheme();
  if (goals.bodyweight && !goals.active && goals.past.length === 0) {
    return (
      <View style={{ gap: spacing.sm }}>
        <SectionLabel>Goals</SectionLabel>
        <Text variant="caption" tone="muted">
          {"Bodyweight lifts don't take weight × reps goals."}
        </Text>
      </View>
    );
  }
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionLabel>Goals</SectionLabel>
      <GroupedList>
        {goals.active ? (
          <ListRow
            title={goals.active.targetLabel}
            subtitle={goals.active.gymName ?? undefined}
            value={
              goals.active.percent === null
                ? "No performance yet"
                : `${goals.active.percent}%`
            }
            accessory={overWorkout ? "none" : "chevron"}
            onPress={
              overWorkout
                ? undefined
                : () => router.push(goalHref(goals.active!.goalId))
            }
          />
        ) : null}
        {goals.newGoalEligible ? (
          <ListRow
            title="Set a goal"
            accessory="chevron"
            onPress={() =>
              router.push(
                newGoalHref(
                  {
                    kind: "exercise",
                    exerciseId,
                    gymId: gym && !gym.archived ? gym.id : null,
                  },
                  overWorkout ? "workout" : "history",
                ),
              )
            }
          />
        ) : null}
        {goals.past.map((g) => (
          <ListRow
            key={g.goalId}
            title={g.targetLabel}
            subtitle={`${g.outcome === "completed" ? "Reached" : "Archived"} ${g.archivedLabel}`}
            accessory={overWorkout ? "none" : "chevron"}
            onPress={
              overWorkout ? undefined : () => router.push(goalHref(g.goalId))
            }
          />
        ))}
        {!goals.active && !goals.newGoalEligible && goals.past.length === 0 ? (
          <ListRow title="No goals on this lift." />
        ) : null}
      </GroupedList>
    </View>
  );
}
