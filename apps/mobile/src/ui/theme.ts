import {
  colors as tokenColors,
  controlHeight,
  font,
  radius,
  type ColorTokens,
} from "@overload/shared/design/tokens";
import {
  statusColors,
  type StatusColorTokens,
} from "@overload/shared/design/status-colors";
import type { Appearance } from "@overload/shared/appearance/appearance";

/**
 * The native theme (Pitch 21d spec §8, RD-2): a pure mapping of the shared
 * design tokens (Pitch 21b), which are the single visual authority for the
 * web and the app. The only native-only values are the 4-point spacing scale
 * and the font family names of the bundled Inter weights. No color literal
 * lives anywhere else in src/ (a guard test enforces it).
 */

export type Scheme = "light" | "dark";

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** Inter, bundled with the app (no network): weight → family. */
export const fontFamily = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
} as const;
export type FontWeight = keyof typeof fontFamily;

export type FontSize = keyof typeof font.sizes;

/**
 * The in-screen title of a tab (Pitch 21e Checkpoint A, RD-24): one native-
 * only size above the shared 2xl, between iOS body titles and its 34-point
 * large title, as on the approved design canvas. Not a shared token: the web
 * has no equivalent surface.
 */
export const screenTitleSize = { fontSize: 30, lineHeight: 36 } as const;

/**
 * A token color at an opacity, for the quiet tinted fills the design uses
 * (a saved set, a status chip). Always derived from a token, never a new
 * color; `alpha` is 0–1.
 */
export function tint(color: string, alpha: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (!hex) return color;
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `#${hex[1]}${a}`;
}

export function textSize(size: FontSize): {
  fontSize: number;
  lineHeight: number;
} {
  const [fontSize, lineHeight] = font.sizes[size];
  return { fontSize, lineHeight };
}

/**
 * The type size for text a lifter TYPES into. A single-line iOS text field
 * must not carry a line height: UIKit draws the editing text of a field with
 * a fixed line height off its baseline, so the bottoms of letters (g, y, p, @)
 * are clipped while the field is focused and look fine once it isn't
 * (owner report, sign-in email, 2026-11-18). The field then sizes its line
 * from the font itself, at every Dynamic Type size. A multiline field wraps
 * like ordinary text and keeps the line height.
 */
export function inputTextSize(
  size: FontSize,
  opts: { multiline?: boolean } = {},
): { fontSize: number; lineHeight?: number } {
  const [fontSize, lineHeight] = font.sizes[size];
  return opts.multiline ? { fontSize, lineHeight } : { fontSize };
}

/**
 * Two token colors blended: `t` of the way from `from` toward `to` (0–1),
 * opaque. Like `tint`, it derives from tokens and never adds a color.
 */
export function mix(from: string, to: string, t: number): string {
  const a = /^#([0-9a-f]{6})$/i.exec(from);
  const b = /^#([0-9a-f]{6})$/i.exec(to);
  if (!a || !b) return from;
  const k = Math.min(1, Math.max(0, t));
  let out = "#";
  for (let i = 0; i < 6; i += 2) {
    const x = parseInt(a[1].slice(i, i + 2), 16);
    const y = parseInt(b[1].slice(i, i + 2), 16);
    out += Math.round(x + (y - x) * k)
      .toString(16)
      .padStart(2, "0");
  }
  return out;
}

/**
 * Colors the native controls derive from the tokens (dark-mode button
 * contrast chore, 2026-11-28). The shared tokens stay the visual authority
 * and tokens.ts is not edited (it is a native fingerprint input, OVE-209).
 *
 * Dark mode's primary (#1a66ff) is right as a fill under white text (4.8:1)
 * but measures 3.6–4.1:1 as TEXT on the dark surfaces, under the 4.5:1 a
 * label needs; destructive measures 4.3:1 on a gray surface. Light mode
 * already passes, so its values are the tokens unchanged.
 */
export type DerivedColors = {
  /** The accent as text: text buttons, links, header actions, the tab tint. */
  primaryText: string;
  /** Destructive as text: destructive text buttons and error copy. */
  destructiveText: string;
  /** A primary button while pressed: a deeper fill, so its label stays AA. */
  primaryPressed: string;
  /** A secondary button while pressed. */
  secondaryPressed: string;
  /** The selected segment's fill, raised off the segmented control's track. */
  segmentSelected: string;
};

/** The shared color tokens, the status colors kept outside tokens.ts, and
 * the derived control colors. */
export type ThemeColors = ColorTokens & StatusColorTokens & DerivedColors;

function derive(scheme: Scheme, c: ColorTokens): DerivedColors {
  if (scheme === "light") {
    return {
      primaryText: c.primary,
      destructiveText: c.destructive,
      primaryPressed: mix(c.primary, c.foreground, 0.15),
      secondaryPressed: mix(c.secondary, c.foreground, 0.08),
      segmentSelected: c.card,
    };
  }
  return {
    primaryText: mix(c.primary, c.foreground, 0.25),
    destructiveText: mix(c.destructive, c.foreground, 0.15),
    primaryPressed: mix(c.primary, c.background, 0.15),
    secondaryPressed: mix(c.secondary, c.foreground, 0.08),
    segmentSelected: mix(c.secondary, c.foreground, 0.2),
  };
}

const THEME_COLORS: Record<Scheme, ThemeColors> = {
  light: {
    ...tokenColors.light,
    ...statusColors.light,
    ...derive("light", tokenColors.light),
  },
  dark: {
    ...tokenColors.dark,
    ...statusColors.dark,
    ...derive("dark", tokenColors.dark),
  },
};

export type Theme = {
  scheme: Scheme;
  colors: ThemeColors;
  radius: typeof radius;
  spacing: typeof spacing;
  controlHeight: typeof controlHeight;
  /** Primary buttons on account screens: 44 + 4 for thumb reach (design §3). */
  primaryButtonHeight: number;
  /** The token overlay (rgba black at 50%). */
  overlay: string;
};

export function buildTheme(scheme: Scheme): Theme {
  return {
    scheme,
    colors: THEME_COLORS[scheme],
    radius,
    spacing,
    controlHeight,
    primaryButtonHeight: controlHeight.lg + 4,
    overlay: "rgba(0, 0, 0, 0.5)",
  };
}

/** The account preference over the device setting (design §3, RD-10). */
export function resolveScheme(
  preference: Appearance,
  system: Scheme | null | undefined,
): Scheme {
  if (preference === "light" || preference === "dark") return preference;
  return system === "dark" ? "dark" : "light";
}
