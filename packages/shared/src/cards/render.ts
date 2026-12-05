/**
 * Shareable Progress Cards — the ONE card renderer (Pitch 28 design §4,
 * spec §8, RD-3). The web draws on a page canvas; the iPhone runs this same
 * code as generated source inside its web-view canvas
 * (`render-source.generated.ts`, `npm run cards:renderer`), so both clients
 * produce the same pixels.
 *
 * Rules that keep that possible:
 *  - NO runtime imports (type imports only), so the file transpiles to a
 *    standalone script;
 *  - no DOM types: it draws over the minimal `Card2D` interface below, which
 *    a browser's CanvasRenderingContext2D satisfies;
 *  - it reads nothing but `lines`, `style`, and `assets`: what a card shows
 *    is decided by `cardLines` (content.ts), never here.
 */
import type { CardLines, CardStyle } from "./content";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;

/** Everything but the background sits inside this box (story-app chrome covers the rest). */
export const CARD_SAFE = { left: 96, right: 984, top: 240, bottom: 1640 };

const SAFE_WIDTH = CARD_SAFE.right - CARD_SAFE.left; // 888

type Palette = {
  background: string;
  glowFrom: string;
  glowTo: string;
  text: string;
  muted: string;
  eyebrow: string;
  rule: string;
};

/** The shipped token values (design §4). No other colors, no status colors. */
export const CARD_PALETTE: Record<CardStyle, Palette> = {
  dark: {
    background: "#0b0b0c",
    glowFrom: "rgba(20, 20, 22, 0)",
    glowTo: "rgba(20, 20, 22, 1)",
    text: "#f2f2f3",
    muted: "#a1a1a8",
    eyebrow: "#2f7bff",
    rule: "#26262a",
  },
  light: {
    background: "#f7f7f8",
    glowFrom: "rgba(255, 255, 255, 0)",
    glowTo: "rgba(255, 255, 255, 1)",
    text: "#0e0e10",
    muted: "#5f5f68",
    eyebrow: "#0159fd",
    rule: "#e4e4e8",
  },
  photo: {
    background: "#0b0b0c",
    glowFrom: "rgba(0, 0, 0, 0)",
    // Over the 30 % base scrim, this deepens the bottom 55 % to 78 % black.
    glowTo: "rgba(0, 0, 0, 0.686)",
    text: "#ffffff",
    muted: "rgba(255, 255, 255, 0.78)",
    eyebrow: "rgba(255, 255, 255, 0.88)",
    rule: "rgba(255, 255, 255, 0.24)",
  },
};

const PHOTO_SCRIM = "rgba(0, 0, 0, 0.3)";

/** Any drawable image with its pixel size (an HTMLImageElement, ImageBitmap, …). */
export type CardImage = { readonly width: number; readonly height: number };

export type CardGradient = {
  addColorStop(offset: number, color: string): void;
};

/** The part of CanvasRenderingContext2D the renderer uses. */
export interface Card2D {
  fillStyle: unknown;
  font: string;
  textAlign: string;
  textBaseline: string;
  /** Present on newer canvases; the renderer uses it only when it exists. */
  letterSpacing?: string;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  measureText(text: string): { width: number };
  drawImage(image: never, dx: number, dy: number, dw: number, dh: number): void;
  createLinearGradient(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): CardGradient;
  save(): void;
  restore(): void;
}

export type CardAssets = {
  /** The Overload mark (the shipped glyph). Null draws the wordmark alone. */
  mark?: CardImage | null;
  /** Photo style only; decoded on the device, never uploaded. */
  photo?: CardImage | null;
  /** A loaded font family (Inter on both clients). */
  fontFamily?: string;
};

const DEFAULT_FAMILY = "Inter, system-ui, sans-serif";
const ELLIPSIS = "…";

const NAME_SIZES = [72, 68, 64, 60, 56];
const RESULT_MAX = 168;
const RESULT_MIN = 96;
const RESULT_STEP = 8;

