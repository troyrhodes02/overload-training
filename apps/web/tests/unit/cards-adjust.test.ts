/**
 * @jest-environment jsdom
 */
import {
  CARD_FIT_BACKDROP,
  DEFAULT_CARD_FRAMING,
  placeCardMedia,
} from "@overload/shared/cards/render";
import {
  CARD_FRAMING_STEP,
  framingFromPointers,
  type FramingGestureStart,
} from "@overload/shared/cards/framing";
import type { CardFraming } from "@overload/shared/cards/content";
import {
  framingForKey,
  wheelZoomFactor,
  zoomCardFramingTo,
} from "@/components/cards/card-adjust";
import { drawVideoFrame } from "@/components/cards/card-video";

/**
 * Pitch 28 R3 (design §17.3, RD-57, RD-59): the web's framing. The preview's
 * keys, slider, and wheel go through the shared framing functions, and every
 * video frame (preview, tiles, recording) places the clip by the shared
 * rule, with the overlay never framed or flipped.
 */

const landscape = { width: 1920, height: 1080 };
const portrait = { width: 3024, height: 4032 };

type Op = { op: string; args: unknown[] };
function recorder(width = 1080, height = 1920) {
  const ops: Op[] = [];
  const rec =
    (op: string) =>
    (...args: unknown[]) =>
      ops.push({ op, args });
  const ctx = {
    canvas: { width, height },
    set fillStyle(v: string) {
      ops.push({ op: "fillStyle", args: [v] });
    },
    fillRect: rec("fillRect"),
    save: rec("save"),
    restore: rec("restore"),
    scale: rec("scale"),
    translate: rec("translate"),
    drawImage: rec("drawImage"),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops };
}
const video = (w: number, h: number) =>
  ({ videoWidth: w, videoHeight: h }) as HTMLVideoElement;
const overlay = { id: "overlay" } as unknown as CanvasImageSource;

describe("drawVideoFrame with framing (RD-57)", () => {
  it("no framing draws exactly what R1 drew: Fill, centered", () => {
    const { ctx, ops } = recorder();
    const v = video(landscape.width, landscape.height);
    drawVideoFrame(ctx, v, overlay);
    const draw = ops.filter((o) => o.op === "drawImage");
    const scale = Math.max(1080 / 1920, 1920 / 1080);
    const [, left, top, w, h] = draw[0]!.args as number[];
    expect(left).toBeCloseTo((1080 - 1920 * scale) / 2, 6);
    expect(top).toBeCloseTo(0, 6);
    expect(w).toBeCloseTo(1920 * scale, 6);
    expect(h).toBeCloseTo(1080 * scale, 6);
    // The overlay last, over the whole card, untransformed.
    expect(draw[1]!.args).toEqual([overlay, 0, 0, 1080, 1920]);
    expect(ops[0]).toEqual({ op: "fillStyle", args: [CARD_FIT_BACKDROP] });
  });

  it("places the clip by the shared rule, mirrors only the clip, then draws the overlay plain", () => {
    const framing: CardFraming = {
      mode: "fill",
      zoom: 2,
      x: -400,
      y: 120,
      flip: true,
    };
    const { ctx, ops } = recorder();
    const v = video(landscape.width, landscape.height);
    drawVideoFrame(ctx, v, overlay, ctx.canvas, framing);
    const p = placeCardMedia(landscape.width, landscape.height, framing);
    const names = ops.map((o) => o.op);
    // The flip is inside its own save/restore, before the overlay.
    const flipAt = ops.findIndex(
      (o) => o.op === "scale" && o.args[0] === -1 && o.args[1] === 1,
    );
    const clipAt = ops.findIndex((o) => o.op === "drawImage");
    const overlayAt = ops.findIndex(
      (o) => o.op === "drawImage" && o.args[0] === overlay,
    );
    expect(flipAt).toBeGreaterThan(-1);
    expect(flipAt).toBeLessThan(clipAt);
    expect(names.slice(clipAt + 1, overlayAt)).toEqual(["restore", "restore"]);
    expect(ops[clipAt]!.args.slice(1)).toEqual([
      p.left,
      p.top,
      p.width,
      p.height,
    ]);
    expect(ops[overlayAt]!.args).toEqual([overlay, 0, 0, 1080, 1920]);
  });

  it("Fit fills the backdrop where the clip doesn't reach", () => {
    const { ctx, ops } = recorder();
    drawVideoFrame(
      ctx,
      video(landscape.width, landscape.height),
      null,
      ctx.canvas,
      { ...DEFAULT_CARD_FRAMING, mode: "fit" },
    );
    const backdrops = ops.filter(
      (o) => o.op === "fillStyle" && o.args[0] === CARD_FIT_BACKDROP,
    );
    expect(backdrops.length).toBeGreaterThanOrEqual(1);
    const [, left, top, w] = ops.find((o) => o.op === "drawImage")!
      .args as number[];
    expect(left).toBeCloseTo(0, 6);
    expect(w).toBeCloseTo(1080, 6);
    expect(top).toBeGreaterThan(0);
  });

  it("a smaller canvas (a tile) is scaled from card pixels", () => {
    const { ctx, ops } = recorder(270, 480);
    drawVideoFrame(ctx, video(1920, 1080), null, { width: 270, height: 480 });
    expect(ops.find((o) => o.op === "scale")!.args).toEqual([0.25, 0.25]);
  });

  it("a clip with no frame yet draws only the backdrop", () => {
    const { ctx, ops } = recorder();
    drawVideoFrame(ctx, video(0, 0), null);
    expect(ops.filter((o) => o.op === "drawImage")).toEqual([]);
  });
});

