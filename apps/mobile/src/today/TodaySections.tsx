import { Pressable, View } from "react-native";
import { router } from "expo-router";
import type { RecentWorkoutDto } from "@overload/shared/contracts/views";
import { formatPlanDate } from "@overload/shared/plan/calendar";
import { recentSetsLabel } from "@overload/shared/today/today";
import { useGoals } from "../api/goals";
import { GoalCard } from "../goals/GoalCard";
import { goalHref } from "../goals/GoalsScreen";
import { SectionLabel } from "../ui/SectionLabel";
import { Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { loggedWorkoutHref } from "../workout/routes";

/** How many active goals Today shows before "All goals" (the web's limit). */
const TODAY_GOAL_LIMIT = 3;

/** The goal card stacks at this text size (moved with the card, A4). */
export { GOAL_CARD_STACK_SCALE } from "../goals/GoalCard";

/**
 * Today's Goals section (Overload 2.0 A3; design.md §5.2 GoalCard,
 * p3t-todayScroll-*): up to three active goals as GoalCards (shared with the
 * Goals tab, A4 RD-A4-14). Read from the Goals tab's own query
 * (`GET /goals`), so Today's first read is unchanged; nothing shows
 * until it answers, and a failed read shows nothing (Goals has its own error
 * state). Reached-goal cards stay on the Goals tab.
 */
export function TodayGoals() {
  const { spacing } = useTheme();
  const goals = useGoals();
  const active = goals.data?.active ?? null;
  if (!active) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionLabel
        action={{
          label:
            active.length > TODAY_GOAL_LIMIT
              ? `All goals (${active.length})`
              : "All goals",
          onPress: () => router.navigate("/goals"),
        }}
      >
        Goals
      </SectionLabel>
      {active.length === 0 ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.navigate("/goals/new")}
          style={{ minHeight: 44, justifyContent: "center" }}
        >
          <Text tone="muted">No active goals. Set one ›</Text>
        </Pressable>
      ) : (
        active
          .slice(0, TODAY_GOAL_LIMIT)
          .map((g) => (
            <GoalCard
              key={g.goalId}
              goal={g}
              testID="today-goal-card"
              onPress={() => router.push(goalHref(g.goalId))}
            />
          ))
      )}
    </View>
  );
}

/**
 * Today's Recent section (Overload 2.0 A3; design.md §6 order 7): the latest
 * finished workouts from `GET /today`, each opening its workout. Nothing from
 * an older server, and nothing before the first finished workout.
 */
export function TodayRecent({
  recent,
}: {
  recent: RecentWorkoutDto[] | undefined;
}) {
  const { colors, spacing } = useTheme();
  if (!recent || recent.length === 0) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionLabel
        action={{
          label: "History",
          onPress: () => router.navigate("/history"),
        }}
      >
        Recent
      </SectionLabel>
      <Surface padded={false}>
        {recent.map((w, i) => (
          <Pressable
            key={w.loggedSessionId}
            accessibilityRole="button"
            accessibilityLabel={[
              w.name,
              w.gymName,
              formatPlanDate(w.performedOn),
              recentSetsLabel(w.sets),
            ]
              .filter(Boolean)
              .join(", ")}
            onPress={() => router.push(loggedWorkoutHref(w.loggedSessionId))}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.md,
              minHeight: 56,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.sm,
              borderTopWidth: i === 0 ? 0 : 1,
              borderTopColor: colors.edge,
              backgroundColor: pressed ? colors.surfaceRaised : "transparent",
            })}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {w.name}
              </Text>
              {w.gymName ? (
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {w.gymName}
                </Text>
              ) : null}
            </View>
            <View style={{ alignItems: "flex-end", gap: 2 }}>
              <Text variant="caption" tone="muted">
                {formatPlanDate(w.performedOn)}
              </Text>
              <Text variant="caption" tone="muted">
                {recentSetsLabel(w.sets)}
              </Text>
            </View>
          </Pressable>
        ))}
      </Surface>
    </View>
  );
}
