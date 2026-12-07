import {
  CARD_RECORDER_TYPES,
  CARD_VIDEO,
  cardVideoSpan,
  checkCardVideo,
  cardExportLine,
  cardTrimFrameTimes,
  cardTrimTargetAt,
  clampCardClip,
  dragCardTrim,
  clipLength,
  defaultCardClip,
  formatClipLength,
  formatClipTime,
  isDefaultCardClip,
  isWholeClip,
  moveClip,
  moveClipEdge,
  pickRecorderType,
} from "@overload/shared/cards/video";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { CARD_PIXELS } from "@overload/shared/cards/content";

/**
 * Pitch 28 R1 — video card limits (spec §21.1, RD-29): one definition for
 * the web recorder, the iPhone compositor, and the composers' messages.
 */

describe("the output", () => {
  it("is the card's portrait size at 30 fps, 1–60 s (R5, RD-74), from inputs ≤ 1 GB", () => {
    expect({ width: CARD_VIDEO.width, height: CARD_VIDEO.height }).toEqual(
      CARD_PIXELS,
    );
    expect(CARD_VIDEO.fps).toBe(30);
    expect(CARD_VIDEO.maxSeconds).toBe(60);
    expect(CARD_VIDEO.minSeconds).toBe(1);
    expect(CARD_VIDEO.maxBytes).toBe(1024 ** 3);
  });
});

describe("checkCardVideo", () => {
  it.each([
    [0, 10, "too-short"],
    [0.99, 10, "too-short"],
    [Number.NaN, 10, "too-short"],
    [1, 10, "ok"],
    [30, 10, "ok"],
    [61, 10, "ok"], // a longer clip uses 60 s of it
    [600, 10, "ok"],
    [10, 1024 ** 3, "ok"],
    [10, 1024 ** 3 + 1, "too-large"],
    [0.5, 1024 ** 3 + 1, "too-large"],
    [10, null, "ok"],
  ] as const)("%s s, %s bytes → %s", (seconds, bytes, result) => {
    expect(checkCardVideo({ seconds, bytes })).toBe(result);
  });
});

describe("the span", () => {
  it("is the whole clip up to 60 s, then its first 60 s", () => {
    expect(cardVideoSpan(12.4)).toBe(12.4);
    expect(cardVideoSpan(47)).toBe(47); // the owner's R5 clip, whole
    expect(cardVideoSpan(60)).toBe(60);
    expect(cardVideoSpan(72)).toBe(60);
    expect(cardVideoSpan(0)).toBe(0);
    expect(cardVideoSpan(Number.NaN)).toBe(0);
  });

  it("formats a clip length in minutes and seconds", () => {
    expect(formatClipLength(0)).toBe("0:00");
    expect(formatClipLength(24.9)).toBe("0:24");
    expect(formatClipLength(72)).toBe("1:12");
    expect(formatClipLength(725)).toBe("12:05");
    expect(formatClipLength(Number.POSITIVE_INFINITY)).toBe("0:00");
  });
});

describe("pickRecorderType", () => {
  it("prefers MP4 (H.264), then any MP4, then WebM", () => {
    expect(pickRecorderType(() => true)).toEqual({
      mime: "video/mp4;codecs=avc1.640028",
      extension: "mp4",
    });
    expect(
      pickRecorderType((m) => m === "video/mp4" || m.startsWith("video/webm")),
    ).toEqual({ mime: "video/mp4", extension: "mp4" });
    expect(pickRecorderType((m) => m.startsWith("video/webm"))).toEqual({
      mime: "video/webm;codecs=vp9",
      extension: "webm",
    });
    expect(pickRecorderType((m) => m === "video/webm")).toEqual({
      mime: "video/webm",
      extension: "webm",
    });
  });

  it("is null when nothing is supported, or when the probe throws", () => {
    expect(pickRecorderType(() => false)).toBeNull();
    expect(
      pickRecorderType(() => {
        throw new Error("no MediaRecorder");
      }),
    ).toBeNull();
  });

  it("only ever offers MP4 or WebM", () => {
    for (const t of CARD_RECORDER_TYPES) {
      expect(t.mime.startsWith(`video/${t.extension}`)).toBe(true);
    }
  });
});

