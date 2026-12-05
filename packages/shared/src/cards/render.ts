/**
 * Shareable Progress Cards — the ONE card renderer (Pitch 28 design §4 and
 * §16, spec §8 and §21.1, RD-3, RD-25–RD-28). The web draws on a page
 * canvas; the iPhone runs this same code as generated source inside its
 * web-view canvas (`render-source.generated.ts`, `npm run cards:renderer`),
 * so both clients produce the same pixels.
 *
 * Rules that keep that possible:
 *  - NO runtime imports (type imports only), so the file transpiles to a
 *    standalone script;
 *  - no DOM types: it draws over the minimal `Card2D` interface below, which
 *    a browser's CanvasRenderingContext2D satisfies;
 *  - it reads nothing but `lines`, the design, and `assets`: what a card
 *    shows is decided by `cardLines` (content.ts), never here.
 *
 * Three templates (Classic, Spotlight, Panel) on four backgrounds (Dark,
 * Light, Photo, Video). Every template draws the Overload lockup: branding
 * is mandatory (RD-27). The Video background clears the canvas and draws
 * only the scrims, text, and lockup: the transparent overlay each client
 * composites onto every frame of the lifter's video (RD-28).
 */
import type { CardDesign, CardLines } from "./content";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;

/** Everything but the background sits inside this box (story-app chrome covers the rest). */
export const CARD_SAFE = { left: 96, right: 984, top: 240, bottom: 1640 };

const SAFE_WIDTH = CARD_SAFE.right - CARD_SAFE.left; // 888
const CENTER_X = CARD_WIDTH / 2;

type Tone = "dark" | "light" | "media";

type Palette = {
  background: string;
  glowFrom: string;
  glowTo: string;
  text: string;
  muted: string;
  eyebrow: string;
  rule: string;
  /** The Panel template's panel. */
  panel: string;
  /** The Panel template's hairline (Light only). */
  panelEdge: string | null;
};

/** The shipped token values (design §4, §16.4). No status colors. */
export const CARD_PALETTE: Record<Tone, Palette> = {
  dark: {
    background: "#0b0b0c",
    glowFrom: "rgba(20, 20, 22, 0)",
    glowTo: "rgba(20, 20, 22, 1)",
    text: "#f2f2f3",
    muted: "#a1a1a8",
    eyebrow: "#2f7bff",
    rule: "#26262a",
    panel: "#141416",
    panelEdge: null,
  },
  light: {
    background: "#f7f7f8",
    glowFrom: "rgba(255, 255, 255, 0)",
    glowTo: "rgba(255, 255, 255, 1)",
    text: "#0e0e10",
    muted: "#5f5f68",
    eyebrow: "#0159fd",
    rule: "#e4e4e8",
    panel: "#ffffff",
    panelEdge: "#e4e4e8",
  },
  media: {
    background: "#0b0b0c",
    glowFrom: "rgba(0, 0, 0, 0)",
    // Over the 30 % base scrim, this deepens the bottom 55 % to 78 % black.
    glowTo: "rgba(0, 0, 0, 0.686)",
    text: "#ffffff",
    muted: "rgba(255, 255, 255, 0.78)",
    eyebrow: "rgba(255, 255, 255, 0.88)",
    rule: "rgba(255, 255, 255, 0.24)",
    panel: "rgba(0, 0, 0, 0.62)",
    panelEdge: null,
  },
};

/** The full-card scrim each template puts over a photo or video frame. */
export const CARD_MEDIA_SCRIM = {
  classic: "rgba(0, 0, 0, 0.3)",
  spotlight: "rgba(0, 0, 0, 0.45)",
  panel: "rgba(0, 0, 0, 0.2)",
} as const;

const TEXT_SHADOW = { color: "rgba(0, 0, 0, 0.4)", blur: 12 };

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
  shadowColor?: string;
  shadowBlur?: number;
  fillRect(x: number, y: number, w: number, h: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  measureText(text: string): { width: number };
  drawImage(image: never, dx: number, dy: number, dw: number, dh: number): void;
  createLinearGradient(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): CardGradient;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void;
  closePath(): void;
  fill(): void;
  save(): void;
  restore(): void;
}

