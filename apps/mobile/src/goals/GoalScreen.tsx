import { Alert, ScrollView, View } from "react-native";
import { PullRefresh } from "../ui/PullRefresh";
import { Stack, router } from "expo-router";
import type { GoalDetailDto } from "@overload/shared/contracts/goals";
import { GOAL_KEYS, useArchiveGoal, useGoal } from "../api/goals";
import { ApiError } from "../api/errors";
import { useRefetchWhenFocused } from "../api/training";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { setNotice } from "../ui/notice-store";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Chip } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { changeFailureMessage } from "../workout/messages";
import { GoalReachedCard } from "./GoalReachedCard";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { icons } from "@overload/shared/design/icons";
import {
  GOALS_COPY,
  goalBestLine,
  goalDetailLine,
  goalRingLabel,
  goalRingSpoken,
  goalRingValue,
  goalTargetLine,
} from "@overload/shared/goals/goal-card";
import { Ring } from "../ui/Ring";
import { progressCardHref } from "../cards/card-model";
import { IconButton } from "../ui/IconButton";
import { headerActions } from "../ui/stackOptions";
import {
  archiveGoalConfirmation,
  archivedNote,
  newGoalHref,
  newGoalTarget,
  outcomeLine,
  scopeFootnote,
} from "./goal-model";

/**
 * Where "Exercise history" leads from a goal (Pitch 21i RD-12): X2 in the
 * Goals stack, with the goal's gym for a machine.
 */
export function goalExerciseHistoryHref(g: {
  exerciseId: string;
  gymId: string | null;
}): string {
  const base = `/goals/exercise-history/${encodeURIComponent(g.exerciseId)}`;
  return g.gymId ? `${base}?scope=${encodeURIComponent(g.gymId)}` : base;
}

/**
 * G3 Goal (Pitch 21i design §6, §15; Overload 2.0 A4 design.md §8 G2): an
 * active goal with a 104 ring (the server's percent on one line, or "—"),
 * the target, the best session and target e1RM, and Archive goal; or a
 * reached or archived one with its outcome, its one-time card, and Set a new
 * goal when the server allows one.
 */
export function GoalScreen({ goalId }: { goalId: string }) {
  const { colors, spacing } = useTheme();
  const query = useGoal(goalId);
  useRefetchWhenFocused(GOAL_KEYS.goal(goalId));
  const g = query.data;
  const notFound =
    query.error instanceof ApiError && query.error.code === "not_found";

  const body = (() => {
    if (!g) {
      if (notFound) {
        return (
          <StateView
            icon="questionmark.circle"
            title="This goal isn't available"
            action={{ label: "Go back", onPress: () => router.back() }}
          />
        );
      }
      return query.isError ? (
        <LoadErrorState
          error={query.error}
          subject="This goal"
          request="GET /goals/{id}"
          byId
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <SkeletonCard rows={4} />
      );
    }
    return (
      <View style={{ gap: spacing.lg }}>
        {query.isError ? (
          <Banner
            tone="info"
            message="Can't reach Overload. Showing what was last loaded."
          />
        ) : null}
        {g.kind === "archived" && g.unacknowledged ? (
          <GoalReachedCard goal={g} canSetNew={g.newGoalHref !== null} />
        ) : null}
        {g.kind === "active" ? (
          <ActiveBody goal={g} />
        ) : (
          <ArchivedBody goal={g} />
        )}
      </View>
    );
  })();

  return (
    <>
      <Stack.Screen
        options={{
          title: "Goal",
          // Pitch 28 R1 (design §16.2): a reached goal only, never a manual
          // archive.
          ...headerActions({
            right:
              g?.kind === "archived" && g.outcome === "completed" ? (
                <IconButton
                  icon="square.and.arrow.up"
                  label={CARD_COPY.shareAchievement}
                  hint={CARD_COPY.shareAchievementHint}
                  onPress={() =>
                    router.push(progressCardHref("goal", g.goalId))
                  }
                />
              ) : null,
          }),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}
      >
        {body}
      </ScrollView>
    </>
  );
}

/** The detail ring (design.md G2): 104, its stroke in proportion. */
const DETAIL_RING = { size: 104, stroke: 7 } as const;

/** The archived exercise or gym, marked with neutral tags, never hidden. */
function ArchivedTags({ goal: g }: { goal: GoalDetailDto }) {
  const { spacing } = useTheme();
  if (!g.exerciseArchived && !g.gymArchived) return null;
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: spacing.xs,
      }}
    >
      {g.exerciseArchived ? (
        <Chip label="Exercise archived" tone="muted" />
      ) : null}
      {g.gymArchived ? <Chip label="Gym archived" tone="muted" /> : null}
    </View>
  );
}