/**
 * R5 (RD-75, RD-76): the clip model both clients trim with, and the line
 * that says what the file will hold. 47 s and 72 s are the regression
 * sources: the owner's 47 s clip must export whole, and a longer one must
 * say which 60 s it uses.
 */
describe("the clip (R5)", () => {
  const words = CARD_COPY;

  it("a 47 s source defaults to the whole clip, and says so", () => {
    const clip = defaultCardClip(47);
    expect(clip).toEqual({ start: 0, end: 47 });
    expect(clipLength(clip)).toBe(47);
    expect(isWholeClip(clip, 47)).toBe(true);
    expect(cardExportLine(clip, 47, words)).toBe(
      "Exports the whole clip · 0:47",
    );
  });

  it("a 72 s source defaults to its first 60 s, and says so with the limit", () => {
    const clip = defaultCardClip(72);
    expect(clip).toEqual({ start: 0, end: 60 });
    expect(isWholeClip(clip, 72)).toBe(false);
    expect(isDefaultCardClip(clip, 72)).toBe(true);
    expect(cardExportLine(clip, 72, words)).toBe(
      "Exports 0:00.0–1:00.0 of 1:12 · Up to 60 s",
    );
  });

  it("a trimmed range states its own times, without the limit", () => {
    const clip = { start: 12.4, end: 52.4 };
    expect(cardExportLine(clip, 72, words)).toBe(
      "Exports 0:12.4–0:52.4 of 1:12",
    );
    expect(cardExportLine({ start: 5, end: 47 }, 47, words)).toBe(
      "Exports 0:05.0–0:47.0 of 0:47",
    );
  });

  it("formats times in tenths, rounded down", () => {
    expect(formatClipTime(0)).toBe("0:00.0");
    expect(formatClipTime(12.4)).toBe("0:12.4");
    expect(formatClipTime(12.3)).toBe("0:12.3");
    expect(formatClipTime(59.99)).toBe("0:59.9");
    expect(formatClipTime(60)).toBe("1:00.0");
    expect(formatClipTime(725.25)).toBe("12:05.2");
    expect(formatClipTime(Number.NaN)).toBe("0:00.0");
  });

  describe("moving a handle", () => {
    it("moves in tenths and keeps the other end", () => {
      expect(moveClipEdge({ start: 0, end: 60 }, "start", 12.43, 72)).toEqual({
        start: 12.4,
        end: 60,
      });
      expect(moveClipEdge({ start: 10, end: 40 }, "end", 33.37, 72)).toEqual({
        start: 10,
        end: 33.4,
      });
    });

    it("stops 1 s from the other handle", () => {
      expect(moveClipEdge({ start: 10, end: 20 }, "start", 19.8, 72)).toEqual({
        start: 19,
        end: 20,
      });
      expect(moveClipEdge({ start: 10, end: 20 }, "end", 3, 72)).toEqual({
        start: 10,
        end: 11,
      });
    });

    it("past 60 s it carries the other handle along", () => {
      expect(moveClipEdge({ start: 10, end: 70 }, "start", 2, 72)).toEqual({
        start: 2,
        end: 62,
      });
      expect(moveClipEdge({ start: 0, end: 50 }, "end", 72, 72)).toEqual({
        start: 12,
        end: 72,
      });
    });

    it("stays inside the clip, and may sit at a fractional end", () => {
      expect(moveClipEdge({ start: 5, end: 30 }, "start", -4, 47)).toEqual({
        start: 0,
        end: 30,
      });
      expect(moveClipEdge({ start: 5, end: 30 }, "end", 99, 47.003)).toEqual({
        start: 5,
        end: 47.003,
      });
    });
  });

  describe("sliding the range", () => {
    it("keeps its length and stays inside the clip", () => {
      expect(moveClip({ start: 10, end: 40 }, 5.04, 72)).toEqual({
        start: 15,
        end: 45,
      });
      expect(moveClip({ start: 10, end: 40 }, -50, 72)).toEqual({
        start: 0,
        end: 30,
      });
      expect(moveClip({ start: 10, end: 40 }, 50, 72)).toEqual({
        start: 42,
        end: 72,
      });
    });
  });

  describe("clamping any range", () => {
    it("repairs out-of-bounds, inverted, too-long, and non-finite ranges", () => {
      expect(clampCardClip({ start: -3, end: 99 }, 72)).toEqual({
        start: 0,
        end: 60,
      });
      expect(clampCardClip({ start: 30, end: 10 }, 72)).toEqual({
        start: 30,
        end: 31,
      });
      expect(clampCardClip({ start: 71.8, end: 72 }, 72)).toEqual({
        start: 71,
        end: 72,
      });
      expect(clampCardClip({ start: Number.NaN, end: Number.NaN }, 47)).toEqual(
        { start: 0, end: 47 },
      );
    });

    it("every random move stays within 1–60 s and inside the clip", () => {
      let seed = 7;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      for (const total of [1, 1.5, 47, 72, 600]) {
        let clip = defaultCardClip(total);
        for (let i = 0; i < 400; i++) {
          const r = rand();
          clip =
            r < 0.4
              ? moveClipEdge(clip, "start", rand() * total * 1.2 - 1, total)
              : r < 0.8
                ? moveClipEdge(clip, "end", rand() * total * 1.2 - 1, total)
                : moveClip(clip, (rand() - 0.5) * total, total);
          expect(clip.start).toBeGreaterThanOrEqual(0);
          expect(clip.end).toBeLessThanOrEqual(total + 1e-9);
          expect(clipLength(clip)).toBeLessThanOrEqual(60 + 1e-9);
          expect(clipLength(clip)).toBeGreaterThanOrEqual(
            Math.min(1, total) - 1e-9,
          );
        }
      }
    });
  });
});

