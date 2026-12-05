import type { CardFraming } from "./content";
import {
  CARD_FRAMING_LIMITS,
  CARD_HEIGHT,
  CARD_WIDTH,
  DEFAULT_CARD_FRAMING,
  clampCardFraming,
} from "./render";

/**
 * Pitch 28 R3 (RD-57 to RD-59): the framing edits both composers make. Pure
 * functions over a source's `width` × `height`; every result is clamped by
 * `clampCardFraming`, the same rules the renderer and the iPhone's video
 * compositor draw with. Distances are card pixels (1080 × 1920): a client
 * converts its gesture's points with `cardPixelsPerPoint`.
 */

export type CardMediaSize = { width: number; height: number };

/** Card pixels per on-screen point for a preview `previewWidth` wide. */
export function cardPixelsPerPoint(previewWidth: number): number {
  return previewWidth > 0 ? CARD_WIDTH / previewWidth : 1;
}

/** Move the media by `dx`, `dy` card pixels (drag). */
export function panCardFraming(
  start: CardFraming,
  dx: number,
  dy: number,
  media: CardMediaSize,
): CardFraming {
  return clampCardFraming(
    { ...start, x: start.x + dx, y: start.y + dy },
    media.width,
    media.height,
  );
}

/**
 * Zoom by `factor` (a pinch's distance ratio) about `focal`, a point on the
 * card in card pixels from its top-left: the part of the media under the
 * fingers stays under them, as in Photos.
 */
export function pinchCardFraming(
  start: CardFraming,
  factor: number,
  focal: { x: number; y: number },
  media: CardMediaSize,
): CardFraming {
  const s = clampCardFraming(start, media.width, media.height);
  const zoom = Math.min(
    CARD_FRAMING_LIMITS.maxZoom,
    Math.max(
      CARD_FRAMING_LIMITS.minZoom,
      s.zoom * (Number.isFinite(factor) && factor > 0 ? factor : 1),
    ),
  );
  const ratio = zoom / s.zoom;
  // Offsets are from the card's center; so is the focal point here.
  const fx = focal.x - CARD_WIDTH / 2;
  const fy = focal.y - CARD_HEIGHT / 2;
  return clampCardFraming(
    {
      ...s,
      zoom,
      x: fx - (fx - s.x) * ratio,
      y: fy - (fy - s.y) * ratio,
    },
    media.width,
    media.height,
  );
}

/**
 * Fill or Fit. Switching starts the new mode at its own size, centered (a
 * Fill offset means nothing in Fit); the flip is kept.
 */
export function setCardFramingMode(
  start: CardFraming,
  mode: CardFraming["mode"],
  media: CardMediaSize,
): CardFraming {
  if (start.mode === mode)
    return clampCardFraming(start, media.width, media.height);
  return clampCardFraming(
    { ...DEFAULT_CARD_FRAMING, mode, flip: start.flip },
    media.width,
    media.height,
  );
}

/** Mirror the media (only the media; RD-57). */
export function flipCardFraming(
  start: CardFraming,
  media: CardMediaSize,
): CardFraming {
  return clampCardFraming(
    { ...start, flip: !start.flip },
    media.width,
    media.height,
  );
}

/** Reset: Fill, centered, unzoomed, unflipped. */
export function resetCardFraming(): CardFraming {
  return { ...DEFAULT_CARD_FRAMING };
}

/** True when nothing has been changed from the default. */
export function isDefaultCardFraming(f: CardFraming): boolean {
  return (
    f.mode === DEFAULT_CARD_FRAMING.mode &&
    f.zoom === DEFAULT_CARD_FRAMING.zoom &&
    f.x === 0 &&
    f.y === 0 &&
    f.flip === false
  );
}

/** One VoiceOver or keyboard step (RD-59). */
export const CARD_FRAMING_STEP = { zoom: 1.25, move: 60 } as const;

/** Zoom one step in (+1) or out (−1) about the card's center. */
export function stepCardZoom(
  start: CardFraming,
  direction: 1 | -1,
  media: CardMediaSize,
): CardFraming {
  return pinchCardFraming(
    start,
    direction > 0 ? CARD_FRAMING_STEP.zoom : 1 / CARD_FRAMING_STEP.zoom,
    { x: CARD_WIDTH / 2, y: CARD_HEIGHT / 2 },
    media,
  );
}

/** Move one step: the media goes the named way. */
export function stepCardMove(
  start: CardFraming,
  direction: "left" | "right" | "up" | "down",
  media: CardMediaSize,
): CardFraming {
  const d = CARD_FRAMING_STEP.move;
  const [dx, dy] =
    direction === "left"
      ? [-d, 0]
      : direction === "right"
        ? [d, 0]
        : direction === "up"
          ? [0, -d]
          : [0, d];
  return panCardFraming(start, dx, dy, media);
}

/** The accessible description of the framing, e.g. "Fill, 150 %, flipped". */
export function describeCardFraming(f: CardFraming): string {
  const parts = [
    f.mode === "fit" ? "Fit" : "Fill",
    `${Math.round(f.zoom * 100)} %`,
  ];
  if (f.flip) parts.push("flipped");
  return parts.join(", ");
}

/** A finger or pointer, in screen points (or CSS pixels) on the page. */
export type FramingPointer = { pageX: number; pageY: number };

/** Where a gesture started: the framing then, and the fingers then. */
export type FramingGestureStart = {
  framing: CardFraming;
  touches: readonly FramingPointer[];
  /** The card's top-left on the screen. */
  origin: { x: number; y: number };
};

/**
 * The framing for the fingers (or pointers) now. One drags. Two pinch about
 * the point between them, and that point follows them, as in Photos.
 * `previewWidth` is the card's width on screen, in the same units as the
 * pointers. Both composers use it (RD-59).
 */
export function framingFromPointers(
  start: FramingGestureStart,
  touches: readonly FramingPointer[],
  media: CardMediaSize,
  previewWidth: number,
): CardFraming {
  const k = cardPixelsPerPoint(previewWidth);
  const [a0, b0] = start.touches;
  const [a, b] = touches;
  if (!a0 || !a) return start.framing;
  if (b0 && b) {
    const d0 = Math.hypot(b0.pageX - a0.pageX, b0.pageY - a0.pageY);
    const d = Math.hypot(b.pageX - a.pageX, b.pageY - a.pageY);
    const focal0 = {
      x: ((a0.pageX + b0.pageX) / 2 - start.origin.x) * k,
      y: ((a0.pageY + b0.pageY) / 2 - start.origin.y) * k,
    };
    const focal = {
      x: ((a.pageX + b.pageX) / 2 - start.origin.x) * k,
      y: ((a.pageY + b.pageY) / 2 - start.origin.y) * k,
    };
    const zoomed = pinchCardFraming(
      start.framing,
      d0 > 0 ? d / d0 : 1,
      focal0,
      media,
    );
    return panCardFraming(
      zoomed,
      focal.x - focal0.x,
      focal.y - focal0.y,
      media,
    );
  }
  return panCardFraming(
    start.framing,
    (a.pageX - a0.pageX) * k,
    (a.pageY - a0.pageY) * k,
    media,
  );
}
