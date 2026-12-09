import { useWindowDimensions, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Text } from "./Text";
import { useTheme } from "./ThemeProvider";

/**
 * The ring's box at the lifter's text size (Overload 2.0 A3, RD-A3-32): the
 * centre label follows Dynamic Type, so the box and stroke grow with the font
 * scale (never shrink below `size`) and the label always fits on one line —
 * "86%" never truncates. The label's own font size stays the base one: the
 * system scales it by the same factor as the box.
 */
export function ringGeometry(size: number, stroke: number, fontScale: number) {
  const scale = Math.max(1, Number.isFinite(fontScale) ? fontScale : 1);
  const box = Math.round(size * scale);
  return {
    box,
    stroke: stroke * scale,
    labelSize: Math.max(12, Math.round(size * 0.24)),
    labelLineHeight: Math.max(16, Math.round(size * 0.3)),
  };
}

/**
 * The Layered progress ring (Overload 2.0 design.md §5.1): a 4-point
 * `edgeStrong` track and an accent arc with round caps from 12 o'clock. The
 * centre shows one line ("1 of 3", "86%"); `accessibilityLabel` says it in
 * words ("1 of 3 sets logged", "86 percent of goal"). The arc is drawn at its
 * final value (no animation here), which is also the Reduce Motion behaviour.
 */
export function Ring({
  value,
  size: baseSize = 56,
  label,
  sublabel,
  accessibilityLabel,
  stroke: baseStroke = 4,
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
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const g = ringGeometry(baseSize, baseStroke, fontScale);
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
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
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
