import { Pressable, View } from "react-native";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { mix } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";

export type HelpActionKind = "primary" | "tinted" | "secondary";

/**
 * Help's buttons with a leading icon (design §4, §7, §9; `p3h-helpSearch-*`,
 * `p3h-article-*`): the article's deep link as the one primary action (a
 * solid accent fill, no glow, OD-15), "Read the guide" tinted (`accentSoft`
 * with `accentEdge`), and a second link as a secondary button. Pills at
 * least 44 points tall; the label wraps rather than clipping at large text.
 * A pressed button deepens its fill; nothing fades (no opacity on text).
 */
export function HelpActionButton({
  label,
  symbol,
  kind,
  onPress,
  stretch = false,
  accessibilityHint,
}: {
  label: string;
  /** The mapped SF Symbol (from the shared icon map); none for a plain label. */
  symbol?: string;
  kind: HelpActionKind;
  onPress: () => void;
  /** Full width (large text stacks the buttons, design §9). */
  stretch?: boolean;
  accessibilityHint?: string;
}) {
  const { colors, controlHeight, radius, spacing } = useTheme();
  const look = (pressed: boolean) => {
    if (kind === "primary") {
      return {
        fill: pressed ? colors.primaryPressed : colors.primary,
        edge: undefined,
        label: colors.primaryForeground,
      };
    }
    if (kind === "tinted") {
      return {
        fill: pressed
          ? mix(colors.surfaceRaised, colors.accentText, 0.12)
          : colors.accentSoft,
        edge: colors.accentEdge,
        label: colors.accentText,
      };
    }
    return {
      fill: pressed ? colors.secondaryPressed : colors.surface,
      edge: colors.edgeStrong,
      label: colors.foreground,
    };
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => {
        const l = look(pressed);
        return {
          minHeight: controlHeight.touchMin,
          alignSelf: stretch ? "stretch" : "flex-start",
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
          borderRadius: radius.full,
          backgroundColor: l.fill,
          borderWidth: l.edge ? 1 : 0,
          borderColor: l.edge ?? "transparent",
          justifyContent: "center",
        };
      }}
    >
      {({ pressed }) => {
        const l = look(pressed);
        return (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: spacing.sm,
            }}
          >
            {symbol ? (
              <Symbol name={symbol as never} size={16} color={l.label} />
            ) : null}
            <Text
              variant="bodyStrong"
              style={{ color: l.label, flexShrink: 1 }}
            >
              {label}
            </Text>
          </View>
        );
      }}
    </Pressable>
  );
}
