import { ActionSheetIOS, Pressable } from "react-native";
import type { EquipmentValue } from "@overload/shared/exercises/taxonomy";
import {
  formatStep,
  stepChipLabel,
  stepSpoken,
  stepSuggestionLine,
  weightSteps,
} from "@overload/shared/logging/increments";
import { haptic } from "../ui/haptics";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { useLargeText } from "../ui/dynamic-type";

/** The step sheet's rows: "2.5 lb", "5 lb ✓", "10 lb", then Cancel. */
export function stepSheetOptions(
  equipment: EquipmentValue | null | undefined,
  step: number,
): { options: string[]; steps: number[] } {
  const steps = [...weightSteps(equipment).options];
  return {
    steps,
    options: [
      ...steps.map((s) => `${formatStep(s)} lb${s === step ? " ✓" : ""}`),
      "Cancel",
    ],
  };
}

/**
 * The step chip between − and + (Overload 2.0 OD-13, design §9.4): "± 5" (RD-A3-23).
 * It opens the native action sheet with the equipment's steps; choosing one
 * changes what − and + do, never the value in the box. Typing always works.
 */
export function StepChip({
  equipment,
  step,
  disabled,
  onChange,
}: {
  equipment: EquipmentValue | null | undefined;
  step: number;
  disabled?: boolean;
  onChange: (step: number) => void;
}) {
  const { colors, radius, spacing } = useTheme();
  const large = useLargeText();
  function open() {
    const { options, steps } = stepSheetOptions(equipment, step);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: "Step for − and +",
        message: stepSuggestionLine(equipment),
        options,
        cancelButtonIndex: steps.length,
      },
      (index) => {
        const chosen = steps[index];
        if (chosen === undefined || chosen === step) return;
        void haptic.selection();
        onChange(chosen);
      },
    );
  }
  return (
    <Pressable
      testID="step-chip"
      accessibilityRole="button"
      accessibilityLabel={`Weight step, ${stepSpoken(step)}`}
      accessibilityHint="Changes how much minus and plus move the weight. The weight stays as it is."
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={open}
      hitSlop={6}
      style={({ pressed }) => ({
        minHeight: 32,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.full,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? colors.surfaceInset : colors.surface,
        borderWidth: 1,
        borderColor: colors.edgeStrong,
      })}
    >
      {/* One line at ordinary sizes; at accessibility sizes it wraps
          rather than truncating the step (A6 RD-A6-31). */}
      <Text size="sm" weight="semibold" numberOfLines={large ? undefined : 1}>
        {`${stepChipLabel(step)} ⌄`}
      </Text>
    </Pressable>
  );
}
