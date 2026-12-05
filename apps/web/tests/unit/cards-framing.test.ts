import fs from "node:fs";
import path from "node:path";
import {
  CARD_FRAMING_LIMITS,
  CARD_HEIGHT,
  CARD_WIDTH,
  DEFAULT_CARD_FRAMING,
  clampCardFraming,
  placeCardMedia,
} from "@overload/shared/cards/render";
import {
  CARD_FRAMING_STEP,
  cardPixelsPerPoint,
  describeCardFraming,
  flipCardFraming,
  isDefaultCardFraming,
  panCardFraming,
  pinchCardFraming,
  resetCardFraming,
  setCardFramingMode,
  stepCardMove,
  stepCardZoom,
} from "@overload/shared/cards/framing";
import type { CardFraming } from "@overload/shared/cards/content";

/**
 * Pitch 28 R3 (RD-57 to RD-60): media framing. The placement rules are
 * pinned by fixtures the iPhone's Swift compositor harness checks too
 * (apps/mobile/modules/overload-card-video/test/framing-fixtures.json), so
 * the photo, the web's video frames, and the iPhone's exported video are
 * framed by the same numbers the preview shows.
 */

type Fixture = {
  name: string;
  width: number;
  height: number;
  framing: CardFraming;
  expected: {
    left: number;
    top: number;
    width: number;
    height: number;
    flip: boolean;
    covers: boolean;
  };
};

const FIXTURES: Fixture[] = JSON.parse(
  fs.readFileSync(
    path.resolve(
      __dirname,
      "../../../mobile/modules/overload-card-video/test/framing-fixtures.json",
    ),
    "utf8",
  ),
);

const portrait = { width: 3024, height: 4032 };
const landscape = { width: 1920, height: 1080 };
const square = { width: 2000, height: 2000 };

/** Where on the media (in its own pixels) a card point lands. */
function mediaPointAt(
  f: CardFraming,
  media: { width: number; height: number },
  card: { x: number; y: number },
) {
  const p = placeCardMedia(media.width, media.height, f);
  return {
    x: ((card.x - p.left) / p.width) * media.width,
    y: ((card.y - p.top) / p.height) * media.height,
  };
}

describe("placement parity with the iPhone compositor's fixtures", () => {
  it("has a case for each rule", () => {
    expect(FIXTURES.length).toBeGreaterThanOrEqual(9);
  });

  it.each(FIXTURES.map((f) => [f.name, f] as const))("%s", (_name, f) => {
    const p = placeCardMedia(f.width, f.height, f.framing);
    expect(p.left).toBeCloseTo(f.expected.left, 2);
    expect(p.top).toBeCloseTo(f.expected.top, 2);
    expect(p.width).toBeCloseTo(f.expected.width, 2);
    expect(p.height).toBeCloseTo(f.expected.height, 2);
    expect(p.flip).toBe(f.expected.flip);
    expect(p.covers).toBe(f.expected.covers);
  });
});

describe("clampCardFraming", () => {
  it("keeps zoom between the limits", () => {
    expect(CARD_FRAMING_LIMITS).toEqual({ minZoom: 1, maxZoom: 4 });
    for (const [zoom, want] of [
      [0.1, 1],
      [1, 1],
      [2.5, 2.5],
      [4, 4],
      [40, 4],
      [Number.NaN, 1],
      [Number.POSITIVE_INFINITY, 1],
    ] as const) {
      expect(
        clampCardFraming({ zoom }, portrait.width, portrait.height).zoom,
      ).toBe(want);
    }
  });

  it("Fill never shows an empty edge, whatever the zoom or drag", () => {
    for (const media of [portrait, landscape, square]) {
      for (const zoom of [1, 1.3, 2, 4]) {
        for (const [x, y] of [
          [0, 0],
          [99999, 99999],
          [-99999, 99999],
          [99999, -99999],
          [-99999, -99999],
        ]) {
          const p = placeCardMedia(media.width, media.height, {
            mode: "fill",
            zoom,
            x,
            y,
            flip: false,
          });
          expect(p.covers).toBe(true);
          expect(p.left).toBeLessThanOrEqual(0.001);
          expect(p.top).toBeLessThanOrEqual(0.001);
          expect(p.left + p.width).toBeGreaterThanOrEqual(CARD_WIDTH - 0.001);
          expect(p.top + p.height).toBeGreaterThanOrEqual(CARD_HEIGHT - 0.001);
        }
      }
    }
  });

  it("Fit at its own size shows the whole media, undistorted, and stays inside the card", () => {
    for (const media of [portrait, landscape, square]) {
      for (const [x, y] of [
        [0, 0],
        [9999, 9999],
        [-9999, -9999],
      ]) {
        const p = placeCardMedia(media.width, media.height, {
          mode: "fit",
          zoom: 1,
          x,
          y,
          flip: false,
        });
        expect(p.left).toBeGreaterThanOrEqual(-0.001);
        expect(p.top).toBeGreaterThanOrEqual(-0.001);
        expect(p.left + p.width).toBeLessThanOrEqual(CARD_WIDTH + 0.001);
        expect(p.top + p.height).toBeLessThanOrEqual(CARD_HEIGHT + 0.001);
        // The aspect ratio is the source's.
        expect(p.width / p.height).toBeCloseTo(media.width / media.height, 6);
        // One side touches the card's edges.
        expect(
          Math.abs(p.width - CARD_WIDTH) < 0.001 ||
            Math.abs(p.height - CARD_HEIGHT) < 0.001,
        ).toBe(true);
      }
    }
  });

  it("the aspect ratio is kept at every zoom and mode", () => {
    for (const mode of ["fill", "fit"] as const) {
      for (const zoom of [1, 1.75, 4]) {
        const p = placeCardMedia(landscape.width, landscape.height, {
          mode,
          zoom,
          x: 0,
          y: 0,
          flip: false,
        });
        expect(p.width / p.height).toBeCloseTo(16 / 9, 6);
      }
    }
  });

  it("an unknown mode is Fill, and an empty source places nothing", () => {
    expect(clampCardFraming({ mode: "stretch" as never }, 100, 100).mode).toBe(
      "fill",
    );
    expect(placeCardMedia(0, 0, DEFAULT_CARD_FRAMING)).toMatchObject({
      width: 0,
      height: 0,
      covers: false,
    });
  });
});

