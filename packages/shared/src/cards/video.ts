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
  /**
   * R5 (RD-74): a card video is at most 60 s. A shorter clip is used whole;
   * a longer one uses the range the lifter chose, by default its first 60 s.
   */
  maxSeconds: 60,
  minSeconds: 1,
  /** R5: one VoiceOver or arrow-key step of a trim handle. */
  trimStepSeconds: 0.5,
  /** R5: one Page Up / Page Down step of a trim handle (web). */
  trimPageSeconds: 5,
  /** R5: the frames on the trim timeline, whatever the clip's length. */
  trimFrames: 8,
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

/** The seconds an untrimmed card uses: the clip's first 60 s at most. */
export function cardVideoSpan(seconds: number): number {
  if (!(seconds > 0)) return 0;
  return Math.min(seconds, CARD_VIDEO.maxSeconds);
}

/**
 * R5 (RD-75): the part of the source a card video uses, in seconds of the
 * source: `[start, end)`. Composer state only, never sent or stored.
 */
export type CardClip = { start: number; end: number };

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

/** Tenths of a second: what the handles move by and the readout shows. */
function tenths(v: number): number {
  return Math.round(v * 10) / 10;
}

/** The whole clip, or its first 60 s. */
export function defaultCardClip(seconds: number): CardClip {
  return { start: 0, end: cardVideoSpan(seconds) };
}

/**
 * Any range made valid for a `seconds`-long source: inside the clip, at
 * least 1 s (when the clip is), and at most 60 s.
 */
export function clampCardClip(clip: CardClip, seconds: number): CardClip {
  const total = Math.max(0, finiteOr(seconds, 0));
  const min = Math.min(CARD_VIDEO.minSeconds, total);
  const start = Math.min(Math.max(0, finiteOr(clip.start, 0)), total - min);
  const end = Math.min(
    Math.max(finiteOr(clip.end, total), start + min),
    total,
    start + CARD_VIDEO.maxSeconds,
  );
  return { start, end };
}

/**
 * Move one handle to `t` (design §19.3): in tenths, except that the end may
 * sit at the source's own (fractional) end. A handle stops 1 s from the
 * other; past 60 s it carries the other along.
 */
export function moveClipEdge(
  clip: CardClip,
  edge: "start" | "end",
  t: number,
  seconds: number,
): CardClip {
  const total = Math.max(0, finiteOr(seconds, 0));
  const min = Math.min(CARD_VIDEO.minSeconds, total);
  const at = finiteOr(t, edge === "start" ? clip.start : clip.end);
  if (edge === "start") {
    const start = Math.min(Math.max(0, tenths(at)), clip.end - min);
    return { start, end: Math.min(clip.end, start + CARD_VIDEO.maxSeconds) };
  }
  const end = Math.max(
    at >= total ? total : Math.min(tenths(at), total),
    clip.start + min,
  );
  return { start: Math.max(clip.start, end - CARD_VIDEO.maxSeconds), end };
}

/** Slide the whole range by `delta` seconds, keeping its length, inside the clip. */
export function moveClip(
  clip: CardClip,
  delta: number,
  seconds: number,
): CardClip {
  const total = Math.max(0, finiteOr(seconds, 0));
  const length = clip.end - clip.start;
  const start = Math.min(
    Math.max(0, tenths(clip.start + finiteOr(delta, 0))),
    total - length,
  );
  return { start, end: start + length };
}

export function clipLength(clip: CardClip): number {
  return Math.max(0, clip.end - clip.start);
}

/** The range is the whole source. */
export function isWholeClip(clip: CardClip, seconds: number): boolean {
  return clip.start <= 0 && clip.end >= seconds - 0.001;
}

/** The range is the untrimmed default (the whole clip, or its first 60 s). */
export function isDefaultCardClip(clip: CardClip, seconds: number): boolean {
  const d = defaultCardClip(seconds);
  return (
    Math.abs(clip.start - d.start) < 0.001 && Math.abs(clip.end - d.end) < 0.001
  );
}

/** "0:12.4", "1:00.0": tenths, rounded down (design §19.6). */
export function formatClipTime(seconds: number): string {
  const t = Math.max(
    0,
    Math.floor((Number.isFinite(seconds) ? seconds : 0) * 10 + 1e-6),
  );
  const m = Math.floor(t / 600);
  const rest = t % 600;
  const s = Math.floor(rest / 10);
  return `${m}:${String(s).padStart(2, "0")}.${rest % 10}`;
}

/**
 * The line that says what the video file will hold (RD-76): the whole
 * clip, or the range out of the source, with the 60 s limit when an
 * untrimmed source is longer than that.
 */
export function cardExportLine(
  clip: CardClip,
  seconds: number,
  words: {
    exportWhole: (length: string) => string;
    exportRange: (start: string, end: string, source: string) => string;
    exportLimit: string;
  },
): string {
  if (isWholeClip(clip, seconds)) {
    return words.exportWhole(formatClipLength(seconds));
  }
  const range = words.exportRange(
    formatClipTime(clip.start),
    formatClipTime(clip.end),
    formatClipLength(seconds),
  );
  return seconds > CARD_VIDEO.maxSeconds && isDefaultCardClip(clip, seconds)
    ? `${range}${words.exportLimit}`
    : range;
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
