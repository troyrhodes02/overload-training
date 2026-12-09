import { Pressable, View } from "react-native";
import type { SymbolViewProps } from "expo-symbols";
import { Symbol } from "./Symbol";
import { Text } from "./Text";
import { mix } from "./theme";
import { useTheme } from "./ThemeProvider";

/**
 * A header capsule (Overload 2.0 design.md §5.1; A4b RD-19): a 44-point
 * pill in the accent text color with an icon and, when labelled, a word
 * ("Edit block", "New block"). Floating chrome, so it sits on `glassSolid`
 * with the glass edge: the app adds no blur of its own (RD-4), and the solid
 * fill is also the Reduce Transparency look. VoiceOver reads the label; the
 * icon is hidden from it.
 */
export function HeaderCapsule({
  icon,
  label,
  showLabel = true,
  hint,
  onPress,
  testID,
}: {
  icon: SymbolViewProps["name"];
  label: string;
  /** False for an icon-only capsule (the label is still spoken). */
  showLabel?: boolean;
  hint?: string;
  onPress: () => void;
  testID?: string;
}) {
  const { colors, controlHeight, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      testID={testID}
      hitSlop={4}
      style={({ pressed }) => ({
        minHeight: controlHeight.touchMin,
        minWidth: controlHeight.touchMin,
        paddingHorizontal: showLabel ? spacing.md + 2 : 0,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: colors.glassEdge,
        // Pressed: a quiet accent wash mixed into the solid glass.
        backgroundColor: pressed
          ? mix(colors.glassSolid, colors.primaryText, 0.08)
          : colors.glassSolid,
        alignItems: "center",
        justifyContent: "center",
      })}
    >
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}
      >
        <Symbol name={icon} size={17} color={colors.primaryText} />
        {showLabel ? (
          <Text weight="semibold" style={{ color: colors.primaryText }}>
            {label}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
