import type { ColorTokens } from "./tokens";

/**
 * Increase Contrast (Overload 2.0 A6, spec §7.4; RD-A6-23, RD-A6-50; A1
 * design.md §8.2). A palette derived from one appearance's tokens with
 * nothing new typed, so no token value changes and `tokens.ts` is not edited:
 *
 * - `edge`, `edgeStrong` and `cardRing` at double alpha (capped at `ff`);
 * - `textSecondary` mixed 10% toward `text` (`foreground`);
 * - `accentEdge` set to the Layered accent (`primary`; the shadcn `accent`
 *   name is the quiet hover surface, design tokens RD-3).
 *
 * The shadcn names that mirror a changed Layered token follow it, as
 * `withShadcnNames` maps them: `mutedForeground` is `textSecondary` and
 * `border` is `edgeStrong` (RD-A6-54).
 *
 * The iPhone selects it at runtime while Increase Contrast is on; the web
 * hand-writes its values into `globals.css` under `prefers-contrast: more`,
 * pinned to this function by a test.
 */

/** One appearance's colors, in the shared token names. */
export type LayeredColors = ColorTokens;

/** How far `textSecondary` moves toward `text`. */
export const TEXT_SECONDARY_MIX = 0.1;

function parse(hex: string): { rgb: string; alpha: number | null } {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex);
  if (!m) throw new Error(`not a token hex: ${hex}`);
  return {
    rgb: m[1].toLowerCase(),
    alpha: m[2] === undefined ? null : parseInt(m[2], 16),
  };
}

const hex2 = (n: number) => n.toString(16).padStart(2, "0");

/** The same color at double its alpha, capped at `ff`. Opaque stays opaque. */
export function doubleAlpha(hex: string): string {
  const { rgb, alpha } = parse(hex);
  if (alpha === null) return `#${rgb}`;
  return `#${rgb}${hex2(Math.min(255, alpha * 2))}`;
}

/**
 * `from` moved `amount` (0 to 1) of the way toward `to`, per sRGB channel.
 * Both are opaque `#RRGGBB`.
 */
export function mixToward(from: string, to: string, amount: number): string {
  const a = parse(from);
  const b = parse(to);
  if (a.alpha !== null || b.alpha !== null) {
    throw new Error(`mixToward takes opaque colors: ${from}, ${to}`);
  }
  const ch = (rgb: string, i: number) => parseInt(rgb.slice(i, i + 2), 16);
  return `#${[0, 2, 4]
    .map((i) =>
      hex2(Math.round(ch(a.rgb, i) + (ch(b.rgb, i) - ch(a.rgb, i)) * amount)),
    )
    .join("")}`;
}

/** The Increase Contrast palette for one appearance. */
export function increasedContrast(c: LayeredColors): LayeredColors {
  const textSecondary = mixToward(
    c.textSecondary,
    c.foreground,
    TEXT_SECONDARY_MIX,
  );
  const edgeStrong = doubleAlpha(c.edgeStrong);
  return {
    ...c,
    edge: doubleAlpha(c.edge),
    edgeStrong,
    cardRing: doubleAlpha(c.cardRing),
    textSecondary,
    accentEdge: c.primary,
    // The shadcn names that mirror the tokens above.
    mutedForeground: textSecondary,
    border: edgeStrong,
  };
}
