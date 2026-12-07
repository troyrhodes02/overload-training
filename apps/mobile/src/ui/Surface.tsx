import { useId } from "react";
import {
  StyleSheet,
  View,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Text } from "./Text";
import { elevationStyle, tint } from "./theme";
import { useTheme } from "./ThemeProvider";

/**
 * The one card surface, in the Layered shape (Overload 2.0 design.md §5.1;
 * first Pitch 21e RD-24): the surface color with, in dark, a vertical
 * gradient from `surfaceTop` drawn with react-native-svg (RD-4), the strong
 * edge, the card radius (20) and the card elevation. Light cards are flat
 * white. `tone="attention"` outlines a card that needs the lifter (a missed
 * workout); nothing else changes color.
 */
export function Surface({
  tone = "default",
  padded = true,
  style,
  ...rest
}: ViewProps & {
  tone?: "default" | "attention";
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const { colors, radius, spacing } = theme;
  const gradientId = `card-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const { children, ...viewProps } = rest;
  return (
    <View
      {...viewProps}
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.card,
          borderWidth: 1,
          borderColor:
            tone === "attention" ? colors.attention : colors.edgeStrong,
          padding: padded ? spacing.lg : 0,
          overflow: padded ? undefined : "hidden",
          ...elevationStyle(theme, "card"),
        },
        style,
      ]}
    >
      {theme.scheme === "dark" ? (
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          width="100%"
          height="100%"
        >
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.surfaceTop} />
              <Stop offset="1" stopColor={colors.surface} />
            </LinearGradient>
          </Defs>
          <Rect
            width="100%"
            height="100%"
            rx={radius.card - 1}
            fill={`url(#${gradientId})`}
          />
        </Svg>
      ) : null}
      {children}
    </View>
  );
}

export type ChipTone =
  | "primary"
  | "muted"
  | "attention"
  | "progress"
  /** A reactive Deload and a stalled lift (Pitch 21g), never a deload week. */
  | "deload";

/** A small status chip: "Ready", "Done", "Skipped" (always words, never color alone). */
export function Chip({
  label,
  tone = "muted",
}: {
  label: string;
  tone?: ChipTone;
}) {
  const { colors, spacing } = useTheme();
  // Layered tag pairs (design.md §2.2): every pair reads at AA in both
  // appearances (apps/web/tests/unit/layered-design-system.test.ts).
  const [fill, color] =
    tone === "primary"
      ? [colors.accentSoft, colors.accentText]
      : tone === "attention"
        ? [tint(colors.attention, 0.14), colors.attention]
        : tone === "progress"
          ? [colors.progressFill, colors.progressText]
          : tone === "deload"
            ? [colors.deloadFill, colors.deloadText]
            : [colors.surfaceRaised, colors.textSecondary];
  return (
    <View
      style={{
        alignSelf: "flex-start",
        paddingHorizontal: spacing.sm + 2,
        paddingVertical: 4,
        borderRadius: 999,
        backgroundColor: fill,
      }}
    >
      <Text size="xs" weight="semibold" style={{ color }}>
        {label}
      </Text>
    </View>
  );
}
