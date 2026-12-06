import {
  CARD_RECORDER_TYPES,
  CARD_VIDEO,
  cardVideoSpan,
  checkCardVideo,
  formatClipLength,
  isTrimmed,
  pickRecorderType,
} from "@overload/shared/cards/video";
import { CARD_PIXELS } from "@overload/shared/cards/content";

/**
 * Pitch 28 R1 — video card limits (spec §21.1, RD-29): one definition for
 * the web recorder, the iPhone compositor, and the composers' messages.
 */

describe("the output", () => {
  it("is the card's portrait size at 30 fps, 1–30 s, from inputs ≤ 1 GB", () => {
    expect({ width: CARD_VIDEO.width, height: CARD_VIDEO.height }).toEqual(
      CARD_PIXELS,
    );
    expect(CARD_VIDEO.fps).toBe(30);
    expect(CARD_VIDEO.maxSeconds).toBe(30);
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
    [31, 10, "ok"], // a longer clip uses its first 30 s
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
  it("is the first 30 s at most", () => {
    expect(cardVideoSpan(12.4)).toBe(12.4);
    expect(cardVideoSpan(30)).toBe(30);
    expect(cardVideoSpan(72)).toBe(30);
    expect(cardVideoSpan(0)).toBe(0);
    expect(cardVideoSpan(Number.NaN)).toBe(0);
    expect(isTrimmed(30)).toBe(false);
    expect(isTrimmed(30.1)).toBe(true);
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
