import {
  ActivityIndicator,
  Pressable,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Text } from "./Text";
import { mix, tint, type Theme } from "./theme";
import { useTheme } from "./ThemeProvider";

export type ButtonVariant =
  "primary" | "secondary" | "destructive" | "text" | "destructive-text";

export type ButtonProps = Omit<PressableProps, "children" | "style"> & {
  label: string;
  variant?: ButtonVariant;
  loading?: boolean;
  /** Primary account actions are 48 tall (design §3); others 44. */
  size?: "md" | "lg";
  /**
   * Caps the label's lines; a longer label ends in an ellipsis inside the
   * button's width. The accessibility label stays the whole `label`.
   */
  numberOfLines?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * The colors of one button state (dark-mode button contrast chore). Pure, so
 * a test measures every variant's label against its effective background in
 * both appearances. Pressing deepens the fill (or, for a text button, lays a
 * quiet accent wash behind a slightly stronger label) instead of fading the
 * whole button, so the label stays at AA while a finger is on it. Disabled
 * (and loading) is the Layered inactive look, as on the web (A1-16): a
 * filled button turns `surfaceInset` with a `textSecondary` label, a text
 * button keeps no fill with a `textSecondary` label. Never a fade, and the
 * pressed look never applies.
 */
export function buttonAppearance(
  theme: Theme,
  variant: ButtonVariant,
  state: { pressed?: boolean; disabled?: boolean } = {},
): { background: string; label: string; opacity: number } {
  const { colors } = theme;
  const pressed = !!state.pressed && !state.disabled;
  const opacity = 1;
  if (state.disabled) {
    return {
      background: isFilled(variant) ? colors.surfaceInset : "transparent",
      label: colors.textSecondary,
      opacity,
    };
  }
  switch (variant) {
    case "primary":
      return {
        background: pressed ? colors.primaryPressed : colors.primary,
        label: colors.primaryForeground,
        opacity,
      };
    case "destructive":
      // The irreversible action (delete account): a solid destructive fill.
      // Pressed moves the fill away from its label: deeper under the white
      // light-mode label, lighter under the near-black dark-mode one.
      return {
        background: pressed
          ? mix(colors.destructive, colors.foreground, 0.15)
          : colors.destructive,
        label: colors.destructiveForeground,
        opacity,
      };
    case "secondary":
      return {
        background: pressed ? colors.secondaryPressed : colors.secondary,
        label: colors.secondaryForeground,
        opacity,
      };
    case "text":
    case "destructive-text": {
      const label =
        variant === "text" ? colors.primaryText : colors.destructiveText;
      return {
        background: pressed ? tint(label, 0.08) : "transparent",
        // Toward the foreground: deeper in light, brighter in dark, so the
        // label gains contrast as the wash goes down behind it.
        label: pressed ? mix(label, colors.foreground, 0.2) : label,
        opacity,
      };
    }
  }
}

/** Primary, secondary and destructive are filled pills; the rest are text. */
function isFilled(variant: ButtonVariant): boolean {
  return (
    variant === "primary" ||
    variant === "secondary" ||
    variant === "destructive"
  );
}

/**
 * One button for the app: primary, secondary, and text variants, in the
 * Layered shape (Overload 2.0 design.md §5.1): a pill, the primary at 52 as a
 * solid accent fill with no glow or shadow (OD-15, OVE-347: iOS has no
 * shadow spread, so a glow reads as a halo), the secondary on a raised
 * surface with an edge.
 */
export function Button({
  label,
  variant = "primary",
  loading = false,
  size = "lg",
  numberOfLines,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const { colors, radius } = theme;
  const isDisabled = disabled || loading;
  const filled = isFilled(variant);
  const height =
    size === "lg" && filled
      ? theme.primaryButtonHeight
      : theme.controlHeight.touchMin;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      disabled={isDisabled}
      hitSlop={filled ? undefined : 4}
      style={({ pressed }) => {
        const look = buttonAppearance(theme, variant, {
          pressed,
          disabled: !!isDisabled,
        });
        return [
          {
            minHeight: height,
            borderRadius: radius.full,
            backgroundColor: look.background,
            ...(variant === "secondary"
              ? { borderWidth: 1, borderColor: colors.edgeStrong }
              : null),
            paddingHorizontal: filled ? 20 : 4,
            alignItems: "center",
            justifyContent: "center",
            opacity: look.opacity,
          },
          style,
        ];
      }}
      {...rest}
    >
      {({ pressed }) => (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            maxWidth: "100%",
          }}
        >
          {loading ? (
            <ActivityIndicator
              size="small"
              // Loading is disabled, so the spinner takes the inactive label.
              color={buttonAppearance(theme, variant, { disabled: true }).label}
            />
          ) : null}
          <Text
            weight={
              variant === "primary" || variant === "destructive"
                ? "semibold"
                : "medium"
            }
            numberOfLines={numberOfLines}
            ellipsizeMode="tail"
            style={[
              {
                color: buttonAppearance(theme, variant, {
                  pressed,
                  disabled: !!isDisabled,
                }).label,
              },
              numberOfLines ? { flexShrink: 1 } : undefined,
            ]}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
