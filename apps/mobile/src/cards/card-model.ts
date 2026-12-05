/**
 * Where the progress card modal opens (Pitch 28 spec §7.2, RD-15): a goal,
 * a finished workout (choose a set first), or one set (R1, RD-36).
 */
export type ProgressCardKind = "goal" | "workout" | "set";

export function progressCardHref(kind: ProgressCardKind, id: string): string {
  return `/progress-card?kind=${kind}&id=${encodeURIComponent(id)}`;
}

/**
 * The R1 composer's card (design §16.3): as large as fits, about half the
 * screen's height, 9:16, never wider than 80 % of the page. With a large
 * text size the card shrinks so the chips and Share stay reachable.
 */
export function composerCardSize(
  window: { height: number; fontScale?: number },
  pageWidth: number,
): { width: number; height: number } {
  const shrink = (window.fontScale ?? 1) > 1.35 ? 0.4 : 0.5;
  const byHeight = window.height * shrink;
  const byWidth = (pageWidth * 0.8 * 16) / 9;
  const height = Math.round(Math.min(byHeight, byWidth));
  return { width: Math.round((height * 9) / 16), height };
}
