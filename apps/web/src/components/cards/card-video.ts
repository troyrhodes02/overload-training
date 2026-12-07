"use client";

import type { CardFraming } from "@overload/shared/cards/content";
import {
  CARD_FIT_BACKDROP,
  CARD_HEIGHT,
  CARD_WIDTH,
  drawCardMedia,
  type Card2D,
} from "@overload/shared/cards/render";
import {
  CARD_VIDEO,
  clampCardClip,
  checkCardVideo,
  defaultCardClip,
  pickRecorderType,
  type CardClip,
  type CardRecorderType,
  type CardVideoCheck,
} from "@overload/shared/cards/video";

/**
 * Pitch 28 R1 — web video cards (design §16.7, spec §21.2, RD-29, RD-35).
 * The lifter's video plays in a hidden element, every frame is drawn
 * cover-fit onto a 1080 × 1920 canvas with the card's transparent overlay
 * on top, and the browser's MediaRecorder records that canvas. Everything
 * stays in this tab: nothing is uploaded, and the object URLs are revoked
 * by the caller when the media changes or the composer closes.
 */

export type CardVideoSource = {
  url: string;
  element: HTMLVideoElement;
  seconds: number;
  bytes: number;
};

export type LoadVideoResult =
  | { ok: true; video: CardVideoSource }
  | { ok: false; reason: Exclude<CardVideoCheck, "ok"> | "unusable" };

const LOAD_TIMEOUT_MS = 15_000;

/** A muted, inline, looping element for a picked file (never attached to the page). */
export async function loadCardVideo(file: File): Promise<LoadVideoResult> {
  // The size is known before decoding anything.
  if (
    checkCardVideo({ seconds: CARD_VIDEO.minSeconds, bytes: file.size }) !==
    "ok"
  ) {
    return { ok: false, reason: "too-large" };
  }
  const url = URL.createObjectURL(file);
  const element = document.createElement("video");
  element.muted = true;
  element.defaultMuted = true;
  element.playsInline = true;
  element.loop = true;
  element.preload = "auto";
  element.crossOrigin = "anonymous";
  const ready = await new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => resolve(false), LOAD_TIMEOUT_MS);
    element.onloadeddata = () => {
      clearTimeout(timer);
      resolve(element.videoWidth > 0 && element.videoHeight > 0);
    };
    element.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    element.src = url;
  });
  element.onloadeddata = null;
  element.onerror = null;
  if (!ready) {
    disposeCardVideo({ url, element, seconds: 0, bytes: file.size });
    return { ok: false, reason: "unusable" };
  }
  const seconds = await knownDuration(element);
  const check = checkCardVideo({
    seconds: Number.isFinite(seconds) ? seconds : 0,
    bytes: file.size,
  });
  if (check !== "ok") {
    disposeCardVideo({ url, element, seconds: 0, bytes: file.size });
    return { ok: false, reason: check };
  }
  return { ok: true, video: { url, element, seconds, bytes: file.size } };
}

/**
 * The clip's length. Some files (often WebM made by a browser recorder)
 * report Infinity until the end is seen: seek far past it, read the real
 * length, and return to the start.
 */
async function knownDuration(element: HTMLVideoElement): Promise<number> {
  if (Number.isFinite(element.duration)) return element.duration;
  try {
    const settled = new Promise<void>((resolve) => {
      const timer = setTimeout(done, LOAD_TIMEOUT_MS);
      function done() {
        clearTimeout(timer);
        element.removeEventListener("durationchange", check);
        element.removeEventListener("seeked", check);
        resolve();
      }
      function check() {
        if (Number.isFinite(element.duration)) done();
      }
      element.addEventListener("durationchange", check);
      element.addEventListener("seeked", check);
    });
    element.currentTime = Number.MAX_SAFE_INTEGER;
    await settled;
    element.currentTime = 0;
  } catch {
    // Unknown: treated as too short below.
  }
  return Number.isFinite(element.duration) ? element.duration : 0;
}

/** Stop the element and release its file. */
export function disposeCardVideo(video: CardVideoSource) {
  try {
    video.element.pause();
    video.element.removeAttribute("src");
    video.element.load();
  } catch {
    // Already gone.
  }
  URL.revokeObjectURL(video.url);
}

