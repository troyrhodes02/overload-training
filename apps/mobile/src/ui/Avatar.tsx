import { View } from "react-native";
import { Symbol } from "./Symbol";
import { useTheme } from "./ThemeProvider";

/**
 * The neutral profile placeholder (Overload 2.0 design.md §5.1): a person
 * glyph in a raised circle with an edge ring. There are no photo avatars
 * (OD-9). Decorative: the name beside it is what's read.
 */
export function PlaceholderAvatar({
  size = 40,
}: {
  size?: 36 | 40 | 88 | 112;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.surfaceRaised,
        borderWidth: 1,
        borderColor: colors.edgeStrong,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Symbol
        name="person.fill"
        size={size * 0.45}
        color={colors.textSecondary}
      />
    </View>
  );
}
