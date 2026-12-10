import { useWindowDimensions, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Text } from "./Text";
import { useTheme } from "./ThemeProvider";

/**
 * The most a ring that does not grow with text may grow (OVE-352 review):
 * the workout card's, the exercise card's and the summary's set rings keep
 * their place in a header at accessibility sizes.
 */
export const RING_FIXED_MAX_SCALE = 1.35;

/**
 * The ring's box at the lifter's text size (Overload 2.0 A3, RD-A3-32). A
 * ring that grows with text (`growWithText`: the goal rings, whose card
 * stacks at large sizes) grows with the font scale; every other ring grows at
 * most to `RING_FIXED_MAX_SCALE`. Neither shrinks below `size`. The labels'
 * text grows by the same factor as the box and no more (`scale`, their
 * `maxFontSizeMultiplier`), so "86%" always fits on one line.
 */
export function ringGeometry(
  size: number,
  stroke: number,
  fontScale: number,
  opts: { growWithText?: boolean } = {},
) {
  const text = Math.max(1, Number.isFinite(fontScale) ? fontScale : 1);
  const scale = opts.growWithText ? text : Math.min(text, RING_FIXED_MAX_SCALE);
  return {
    scale,
    box: Math.round(size * scale),
    stroke: stroke * scale,
    labelSize: Math.max(12, Math.round(size * 0.24)),
    labelLineHeight: Math.max(16, Math.round(size * 0.3)),
  };
}

/**
 * The Layered progress ring (Overload 2.0 design.md §5.1): a 4-point
 * `edgeStrong` track and an accent arc with round caps from 12 o'clock. The
 * centre shows one line ("1 of 3", "86%"); `accessibilityLabel` says it in
 * words ("1 of 3 sets logged", "86 percent of goal"), and that label is all
 * VoiceOver reads (A6 §10.2 item 5, RD-A6-30): the ring is one accessible
 * element, so its centre text is never read on its own, and no separate
 * value repeats the number (RD-A6-111). The arc is drawn at its
 * final value (no animation here), which is also the Reduce Motion behaviour.
 */
export function Ring({
  value,
  size: baseSize = 56,
  label,
  sublabel,
  accessibilityLabel,
  stroke: baseStroke = 4,
  growWithText = false,
}: {
  /** 0–1. */
  value: number;
  size?: number;
  /** The centre text (one line, or the value over `sublabel`). */
  label: string;
  /** A second, smaller line ("of 12"): the workout card's set ring. */
  sublabel?: string;
  accessibilityLabel: string;
  stroke?: number;
  /**
   * Grow the whole ring with the lifter's text size (a goal ring, whose card
   * stacks at large sizes). Off: the ring grows at most 1.35×.
   */
  growWithText?: boolean;
  /**
   * Nothing measured yet (a goal with no performance). The ring never
   * announces a number of its own (A6), so VoiceOver never says "0 percent"
   * (the "never 0%" rule); the label says what is true.
   */
  unmeasured?: boolean;
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const g = ringGeometry(baseSize, baseStroke, fontScale, { growWithText });
  const size = g.box;
  const stroke = g.stroke;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const v = Math.min(1, Math.max(0, value));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      testID="ring"
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg
        width={size}
        height={size}
        style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.edgeStrong}
          strokeWidth={stroke}
          fill="none"
        />
        {v > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.primary}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - v)}
            fill="none"
          />
        ) : null}
      </Svg>
      {sublabel ? (
        <View style={{ alignItems: "center" }}>
          <Text
            variant="headline"
            numberOfLines={1}
            maxFontSizeMultiplier={g.scale}
            testID="ring-value"
            style={{
              fontSize: Math.max(15, Math.round(baseSize * 0.3)),
              lineHeight: Math.max(18, Math.round(baseSize * 0.34)),
            }}
          >
            {label}
          </Text>
          <Text
            variant="caption"
            tone="muted"
            numberOfLines={1}
            maxFontSizeMultiplier={g.scale}
            testID="ring-sublabel"
            style={{ fontSize: 11, lineHeight: 13 }}
          >
            {sublabel}
          </Text>
        </View>
      ) : (
        <Text
          variant="bodyStrong"
          numberOfLines={1}
          adjustsFontSizeToFit={false}
          maxFontSizeMultiplier={g.scale}
          testID="ring-label"
          style={{
            fontSize: g.labelSize,
            lineHeight: g.labelLineHeight,
          }}
        >
          {label}
        </Text>
      )}
    </View>
  );
}
