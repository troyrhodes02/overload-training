import { Pressable } from "react-native";
import type { SymbolViewProps } from "expo-symbols";
import { tint } from "./theme";
import { Symbol } from "./Symbol";
import { useTheme } from "./ThemeProvider";

/**
 * An icon-only action (Pitch 28 R1, design §16.2): a navigation-bar share
 * icon, 44 × 44 points, in the accent at text contrast. The label is what
 * VoiceOver reads; the icon itself is hidden from it.
 */
export function IconButton({
  icon,
  label,
  hint,
  onPress,
  disabled = false,
  testID,
}: {
  icon: SymbolViewProps["name"];
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  const { colors, controlHeight, radius } = useTheme();
  const size = controlHeight.touchMin;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: radius.lg,
        backgroundColor:
          pressed && !disabled ? tint(colors.primaryText, 0.08) : "transparent",
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <Symbol name={icon} size={20} color={colors.primaryText} />
    </Pressable>
  );
}