/**
 * Draw one frame: the backdrop, the video placed by the card's framing (R3,
 * RD-57: the shared `drawCardMedia`, so the preview, the tiles, and the
 * recording frame it alike; no framing is Fill, centered, as R1 drew), then
 * the overlay, which is never framed or flipped.
 */
export function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  overlay: CanvasImageSource | null,
  size: { width: number; height: number } = ctx.canvas,
  framing?: CardFraming,
) {
  const W = size.width;
  const H = size.height;
  ctx.fillStyle = CARD_FIT_BACKDROP;
  ctx.fillRect(0, 0, W, H);
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (vw > 0 && vh > 0) {
    // The placement is in card pixels; scale to this canvas.
    ctx.save();
    ctx.scale(W / CARD_WIDTH, H / CARD_HEIGHT);
    drawCardMedia(ctx as unknown as Card2D, video, vw, vh, framing);
    ctx.restore();
  }
  if (overlay) ctx.drawImage(overlay, 0, 0, W, H);
}

/** The recorder type this browser supports, or null (then video is unavailable). */
export function cardRecorderType(): CardRecorderType | null {
  if (
    typeof window === "undefined" ||
    typeof MediaRecorder === "undefined" ||
    typeof HTMLCanvasElement === "undefined" ||
    !("captureStream" in HTMLCanvasElement.prototype)
  ) {
    return null;
  }
  return pickRecorderType((mime) => MediaRecorder.isTypeSupported(mime));
}

export class CardVideoCancelled extends Error {
  constructor() {
    super("cancelled");
    this.name = "CardVideoCancelled";
  }
}

type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

const STALL_MS = 10_000;

function waitFor(el: HTMLVideoElement, event: string, ms: number) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      el.removeEventListener(event, done);
      reject(new Error(`timeout: ${event}`));
    }, ms);
    function done() {
      clearTimeout(timer);
      el.removeEventListener(event, done);
      resolve();
    }
    el.addEventListener(event, done);
  });
}

/**
 * Record the card video in real time: `clip` (R5, RD-81: `[start, end)` of
 * the source, at most 60 s) of `video` with `overlay` on every frame. Resolves with the file's bytes;
 * rejects with CardVideoCancelled when `signal` aborts (the chunks are
 * dropped), or an Error when the browser can't record it.
 */