export type CardAssets = {
  /** The Overload mark (the shipped glyph). Null draws the wordmark alone. */
  mark?: CardImage | null;
  /** Photo background only; decoded on the device, never uploaded. */
  photo?: CardImage | null;
  /** A loaded font family (Inter on both clients). */
  fontFamily?: string;
};

const DEFAULT_FAMILY = "Inter, system-ui, sans-serif";
const ELLIPSIS = "…";

type Weight = 400 | 500 | 600;

/** One drawing pass: the context, the family, colors, and whether on media. */
type Pen = {
  ctx: Card2D;
  family: string;
  palette: Palette;
  media: boolean;
};

function setFont(ctx: Card2D, family: string, weight: Weight, size: number) {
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

/** A name: ≤3 lines at the largest size that fits, the last ellipsized at the smallest. */
function layoutName(
  pen: Pen,
  name: string,
  sizes: number[],
  max: number,
): { size: number; lines: string[] } {
  const { ctx, family } = pen;
  for (const size of sizes) {
    setFont(ctx, family, 600, size);
    const lines = wrap(ctx, name, max);
    if (lines.length <= 3 && lines.every((l) => fits(ctx, l, max))) {
      return { size, lines };
    }
  }
  const size = sizes[sizes.length - 1];
  setFont(ctx, family, 600, size);
  const all = wrap(ctx, name, max);
  const kept =
    all.length > 3 ? [...all.slice(0, 2), all.slice(2).join(" ")] : all;
  return { size, lines: kept.map((l) => ellipsize(ctx, l, max)) };
}

/** One line, stepping down from `from` until it fits `max` (ellipsized at `to`). */
function layoutLine(
  pen: Pen,
  text: string,
  from: number,
  to: number,
  step: number,
  max: number,
): { size: number; text: string } {
  const { ctx, family } = pen;
  for (let size = from; size >= to; size -= step) {
    setFont(ctx, family, 600, size);
    if (fits(ctx, text, max)) return { size, text };
  }
  setFont(ctx, family, 600, to);
  return { size: to, text: ellipsize(ctx, text, max) };
}

/** Text, with the soft shadow on media so it reads on any frame (design §16.5). */
function text(
  pen: Pen,
  value: string,
  x: number,
  y: number,
  weight: Weight,
  size: number,
  color: string,
  tracked = false,
) {
  const { ctx, family } = pen;
  setFont(ctx, family, weight, size);
  ctx.fillStyle = color;
  const tracking = tracked && "letterSpacing" in ctx;
  if (tracking) ctx.letterSpacing = `${(size * 0.12).toFixed(2)}px`;
  const shadow = pen.media && "shadowColor" in ctx;
  if (shadow) {
    ctx.shadowColor = TEXT_SHADOW.color;
    ctx.shadowBlur = TEXT_SHADOW.blur;
  }
  ctx.fillText(value, x, y);
  if (shadow) {
    ctx.shadowColor = "rgba(0, 0, 0, 0)";
    ctx.shadowBlur = 0;
  }
  if (tracking) ctx.letterSpacing = "0px";
}

/** The measured width of a line as `text()` would draw it. */
function widthOf(
  pen: Pen,
  value: string,
  weight: Weight,
  size: number,
  tracked = false,
): number {
  const { ctx, family } = pen;
  setFont(ctx, family, weight, size);
  const tracking = tracked && "letterSpacing" in ctx;
  if (tracking) ctx.letterSpacing = `${(size * 0.12).toFixed(2)}px`;
  const w = ctx.measureText(value).width;
  if (tracking) ctx.letterSpacing = "0px";
  return w;
}

function roundRect(
  ctx: Card2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function verticalGradient(
  ctx: Card2D,
  top: number,
  bottom: number,
  stops: [number, string][],
) {
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, top, CARD_WIDTH, bottom - top);
}

/* ─────────────────────────────── background ─────────────────────────────── */

function drawBackground(pen: Pen, design: CardDesign, photo: CardImage | null) {
  const { ctx, palette } = pen;
  const { template, background } = design;
  if (background === "video") {
    // The overlay: transparent, so the frame shows through (RD-28).
    ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  } else {
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  }
  if (background === "photo" && photo && photo.width > 0 && photo.height > 0) {
    // Cover, centered: no pan, zoom, or crop controls (RD-10, RD-30).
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

  if (!pen.media) {
    if (template === "spotlight") {
      // A faint band of light behind the centered figure.
      verticalGradient(ctx, 360, 1560, [
        [0, palette.glowFrom],
        [0.5, palette.glowTo],
        [1, palette.glowFrom],
      ]);
    } else if (template === "classic") {
      verticalGradient(ctx, Math.round(CARD_HEIGHT * 0.45), CARD_HEIGHT, [
        [0, palette.glowFrom],
        [1, palette.glowTo],
      ]);
    }
    return;
  }

  // Media scrims (design §16.5): every line and the lockup stay readable on
  // any photo or frame.
  ctx.fillStyle = CARD_MEDIA_SCRIM[template];
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  if (template === "classic") {
    verticalGradient(ctx, 0, 420, [
      [0, "rgba(0, 0, 0, 0.55)"],
      [1, "rgba(0, 0, 0, 0)"],
    ]);
    verticalGradient(ctx, Math.round(CARD_HEIGHT * 0.45), CARD_HEIGHT, [
      [0, palette.glowFrom],
      [1, palette.glowTo],
    ]);
  } else if (template === "spotlight") {
    verticalGradient(ctx, 360, 1560, [
      [0, "rgba(0, 0, 0, 0)"],
      [0.5, "rgba(0, 0, 0, 0.25)"],
      [1, "rgba(0, 0, 0, 0)"],
    ]);
  }
}

/* ─────────────────────────────── the lockup ─────────────────────────────── */

const MARK_SIZE = 64;
const WORDMARK_SIZE = 44;
const WORDMARK_GAP = 20;

/** The lockup's size at a scale: the mark, the gap, and "Overload". */
function lockupWidth(pen: Pen, scale: number, mark: CardImage | null): number {
  const word = widthOf(pen, "Overload", 600, Math.round(WORDMARK_SIZE * scale));
  return mark
    ? Math.round(MARK_SIZE * scale) + WORDMARK_GAP * scale + word
    : word;
}

/** The mark plus "Overload", its top-left corner at (x, y). Always drawn (RD-27). */
function drawLockup(
  pen: Pen,
  mark: CardImage | null,
  x: number,
  y: number,
  scale: number,
) {
  const markSize = Math.round(MARK_SIZE * scale);
  const wordSize = Math.round(WORDMARK_SIZE * scale);
  let cx = x;
  if (mark) {
    pen.ctx.drawImage(mark as never, cx, y, markSize, markSize);
    cx += markSize + WORDMARK_GAP * scale;
  }
  text(
    pen,
    "Overload",
    cx,
    y + (markSize - wordSize) / 2,
    600,
    wordSize,
    pen.palette.text,
  );
}

/* ──────────────────────────────── templates ──────────────────────────────── */

type Row =
  | {
      kind: "text";
      text: string;
      size: number;
      weight: Weight;
      color: string;
      height: number;
      tracking?: boolean;
    }
  | { kind: "gap"; height: number }
  | { kind: "rule"; height: number; width: number };

const total = (rows: Row[]) => rows.reduce((sum, r) => sum + r.height, 0);

/** Draw rows from `y`, each left-aligned at `left` or centered on CENTER_X. */
function drawRows(
  pen: Pen,
  rows: Row[],
  y: number,
  align: { left: number } | "center",
) {
  for (const row of rows) {
    if (row.kind === "rule") {
      const x = align === "center" ? CENTER_X - row.width / 2 : align.left;
      pen.ctx.fillStyle = pen.palette.rule;
      pen.ctx.fillRect(x, y, row.width, row.height);
    } else if (row.kind === "text") {
      const x =
        align === "center"
          ? CENTER_X -
            widthOf(pen, row.text, row.weight, row.size, row.tracking) / 2
          : align.left;
      text(pen, row.text, x, y, row.weight, row.size, row.color, row.tracking);
    }
    y += row.height;
  }
}

/** Classic (the shipped layout): left-aligned, bottom-anchored; lockup top-left. */
function drawClassic(pen: Pen, lines: CardLines, mark: CardImage | null) {
  const { ctx, family, palette } = pen;
  drawLockup(pen, mark, CARD_SAFE.left, CARD_SAFE.top, 1);

  const name = layoutName(pen, lines.name, [72, 68, 64, 60, 56], SAFE_WIDTH);
  const result = layoutLine(pen, lines.result, 168, 96, 8, SAFE_WIDTH);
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
    ...name.lines.map((t): Row => ({
      kind: "text",
      text: t,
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
      { kind: "rule", height: 2, width: SAFE_WIDTH },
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
  drawRows(pen, rows, CARD_SAFE.bottom - total(rows), { left: CARD_SAFE.left });
}

const SPOTLIGHT_LOCKUP = 0.875;

/** Spotlight: centered, the number set huge; lockup centered at the floor. */
function drawSpotlight(pen: Pen, lines: CardLines, mark: CardImage | null) {
  const { ctx, family, palette } = pen;
  const name = layoutName(pen, lines.name, [64, 60, 56, 52], SAFE_WIDTH);
  const amount = layoutLine(pen, lines.figure.amount, 320, 160, 16, SAFE_WIDTH);
  const tail = layoutLine(pen, lines.figure.tail, 88, 56, 8, SAFE_WIDTH);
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
    { kind: "gap", height: 24 },
    ...name.lines.map((t): Row => ({
      kind: "text",
      text: t,
      size: name.size,
      weight: 600,
      color: palette.text,
      height: Math.round(name.size * 1.15),
    })),
    { kind: "gap", height: 64 },
    {
      kind: "text",
      text: amount.text,
      size: amount.size,
      weight: 600,
      color: palette.text,
      height: amount.size,
    },
    { kind: "gap", height: 16 },
    {
      kind: "text",
      text: tail.text,
      size: tail.size,
      weight: 600,
      color: palette.text,
      height: tail.size,
    },
  ];
  if (lines.second) {
    rows.push(
      { kind: "gap", height: 36 },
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
      { kind: "rule", height: 2, width: 360 },
      { kind: "gap", height: 28 },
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

  // The lockup sits on the safe-area floor; the block is centered above it.
  const lockupHeight = Math.round(MARK_SIZE * SPOTLIGHT_LOCKUP);
  const lockupTop = CARD_SAFE.bottom - lockupHeight;
  const room = lockupTop - 64 - CARD_SAFE.top;
  const top = CARD_SAFE.top + Math.max(0, (room - total(rows)) / 2);
  drawRows(pen, rows, top, "center");
  const width = lockupWidth(pen, SPOTLIGHT_LOCKUP, mark);
  drawLockup(pen, mark, CENTER_X - width / 2, lockupTop, SPOTLIGHT_LOCKUP);
}

const PANEL = { left: 72, right: 1008, padding: 56, radius: 48 };
const PANEL_LOCKUP = 0.7;

/** Panel: every line in a rounded panel at the bottom; lockup in its footer. */
function drawPanel(pen: Pen, lines: CardLines, mark: CardImage | null) {
  const { ctx, family, palette } = pen;
  const inner = PANEL.right - PANEL.left - PANEL.padding * 2; // 824
  const textLeft = PANEL.left + PANEL.padding;

  const name = layoutName(pen, lines.name, [60, 56, 52, 48], inner);
  const result = layoutLine(pen, lines.result, 136, 80, 8, inner);
  const rows: Row[] = [
    {
      kind: "text",
      text: lines.eyebrow,
      size: 32,
      weight: 600,
      color: palette.eyebrow,
      height: 40,
      tracking: true,
    },
    { kind: "gap", height: 16 },
    ...name.lines.map((t): Row => ({
      kind: "text",
      text: t,
      size: name.size,
      weight: 600,
      color: palette.text,
      height: Math.round(name.size * 1.12),
    })),
    { kind: "gap", height: 28 },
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
      { kind: "gap", height: 16 },
      {
        kind: "text",
        text: lines.second,
        size: 40,
        weight: 500,
        color: palette.muted,
        height: 50,
      },
    );
  }
  rows.push(
    { kind: "gap", height: 40 },
    { kind: "rule", height: 2, width: inner },
    { kind: "gap", height: 28 },
  );

  // Footer: the meta line on the left, the lockup on the right.
  const lockupH = Math.round(MARK_SIZE * PANEL_LOCKUP);
  const lockupW = lockupWidth(pen, PANEL_LOCKUP, mark);
  const footer = Math.max(lockupH, 40);
  const height = PANEL.padding * 2 + total(rows) + footer;
  const top = CARD_SAFE.bottom - height;

  if (palette.panelEdge) {
    ctx.fillStyle = palette.panelEdge;
    roundRect(
      ctx,
      PANEL.left - 2,
      top - 2,
      PANEL.right - PANEL.left + 4,
      height + 4,
      PANEL.radius + 2,
    );
    ctx.fill();
  }
  ctx.fillStyle = palette.panel;
  roundRect(
    ctx,
    PANEL.left,
    top,
    PANEL.right - PANEL.left,
    height,
    PANEL.radius,
  );
  ctx.fill();

  let y = top + PANEL.padding;
  drawRows(pen, rows, y, { left: textLeft });
  y += total(rows);
  if (lines.meta) {
    setFont(ctx, family, 400, 32);
    const room = inner - lockupW - 32;
    const meta = ellipsize(ctx, lines.meta, room);
    text(
      pen,
      meta,
      textLeft,
      y + (footer - 32) / 2 - 2,
      400,
      32,
      palette.muted,
    );
  }
  drawLockup(
    pen,
    mark,
    textLeft + inner - lockupW,
    y + (footer - lockupH) / 2,
    PANEL_LOCKUP,
  );
}

/**
 * Draw a progress card: the background (or the photo, or nothing for a
 * video overlay), the template's scrims, its lines, and the lockup. The
 * canvas must be CARD_WIDTH × CARD_HEIGHT.
 */
export function drawProgressCard(
  ctx: Card2D,
  lines: CardLines,
  design: CardDesign,
  assets: CardAssets = {},
): void {
  const background = design.background;
  const template =
    design.template === "spotlight" || design.template === "panel"
      ? design.template
      : "classic";
  const media = background === "photo" || background === "video";
  const tone: Tone = media
    ? "media"
    : background === "light"
      ? "light"
      : "dark";
  const pen: Pen = {
    ctx,
    family: assets.fontFamily || DEFAULT_FAMILY,
    palette: CARD_PALETTE[tone],
    media,
  };
  const mark = assets.mark || null;

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  if ("fontVariantNumeric" in ctx) {
    // Tabular figures where the canvas supports it.
    (ctx as { fontVariantNumeric?: string }).fontVariantNumeric =
      "tabular-nums";
  }

  drawBackground(
    pen,
    { template, background },
    background === "photo" ? assets.photo || null : null,
  );
  if (template === "spotlight") drawSpotlight(pen, lines, mark);
  else if (template === "panel") drawPanel(pen, lines, mark);
  else drawClassic(pen, lines, mark);
  ctx.restore();
}
