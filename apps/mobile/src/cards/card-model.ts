/** Where the progress card modal opens (Pitch 28 spec §7.2, RD-15). */
export function progressCardHref(kind: "goal" | "workout", id: string): string {
  return `/progress-card?kind=${kind}&id=${encodeURIComponent(id)}`;
}

/** The preview's width: min(62 % of the screen, 280 pt), 9:16 (design §15). */
export function cardPreviewSize(screenWidth: number): {
  width: number;
  height: number;
} {
  const width = Math.round(Math.min(screenWidth * 0.62, 280));
  return { width, height: Math.round((width * 16) / 9) };
}