describe("Trim gestures (R5 Step 2, design §19.3)", () => {
  const C = { start: 10, end: 40 };
  // 72 s across 288 points: 4 points a second; start at 40, end at 160.
  it("what a finger moves: a handle within the slop, the range inside, else the nearer end", () => {
    expect(cardTrimTargetAt(C, 72, 288, 45, 22)).toBe("start");
    expect(cardTrimTargetAt(C, 72, 288, 150, 22)).toBe("end");
    expect(cardTrimTargetAt(C, 72, 288, 100, 22)).toBe("range");
    expect(cardTrimTargetAt(C, 72, 288, 5, 22)).toBe("start");
    expect(cardTrimTargetAt(C, 72, 288, 280, 22)).toBe("end");
    // Handles 4 points apart: the side of the touch decides.
    const tight = { start: 10, end: 11 };
    expect(cardTrimTargetAt(tight, 72, 288, 41, 22)).toBe("start");
    expect(cardTrimTargetAt(tight, 72, 288, 43, 22)).toBe("end");
  });

  it("dragging: handles, the range, the limits, and the held edge", () => {
    expect(dragCardTrim(C, "start", 20, 288, 72)).toEqual({
      clip: { start: 15, end: 40 },
      limited: false,
      edge: 15,
    });
    expect(dragCardTrim(C, "end", -8, 288, 72)).toMatchObject({
      clip: { start: 10, end: 38 },
      limited: false,
    });
    expect(dragCardTrim(C, "end", -8, 288, 72).edge).toBeCloseTo(37.95, 6);
    // 1 s minimum: stopped, with the tick.
    expect(dragCardTrim(C, "start", 400, 288, 72)).toMatchObject({
      clip: { start: 39, end: 40 },
      limited: true,
    });
    // 60 s maximum: the end carries the start, with the tick.
    expect(
      dragCardTrim({ start: 0, end: 60 }, "end", 40, 288, 72),
    ).toMatchObject({ clip: { start: 10, end: 70 }, limited: true });
    // The range slides and stops at the clip's ends.
    expect(dragCardTrim(C, "range", 48, 288, 72)).toEqual({
      clip: { start: 22, end: 52 },
      limited: false,
      edge: 22,
    });
    expect(dragCardTrim(C, "range", 999, 288, 72)).toMatchObject({
      clip: { start: 42, end: 72 },
      limited: true,
    });
    expect(dragCardTrim(C, "range", -999, 288, 72)).toMatchObject({
      clip: { start: 0, end: 30 },
      limited: true,
    });
    // No width yet: nothing moves.
    expect(dragCardTrim(C, "start", 50, 0, 72).clip).toEqual(C);
  });

  it("the timeline's eight frames: the middle of each eighth", () => {
    expect(cardTrimFrameTimes(80)).toEqual([5, 15, 25, 35, 45, 55, 65, 75]);
    expect(cardTrimFrameTimes(47)).toHaveLength(8);
    expect(cardTrimFrameTimes(Number.NaN)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });
});
