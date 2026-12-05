/**
 * Pitch 28 R3 (design §17.2, RD-57, RD-59, RD-61): the iPhone's framing
 * pieces that aren't drawing. The gesture math (one finger drags, two pinch
 * about the point between them), the video preview's placement (the
 * export's own rule, in points), and the clip's displayed size from the
 * native module, with the picker's size when the module can't say.
 */
import {
  DEFAULT_CARD_FRAMING,
  placeCardMedia,
} from "@overload/shared/cards/render";
import type { CardFraming } from "@overload/shared/cards/content";
import { videoPlacement } from "../src/cards/CardCanvas";
import {
  framingFromPointers as framingFromTouches,
  type FramingGestureStart,
} from "@overload/shared/cards/framing";
import { withDisplaySize, type CardVideo } from "../src/cards/card-media";

let mockModule: { videoInfo: jest.Mock } | null = null;
jest.mock("../modules/overload-card-video", () => ({
  cardVideoModule: () => mockModule,
}));
// The canvas module is imported for its pure placement only.
jest.mock("react-native-webview", () => ({ WebView: () => null }));
jest.mock("../src/account/screenshot-files", () => ({
  deleteLocalImage: jest.fn(),
}));

const portrait = { width: 2880, height: 3840 };
const landscape = { width: 1920, height: 1080 };
/** A 270-point-wide preview: 4 card pixels per point. */
const PREVIEW = 270;
const BOX = { width: 270, height: 480 };
const start = (
  touches: { pageX: number; pageY: number }[],
  framing: CardFraming = { ...DEFAULT_CARD_FRAMING },
): FramingGestureStart => ({ framing, touches, origin: { x: 40, y: 100 } });

describe("framingFromTouches", () => {
  it("one finger drags by its distance in card pixels, clamped to the overhang", () => {
    const s = start([{ pageX: 100, pageY: 300 }]);
    // A landscape clip in Fill has 2,333 px to spare on each side.
    expect(
      framingFromTouches(s, [{ pageX: 110, pageY: 330 }], landscape, PREVIEW),
    ).toMatchObject({ x: 40, y: 0 });
    // A portrait photo: only 180 px of overhang, sideways.
    expect(
      framingFromTouches(s, [{ pageX: 600, pageY: 300 }], portrait, PREVIEW),
    ).toMatchObject({ x: 180, y: 0 });
  });

  it("two fingers pinch by their spread, about the point between them", () => {
    const s = start([
      { pageX: 100, pageY: 300 },
      { pageX: 200, pageY: 300 },
    ]);
    const f = framingFromTouches(
      s,
      [
        { pageX: 50, pageY: 300 },
        { pageX: 250, pageY: 300 },
      ],
      portrait,
      PREVIEW,
    );
    expect(f.zoom).toBeCloseTo(2);
    // The media point under the fingers' midpoint didn't move.
    const focal = { x: (150 - 40) * 4, y: (300 - 100) * 4 };
    const before = placeCardMedia(portrait.width, portrait.height, s.framing);
    const after = placeCardMedia(portrait.width, portrait.height, f);
    const u = (p: typeof before) => (focal.x - p.left) / p.width;
    const v = (p: typeof before) => (focal.y - p.top) / p.height;
    expect(u(after)).toBeCloseTo(u(before), 6);
    expect(v(after)).toBeCloseTo(v(before), 6);
  });

  it("the point between the fingers follows them while pinching", () => {
    const s = start([
      { pageX: 100, pageY: 300 },
      { pageX: 200, pageY: 300 },
    ]);
    // Same spread, moved 20 points right: a pure drag at 2x zoom.
    const zoomed = { ...DEFAULT_CARD_FRAMING, zoom: 2 };
    const f = framingFromTouches(
      { ...s, framing: zoomed },
      [
        { pageX: 120, pageY: 300 },
        { pageX: 220, pageY: 300 },
      ],
      portrait,
      PREVIEW,
    );
    expect(f.zoom).toBe(2);
    expect(f.x).toBeCloseTo(80);
  });

  it("stops at the zoom limits, and ignores fingers on top of each other", () => {
    const s = start([
      { pageX: 100, pageY: 300 },
      { pageX: 110, pageY: 300 },
    ]);
    const wide = [
      { pageX: -5000, pageY: 300 },
      { pageX: 5000, pageY: 300 },
    ];
    expect(framingFromTouches(s, wide, portrait, PREVIEW).zoom).toBe(4);
    const together = start([
      { pageX: 100, pageY: 300 },
      { pageX: 100, pageY: 300 },
    ]);
    expect(framingFromTouches(together, wide, portrait, PREVIEW).zoom).toBe(1);
    expect(framingFromTouches(start([]), wide, portrait, PREVIEW)).toEqual(
      DEFAULT_CARD_FRAMING,
    );
  });
});

