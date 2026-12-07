/**
 * Overload's design tokens as plain values: the Overload 2.0 Layered design
 * system (docs/pitches/overload-2-0/o2-00-design-governance/design.md), shared
 * by the web and the iPhone app. The web styles with Tailwind and shadcn/ui
 * from apps/web/src/app/globals.css; a test (apps/web/tests/unit/
 * design-tokens.test.ts) keeps that file and these values equal, and the
 * native theme maps them (apps/mobile/src/ui/theme.ts).
 *
 * Since Overload 2.0 A1 this file is NOT a native fingerprint input: the
 * splash colors app.config.ts reads live in ./splash.ts. Values only: no CSS,
 * no React, no platform style objects. Lengths are density-independent pixels
 * (CSS px on the web, points on iOS). `#RRGGBBAA` works on both clients.
 */

/**
 * The semantic color tokens of one appearance (globals.css custom
 * properties, kebab-cased). The shadcn/ui names stay, mapped onto the Layered
 * values (Overload 2.0 RD-3): Layered `text` is `foreground`, Layered
 * `accent` (the blue) is `primary`, Layered `onAccent` is
 * `primaryForeground`. shadcn's own `accent` is the quiet hover surface.
 */
export type ColorTokens = {
  // shadcn/ui names
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  border: string;
  input: string;
  ring: string;
  /** Status: ready to go up (progress tag text). */
  progress: string;
  /** Status: deload, and a stalled lift (tag text). */
  deload: string;

  // Layered surfaces and text (design.md §2.1)
  canvas: string;
  surface: string;
  /** Top stop of a dark card's vertical gradient; equal to surface in light. */
  surfaceTop: string;
  surfaceRaised: string;
  surfaceInset: string;
  surfaceStrong: string;
  edge: string;
  edgeStrong: string;
  /** The card's 1 px ring (design.md §2.3 elevation.card). */
  cardRing: string;
  /** Input and control outlines: 3:1 against every surface (§2.4). */
  inputEdge: string;
  highlight: string;
  textSecondary: string;
  scrim: string;

  // Layered accent and status (design.md §2.2)
  accentText: string;
  accentSoft: string;
  accentEdge: string;
  progressText: string;
  progressFill: string;
  deloadText: string;
  deloadFill: string;
  deloadSegment: string;
  recordText: string;
  recordFill: string;
  destructiveText: string;
  onDestructive: string;

  // Materials (design.md §2.3)
  glass: string;
  glassSolid: string;
  glassEdge: string;
  /** The 1 px line at the top of a hero card (§2.3), its centre colour. */
  topLight: string;
  /** The optional radial wash at the top of a tab root (§2.1). */
  canvasWash: string;
};

const darkLayered = {
  canvas: "#090a0d",
  surface: "#14171d",
  surfaceTop: "#20242d",
  surfaceRaised: "#1f232b",
  surfaceInset: "#272c35",
  surfaceStrong: "#30353f",
  edge: "#ffffff14",
  edgeStrong: "#ffffff21",
  cardRing: "#ffffff21",
  inputEdge: "#707989",
  highlight: "#ffffff0f",
  text: "#f2f4f8",
  textSecondary: "#9aa3b2",
  scrim: "#000000a6",
  accent: "#1a66ff",
  accentText: "#6a9bff",
  accentSoft: "#1a66ff29",
  accentEdge: "#6a9bff8c",
  progressText: "#73d9a6",
  progressFill: "#173226",
  deloadText: "#f2bf66",
  deloadFill: "#3a2c10",
  deloadSegment: "#d99a2b",
  recordText: "#6a9bff",
  recordFill: "#1a66ff29",
  destructive: "#e5484d",
  destructiveText: "#f07478",
  onDestructive: "#090a0d",
  glass: "#1c1f26b8",
  glassSolid: "#1c1f26",
  glassEdge: "#ffffff1a",
  topLight: "#a0c3ffcc",
  canvasWash: "#1a66ff1a",
} as const;

const lightLayered = {
  canvas: "#eef1f6",
  surface: "#ffffff",
  surfaceTop: "#ffffff",
  surfaceRaised: "#f4f6fa",
  surfaceInset: "#eceff4",
  surfaceStrong: "#e1e5ec",
  edge: "#0c122014",
  edgeStrong: "#0c12201f",
  cardRing: "#0c12201a",
  inputEdge: "#808999",
  highlight: "#ffffffff",
  text: "#0c1220",
  textSecondary: "#566074",
  scrim: "#0c122066",
  accent: "#0159fd",
  accentText: "#0050e0",
  accentSoft: "#0159fd14",
  accentEdge: "#0159fd80",
  progressText: "#1a7349",
  progressFill: "#e3f3ea",
  deloadText: "#8a5a0b",
  deloadFill: "#fcf1da",
  deloadSegment: "#d99a2b",
  recordText: "#0050e0",
  recordFill: "#0159fd14",
  destructive: "#b42318",
  destructiveText: "#b42318",
  onDestructive: "#ffffff",
  glass: "#ffffffb8",
  glassSolid: "#ffffff",
  glassEdge: "#0c122017",
  topLight: "#0159fd4d",
  canvasWash: "#0159fd17",
} as const;

type Layered = { [K in keyof typeof darkLayered]: string };

