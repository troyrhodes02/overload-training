import { Pressable, useWindowDimensions, View } from "react-native";
import type { ActiveGoalDto } from "@overload/shared/contracts/goals";
import {
  GOALS_COPY,
  goalCardMeta,
  goalCardSentence,
  goalContextArchived,
  goalRingLabel,
  goalRingSpoken,
  goalRingValue,
} from "@overload/shared/goals/goal-card";
import { Ring } from "../ui/Ring";
import { Chip, Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";

/**
 * At this text size and above the goal card stacks its ring above its text
 * (Overload 2.0 A3, RD-A3-32), so the grown ring never squeezes the words.
 */
export const GOAL_CARD_STACK_SCALE = 1.35;

/**
 * The GoalCard (Overload 2.0 design.md §5.2; A4 RD-A4-14, `p3x-rings-*`,
 * `p3t-todayScroll-*`), extracted from Today's goal card and shared by Today
 * and the Goals tab: a ring that grows with the text size with the whole
 * percent on one line ("86%", or "—" before any performance, never 0%),
 * "GOAL · EXERCISE", the target and the current e1RM against the target's
 * (with the gym for a machine goal). From `GOAL_CARD_STACK_SCALE` the ring
 * stacks above the text. An archived exercise or gym is one neutral tag. The
 * whole card is one button with one sentence. Every number is the server's.
 */
export function GoalCard({
  goal: g,
  onPress,
  testID = "goal-card",
}: {
  goal: ActiveGoalDto;
  onPress: () => void;
  testID?: string;
}) {
  const { spacing } = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= GOAL_CARD_STACK_SCALE;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={goalCardSentence(g)}
      accessibilityHint="Opens this goal"
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      <Surface
        testID={testID}
        style={{
          flexDirection: stacked ? "column" : "row",
          alignItems: stacked ? "flex-start" : "center",
          gap: spacing.md,
        }}
      >
        <Ring
          growWithText
          value={goalRingValue(g.percent)}
          label={goalRingLabel(g.percent)}
          accessibilityLabel={goalRingSpoken(g.percent)}
          unmeasured={g.percent === null}
        />
        <View style={stacked ? { gap: 2 } : { flex: 1, gap: 2 }}>
          <Text
            variant="label"
            tone="muted"
            numberOfLines={stacked ? undefined : 1}
          >
            {`Goal · ${g.exerciseName}`}
          </Text>
          <Text variant="headline">{g.targetLabel}</Text>
          <Text variant="caption" tone="muted">
            {goalCardMeta(g)}
          </Text>
          {goalContextArchived(g) ? (
            <View style={{ marginTop: spacing.xs }}>
              <Chip label={GOALS_COPY.archived} tone="muted" />
            </View>
          ) : null}
        </View>
      </Surface>
    </Pressable>
  );
}