describe("videoPlacement (the preview's clip, RD-61)", () => {
  it("is the export's placement scaled to the preview, flip included", () => {
    const framing: CardFraming = {
      mode: "fill",
      zoom: 2,
      x: -300,
      y: 100,
      flip: true,
    };
    const p = placeCardMedia(landscape.width, landscape.height, framing);
    expect(videoPlacement(landscape, framing, BOX)).toEqual({
      left: p.left / 4,
      top: p.top / 4,
      width: p.width / 4,
      height: p.height / 4,
      flip: true,
    });
  });

  it("without a known size, the clip covers the card as R1 did", () => {
    expect(videoPlacement({}, undefined, BOX)).toBeNull();
    expect(videoPlacement({ width: 0, height: 0 }, undefined, BOX)).toBe(null);
    expect(
      videoPlacement(landscape, undefined, { width: 0, height: 0 }),
    ).toBeNull();
  });

  it("scales each axis to the box the overlay fills (inside the 1-point border)", () => {
    // 248 × 440 inside a 250 × 442 card: the overlay canvas is stretched to
    // that box, so the clip must be too.
    const p = videoPlacement(landscape, undefined, {
      width: 248,
      height: 440,
    })!;
    const q = placeCardMedia(landscape.width, landscape.height, undefined);
    expect(p.top).toBeCloseTo(0, 6);
    expect(p.height).toBeCloseTo(440, 6);
    expect(p.width).toBeCloseTo((q.width * 248) / 1080, 6);
    expect(p.left).toBeCloseTo((q.left * 248) / 1080, 6);
  });
});

describe("withDisplaySize (RD-61)", () => {
  const picked: CardVideo = {
    kind: "video",
    uri: "file:///cache/clip.mov",
    seconds: 8,
    bytes: 1000,
    width: 1920,
    height: 1080,
  };

  afterEach(() => {
    mockModule = null;
  });

  it("uses the module's oriented size: a portrait clip the picker called landscape", async () => {
    mockModule = {
      videoInfo: jest.fn(async () => ({
        width: 1080,
        height: 1920,
        seconds: 8,
      })),
    };
    await expect(withDisplaySize(picked)).resolves.toEqual({
      ...picked,
      width: 1080,
      height: 1920,
    });
    expect(mockModule.videoInfo).toHaveBeenCalledWith(picked.uri);
  });

  it("keeps the picker's size on a build without the module, or when it fails", async () => {
    mockModule = null;
    await expect(withDisplaySize(picked)).resolves.toEqual(picked);
    mockModule = {
      videoInfo: jest.fn(async () => Promise.reject(new Error("x"))),
    };
    await expect(withDisplaySize(picked)).resolves.toEqual(picked);
    mockModule = {
      videoInfo: jest.fn(async () => ({
        width: 0,
        height: Number.NaN,
        seconds: 0,
      })),
    };
    await expect(withDisplaySize(picked)).resolves.toEqual(picked);
  });
});