function setFont(
  ctx: Card2D,
  family: string,
  weight: 400 | 500 | 600,
  size: number,
) {
  ctx.font = `${weight} ${size}px ${family}`;
}

function fits(ctx: Card2D, text: string, max: number): boolean {
  return ctx.measureText(text).width <= max;
}

/** The longest prefix of `text` that fits with an ellipsis (or `text` if it fits). */
function ellipsize(ctx: Card2D, text: string, max: number): string {
  if (fits(ctx, text, max)) return text;
  // By code point, so an emoji or other astral character is never cut in half.
  const chars = Array.from(text);
  let end = chars.length;
  const cut = (n: number) =>
    `${chars.slice(0, n).join("").trimEnd()}${ELLIPSIS}`;
  while (end > 0 && !fits(ctx, cut(end), max)) {
    end--;
  }
  return cut(end);
}

/** Greedy word wrap by measured width. A single overlong word gets its own line. */
function wrap(ctx: Card2D, text: string, max: number): string[] {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && !fits(ctx, next, max)) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** The exercise name: ≤3 lines, 72 → 56 px, the last line ellipsized at 56. */
function layoutName(
  ctx: Card2D,
  family: string,
  name: string,
): { size: number; lines: string[] } {
  for (const size of NAME_SIZES) {
    setFont(ctx, family, 600, size);
    const lines = wrap(ctx, name, SAFE_WIDTH);
    if (lines.length <= 3 && lines.every((l) => fits(ctx, l, SAFE_WIDTH))) {
      return { size, lines };
    }
  }
  const size = NAME_SIZES[NAME_SIZES.length - 1];
  setFont(ctx, family, 600, size);
  const all = wrap(ctx, name, SAFE_WIDTH);
  const kept =
    all.length > 3 ? [...all.slice(0, 2), all.slice(2).join(" ")] : all;
  return { size, lines: kept.map((l) => ellipsize(ctx, l, SAFE_WIDTH)) };
}

/** The result: one line, 168 px stepping down to fit 888 px (96 px minimum). */
function layoutResult(
  ctx: Card2D,
  family: string,
  result: string,
): { size: number; text: string } {
  for (let size = RESULT_MAX; size >= RESULT_MIN; size -= RESULT_STEP) {
    setFont(ctx, family, 600, size);
    if (fits(ctx, result, SAFE_WIDTH)) return { size, text: result };
  }
  setFont(ctx, family, 600, RESULT_MIN);
  return { size: RESULT_MIN, text: ellipsize(ctx, result, SAFE_WIDTH) };
}

function drawBackground(
  ctx: Card2D,
  style: CardStyle,
  palette: Palette,
  photo: CardImage | null,
) {
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  if (style === "photo") {
    if (photo && photo.width > 0 && photo.height > 0) {
      // Cover, centered: no pan, zoom, or crop controls (design §4).
      const scale = Math.max(
        CARD_WIDTH / photo.width,
        CARD_HEIGHT / photo.height,
      );
      const dw = photo.width * scale;
      const dh = photo.height * scale;
      ctx.drawImage(
        photo as never,
        (CARD_WIDTH - dw) / 2,
        (CARD_HEIGHT - dh) / 2,
        dw,
        dh,
      );
    }
    ctx.fillStyle = PHOTO_SCRIM;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  }
  // The faint glow behind the content block (Dark, Light), or the deepening
  // scrim over the bottom 55 % (Photo): a soft vertical gradient.
  const top = Math.round(CARD_HEIGHT * 0.45);
  const glow = ctx.createLinearGradient(0, top, 0, CARD_HEIGHT);
  glow.addColorStop(0, palette.glowFrom);
  glow.addColorStop(1, palette.glowTo);
  ctx.fillStyle = glow;
  ctx.fillRect(0, top, CARD_WIDTH, CARD_HEIGHT - top);
}

const MARK_SIZE = 64;
const WORDMARK_SIZE = 44;
const WORDMARK_GAP = 20;

