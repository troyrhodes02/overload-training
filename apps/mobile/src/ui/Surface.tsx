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

/** Style keys that place the card; they go on the outer (shadow) view. */
const OUTER_KEYS = new Set([
  "margin",
  "marginTop",
  "marginBottom",
  "marginLeft",
  "marginRight",
  "marginHorizontal",
  "marginVertical",
  "marginStart",
  "marginEnd",
  "flex",
  "flexGrow",
  "flexShrink",
  "flexBasis",
  "alignSelf",
  "width",
  "height",
  "minWidth",
  "maxWidth",
  "minHeight",
  "maxHeight",
  "position",
  "top",
  "bottom",
  "left",
  "right",
  "zIndex",
  "transform",
  "opacity",
]);

function splitStyle(style: StyleProp<ViewStyle>) {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(flat))
    (OUTER_KEYS.has(k) ? outer : inner)[k] = v;
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

/**
 * The one card surface, in the Layered shape (Overload 2.0 design.md §5.1;
 * first Pitch 21e RD-24): the surface color with, in dark, a vertical
 * gradient from `surfaceTop` drawn with react-native-svg (RD-4), the card
 * ring, the card radius (20) and the card elevation. Light cards are flat
 * white. `tone="attention"` outlines a card that needs the lifter (a missed
 * workout); nothing else changes color.
 *
 * iOS clips a layer's shadow with its content, so an unpadded card (whose
 * rows reach the rounded edge) is two views: the outer one places the card
 * and casts the shadow, the inner one clips (A1 review). A caller's own
 * `backgroundColor` replaces the gradient instead of sitting under it.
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
  const { outer, inner } = splitStyle(style);
  const ownFill = inner.backgroundColor !== undefined;
  const face: ViewStyle = {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: tone === "attention" ? colors.attention : colors.cardRing,
    padding: padded ? spacing.lg : 0,
  };
  const gradient =
    theme.scheme === "dark" && !ownFill ? (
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
    ) : null;

  if (padded) {
    return (
      <View
        {...viewProps}
        style={[face, elevationStyle(theme, "card"), outer, inner]}
      >
        {gradient}
        {children}
      </View>
    );
  }
  return (
    <View
      {...viewProps}
      style={[
        {
          borderRadius: radius.card,
          backgroundColor: colors.surface,
          ...elevationStyle(theme, "card"),
        },
        outer,
      ]}
    >
      <View
        style={[
          face,
          { overflow: "hidden" },
          outer.height !== undefined || outer.flex !== undefined
            ? { flexGrow: 1 }
            : null,
          inner,
        ]}
      >
        {gradient}
        {children}
      </View>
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
