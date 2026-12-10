import {
  colors as tokenColors,
  controlHeight,
  elevation,
  font,
  radius,
  typeScale,
  type ColorTokens,
  type TypeRoleName,
} from "@overload/shared/design/tokens";
import {
  statusColors,
  type StatusColorTokens,
} from "@overload/shared/design/status-colors";
import { increasedContrast } from "@overload/shared/design/contrast-mode";
import type { Appearance } from "@overload/shared/appearance/appearance";

/**
 * The native theme (Pitch 21d spec §8, RD-2): a pure mapping of the shared
 * design tokens (Pitch 21b), which are the single visual authority for the
 * web and the app. The only native-only values are the 4-point spacing scale
 * and the font family names of the bundled Geist weights. No color literal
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

/** Geist (Overload 2.0 RD-2), bundled with the app (no network): weight → family. */
export const fontFamily = {
  regular: "Geist_400Regular",
  medium: "Geist_500Medium",
  semibold: "Geist_600SemiBold",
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
 * contrast chore, 2026-11-28; Overload 2.0 A1). The shared tokens stay the
 * visual authority: since Layered, the AA text versions of the accent and of
 * destructive are tokens themselves (`accentText`, `destructiveText`), so
 * only the pressed fills and the selected segment are blended here.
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
  return {
    primaryText: c.accentText,
    destructiveText: c.destructiveText,
    primaryPressed:
      scheme === "light"
        ? mix(c.primary, c.foreground, 0.15)
        : // Deeper but still 3:1 off a dark card (white label 5.6:1).
          mix(c.primary, c.canvas, 0.1),
    secondaryPressed: c.surfaceInset,
    // Layered (design.md §5.1): white on the light track, strong in dark.
    segmentSelected: scheme === "light" ? c.surface : c.surfaceStrong,
  };
}

function themeColors(scheme: Scheme, contrast: boolean): ThemeColors {
  // Increase Contrast (A6 §7.4, §10.2 item 3; RD-A6-23, RD-A6-54): the
  // palette derived from the same tokens, so no token value changes. The
  // control colors are derived from whichever palette is in use.
  const base = contrast
    ? increasedContrast(tokenColors[scheme])
    : tokenColors[scheme];
  return { ...base, ...statusColors[scheme], ...derive(scheme, base) };
}

const THEME_COLORS: Record<
  Scheme,
  Record<"standard" | "increased", ThemeColors>
> = {
  light: {
    standard: themeColors("light", false),
    increased: themeColors("light", true),
  },
  dark: {
    standard: themeColors("dark", false),
    increased: themeColors("dark", true),
  },
};

export type Theme = {
  scheme: Scheme;
  colors: ThemeColors;
  radius: typeof radius;
  spacing: typeof spacing;
  controlHeight: typeof controlHeight;
  /** The Layered primary button height (design.md §4): 52. */
  primaryButtonHeight: number;
  /** The scrim behind sheets and dialogs (Layered `scrim`). */
  overlay: string;
  /** iOS Increase Contrast is on: `colors` is the derived palette (A6). */
  increasedContrast: boolean;
  /** iOS Bold Text is on: `Text` raises its weight one step (A6). */
  boldText: boolean;
};

/** The device accessibility settings a theme follows (A6 §10.2). */
export type ThemeAccessibility = {
  increasedContrast?: boolean;
  boldText?: boolean;
};

export function buildTheme(
  scheme: Scheme,
  a11y: ThemeAccessibility = {},
): Theme {
  const increased = a11y.increasedContrast === true;
  const colors = THEME_COLORS[scheme][increased ? "increased" : "standard"];
  return {
    scheme,
    colors,
    radius,
    spacing,
    controlHeight,
    primaryButtonHeight: controlHeight.xl,
    overlay: colors.scrim,
    increasedContrast: increased,
    boldText: a11y.boldText === true,
  };
}

/**
 * Bold Text (A6 §10.2 item 8): one step heavier. The bundled Geist stops at
 * semibold, so semibold stays semibold. iOS never synthesizes a bold for a
 * custom font, which is why the app does it here.
 */
export function bolderFamily(family: string): string {
  if (family === fontFamily.regular) return fontFamily.medium;
  if (family === fontFamily.medium) return fontFamily.semibold;
  return family;
}

/** The account preference over the device setting (design §3, RD-10). */
export function resolveScheme(
  preference: Appearance,
  system: Scheme | null | undefined,
): Scheme {
  if (preference === "light" || preference === "dark") return preference;
  return system === "dark" ? "dark" : "light";
}

/**
 * A Layered elevation as iOS shadow props (design.md §2.3): the largest
 * shadow of the token's list, since a native view casts one shadow. Spread
 * has no native equivalent, so a negative spread shortens the radius.
 */
export function elevationStyle(
  theme: Theme,
  level: keyof (typeof elevation)["light"],
): {
  shadowColor: string;
  shadowOpacity: number;
  shadowRadius: number;
  shadowOffset: { width: number; height: number };
} {
  const list = elevation[theme.scheme][level];
  const s = list[list.length - 1];
  const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s.color);
  return {
    shadowColor: hex ? `#${hex[1]}` : s.color,
    shadowOpacity: hex?.[2] ? parseInt(hex[2], 16) / 255 : 1,
    shadowRadius: Math.max(1, (s.blur + Math.min(0, s.spread)) / 2),
    shadowOffset: { width: s.x, height: s.y },
  };
}

/** A Layered type role as native text style (design.md §3). */
export function roleStyle(role: TypeRoleName): {
  fontSize: number;
  lineHeight: number;
  fontFamily: string;
  letterSpacing: number;
  textTransform?: "uppercase";
} {
  const r: {
    size: number;
    lineHeight: number;
    weight: 400 | 500 | 600;
    tracking: number;
    uppercase?: true;
  } = typeScale[role];
  return {
    fontSize: r.size,
    lineHeight: r.lineHeight,
    fontFamily:
      r.weight === 600
        ? fontFamily.semibold
        : r.weight === 500
          ? fontFamily.medium
          : fontFamily.regular,
    letterSpacing: Math.round(r.tracking * r.size * 100) / 100,
    ...(r.uppercase ? { textTransform: "uppercase" as const } : null),
  };
}
