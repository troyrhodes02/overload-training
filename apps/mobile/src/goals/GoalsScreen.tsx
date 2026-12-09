import { useCallback } from "react";
import { View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { icons } from "@overload/shared/design/icons";
import { GOALS_COPY } from "@overload/shared/goals/goal-card";
import { GOAL_KEYS, useGoals } from "../api/goals";
import { useRefetchWhenFocused } from "../api/training";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { LoadErrorState } from "../ui/LoadErrorState";
import { clearNotice, useNotice } from "../ui/notice-store";
import { SkeletonCard } from "../ui/Skeleton";
import { Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { TabScreen } from "../ui/TabScreen";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { GoalCard } from "./GoalCard";
import { GoalReachedCard } from "./GoalReachedCard";

export const goalHref = (goalId: string) =>
  `/goals/${encodeURIComponent(goalId)}`;

/**
 * G1 Goals, the Goals tab root (Pitch 21i design §6, §15; Overload 2.0 A4
 * design.md §8 G1, RD-A4-14): the one-time calm "Goal reached" cards, the
 * active goals as GoalCards with one-line rings, the goal history, and New
 * goal. The server ran the web's completion check before answering, so a
 * met target is a card here, never an active 100%.
 */
export function GoalsScreen() {
  const { spacing } = useTheme();
  const query = useGoals();
  useRefetchWhenFocused(GOAL_KEYS.overview);
  const notice = useNotice("goals");
  // The notice ("Goal set.", "Goal archived.") is for this visit only.
  useFocusEffect(useCallback(() => () => clearNotice("goals"), []));
  const data = query.data;

  const body = (() => {
    if (!data) {
      return query.isError ? (
        <LoadErrorState
          error={query.error}
          subject="Goals"
          request="GET /goals"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          <SkeletonCard rows={2} />
          <SkeletonCard rows={2} />
        </View>
      );
    }
    const empty = data.active.length === 0 && data.reached.length === 0;
    return (
      <View style={{ gap: spacing.lg }}>
        {query.isError ? (
          <Banner
            tone="info"
            message="Can't reach Overload. Showing what was last loaded."
          />
        ) : null}
        {notice ? (
          <Banner
            tone="info"
            message={notice.message}
            action={
              notice.viewHref
                ? {
                    label: "View",
                    onPress: () => {
                      const href = notice.viewHref!;
                      clearNotice("goals");
                      router.push(href);
                    },
                  }
                : undefined
            }
          />
        ) : null}
        {data.reached.map((g) => (
          <GoalReachedCard key={g.goalId} goal={g} />
        ))}
        {empty ? (
          <GoalsEmpty />
        ) : data.active.length > 0 ? (
          <View style={{ gap: spacing.md }}>
            {data.active.map((g) => (
              <GoalCard
                key={g.goalId}
                goal={g}
                onPress={() => router.push(goalHref(g.goalId))}
              />
            ))}
          </View>
        ) : null}
        {data.historyCount > 0 ? (
          <GroupedList>
            <ListRow
              title={GOALS_COPY.history}
              value={String(data.historyCount)}
              accessory="chevron"
              accessibilityHint="Reached and archived goals"
              onPress={() => router.push("/goals/history")}
            />
          </GroupedList>
        ) : null}
        {empty ? null : (
          <Button
            label={GOALS_COPY.newGoal}
            size="lg"
            onPress={() => router.push("/goals/new")}
          />
        )}
      </View>
    );
  })();

  return (
    <TabScreen
      title={GOALS_COPY.title}
      tourAnchor="goals-header"
      onRefresh={() => query.refetch()}
    >
      {body}
    </TabScreen>
  );
}

/**
 * No goal at all (design.md G1, preview `GoalsEmpty`): one card with the
 * target icon, the sentence, and New goal.
 */
function GoalsEmpty() {
  const { colors, spacing } = useTheme();
  return (
    <Surface style={{ alignItems: "center", gap: spacing.xs }}>
      <Symbol
        name={icons.goals.sf as never}
        size={26}
        color={colors.textSecondary}
      />
      <Text
        variant="bodyStrong"
        align="center"
        accessibilityRole="header"
        style={{ marginTop: spacing.sm }}
      >
        {GOALS_COPY.emptyTitle}
      </Text>
      <Text
        variant="callout"
        tone="muted"
        align="center"
        style={{ marginBottom: spacing.md }}
      >
        {GOALS_COPY.emptyBody}
      </Text>
      <Button
        label={GOALS_COPY.newGoal}
        onPress={() => router.push("/goals/new")}
      />
    </Surface>
  );
}