/** The shadcn/ui names, mapped onto one appearance's Layered values. */
function withShadcnNames(l: Layered, popover: string): ColorTokens {
  const { text, accent, destructive, ...layered } = l;
  return {
    background: l.canvas,
    foreground: text,
    card: l.surface,
    cardForeground: text,
    popover,
    popoverForeground: text,
    primary: accent,
    primaryForeground: "#ffffff",
    secondary: l.surfaceRaised,
    secondaryForeground: text,
    muted: l.surfaceRaised,
    mutedForeground: l.textSecondary,
    accent: l.surfaceInset,
    accentForeground: text,
    destructive,
    destructiveForeground: l.onDestructive,
    border: l.edgeStrong,
    input: l.inputEdge,
    ring: accent,
    progress: l.progressText,
    deload: l.deloadText,
    ...layered,
  };
}

export const colors: {
  readonly light: ColorTokens;
  readonly dark: ColorTokens;
} = {
  light: withShadcnNames(lightLayered, lightLayered.surface),
  dark: withShadcnNames(darkLayered, darkLayered.surfaceRaised),
};

/**
 * Corner radii (design.md §4). `sm`–`xl` are the web's `--radius` (lg, 12)
 * and its steps, used by the shadcn/ui primitives; the named radii are the
 * Layered component shapes. Pills use `full`.
 */
export const radius = {
  sm: 8,
  md: 10,
  lg: 12,
  xl: 16,
  control: 12,
  panel: 16,
  card: 20,
  sheet: 28,
  full: 9999,
} as const;

/** The 4-point spacing scale (design.md §4). */
export const space = [2, 4, 8, 12, 16, 20, 24, 32, 48] as const;

/**
 * Geist, three weights only (RD-2, P0-4). `sizes` are the general scale the
 * existing screens use, as [font size, line height]; `type` holds the
 * Layered roles (design.md §3).
 */
export const font = {
  family: "Geist",
  weights: { regular: 400, medium: 500, semibold: 600 },
  sizes: {
    xs: [12, 16],
    sm: [14, 20],
    base: [16, 24],
    lg: [18, 28],
    xl: [20, 28],
    "2xl": [24, 32],
  },
  /** Every number uses tabular figures. */
  tabularNumerals: true,
} as const;

export type TypeRole = {
  size: number;
  lineHeight: number;
  weight: 400 | 500 | 600;
  /** Letter spacing in em. */
  tracking: number;
  uppercase?: true;
};

/** The Layered type roles (design.md §3). */
export const typeScale = {
  display: { size: 48, lineHeight: 56, weight: 500, tracking: -0.04 },
  title1: { size: 28, lineHeight: 34, weight: 600, tracking: -0.02 },
  title2: { size: 22, lineHeight: 28, weight: 600, tracking: -0.02 },
  greeting: { size: 22, lineHeight: 30, weight: 400, tracking: -0.02 },
  headline: { size: 17, lineHeight: 22, weight: 600, tracking: -0.01 },
  body: { size: 15, lineHeight: 21, weight: 400, tracking: -0.005 },
  bodyStrong: { size: 15, lineHeight: 21, weight: 500, tracking: -0.01 },
  callout: { size: 14, lineHeight: 20, weight: 400, tracking: 0 },
  caption: { size: 13, lineHeight: 18, weight: 400, tracking: 0 },
  label: {
    size: 12,
    lineHeight: 16,
    weight: 600,
    tracking: 0.06,
    uppercase: true,
  },
  tab: { size: 12, lineHeight: 14, weight: 500, tracking: 0 },
} as const satisfies Record<string, TypeRole>;

export type TypeRoleName = keyof typeof typeScale;

/**
 * Control heights (design.md §4): sm 36 (with a 44 hit area), md 44
 * (secondary buttons), lg 48 (inputs, the desktop primary), xl 52 (the
 * primary button), and the minimum touch target.
 */
export const controlHeight = {
  sm: 36,
  md: 44,
  lg: 48,
  xl: 52,
  touchMin: 44,
} as const;

/** A shadow as plain values: offset, blur, spread, and a token-free color. */
export type Shadow = {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
};

/**
 * Elevation (design.md §2.3). The web composes these into box-shadows (with
 * the 1 px edge ring and inner highlight drawn from the color tokens); the
 * iPhone uses the last, largest shadow only.
 */
export const elevation: {
  readonly light: Record<
    "card" | "float" | "glowPrimary" | "glowCurrent",
    Shadow[]
  >;
  readonly dark: Record<
    "card" | "float" | "glowPrimary" | "glowCurrent",
    Shadow[]
  >;
} = {
  dark: {
    card: [{ x: 0, y: 22, blur: 44, spread: -24, color: "#000000f2" }],
    float: [{ x: 0, y: 16, blur: 36, spread: -18, color: "#00000099" }],
    glowPrimary: [{ x: 0, y: 12, blur: 28, spread: -12, color: "#1a66ffd9" }],
    glowCurrent: [{ x: 0, y: 10, blur: 22, spread: -10, color: "#1a66fff2" }],
  },
  light: {
    card: [
      { x: 0, y: 1, blur: 2, spread: 0, color: "#0c12200d" },
      { x: 0, y: 16, blur: 32, spread: -22, color: "#0c122057" },
    ],
    float: [{ x: 0, y: 12, blur: 30, spread: -18, color: "#0c12204d" }],
    glowPrimary: [{ x: 0, y: 10, blur: 22, spread: -12, color: "#0159fd99" }],
    glowCurrent: [{ x: 0, y: 8, blur: 18, spread: -10, color: "#0159fdb3" }],
  },
};

/** The one in-app chart (exercise trend): token names, not colors. */
export const chart = {
  grid: "edge",
  axis: "textSecondary",
  axisFontSize: 11,
  series: "primary",
  secondarySeries: "textSecondary",
} as const satisfies Record<string, keyof ColorTokens | number>;