function ExerciseHistoryRow({ goal: g }: { goal: GoalDetailDto }) {
  return (
    <GroupedList>
      <ListRow
        title={GOALS_COPY.exerciseHistory}
        tone="primary"
        accessory="chevron"
        onPress={() => router.push(goalExerciseHistoryHref(g))}
      />
    </GroupedList>
  );
}

function ActiveBody({
  goal: g,
}: {
  goal: Extract<GoalDetailDto, { kind: "active" }>;
}) {
  const { spacing } = useTheme();
  const archive = useArchiveGoal();
  const note = archivedNote(g);

  function confirmArchive() {
    const ask = archiveGoalConfirmation(g);
    Alert.alert(ask.title, ask.message, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Archive",
        style: "destructive",
        onPress: () =>
          archive.mutate(
            { goalId: g.goalId },
            {
              onSuccess: () => {
                void haptic.success();
                setNotice("goals", { message: "Goal archived." });
                router.back();
              },
              onError: () => void haptic.warning(),
            },
          ),
      },
    ]);
  }

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ alignItems: "center", gap: spacing.md }}>
        <Text
          variant="caption"
          tone="muted"
          align="center"
          accessibilityRole="header"
        >
          {goalDetailLine(g)}
        </Text>
        <ArchivedTags goal={g} />
        <View style={{ paddingVertical: spacing.sm }}>
          <Ring
            value={goalRingValue(g.percent)}
            label={goalRingLabel(g.percent)}
            accessibilityLabel={goalRingSpoken(g.percent)}
            unmeasured={g.percent === null}
            size={DETAIL_RING.size}
            stroke={DETAIL_RING.stroke}
          />
        </View>
        <Text variant="title1" align="center">
          {g.targetLabel}
        </Text>
        {g.percent === null ? (
          <Text variant="caption" tone="muted" align="center">
            {`No performance recorded yet${g.gymName ? ` at ${g.gymName}` : ""}.`}
          </Text>
        ) : null}
      </View>
      <GroupedList footer={scopeFootnote(g)}>
        {g.best ? (
          <ListRow title={GOALS_COPY.best} subtitle={goalBestLine(g.best)} />
        ) : null}
        <ListRow
          title={GOALS_COPY.target}
          subtitle={goalTargetLine(g.targetE1rm)}
        />
      </GroupedList>
      {note ? <Banner tone="info" message={note} /> : null}
      <ExerciseHistoryRow goal={g} />
      {archive.isError ? (
        <Banner
          message={changeFailureMessage(
            archive.error,
            "archive the goal",
            "Nothing changed.",
          )}
        />
      ) : null}
      <View style={{ alignItems: "center" }}>
        <Button
          label={GOALS_COPY.archiveGoal}
          variant="destructive-text"
          loading={archive.isPending}
          onPress={confirmArchive}
        />
      </View>
    </View>
  );
}

function ArchivedBody({
  goal: g,
}: {
  goal: Extract<GoalDetailDto, { kind: "archived" }>;
}) {
  const { colors, spacing } = useTheme();
  const reached = g.outcome === "completed";
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ alignItems: "center", gap: spacing.sm }}>
        <Text
          variant="caption"
          tone="muted"
          align="center"
          accessibilityRole="header"
        >
          {[g.exerciseName, g.gymName].filter(Boolean).join(" · ")}
        </Text>
        <ArchivedTags goal={g} />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.xs + 2,
          }}
        >
          <Symbol
            name={(reached ? icons.goalReached.sf : icons.archive.sf) as never}
            size={16}
            color={reached ? colors.primaryText : colors.textSecondary}
          />
          <Text variant="callout" tone="muted">
            {outcomeLine(g)}
          </Text>
        </View>
        <Text variant="title1" align="center">
          {g.targetLabel}
        </Text>
        <Text variant="caption" tone="muted" align="center">
          {`Set ${g.createdLabel}`}
        </Text>
      </View>
      <ExerciseHistoryRow goal={g} />
      {g.newGoalHref && !g.unacknowledged ? (
        <Button
          label={GOALS_COPY.setNew}
          size="lg"
          onPress={() => router.push(newGoalHref(newGoalTarget(g)))}
        />
      ) : null}
    </View>
  );
}
