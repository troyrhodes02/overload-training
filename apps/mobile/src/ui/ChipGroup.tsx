import { Pressable, ScrollView, View } from "react-native";
import { haptic } from "./haptics";
import { Text } from "./Text";
import { useTheme } from "./ThemeProvider";

export type ChipOption<T extends string> = { value: T; label: string };

/**
 * Selectable chips (Pitch 21h design §10): one choice or several, wrapping or
 * in one horizontal row. Every option is 44 points tall. One choice is a
 * radio group of radios, several a group of checkboxes, each with its
 * checked state (A6 §10.2 item 5, RD-A6-30). On iOS each chip says "radio
 * button" or "checkbox" and its state in its value; the group's role and
 * label carry no trait there and are not spoken (RD-A6-113, RD-A6-117), so
 * the label is for Android. Used for the library's muscle filter and the
 * new-exercise form.
 */
export function ChipGroup<T extends string>({
  label,
  options,
  selected,
  onToggle,
  layout = "wrap",
  disabled = false,
  multiple = false,
}: {
  /** The group's accessible name ("Primary muscle"). */
  label: string;
  options: readonly ChipOption<T>[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  layout?: "wrap" | "row";
  disabled?: boolean;
  /** Several can be chosen at once (checkboxes, not radios). */
  multiple?: boolean;
}) {
  const { colors, spacing, controlHeight } = useTheme();
  const chips = options.map((o) => {
    const on = selected.includes(o.value);
    return (
      <Pressable
        key={o.value}
        accessibilityRole={multiple ? "checkbox" : "radio"}
        accessibilityLabel={o.label}
        accessibilityState={{ checked: on, disabled }}
        disabled={disabled}
        onPress={() => {
          void haptic.selection();
          onToggle(o.value);
        }}
        style={({ pressed }) => ({
          minHeight: controlHeight.touchMin,
          justifyContent: "center",
          paddingHorizontal: spacing.md,
          borderRadius: 999,
          // Overload 2.0 A4b RD-31 (OD-15): one selection style, accentSoft
          // with accentEdge, never a solid fill. Pressing an unselected chip
          // deepens its fill rather than fading the label.
          borderWidth: 1,
          borderColor: on ? colors.accentEdge : "transparent",
          backgroundColor: on
            ? colors.accentSoft
            : pressed && !disabled
              ? colors.secondaryPressed
              : colors.secondary,
          // A chip keeps its quieter disabled fade (OD-15: small controls).
          opacity: disabled ? 0.5 : 1,
        })}
      >
        <Text
          size="sm"
          weight="medium"
          style={{ color: on ? colors.accentText : colors.foreground }}
        >
          {o.label}
        </Text>
      </Pressable>
    );
  });
  if (layout === "row") {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        accessibilityRole={multiple ? undefined : "radiogroup"}
        accessibilityLabel={label}
        contentContainerStyle={{ gap: spacing.sm }}
      >
        {chips}
      </ScrollView>
    );
  }
  return (
    <View
      accessibilityRole={multiple ? undefined : "radiogroup"}
      accessibilityLabel={label}
      style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}
    >
      {chips}
    </View>
  );
}
