import type { ColorTokens } from "./tokens";

/**
 * WCAG 2.x contrast for the Layered tokens (Overload 2.0 design.md §2.4).
 * Pure functions over `#RRGGBB` / `#RRGGBBAA`: a translucent color is
 * composited over the opaque background it sits on before measuring.
 */

function channels(hex: string): [number, number, number, number] {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex);
  if (!m) throw new Error(`not a token hex: ${hex}`);
  const n = (i: number) => parseInt(m[1].slice(i, i + 2), 16);
  return [n(0), n(2), n(4), m[2] ? parseInt(m[2], 16) / 255 : 1];
}

/** A translucent color over an opaque one, as `#RRGGBB`. */
export function composite(top: string, bottom: string): string {
  const [r, g, b, a] = channels(top);
  const [R, G, B] = channels(bottom);
  const mix = (x: number, y: number) =>
    Math.round(x * a + y * (1 - a))
      .toString(16)
      .padStart(2, "0");
  return `#${mix(r, R)}${mix(g, G)}${mix(b, B)}`;
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** The contrast ratio of a foreground on an opaque-or-translucent background. */
export function contrastRatio(
  fg: string,
  bg: string,
  base = "#000000",
): number {
  const back = channels(bg)[3] < 1 ? composite(bg, base) : bg;
  const front = channels(fg)[3] < 1 ? composite(fg, back) : fg;
  const [a, b] = [luminance(front), luminance(back)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

type Key = keyof ColorTokens;

/**
 * Every text pair the design uses (design.md §2.4): [text, background,
 * minimum]. A translucent background is composited over `surface`.
 */
export const TEXT_PAIRS: readonly (readonly [Key, Key, number])[] = [
  ...(
    [
      "canvas",
      "surface",
      "surfaceTop",
      "surfaceRaised",
      "surfaceInset",
    ] as const
  ).flatMap((bg) =>
    (
      ["foreground", "textSecondary", "accentText", "destructiveText"] as const
    ).map((fg) => [fg, bg, 4.5] as const),
  ),
  ["primaryForeground", "primary", 4.5],
  ["destructiveForeground", "destructive", 4.5],
  ["progressText", "progressFill", 4.5],
  ["deloadText", "deloadFill", 4.5],
  ["recordText", "recordFill", 4.5],
  ["accentText", "accentSoft", 4.5],
  ["foreground", "glassSolid", 4.5],
  ["textSecondary", "glassSolid", 4.5],
];

/**
 * Non-text parts that carry meaning on their own (design.md §2.4): 3:1
 * against the surface they sit on.
 */
export const UI_PAIRS: readonly (readonly [Key, Key, number])[] = [
  ["ring", "canvas", 3],
  ["ring", "surface", 3],
  ["primary", "surface", 3],
  ["primary", "surfaceRaised", 3],
  ["accentText", "surfaceRaised", 3],
  // Input and control outlines (§2.4): against the card, the raised fill
  // inside them, the canvas and the inset surface.
  ["inputEdge", "surface", 3],
  ["inputEdge", "surfaceRaised", 3],
  ["inputEdge", "canvas", 3],
  ["inputEdge", "surfaceInset", 3],
];
