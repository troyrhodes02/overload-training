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
import type {
  CardDesign,
  CardFraming,
  CardLines,
  CardPosition,
  CardTemplate,
} from "./content";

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
  // Compact overlays (R1, RD-55): the frame is the focus. A whisper over the
  // whole card; each template darkens only from just above its own text
  // block to the bottom (`bottomFade`), and Classic and Spotlight fade the
  // top behind the lockup.
  classic: "rgba(0, 0, 0, 0.08)",
  spotlight: "rgba(0, 0, 0, 0.08)",
  panel: "rgba(0, 0, 0, 0.06)",
} as const;

/**
 * The top fade behind the lockup on media (Classic and Spotlight): held at
 * `alpha` through the lockup band (to `hold`), then clear by `height`, so the
 * white wordmark keeps about 4:1 even on a white frame (review, RD-55).
 */
export const CARD_TOP_FADE = { hold: 330, height: 460, alpha: 0.55 } as const;

/**
 * Spotlight, the broadcast scoreboard (R1, RD-51, RD-52): the accent blue
 * of the title slab and the tag (white text at 5.5:1; the eyebrow at 90 % white, 4.7:1), the accent of the
 * rules and footer bars per tone, and the scoreboard's surface per tone.
 */
export const SPOTLIGHT = {
  slab: "#0159fd",
  slabText: "#ffffff",
  slabMuted: "rgba(255, 255, 255, 0.9)",
  accent: { dark: "#2f7bff", light: "#0159fd", media: "#2f7bff" },
  board: {
    dark: "#141416",
    light: "#ffffff",
    media: "rgba(10, 12, 16, 0.74)",
  },
  boardEdge: { dark: null, light: "#e4e4e8", media: null },
  /** The faint diagonal stripes behind the middle on Dark and Light. */
  stripe: {
    dark: "rgba(47, 123, 255, 0.07)",
    light: "rgba(1, 89, 253, 0.06)",
  },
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
  /** R3: the media's horizontal flip (RD-57). */
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
}

export type CardAssets = {
  /** The Overload mark (the shipped glyph). Null draws the wordmark alone. */
  mark?: CardImage | null;
  /** Photo background only; decoded on the device, never uploaded. */
  photo?: CardImage | null;
  /** A loaded font family (Geist on both clients, Overload 2.0 A1). */
  fontFamily?: string;
};

const DEFAULT_FAMILY = "Geist, system-ui, sans-serif";

/** Spotlight's header tag (R1, RD-51): a fixed label, the same on every card. */
export const CARD_HIGHLIGHT_TAG = "TRAINING HIGHLIGHT";
const ELLIPSIS = "…";

type Weight = 400 | 500 | 600;