export async function recordCardVideo(options: {
  video: HTMLVideoElement;
  overlay: CanvasImageSource;
  /** The source's length. */
  seconds: number;
  /** The range to record, clamped to the clip and the 1–60 s limits;
   *  without one, the whole clip or its first 60 s. */
  clip?: CardClip;
  type: CardRecorderType;
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
  /** How the clip sits on every recorded frame (R3, RD-57). */
  framing?: CardFraming;
}): Promise<Blob> {
  const { video, overlay, type, onProgress, signal, framing } = options;
  const { start, end } = clampCardClip(
    options.clip ?? defaultCardClip(options.seconds),
    options.seconds,
  );
  const span = end - start;
  if (span < CARD_VIDEO.minSeconds) throw new Error("too short");
  if (signal.aborted) throw new CardVideoCancelled();

  const canvas = document.createElement("canvas");
  canvas.width = CARD_VIDEO.width;
  canvas.height = CARD_VIDEO.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");

  // Start from the range's first frame, playing once (muted: card videos
  // are silent).
  video.pause();
  video.loop = false;
  video.muted = true;
  if (video.currentTime !== start) {
    const seeked = waitFor(video, "seeked", STALL_MS);
    video.currentTime = start;
    await seeked;
  }
  drawVideoFrame(ctx, video, overlay, canvas, framing);

  const stream = canvas.captureStream(CARD_VIDEO.fps);
  const recorder = new MediaRecorder(stream, {
    mimeType: type.mime,
    videoBitsPerSecond: CARD_VIDEO.webBitsPerSecond,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const v = video as FrameVideo;
  let handle = 0;
  let finished = false;
  let lastTick = Date.now();

  return new Promise<Blob>((resolve, reject) => {
    const stopPump = () => {
      finished = true;
      if (v.cancelVideoFrameCallback && handle)
        v.cancelVideoFrameCallback(handle);
      else cancelAnimationFrame(handle);
      clearInterval(watchdog);
      signal.removeEventListener("abort", onAbort);
      video.removeEventListener("ended", tick);
      video.pause();
      stream.getTracks().forEach((t) => t.stop());
    };
    const fail = (error: Error) => {
      if (finished) return;
      stopPump();
      recorder.onstop = null;
      if (recorder.state !== "inactive") recorder.stop();
      chunks.length = 0;
      reject(error);
    };
    const onAbort = () => fail(new CardVideoCancelled());
    signal.addEventListener("abort", onAbort);
    // A hidden tab or a stalled decoder stops frames; don't hang forever.
    const watchdog = setInterval(() => {
      if (Date.now() - lastTick > STALL_MS) fail(new Error("stalled"));
    }, 1000);

    recorder.onerror = () => fail(new Error("recorder"));
    recorder.onstop = () => {
      // Cancel pressed after the clip ended (the pump has already stopped
      // listening) still settles, as cancelled (review R1 #2).
      if (signal.aborted) {
        chunks.length = 0;
        reject(new CardVideoCancelled());
        return;
      }
      const mime = type.extension === "mp4" ? "video/mp4" : "video/webm";
      const blob = new Blob(chunks, { type: mime });
      if (blob.size === 0) reject(new Error("empty"));
      else resolve(blob);
    };

    const tick = () => {
      if (finished) return;
      lastTick = Date.now();
      drawVideoFrame(ctx, video, overlay, canvas, framing);
      const t = video.currentTime;
      onProgress(Math.min(1, Math.max(0, t - start) / span));
      if (t >= end || video.ended) {
        stopPump();
        onProgress(1);
        // One last frame is already on the canvas; let the recorder take it.
        setTimeout(() => {
          if (recorder.state !== "inactive") recorder.stop();
        }, 1000 / CARD_VIDEO.fps);
        return;
      }
      handle = v.requestVideoFrameCallback
        ? v.requestVideoFrameCallback(tick)
        : requestAnimationFrame(tick);
    };

    // The last frame may not get a frame callback; "ended" finishes too.
    video.addEventListener("ended", tick, { once: true });
    recorder.start(250);
    video
      .play()
      .then(() => {
        handle = v.requestVideoFrameCallback
          ? v.requestVideoFrameCallback(tick)
          : requestAnimationFrame(tick);
      })
      .catch(() => fail(new Error("play")));
  });
}

/**
 * The composer's video preview: loops `clip` (R5: `[start, end)`, muted;
 * the loop is done here, never with the element's own `loop`)
 * and draws every frame with the overlay. While `follow` is set (a
 * recording is running) it only draws: the recorder drives the clip.
 * `still` (Reduce Motion) holds the first frame. Returns a stop function.
 */
export function startVideoPreview(options: {
  ctx: CanvasRenderingContext2D;
  video: HTMLVideoElement;
  overlay: CanvasImageSource;
  clip: CardClip;
  follow: boolean;
  still: boolean;
  framing?: CardFraming;
}): () => void {
  const { ctx, video, overlay, clip, follow, still, framing } = options;
  const { start, end } = clip;
  const raf = { id: 0 };
  let drawn = false;
  const loop = () => {
    // R5 (review): the range loops here, never natively. A native loop
    // wraps to 0:00, which shows footage before a later start.
    if (
      !follow &&
      (video.ended || video.currentTime >= end || video.currentTime < start)
    ) {
      video.currentTime = start;
      if (!still) void video.play().catch(() => undefined);
    }
    // Mid-seek the element still holds the old frame (maybe outside the
    // range): keep the last drawn picture until the seek lands.
    if (!(video.seeking && drawn)) {
      drawVideoFrame(ctx, video, overlay, ctx.canvas, framing);
      drawn = true;
    }
    raf.id = requestAnimationFrame(loop);
  };
  if (!follow) {
    video.loop = false;
    video.muted = true;
    // The range's first frame, then (unless Reduce Motion holds it) play.
    if (video.currentTime < start || video.currentTime >= end) {
      video.currentTime = start;
    }
    if (still) video.pause();
    else void video.play().catch(() => undefined);
  }
  loop();
  return () => cancelAnimationFrame(raf.id);
}
