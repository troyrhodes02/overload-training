import { Pressable } from "react-native";
import { tabRole } from "./tab-roles";
import { Text } from "./Text";
import { useTheme } from "./ThemeProvider";

/**
 * One muscle-group chip of a picker (Swap, Add, Change, Edit workout, and the
 * plan's exercise picker). Selected is `accentSoft` with `accentEdge` and the
 * accent text, never a solid fill (Overload 2.0 A4b RD-31, OD-15). A tab
 * with its selected state: a button on iOS, where React Native gives `tab`
 * no trait (A6 RD-A6-117), so VoiceOver says it can be tapped.
 */
export function PickerChip({
  label,
  accessibilityLabel,
  selected,
  disabled,
  onPress,
}: {
  label: string;
  /** What VoiceOver reads, when it differs from the label. */
  accessibilityLabel?: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole={tabRole()}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        justifyContent: "center",
        paddingHorizontal: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: selected ? colors.accentEdge : colors.border,
        backgroundColor: selected
          ? colors.accentSoft
          : pressed && !disabled
            ? colors.secondaryPressed
            : colors.card,
      })}
    >
      <Text
        weight="medium"
        style={{ color: selected ? colors.accentText : colors.foreground }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
