import type { ComponentRef, Ref } from "react";
import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import type { TypeRoleName } from "@overload/shared/design/tokens";
import {
  bolderFamily,
  fontFamily,
  roleStyle,
  textSize,
  type FontSize,
  type FontWeight,
} from "./theme";
import { useTheme } from "./ThemeProvider";

export type TextTone =
  "default" | "muted" | "primary" | "destructive" | "inverse";

export type { TypeRoleName };

export type TextProps = RNTextProps & {
  size?: FontSize;
  weight?: FontWeight;
  /**
   * A Layered type role (Overload 2.0 design.md §3); not React Native's
   * accessibility `role`. When set it decides the
   * size, line height, weight and tracking, and `size`/`weight` are ignored.
   */
  variant?: TypeRoleName;
  tone?: TextTone;
  align?: "left" | "center" | "right";
  /** The host text, for focus (the tour moves VoiceOver to a card's title). */
  ref?: Ref<ComponentRef<typeof RNText>>;
};

/**
 * Geist at a token size and weight (Overload 2.0 design.md §3). The weight picks the bundled
 * family, so iOS never synthesizes a bold. Numbers are always tabular. With
 * iOS Bold Text on, the family is one step heavier (A6 §10.2 item 8).
 */
export function Text({
  size = "base",
  weight = "regular",
  variant,
  tone = "default",
  align,
  style,
  ...rest
}: TextProps) {
  const { colors, boldText } = useTheme();
  const type = variant
    ? roleStyle(variant)
    : { ...textSize(size), fontFamily: fontFamily[weight] };
  const color = {
    default: colors.foreground,
    muted: colors.mutedForeground,
    // Derived text colors: AA on every surface in both appearances.
    primary: colors.primaryText,
    destructive: colors.destructiveText,
    inverse: colors.primaryForeground,
  }[tone];
  return (
    <RNText
      {...rest}
      style={[
        {
          ...type,
          fontFamily: boldText
            ? bolderFamily(type.fontFamily)
            : type.fontFamily,
          color,
          fontVariant: ["tabular-nums"],
          textAlign: align,
        },
        style,
      ]}
    />
  );
}
