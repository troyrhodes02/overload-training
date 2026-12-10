import { Modal, Pressable, ScrollView, View } from "react-native";
import type { WorkoutDto } from "@overload/shared/contracts/logging";
import {
  exerciseStatusLabel,
  targetLine,
} from "@overload/shared/logging/workout-nav";
import { WING_IT_COPY } from "@overload/shared/logging/wing-it";
import { Button } from "../ui/Button";
import { SectionLabel } from "../ui/SectionLabel";
import { Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { tint } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import { sheetAnimation, useReduceMotion } from "../ui/useReduceMotion";

/**
 * All exercises (Overload 2.0 A3 workout design §9.6): a page sheet over the
 * workout with a numbered list (the target and where each stands, the
 * current one marked); tap to jump there and close. Add exercise on a Wing-It
 * workout, and Finish workout, which asks first as always.
 */
export function AllExercisesSheet({
  visible,
  exercises,
  index,
  finishable,
  onClose,
  onJump,
  onAdd,
  onFinish,
}: {
  visible: boolean;
  exercises: WorkoutDto["exercises"];
  index: number;
  finishable: boolean;
  onClose: () => void;
  onJump: (index: number) => void;
  onAdd: () => void;
  onFinish: () => void;
}) {
  const { colors, spacing } = useTheme();
  const reduceMotion = useReduceMotion();
  return (
    <Modal
      testID="all-exercises-modal"
      visible={visible}
      animationType={sheetAnimation(reduceMotion)}
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.lg,
            paddingBottom: spacing.sm,
          }}
        >
          <Text variant="headline" accessibilityRole="header">
            All exercises
          </Text>
          <Button
            label="Done"
            variant="text"
            accessibilityLabel="Close All exercises"
            onPress={onClose}
          />
        </View>
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
        >
          <SectionLabel>{`${exercises.length} ${exercises.length === 1 ? "exercise" : "exercises"}`}</SectionLabel>
          <Surface padded={false}>
            {exercises.map((e, n) => {
              const current = n === index;
              const status = exerciseStatusLabel(e);
              return (
                <Pressable
                  key={e.loggedExerciseId}
                  accessibilityRole="button"
                  accessibilityLabel={`${n + 1}. ${e.performedExerciseName}, ${targetLine(e)}, ${status}${current ? ", current" : ""}`}
                  accessibilityHint="Opens this exercise"
                  accessibilityState={{ selected: current }}
                  onPress={() => onJump(n)}
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.md,
                    minHeight: 60,
                    paddingHorizontal: spacing.lg,
                    paddingVertical: spacing.sm,
                    borderTopWidth: n === 0 ? 0 : 1,
                    borderTopColor: colors.edge,
                    backgroundColor: pressed
                      ? colors.surfaceRaised
                      : current
                        ? tint(colors.primary, 0.08)
                        : "transparent",
                  })}
                >
                  <Text
                    variant="bodyStrong"
                    tone={current ? "primary" : "muted"}
                    style={{ width: 24 }}
                  >
                    {String(n + 1)}
                  </Text>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {e.performedExerciseName}
                    </Text>
                    <Text variant="caption" tone="muted">
                      {targetLine(e)}
                    </Text>
                  </View>
                  <Text
                    variant="caption"
                    tone={status === "Done" ? "primary" : "muted"}
                  >
                    {status}
                  </Text>
                </Pressable>
              );
            })}
          </Surface>
          {/* Every workout (A3b): on a planned one, this workout only. */}
          <Button
            label={WING_IT_COPY.addExercise}
            variant="secondary"
            onPress={onAdd}
          />
          <Button
            label="Finish workout"
            disabled={!finishable}
            onPress={onFinish}
          />
          {!finishable ? (
            <Text variant="caption" tone="muted" align="center">
              Log at least one set before finishing.
            </Text>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}
