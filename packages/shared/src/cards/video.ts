/**
 * Video progress cards: the limits both clients enforce (Pitch 28 R1,
 * spec §21.1, RD-29). Pure, so the web, the iPhone, and the tests share one
 * definition. The iPhone's native compositor receives `maxSeconds` and
 * `minSeconds` from here; its output size and frame rate match these values.
 */

export const CARD_VIDEO = {
  width: 1080,
  height: 1920,
  fps: 30,
  /** A longer clip uses its first 30 s. */
  maxSeconds: 30,
  minSeconds: 1,
  /** 1 GB: a minute or more of 4K from an iPhone. */
  maxBytes: 1024 * 1024 * 1024,
  /** The web recorder's target bitrate (8 Mbps). */
  webBitsPerSecond: 8_000_000,
} as const;

export type CardVideoCheck = "ok" | "too-short" | "too-large";

/** Whether a picked video can be a card background. */
export function checkCardVideo(input: {
  seconds: number;
  bytes: number | null;
}): CardVideoCheck {
  if (input.bytes !== null && input.bytes > CARD_VIDEO.maxBytes) {
    return "too-large";
  }
  if (!(input.seconds >= CARD_VIDEO.minSeconds)) return "too-short";
  return "ok";
}

/** The seconds a card uses: the clip's first 30 s at most. */
export function cardVideoSpan(seconds: number): number {
  if (!(seconds > 0)) return 0;
  return Math.min(seconds, CARD_VIDEO.maxSeconds);
}

/** Whether only part of the clip is used ("First 30 s of 1:12"). */
export function isTrimmed(seconds: number): boolean {
  return seconds > CARD_VIDEO.maxSeconds;
}

/** "0:24", "1:12", "12:05": whole seconds, rounded down. */
export function formatClipLength(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** The recorder types to try, best first (RD-29, RD-35). */
export const CARD_RECORDER_TYPES = [
  { mime: "video/mp4;codecs=avc1.640028", extension: "mp4" },
  { mime: "video/mp4;codecs=avc1", extension: "mp4" },
  { mime: "video/mp4", extension: "mp4" },
  { mime: "video/webm;codecs=vp9", extension: "webm" },
  { mime: "video/webm;codecs=vp8", extension: "webm" },
  { mime: "video/webm", extension: "webm" },
] as const;

export type CardRecorderType = {
  mime: string;
  extension: "mp4" | "webm";
};

/** The first type the browser's MediaRecorder supports, or null. */
export function pickRecorderType(
  isSupported: (mime: string) => boolean,
): CardRecorderType | null {
  for (const t of CARD_RECORDER_TYPES) {
    let ok = false;
    try {
      ok = isSupported(t.mime);
    } catch {
      ok = false;
    }
    if (ok) return { mime: t.mime, extension: t.extension };
  }
  return null;
}