/** One drawing pass: the context, the family, colors, and whether on media. */
type Pen = {
  ctx: Card2D;
  family: string;
  palette: Palette;
  media: boolean;
  tone: Tone;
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

/* ──────────────────────────────── framing ───────────────────────────────── */

/** Zoom limits (R3, RD-57): 1 is Fill's (or Fit's) own size. */
export const CARD_FRAMING_LIMITS = { minZoom: 1, maxZoom: 4 } as const;

/** Fill, centered, unflipped: what every card had before R3. */
export const DEFAULT_CARD_FRAMING: CardFraming = {
  mode: "fill",
  zoom: 1,
  x: 0,
  y: 0,
  flip: false,
};

/** What shows around a Fit (or zoomed-out) photo or video (RD-57). */
export const CARD_FIT_BACKDROP = "#0b0b0c";

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clampTo(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * A valid framing for a `width` × `height` source: zoom within the limits,
 * and the media never moved further than its overhang, so Fill never shows
 * an empty edge and Fit never leaves the card (RD-57). The same rules run in
 * the iPhone's video compositor (CardVideoComposer.swift, `placeCardMedia`).
 */
export function clampCardFraming(
  framing: Partial<CardFraming> | null | undefined,
  width: number,
  height: number,
): CardFraming {
  const f = framing || {};
  const mode = f.mode === "fit" ? "fit" : "fill";
  const zoom = clampTo(
    finiteOr(f.zoom, 1),
    CARD_FRAMING_LIMITS.minZoom,
    CARD_FRAMING_LIMITS.maxZoom,
  );
  const flip = f.flip === true;
  if (!(width > 0) || !(height > 0)) {
    return { mode, zoom, x: 0, y: 0, flip };
  }
  const base =
    mode === "fill"
      ? Math.max(CARD_WIDTH / width, CARD_HEIGHT / height)
      : Math.min(CARD_WIDTH / width, CARD_HEIGHT / height);
  const maxX = Math.abs(width * base * zoom - CARD_WIDTH) / 2;
  const maxY = Math.abs(height * base * zoom - CARD_HEIGHT) / 2;
  return {
    mode,
    zoom,
    x: clampTo(finiteOr(f.x, 0), -maxX, maxX),
    y: clampTo(finiteOr(f.y, 0), -maxY, maxY),
    flip,
  };
}

/** Where a `width` × `height` source lands on the card (top-left pixels). */
export type CardMediaPlacement = {
  left: number;
  top: number;
  width: number;
  height: number;
  flip: boolean;
  /** True when the media covers the whole card (no backdrop shows). */
  covers: boolean;
};

export function placeCardMedia(
  width: number,
  height: number,
  framing?: Partial<CardFraming> | null,
): CardMediaPlacement {
  const f = clampCardFraming(framing, width, height);
  if (!(width > 0) || !(height > 0)) {
    return {
      left: 0,
      top: 0,
      width: 0,
      height: 0,
      flip: f.flip,
      covers: false,
    };
  }
  const base =
    f.mode === "fill"
      ? Math.max(CARD_WIDTH / width, CARD_HEIGHT / height)
      : Math.min(CARD_WIDTH / width, CARD_HEIGHT / height);
  const dw = width * base * f.zoom;
  const dh = height * base * f.zoom;
  const left = (CARD_WIDTH - dw) / 2 + f.x;
  const top = (CARD_HEIGHT - dh) / 2 + f.y;
  const eps = 0.001;
  return {
    left,
    top,
    width: dw,
    height: dh,
    flip: f.flip,
    covers:
      left <= eps &&
      top <= eps &&
      left + dw >= CARD_WIDTH - eps &&
      top + dh >= CARD_HEIGHT - eps,
  };
}

/**
 * Draw a photo, or a video frame on the web, framed on the card's
 * 1080 × 1920 coordinates: the backdrop where the media doesn't reach, then
 * the media, mirrored about its own center when flipped. Nothing else is
 * flipped (RD-57).
 */
export function drawCardMedia(
  ctx: Card2D,
  image: unknown,
  width: number,
  height: number,
  framing?: Partial<CardFraming> | null,
): void {
  const p = placeCardMedia(width, height, framing);
  if (!p.covers) {
    ctx.fillStyle = CARD_FIT_BACKDROP;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  }
  if (!(p.width > 0) || !(p.height > 0)) return;
  ctx.save();
  if (p.flip) {
    ctx.translate(2 * p.left + p.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(image as never, p.left, p.top, p.width, p.height);
  ctx.restore();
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
    // Framed by the lifter (R3, RD-57); the default is cover, centered.
    drawCardMedia(ctx, photo, photo.width, photo.height, design.framing);
  }

  if (!pen.media) {
    if (template === "spotlight") {
      drawSpotlightStripes(pen);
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
  if (template !== "panel") {
    const f = CARD_TOP_FADE;
    verticalGradient(ctx, 0, f.height, [
      [0, `rgba(0, 0, 0, ${f.alpha})`],
      [f.hold / f.height, `rgba(0, 0, 0, ${f.alpha})`],
      [1, "rgba(0, 0, 0, 0)"],
    ]);
  }
}

/**
 * On media, darken from `lead` px above a text block's top to the bottom
 * of the card: clear, then `at` at the block, deepening to `end`. Only the
 * part of the frame behind the text is darkened (RD-55).
 */
function bottomFade(
  pen: Pen,
  blockTop: number,
  at: number,
  end: number,
  lead = 200,
) {
  if (!pen.media) return;
  const from = Math.max(0, blockTop - lead);
  const span = CARD_HEIGHT - from;
  verticalGradient(pen.ctx, from, CARD_HEIGHT, [
    [0, "rgba(0, 0, 0, 0)"],
    [Math.min(1, (blockTop - from) / span), `rgba(0, 0, 0, ${at})`],
    [1, `rgba(0, 0, 0, ${end})`],
  ]);
}

/**
 * On media, the fade behind a text block that may sit anywhere (R4, RD-70):
 * at the bottom, R3's `bottomFade`; at the top, deepest (`end`) at the
 * card's top, `at` through the block, clear `lead` px below it; in the
 * middle, a band: clear `lead` px above, `at` across the block, clear
 * `lead` px below. Every text row keeps at least `at`.
 */
function blockFade(
  pen: Pen,
  row: Row,
  top: number,
  bottom: number,
  at: number,
  end: number,
  lead = 200,
) {
  if (!pen.media) return;
  if (row === "bottom") {
    bottomFade(pen, top, at, end, lead);
    return;
  }
  const to = Math.min(CARD_HEIGHT, bottom + lead);
  if (row === "top") {
    verticalGradient(pen.ctx, 0, to, [
      [0, `rgba(0, 0, 0, ${end})`],
      [bottom / to, `rgba(0, 0, 0, ${at})`],
      [1, "rgba(0, 0, 0, 0)"],
    ]);
    return;
  }
  const from = Math.max(0, top - lead);
  const span = to - from;
  verticalGradient(pen.ctx, from, to, [
    [0, "rgba(0, 0, 0, 0)"],
    [(top - from) / span, `rgba(0, 0, 0, ${at})`],
    [(bottom - from) / span, `rgba(0, 0, 0, ${at})`],
    [1, "rgba(0, 0, 0, 0)"],
  ]);
}

/** A parallelogram (or trapezoid) from four corners. */
function quad(ctx: Card2D, points: [number, number][], color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

/** Spotlight on Dark or Light: three faint diagonal bands across the middle. */
function drawSpotlightStripes(pen: Pen) {
  const color =
    pen.tone === "light" ? SPOTLIGHT.stripe.light : SPOTLIGHT.stripe.dark;
  for (const [x, w] of [
    [520, 150],
    [720, 90],
    [860, 44],
  ] as const) {
    quad(
      pen.ctx,
      [
        [x + 260, 420],
        [x + 260 + w, 420],
        [x + w - 200, 1100],
        [x - 200, 1100],
      ],
      color,
    );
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

/* ──────────────────────────────── position (R4) ──────────────────────────────── */

/**
 * Each template's default position (R4, RD-68): where R3 drew its block, so
 * an absent position draws exactly what R3 drew.
 */
export const CARD_TEMPLATE_POSITION: Readonly<
  Record<CardTemplate, CardPosition>
> = {
  classic: "bottom-left",
  spotlight: "bottom-left",
  panel: "bottom-center",
};

type Row = "top" | "middle" | "bottom";
type Col = "left" | "center" | "right";

const POSITION_PATTERN = /^(top|middle|bottom)-(left|center|right)$/;

/** The position a template draws at: the one given if valid, else its default. */
export function resolveCardPosition(
  template: CardTemplate,
  position?: string | null,
): CardPosition {
  if (typeof position === "string" && POSITION_PATTERN.test(position)) {
    return position as CardPosition;
  }
  return CARD_TEMPLATE_POSITION[template] || "bottom-left";
}

function placeOf(
  template: CardTemplate,
  position: string | null | undefined,
): { row: Row; col: Col } {
  const [row, col] = resolveCardPosition(template, position).split("-");
  return { row: row as Row, col: col as Col };
}

/**
 * The start of a block `size` long placed at the start, the middle, or the
 * end of [from, to]. The middle is rounded to whole pixels; the ends are
 * exact, so the defaults draw R3's numbers.
 */
function placeAlong(
  where: "start" | "middle" | "end",
  from: number,
  to: number,
  size: number,
): number {
  if (where === "start") return from;
  if (where === "end") return to - size;
  return Math.round(from + (to - from - size) / 2);
}

const ROW_ALONG: Record<Row, "start" | "middle" | "end"> = {
  top: "start",
  middle: "middle",
  bottom: "end",
};
const COL_ALONG: Record<Col, "start" | "middle" | "end"> = {
  left: "start",
  center: "middle",
  right: "end",
};

/* ──────────────────────────────── templates ──────────────────────────────── */

type Line =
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

const total = (rows: Line[]) => rows.reduce((sum, r) => sum + r.height, 0);

/**
 * Draw rows from `y`: each left-aligned at `left`, centered on CENTER_X, or
 * (R4) right-aligned to `right`.
 */
function drawRows(
  pen: Pen,
  rows: Line[],
  y: number,
  align: { left: number } | { right: number } | "center",
) {
  const at = (width: number) =>
    align === "center"
      ? CENTER_X - width / 2
      : "left" in align
        ? align.left
        : align.right - width;
  for (const row of rows) {
    if (row.kind === "rule") {
      pen.ctx.fillStyle = pen.palette.rule;
      pen.ctx.fillRect(at(row.width), y, row.width, row.height);
    } else if (row.kind === "text") {
      // A left-aligned row needs no measuring (R3's own drawing calls).
      // Letter-spacing also follows the last letter: it isn't ink, so a
      // centered or right-aligned row leaves it out (review R4 #7).
      const trail =
        row.tracking && "letterSpacing" in pen.ctx
          ? Number((row.size * 0.12).toFixed(2))
          : 0;
      const x =
        align !== "center" && "left" in align
          ? align.left
          : at(
              widthOf(pen, row.text, row.weight, row.size, row.tracking) -
                trail,
            );
      text(pen, row.text, x, y, row.weight, row.size, row.color, row.tracking);
    }
    y += row.height;
  }
}

/**
 * Classic (the shipped layout): left-aligned, bottom-anchored; lockup
 * top-left. Compact (RD-55): about 28 % smaller type than R1, so the photo
 * or video carries the card.
 */
export const CLASSIC = {
  lockup: 0.8,
  eyebrow: 26,
  name: [52, 50, 48, 44, 40],
  result: { from: 120, to: 64, step: 4 },
  second: 32,
  meta: 28,
  /** R4: the space between the lockup and a block at the top. */
  gap: 56,
} as const;

/**
 * Classic (R4, RD-69): the text block in any of nine places. Rows align with
 * the column; the rule keeps the safe width; the lockup stays top left, and
 * a block at the top or middle sits below it.
 */
function drawClassic(
  pen: Pen,
  lines: CardLines,
  mark: CardImage | null,
  position?: string | null,
) {
  const { ctx, family, palette } = pen;
  const name = layoutName(pen, lines.name, [...CLASSIC.name], SAFE_WIDTH);
  const r = CLASSIC.result;
  const result = layoutLine(
    pen,
    lines.result,
    r.from,
    r.to,
    r.step,
    SAFE_WIDTH,
  );
  const rows: Line[] = [
    {
      kind: "text",
      text: lines.eyebrow,
      size: CLASSIC.eyebrow,
      weight: 600,
      color: palette.eyebrow,
      height: 32,
      tracking: true,
    },
    { kind: "gap", height: 14 },
    ...name.lines.map((t): Line => ({
      kind: "text",
      text: t,
      size: name.size,
      weight: 600,
      color: palette.text,
      height: Math.round(name.size * 1.1),
    })),
    { kind: "gap", height: 22 },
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
      { kind: "gap", height: 14 },
      {
        kind: "text",
        text: lines.second,
        size: CLASSIC.second,
        weight: 500,
        color: palette.muted,
        height: 40,
      },
    );
  }
  if (lines.meta) {
    setFont(ctx, family, 400, CLASSIC.meta);
    rows.push(
      { kind: "gap", height: 28 },
      { kind: "rule", height: 2, width: SAFE_WIDTH },
      { kind: "gap", height: 22 },
      {
        kind: "text",
        text: ellipsize(ctx, lines.meta, SAFE_WIDTH),
        size: CLASSIC.meta,
        weight: 400,
        color: palette.muted,
        height: 34,
      },
    );
  }
  const { row, col } = placeOf("classic", position);
  const height = total(rows);
  const regionTop =
    CARD_SAFE.top + Math.round(MARK_SIZE * CLASSIC.lockup) + CLASSIC.gap;
  const top = placeAlong(ROW_ALONG[row], regionTop, CARD_SAFE.bottom, height);
  blockFade(pen, row, top, top + height, 0.58, 0.7);
  drawLockup(pen, mark, CARD_SAFE.left, CARD_SAFE.top, CLASSIC.lockup);
  drawRows(
    pen,
    rows,
    top,
    col === "left"
      ? { left: CARD_SAFE.left }
      : col === "right"
        ? { right: CARD_SAFE.right }
        : "center",
  );
}

/**
 * The figure height used to centre digits, as a share of the font size. It
 * stays at the value the approved Pitch 28 cards were drawn with (Inter's
 * 0.73); Geist's is 0.71, a difference under 2% that keeps the card goldens
 * (Overload 2.0 A1-17).
 */
const FIGURE_HEIGHT = 0.73;

/**
 * Spotlight's sizes (R1 revision, RD-51; compact, RD-55): the title slab
 * and the scoreboard about a third smaller than first drawn, the board a
 * fixed 640 px lower-third rather than the full width.
 */
export const SPOTLIGHT_SIZE = {
  lockup: 0.66,
  tag: 22,
  slabEyebrow: 22,
  name: [44, 42, 40, 38, 36, 34, 32],
  board: 640,
  label: 22,
  figure: { from: 128, to: 64, step: 4 },
  second: 28,
  meta: 28,
} as const;

/**
 * Spotlight (R1 revision, RD-51): a sports-broadcast scoreboard. A header
 * with the lockup and a TRAINING HIGHLIGHT tag over an accent rule; the
 * middle left open for the photo or video; at the bottom a blue title slab
 * (the eyebrow and the exercise name, upper case) on a scoreboard with
 * WEIGHT and REPS side by side; a footer with the meta line and three
 * accent bars.
 */
function drawSpotlight(
  pen: Pen,
  lines: CardLines,
  mark: CardImage | null,
  position?: string | null,
) {
  const { ctx, family, palette, tone } = pen;
  const S = SPOTLIGHT_SIZE;
  const accent = SPOTLIGHT.accent[tone];
  const left = CARD_SAFE.left;
  const right = CARD_SAFE.right;
  const keepMedia = pen.media;

  /* Layout first (bottom up): footer, scoreboard, title slab. */
  const footerH = 34;
  const footerTop = CARD_SAFE.bottom - footerH;
  const barsW = 3 * 12 + 2 * 8 + 10;

  const boardPad = 32;
  const boardW = S.board;
  const inner = boardW - boardPad * 2; // 576
  const gutter = 48;
  const two = lines.stats.length > 1;
  // A word stat ("Bodyweight") is fitted on its own; figures share one size.
  const isFigure = (i: number) => !lines.stats[i].word;
  const cols = two ? [Math.round((inner - gutter) * 0.58), 0] : [inner, 0];
  if (two) cols[1] = inner - gutter - cols[0];
  const unitGap = 10;
  const unitOf = (size: number) => Math.max(22, Math.round(size * 0.34));
  const statWidth = (i: number, size: number) => {
    const st = lines.stats[i];
    const v = widthOf(pen, st.value, 600, size);
    return st.unit ? v + unitGap + widthOf(pen, st.unit, 500, unitOf(size)) : v;
  };
  let figure: number = S.figure.from;
  while (
    figure > S.figure.to &&
    lines.stats.some((_, i) => isFigure(i) && statWidth(i, figure) > cols[i])
  ) {
    figure -= S.figure.step;
  }
  const labelH = 26;
  const labelGap = 10;
  const figureH = Math.round(figure * FIGURE_HEIGHT);
  let boardH = boardPad + labelH + labelGap + figureH + boardPad;
  let second: string | null = null;
  // The second line gets a strip unless a stat already shows it.
  if (lines.second && !lines.stats.some((st) => st.value === lines.second)) {
    setFont(ctx, family, 500, S.second);
    second = ellipsize(ctx, lines.second, inner);
    boardH += 2 + 18 + 34 - 8;
  }
  const slabPad = 22;
  const slant = 32;
  const name = layoutName(
    pen,
    lines.name.toLocaleUpperCase("en-US"),
    [...S.name],
    right - left - slabPad * 2 - slant,
  );
  const nameLineH = Math.round(name.size * 1.08);
  const eyebrowW = widthOf(pen, lines.eyebrow, 600, S.slabEyebrow, true);
  const nameW = Math.max(
    ...name.lines.map((l) => widthOf(pen, l, 600, name.size)),
  );
  const slabW = Math.min(
    right - left,
    Math.max(360, Math.max(eyebrowW, nameW) + slabPad * 2 + slant),
  );
  const eyebrowH = 26;
  const slabH =
    slabPad + eyebrowH + 6 + name.lines.length * nameLineH + slabPad - 6;

  // R4 (RD-69): the slab and the board move together, left edges aligned,
  // between the header rule and the footer. The header and footer stay.
  const lockupH = Math.round(MARK_SIZE * S.lockup);
  const ruleY = CARD_SAFE.top + lockupH + 26;
  const { row, col } = placeOf("spotlight", position);
  const groupW = Math.max(slabW, boardW);
  const gx = placeAlong(COL_ALONG[col], left, right, groupW);
  const slabTop = placeAlong(
    ROW_ALONG[row],
    ruleY + 5 + 40,
    footerTop - 28,
    slabH + boardH,
  );
  const boardTop = slabTop + slabH;
  const boardBottom = boardTop + boardH;

  // On media: clear above the slab, light behind the panels (they carry
  // their own text), deep by the footer line, which sits on the frame.
  if (pen.media && row === "bottom") {
    const from = Math.max(0, slabTop - 160);
    const span = CARD_HEIGHT - from;
    verticalGradient(ctx, from, CARD_HEIGHT, [
      [0, "rgba(0, 0, 0, 0)"],
      [(slabTop - from) / span, "rgba(0, 0, 0, 0.3)"],
      [(footerTop - 24 - from) / span, "rgba(0, 0, 0, 0.66)"],
      [1, "rgba(0, 0, 0, 0.7)"],
    ]);
  } else if (pen.media) {
    // R4 (RD-70): the footer keeps R3's fade; a light band sits behind the
    // panels wherever they are.
    const from = footerTop - 24 - 160;
    const span = CARD_HEIGHT - from;
    verticalGradient(ctx, from, CARD_HEIGHT, [
      [0, "rgba(0, 0, 0, 0)"],
      [160 / span, "rgba(0, 0, 0, 0.66)"],
      [1, "rgba(0, 0, 0, 0.7)"],
    ]);
    const bandFrom = Math.max(0, slabTop - 160);
    const bandTo = Math.min(CARD_HEIGHT, boardBottom + 160);
    const band = bandTo - bandFrom;
    verticalGradient(ctx, bandFrom, bandTo, [
      [0, "rgba(0, 0, 0, 0)"],
      [(slabTop - bandFrom) / band, "rgba(0, 0, 0, 0.3)"],
      [(boardBottom - bandFrom) / band, "rgba(0, 0, 0, 0.3)"],
      [1, "rgba(0, 0, 0, 0)"],
    ]);
  }

  /* Header: the lockup left, the tag right, then the accent rule. */
  drawLockup(pen, mark, left, CARD_SAFE.top, S.lockup);
  const tag = CARD_HIGHLIGHT_TAG;
  const tagW = widthOf(pen, tag, 600, S.tag, true) + 28;
  const tagH = 36;
  const tagTop = CARD_SAFE.top + (lockupH - tagH) / 2;
  ctx.fillStyle = SPOTLIGHT.slab;
  ctx.fillRect(right - tagW, tagTop, tagW, tagH);
  pen.media = false; // no shadow on a solid fill
  text(
    pen,
    tag,
    right - tagW + 14,
    tagTop + 8,
    600,
    S.tag,
    SPOTLIGHT.slabText,
    true,
  );
  pen.media = keepMedia;
  ctx.fillStyle = accent;
  ctx.fillRect(left, ruleY, 96, 5);
  ctx.fillStyle = palette.rule;
  ctx.fillRect(left + 106, ruleY + 2, right - left - 106, 2);

  /* Footer: the meta line left, three accent bars right. */
  for (let i = 0; i < 3; i++) {
    const x = right - barsW + i * 20;
    const alpha = [1, 0.6, 0.3][i];
    ctx.save();
    if ("globalAlpha" in ctx)
      (ctx as { globalAlpha: number }).globalAlpha = alpha;
    quad(
      ctx,
      [
        [x + 10, footerTop + 3],
        [x + 22, footerTop + 3],
        [x + 12, footerTop + 31],
        [x, footerTop + 31],
      ],
      accent,
    );
    ctx.restore();
  }
  if (lines.meta) {
    setFont(ctx, family, 400, S.meta);
    text(
      pen,
      ellipsize(ctx, lines.meta, right - left - barsW - 32),
      left,
      footerTop + 2,
      400,
      S.meta,
      palette.muted,
    );
  }

  /* Board first (its top edge sits under the slab), then the slab. */
  const edge = SPOTLIGHT.boardEdge[tone];
  if (edge) {
    ctx.fillStyle = edge;
    ctx.fillRect(gx - 2, boardTop, boardW + 4, boardH + 2);
  }
  ctx.fillStyle = SPOTLIGHT.board[tone];
  ctx.fillRect(gx, boardTop, boardW, boardH);
  ctx.fillStyle = accent;
  ctx.fillRect(gx, boardTop, 5, boardH); // the accent spine
  quad(
    ctx,
    [
      [gx, slabTop],
      [gx + slabW, slabTop],
      [gx + slabW - slant, boardTop],
      [gx, boardTop],
    ],
    SPOTLIGHT.slab,
  );

  pen.media = false; // panels are opaque enough; no text shadow on them
  let y = slabTop + slabPad - 4;
  text(
    pen,
    lines.eyebrow,
    gx + slabPad,
    y,
    600,
    S.slabEyebrow,
    SPOTLIGHT.slabMuted,
    true,
  );
  y += eyebrowH + 6;
  for (const line of name.lines) {
    text(pen, line, gx + slabPad, y, 600, name.size, SPOTLIGHT.slabText);
    y += nameLineH;
  }

  // Stat labels, then the figures on one baseline, with units beside them.
  const labelTop = boardTop + boardPad;
  const baseline = labelTop + labelH + labelGap + figureH;
  let x = gx + boardPad;
  lines.stats.forEach((st, i) => {
    text(pen, st.label, x, labelTop, 600, S.label, palette.muted, true);
    ctx.textBaseline = "alphabetic";
    if (!isFigure(i)) {
      const word = layoutLine(pen, st.value, 48, 28, 2, cols[i]);
      text(pen, word.text, x, baseline, 600, word.size, palette.text);
    } else {
      text(pen, st.value, x, baseline, 600, figure, palette.text);
    }
    if (st.unit) {
      const vw = widthOf(pen, st.value, 600, figure);
      text(
        pen,
        st.unit,
        x + vw + unitGap,
        baseline,
        500,
        unitOf(figure),
        palette.muted,
      );
    }
    ctx.textBaseline = "top";
    if (i === 0 && two) {
      ctx.fillStyle = palette.rule;
      ctx.fillRect(
        x + cols[0] + gutter / 2 - 1,
        labelTop,
        2,
        baseline - labelTop,
      );
      x += cols[0] + gutter;
    }
  });
  if (second) {
    const ruleTop = baseline + boardPad - 8;
    ctx.fillStyle = palette.rule;
    ctx.fillRect(gx + boardPad, ruleTop, inner, 2);
    text(
      pen,
      second,
      gx + boardPad,
      ruleTop + 18,
      500,
      S.second,
      palette.muted,
    );
  }
  pen.media = keepMedia;
}

/** Panel, compact (RD-55): about 30 % shorter, smaller type, same place. */
export const PANEL = {
  left: 72,
  right: 1008,
  padding: 40,
  radius: 36,
  lockup: 0.55,
  eyebrow: 24,
  name: [42, 40, 38, 36, 34],
  result: { from: 96, to: 56, step: 4 },
  second: 28,
  meta: 24,
  /** R4: the narrowest a side-column panel gets (600 px wide). */
  minInner: 520,
} as const;
const PANEL_LOCKUP = PANEL.lockup;

/**
 * Panel: every line in a rounded panel, the lockup in its footer. R4
 * (RD-69): in the center column it keeps R3's full width; on the left or
 * right it narrows to its content (never below `minInner`) and sits flush
 * to that side. It moves anywhere between the safe top and bottom.
 */
function drawPanel(
  pen: Pen,
  lines: CardLines,
  mark: CardImage | null,
  position?: string | null,
) {
  const { ctx, family, palette } = pen;
  const full = PANEL.right - PANEL.left - PANEL.padding * 2; // 856

  const name = layoutName(pen, lines.name, [...PANEL.name], full);
  const r = PANEL.result;
  const result = layoutLine(pen, lines.result, r.from, r.to, r.step, full);
  const lockupH = Math.round(MARK_SIZE * PANEL_LOCKUP);
  const lockupW = lockupWidth(pen, PANEL_LOCKUP, mark);

  const { row, col } = placeOf("panel", position);
  let inner: number = full;
  if (col !== "center") {
    setFont(ctx, family, 400, PANEL.meta);
    const content = Math.max(
      widthOf(pen, lines.eyebrow, 600, PANEL.eyebrow, true),
      ...name.lines.map((l) => widthOf(pen, l, 600, name.size)),
      widthOf(pen, result.text, 600, result.size),
      lines.second ? widthOf(pen, lines.second, 500, PANEL.second) : 0,
      (lines.meta ? widthOf(pen, lines.meta, 400, PANEL.meta) + 24 : 0) +
        lockupW,
    );
    inner = Math.min(full, Math.max(PANEL.minInner, Math.ceil(content)));
  }
  const panelW = inner + PANEL.padding * 2;
  const panelLeft = placeAlong(COL_ALONG[col], PANEL.left, PANEL.right, panelW);
  const textLeft = panelLeft + PANEL.padding;

  const rows: Line[] = [
    {
      kind: "text",
      text: lines.eyebrow,
      size: PANEL.eyebrow,
      weight: 600,
      color: palette.eyebrow,
      height: 30,
      tracking: true,
    },
    { kind: "gap", height: 10 },
    ...name.lines.map((t): Line => ({
      kind: "text",
      text: t,
      size: name.size,
      weight: 600,
      color: palette.text,
      height: Math.round(name.size * 1.12),
    })),
    { kind: "gap", height: 18 },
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
      { kind: "gap", height: 10 },
      {
        kind: "text",
        text: lines.second,
        size: PANEL.second,
        weight: 500,
        color: palette.muted,
        height: 36,
      },
    );
  }
  rows.push(
    { kind: "gap", height: 26 },
    { kind: "rule", height: 2, width: inner },
    { kind: "gap", height: 18 },
  );

  // Footer: the meta line on the left, the lockup on the right.
  const footer = Math.max(lockupH, 30);
  const height = PANEL.padding * 2 + total(rows) + footer;
  const top = placeAlong(
    ROW_ALONG[row],
    CARD_SAFE.top,
    CARD_SAFE.bottom,
    height,
  );

  if (palette.panelEdge) {
    ctx.fillStyle = palette.panelEdge;
    roundRect(
      ctx,
      panelLeft - 2,
      top - 2,
      panelW + 4,
      height + 4,
      PANEL.radius + 2,
    );
    ctx.fill();
  }
  ctx.fillStyle = palette.panel;
  roundRect(ctx, panelLeft, top, panelW, height, PANEL.radius);
  ctx.fill();

  let y = top + PANEL.padding;
  drawRows(pen, rows, y, { left: textLeft });
  y += total(rows);
  if (lines.meta) {
    setFont(ctx, family, 400, PANEL.meta);
    const room = inner - lockupW - 24;
    const meta = ellipsize(ctx, lines.meta, room);
    text(
      pen,
      meta,
      textLeft,
      y + (footer - PANEL.meta) / 2 - 2,
      400,
      PANEL.meta,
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
    tone,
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
    { template, background, framing: design.framing },
    background === "photo" ? assets.photo || null : null,
  );
  // R4 (RD-68): where the information block sits; absent = the default.
  const position = design.position;
  if (template === "spotlight") drawSpotlight(pen, lines, mark, position);
  else if (template === "panel") drawPanel(pen, lines, mark, position);
  else drawClassic(pen, lines, mark, position);
  ctx.restore();
}
