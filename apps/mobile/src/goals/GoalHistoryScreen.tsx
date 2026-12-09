import { ScrollView, View } from "react-native";
import { PullRefresh } from "../ui/PullRefresh";
import { Stack, router } from "expo-router";
import {
  GOALS_COPY,
  goalContextArchived,
  goalHistoryRow,
} from "@overload/shared/goals/goal-card";
import { GOAL_KEYS, useGoalHistory } from "../api/goals";
import { useRefetchWhenFocused } from "../api/training";
import { Banner } from "../ui/Banner";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { useTheme } from "../ui/ThemeProvider";
import { goalHref } from "./GoalsScreen";

/**
 * G2 Goal history (Pitch 21i design §6; Overload 2.0 A4 design.md G2):
 * grouped rows "Exercise · target · outcome", most recent first, archived
 * exercises and gyms named and marked "Archived".
 */
export function GoalHistoryScreen() {
  const { colors, spacing } = useTheme();
  const query = useGoalHistory();
  useRefetchWhenFocused(GOAL_KEYS.history);
  const goals = query.data?.goals;

  const body = (() => {
    if (!goals) {
      return query.isError ? (
        <LoadErrorState
          error={query.error}
          subject="Goal history"
          request="GET /goals/history"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <SkeletonCard rows={4} />
      );
    }
    if (goals.length === 0) {
      return <StateView icon="clock" title="No goals in your history yet." />;
    }
    return (
      <View style={{ gap: spacing.lg }}>
        {query.isError ? (
          <Banner
            tone="info"
            message="Can't reach Overload. Showing what was last loaded."
          />
        ) : null}
        <GroupedList>
          {goals.map((g) => {
            const row = goalHistoryRow(g);
            return (
              <ListRow
                key={g.goalId}
                title={row.title}
                subtitle={row.subtitle}
                value={goalContextArchived(g) ? GOALS_COPY.archived : undefined}
                accessory="chevron"
                onPress={() => router.push(goalHref(g.goalId))}
              />
            );
          })}
        </GroupedList>
      </View>
    );
  })();

  return (
    <>
      <Stack.Screen options={{ title: GOALS_COPY.history }} />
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