describe("gestures", () => {
  const start = resetCardFraming();

  it("pinch outward zooms in, inward zooms out, only as far as the limits", () => {
    const center = { x: CARD_WIDTH / 2, y: CARD_HEIGHT / 2 };
    const zin = pinchCardFraming(start, 1.8, center, portrait);
    expect(zin.zoom).toBeCloseTo(1.8);
    expect(pinchCardFraming(zin, 0.5, center, portrait).zoom).toBeCloseTo(1);
    expect(pinchCardFraming(start, 0.2, center, portrait).zoom).toBe(1);
    expect(pinchCardFraming(start, 50, center, portrait).zoom).toBe(4);
    expect(pinchCardFraming(start, Number.NaN, center, portrait)).toEqual(
      start,
    );
  });

  it("the point under the fingers stays under them while zooming", () => {
    const zoomed = pinchCardFraming(start, 2, { x: 540, y: 960 }, portrait);
    const focal = { x: 700, y: 1100 };
    const before = mediaPointAt(zoomed, portrait, focal);
    const after = pinchCardFraming(zoomed, 1.5, focal, portrait);
    const moved = mediaPointAt(after, portrait, focal);
    expect(moved.x).toBeCloseTo(before.x, 6);
    expect(moved.y).toBeCloseTo(before.y, 6);
  });

  it("drag moves the media and stops at its overhang", () => {
    const zoomed = pinchCardFraming(start, 2, { x: 540, y: 960 }, landscape);
    const moved = panCardFraming(zoomed, 100, -50, landscape);
    expect(moved.x).toBeCloseTo(zoomed.x + 100);
    expect(moved.y).toBeCloseTo(zoomed.y - 50);
    const far = panCardFraming(zoomed, 1e6, 1e6, landscape);
    const p = placeCardMedia(landscape.width, landscape.height, far);
    expect(p.left).toBeCloseTo(0, 6);
    expect(p.top).toBeCloseTo(0, 6);
  });

  it("an unzoomed Fill can still slide along its long side, and not the short one", () => {
    // A landscape clip covers by height: it slides left and right only.
    const moved = panCardFraming(start, 400, 400, landscape);
    expect(moved.x).toBe(400);
    expect(moved.y).toBe(0);
  });

  it("Fit/Fill starts the new mode centered at its own size; the flip is kept", () => {
    const edited: CardFraming = {
      mode: "fill",
      zoom: 3,
      x: 200,
      y: -200,
      flip: true,
    };
    expect(setCardFramingMode(edited, "fit", portrait)).toEqual({
      mode: "fit",
      zoom: 1,
      x: 0,
      y: 0,
      flip: true,
    });
    // Choosing the mode already set changes nothing.
    expect(setCardFramingMode(edited, "fill", portrait)).toEqual(
      clampCardFraming(edited, portrait.width, portrait.height),
    );
  });

  it("flip toggles only the flip; reset restores everything", () => {
    const edited: CardFraming = {
      mode: "fit",
      zoom: 2,
      x: 10,
      y: 20,
      flip: false,
    };
    const flipped = flipCardFraming(edited, square);
    expect(flipped).toEqual(
      clampCardFraming({ ...edited, flip: true }, square.width, square.height),
    );
    expect(flipCardFraming(flipped, square).flip).toBe(false);
    expect(resetCardFraming()).toEqual(DEFAULT_CARD_FRAMING);
    expect(isDefaultCardFraming(resetCardFraming())).toBe(true);
    expect(isDefaultCardFraming(flipped)).toBe(false);
    // Reset returns a fresh object: editing it never edits the default.
    expect(resetCardFraming()).not.toBe(DEFAULT_CARD_FRAMING);
  });

  it("VoiceOver and keyboard steps zoom about the center and move by a fixed step", () => {
    const zin = stepCardZoom(start, 1, portrait);
    expect(zin.zoom).toBeCloseTo(CARD_FRAMING_STEP.zoom);
    expect(stepCardZoom(zin, -1, portrait).zoom).toBeCloseTo(1);
    expect(stepCardZoom(start, -1, portrait).zoom).toBe(1);
    const right = stepCardMove(zin, "right", portrait);
    expect(right.x).toBeCloseTo(zin.x + CARD_FRAMING_STEP.move);
    const up = stepCardMove(zin, "up", portrait);
    expect(up.y).toBeCloseTo(zin.y - CARD_FRAMING_STEP.move);
  });

  it("describes the framing for VoiceOver", () => {
    expect(describeCardFraming(start)).toBe("Fill, 100 %");
    expect(
      describeCardFraming({ mode: "fit", zoom: 1.5, x: 0, y: 0, flip: true }),
    ).toBe("Fit, 150 %, flipped");
  });

  it("converts on-screen points to card pixels", () => {
    expect(cardPixelsPerPoint(360)).toBe(3);
    expect(cardPixelsPerPoint(0)).toBe(1);
  });
});