function drawBranding(
  ctx: Card2D,
  family: string,
  palette: Palette,
  mark: CardImage | null,
) {
  let x = CARD_SAFE.left;
  if (mark) {
    ctx.drawImage(mark as never, x, CARD_SAFE.top, MARK_SIZE, MARK_SIZE);
    x += MARK_SIZE + WORDMARK_GAP;
  }
  setFont(ctx, family, 600, WORDMARK_SIZE);
  ctx.fillStyle = palette.text;
  ctx.fillText("Overload", x, CARD_SAFE.top + (MARK_SIZE - WORDMARK_SIZE) / 2);
}

type Row =
  | {
      kind: "text";
      text: string;
      size: number;
      weight: 400 | 500 | 600;
      color: string;
      height: number;
      tracking?: boolean;
    }
  | { kind: "gap"; height: number }
  | { kind: "rule"; height: number };

/**
 * Draw a progress card: background (or photo and scrim), branding, and the
 * bottom-anchored content block. The canvas must be CARD_WIDTH × CARD_HEIGHT.
 */
export function drawProgressCard(
  ctx: Card2D,
  lines: CardLines,
  style: CardStyle,
  assets: CardAssets = {},
): void {
  const family = assets.fontFamily || DEFAULT_FAMILY;
  const palette = CARD_PALETTE[style] || CARD_PALETTE.dark;

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  if ("fontVariantNumeric" in ctx) {
    // Tabular figures where the canvas supports it.
    (ctx as { fontVariantNumeric?: string }).fontVariantNumeric =
      "tabular-nums";
  }

  drawBackground(
    ctx,
    style,
    palette,
    style === "photo" ? assets.photo || null : null,
  );
  if (lines.branding) drawBranding(ctx, family, palette, assets.mark || null);

  const name = layoutName(ctx, family, lines.name);
  const result = layoutResult(ctx, family, lines.result);

  const rows: Row[] = [
    {
      kind: "text",
      text: lines.eyebrow,
      size: 36,
      weight: 600,
      color: palette.eyebrow,
      height: 44,
      tracking: true,
    },
    { kind: "gap", height: 20 },
    ...name.lines.map((text): Row => ({
      kind: "text",
      text,
      size: name.size,
      weight: 600,
      color: palette.text,
      height: Math.round(name.size * 1.1),
    })),
    { kind: "gap", height: 32 },
    {
      kind: "text",
      text: result.text,
      size: result.size,
      weight: 600,
      color: palette.text,
      height: result.size,
    },
  ];
  if (lines.second) {
    rows.push(
      { kind: "gap", height: 20 },
      {
        kind: "text",
        text: lines.second,
        size: 44,
        weight: 500,
        color: palette.muted,
        height: 54,
      },
    );
  }
  if (lines.meta) {
    setFont(ctx, family, 400, 36);
    rows.push(
      { kind: "gap", height: 40 },
      { kind: "rule", height: 2 },
      { kind: "gap", height: 32 },
      {
        kind: "text",
        text: ellipsize(ctx, lines.meta, SAFE_WIDTH),
        size: 36,
        weight: 400,
        color: palette.muted,
        height: 44,
      },
    );
  }

  // Bottom-anchored at the safe-area floor.
  const total = rows.reduce((sum, r) => sum + r.height, 0);
  let y = CARD_SAFE.bottom - total;
  for (const row of rows) {
    if (row.kind === "rule") {
      ctx.fillStyle = palette.rule;
      ctx.fillRect(CARD_SAFE.left, y, SAFE_WIDTH, row.height);
    } else if (row.kind === "text") {
      setFont(ctx, family, row.weight, row.size);
      ctx.fillStyle = row.color;
      const tracked = row.tracking && "letterSpacing" in ctx;
      if (tracked) ctx.letterSpacing = `${(row.size * 0.12).toFixed(2)}px`;
      ctx.fillText(row.text, CARD_SAFE.left, y);
      if (tracked) ctx.letterSpacing = "0px";
    }
    y += row.height;
  }
  ctx.restore();
}