describe("the web's framing inputs (RD-59)", () => {
  it("keys move by a step and zoom by a step; other keys do nothing", () => {
    const zoomed = { ...DEFAULT_CARD_FRAMING, zoom: 2 };
    expect(framingForKey("ArrowRight", zoomed, portrait)!.x).toBeCloseTo(
      CARD_FRAMING_STEP.move,
    );
    expect(framingForKey("ArrowUp", zoomed, portrait)!.y).toBeCloseTo(
      -CARD_FRAMING_STEP.move,
    );
    expect(
      framingForKey("+", DEFAULT_CARD_FRAMING, portrait)!.zoom,
    ).toBeCloseTo(CARD_FRAMING_STEP.zoom);
    expect(framingForKey("-", DEFAULT_CARD_FRAMING, portrait)!.zoom).toBe(1);
    expect(framingForKey("Enter", zoomed, portrait)).toBeNull();
    expect(framingForKey("a", zoomed, portrait)).toBeNull();
  });

  it("the slider zooms about the center, within the limits", () => {
    const f = zoomCardFramingTo(DEFAULT_CARD_FRAMING, 2.5, portrait);
    expect(f.zoom).toBeCloseTo(2.5);
    expect(f.x).toBeCloseTo(0);
    expect(f.y).toBeCloseTo(0);
    expect(zoomCardFramingTo(f, 9, portrait).zoom).toBe(4);
    expect(zoomCardFramingTo(f, 0.2, portrait).zoom).toBe(1);
  });

  it("Ctrl/⌘ + wheel: scrolling up zooms in, down zooms out", () => {
    expect(wheelZoomFactor(-100)).toBeGreaterThan(1);
    expect(wheelZoomFactor(100)).toBeLessThan(1);
    expect(wheelZoomFactor(0)).toBe(1);
  });
});

describe("framingFromPointers (both composers, RD-59)", () => {
  const start = (
    touches: { pageX: number; pageY: number }[],
    framing: CardFraming = { ...DEFAULT_CARD_FRAMING },
  ): FramingGestureStart => ({ framing, touches, origin: { x: 0, y: 0 } });

  it("one pointer drags in card pixels; the preview's width sets the scale", () => {
    const s = start([{ pageX: 10, pageY: 10 }]);
    // 360 px wide: 3 card pixels per CSS pixel.
    expect(
      framingFromPointers(s, [{ pageX: 30, pageY: 10 }], landscape, 360).x,
    ).toBe(60);
  });

  it("two pointers pinch by their spread", () => {
    const s = start([
      { pageX: 100, pageY: 200 },
      { pageX: 200, pageY: 200 },
    ]);
    expect(
      framingFromPointers(
        s,
        [
          { pageX: 75, pageY: 200 },
          { pageX: 225, pageY: 200 },
        ],
        portrait,
        360,
      ).zoom,
    ).toBeCloseTo(1.5);
  });
});
