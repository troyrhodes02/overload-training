import { Pressable, View } from "react-native";
import { icons } from "@overload/shared/design/icons";
import {
  workoutActions,
  type WorkoutAction,
  type WorkoutActionKey,
} from "@overload/shared/logging/workout-nav";
import type {
  ExerciseCardDto,
  WorkoutDto,
} from "@overload/shared/contracts/logging";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { tint } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import { isWingIt } from "./card-model";

const ICON: Record<WorkoutActionKey, string> = {
  swap: icons.swapExercise.sf,
  correct: icons.correct.sf,
  didntDo: icons.didntDo.sf,
  addExercise: icons.addExercise.sf,
};

/**
 * The four soft actions under the exercise card (Overload 2.0 A3 workout
 * design §9.5, OD-2, RD-A3-15): Swap, Correct (pencil), Didn't do, and Add
 * exercise on a Wing-It workout (RD-A3-10). The shared rule decides which
 * apply; one that doesn't is shown disabled with its reason as the hint, so
 * the row never jumps. Icon over a caption, 52 pt tall, no fill until pressed.
 */
export function ExerciseActionsRow({
  card,
  workout,
  busy,
  onAction,
}: {
  card: ExerciseCardDto;
  workout: Pick<WorkoutDto, "status" | "kind">;
  /** A set or a change is on its way: nothing else may be sent. */
  busy: boolean;
  onAction: (key: WorkoutActionKey) => void;
}) {
  const { colors, radius, spacing } = useTheme();
  const actions: WorkoutAction[] = workoutActions(card, {
    wingIt: isWingIt(workout),
    inProgress: workout.status === "in_progress",
  });
  return (
    <View
      testID="exercise-actions"
      // 8 points between the actions' touch areas (A6 RD-A6-32).
      style={{ flexDirection: "row", gap: spacing.sm }}
    >
      {actions.map((a) => {
        const disabled = !a.enabled || busy;
        return (
          <Pressable
            key={a.key}
            testID={`exercise-action-${a.key}`}
            accessibilityRole="button"
            accessibilityLabel={a.spoken}
            accessibilityHint={a.enabled ? undefined : (a.reason ?? undefined)}
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={() => onAction(a.key)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 52,
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
              borderRadius: radius.panel,
              backgroundColor: pressed
                ? tint(colors.primary, 0.1)
                : "transparent",
              opacity: disabled ? 0.4 : 1,
            })}
          >
            <Symbol
              name={ICON[a.key] as never}
              size={20}
              color={colors.foreground}
            />
            <Text variant="caption" numberOfLines={1}>
              {a.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
