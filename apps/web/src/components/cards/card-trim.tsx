"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CARD_COPY } from "@overload/shared/cards/copy";
import {
  CARD_VIDEO,
  cardTrimFrameTimes,
  cardTrimTargetAt,
  clipLength,
  dragCardTrim,
  formatClipLength,
  formatClipTime,
  isDefaultCardClip,
  moveClipEdge,
  type CardClip,
  type CardTrimTarget,
} from "@overload/shared/cards/video";

/**
 * Trim on the web (Pitch 28 R5, design §19.4, RD-81): the same readout,
 * timeline, limits, and Cancel / Reset / Done as the iPhone. The handles
 * are sliders: ← → move half a second, Page Up and Page Down 5 s, Home and
 * End go to the limit. A pointer drags a handle or slides the range. Every
 * move goes through the shared rules, so the range is 1 to 60 s and inside
 * the clip.
 */

/** Half a handle's 44-pixel hit area. */
const HANDLE_SLOP = 22;

export function TrimPanel({
  clip,
  seconds,
  frames,
  disabled,
  onChange,
  onScrub,
  onCancel,
  onReset,
  onDone,
}: {
  clip: CardClip;
  seconds: number;
  /** The timeline's frames (JPEG data URLs, memory only), or null. */
  frames: readonly string[] | null;
  disabled: boolean;
  onChange: (clip: CardClip) => void;
  /** While a handle moves, the time the preview holds; null plays. */
  onScrub: (seconds: number | null) => void;
  onCancel: () => void;
  onReset: () => void;
  onDone: () => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    target: CardTrimTarget;
    from: CardClip;
    x0: number;
    pointer: number;
  } | null>(null);
  const pct = (t: number) => `${seconds > 0 ? (t / seconds) * 100 : 0}%`;

  function step(edge: "start" | "end", e: KeyboardEvent<HTMLElement>) {
    if (disabled) return;
    const by =
      e.key === "ArrowRight" || e.key === "ArrowUp"
        ? CARD_VIDEO.trimStepSeconds
        : e.key === "ArrowLeft" || e.key === "ArrowDown"
          ? -CARD_VIDEO.trimStepSeconds
          : e.key === "PageUp"
            ? CARD_VIDEO.trimPageSeconds
            : e.key === "PageDown"
              ? -CARD_VIDEO.trimPageSeconds
              : null;
    let to: number | null = by === null ? null : clip[edge] + by;
    if (e.key === "Home") to = 0;
    if (e.key === "End") to = seconds;
    if (to === null) return;
    e.preventDefault();
    const next = moveClipEdge(clip, edge, to, seconds);
    if (next.start !== clip.start || next.end !== clip.end) onChange(next);
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    if (disabled || drag.current) return;
    const box = track.current?.getBoundingClientRect();
    if (!box || box.width <= 0) return;
    const target = cardTrimTargetAt(
      clip,
      seconds,
      box.width,
      e.clientX - box.left,
      HANDLE_SLOP,
    );
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { target, from: clip, x0: e.clientX, pointer: e.pointerId };
    onScrub(
      target === "end" ? Math.max(clip.start, clip.end - 0.05) : clip.start,
    );
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    const width = track.current?.getBoundingClientRect().width ?? 0;
    if (!d || d.pointer !== e.pointerId || width <= 0) return;
    const r = dragCardTrim(d.from, d.target, e.clientX - d.x0, width, seconds);
    if (r.clip.start !== clip.start || r.clip.end !== clip.end) {
      onChange(r.clip);
    }
    onScrub(r.edge);
  }

  function up(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current || drag.current.pointer !== e.pointerId) return;
    drag.current = null;
    onScrub(null);
  }

  const handle = (edge: "start" | "end") => (
    <div
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={
        edge === "start" ? CARD_COPY.trim.startHandle : CARD_COPY.trim.endHandle
      }
      // The handle's real reach: the start stops 1 s before the end; the end
      // stops 1 s after the start (each carries the other past 60 s).
      aria-valuemin={
        edge === "start"
          ? 0
          : Math.min(seconds, clip.start + CARD_VIDEO.minSeconds)
      }
      aria-valuemax={
        edge === "start"
          ? Math.max(0, clip.end - CARD_VIDEO.minSeconds)
          : Math.round(seconds * 10) / 10
      }
      aria-valuenow={clip[edge]}
      aria-valuetext={formatClipTime(clip[edge])}
      aria-describedby="card-trim-keys"
      aria-disabled={disabled || undefined}
      data-testid={`card-trim-${edge}`}
      onKeyDown={(e) => step(edge, e)}
      className="absolute top-0 flex h-full w-11 -translate-x-1/2 cursor-ew-resize items-center justify-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      style={{ left: pct(clip[edge]) }}
    >
      <span aria-hidden className="h-10 w-1.5 rounded-full bg-primary" />
    </div>
  );

  return (
    <div
      role="group"
      aria-labelledby="card-trim-title"
      data-testid="card-trim-panel"
      className="layered-panel space-y-3 rounded-panel p-3.5"
    >
      <p id="card-trim-title" className="text-[15px] leading-5 font-semibold">
        {CARD_COPY.trim.title}
      </p>
      <div
        className="flex justify-between text-sm tabular-nums"
        data-testid="card-trim-readout"
        aria-live="polite"
      >
        {(
          [
            [CARD_COPY.trim.start, clip.start],
            [CARD_COPY.trim.length, clipLength(clip)],
            [CARD_COPY.trim.end, clip.end],
          ] as const
        ).map(([label, t]) => (
          <span key={label}>
            <span className="text-text-secondary">{label} </span>
            {formatClipTime(t)}
          </span>
        ))}
      </div>
      <div
        ref={track}
        data-testid="card-trim-timeline"
        aria-label={CARD_COPY.trim.timeline}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className="relative h-12 touch-none select-none"
      >
        <div
          aria-hidden
          className="absolute inset-0 flex overflow-hidden rounded-[10px] bg-surface-raised"
        >
          {frames?.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- in-memory frames
            <img
              key={i}
              src={src}
              alt=""
              draggable={false}
              className="h-full min-w-0 flex-1 object-cover"
            />
          ))}
        </div>
        <div
          aria-hidden
          className="absolute inset-y-0 left-0 rounded-l-md bg-black/55"
          style={{ width: pct(clip.start) }}
        />
        <div
          aria-hidden
          className="absolute inset-y-0 right-0 rounded-r-md bg-black/55"
          style={{ width: `calc(100% - ${pct(clip.end)})` }}
        />
        <div
          aria-hidden
          className="absolute inset-y-0 rounded-md border-2 border-primary"
          style={{
            left: pct(clip.start),
            width: `calc(${pct(clip.end)} - ${pct(clip.start)})`,
          }}
        />
        {handle("start")}
        {handle("end")}
      </div>
      <div
        aria-hidden
        className="flex justify-between text-xs tabular-nums text-text-secondary"
      >
        <span>0:00</span>
        <span>{CARD_COPY.trim.limit}</span>
        <span>{formatClipLength(seconds)}</span>
      </div>
      <p id="card-trim-keys" className="text-xs text-text-secondary">
        {CARD_COPY.trim.keysHint}
      </p>
      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="outline"
          className="h-11 rounded-full"
          aria-label={CARD_COPY.trim.cancelLabel}
          disabled={disabled}
          onClick={onCancel}
        >
          {CARD_COPY.trim.cancel}
        </Button>
        <Button
          variant="outline"
          className="h-11 rounded-full"
          disabled={disabled || isDefaultCardClip(clip, seconds)}
          onClick={onReset}
        >
          <RotateCcw aria-hidden className="size-4" />
          {CARD_COPY.trim.reset}
        </Button>
        <Button
          className="h-11 rounded-full"
          disabled={disabled}
          onClick={onDone}
        >
          {CARD_COPY.trim.done}
        </Button>
      </div>
    </div>
  );
}

/**
 * The timeline's frames on the web (RD-82): drawn from a second video
 * element into small JPEG data URLs. Memory only: nothing is written or
 * uploaded. Null when the browser can't seek the clip (Trim then works on
 * a plain bar).
 */
export async function makeWebCardFrames(
  url: string,
  seconds: number,
  signal: AbortSignal,
): Promise<string[] | null> {
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.playsInline = true;
  const wait = (event: string) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), 8000);
      video.addEventListener(
        event,
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
      video.addEventListener(
        "error",
        () => {
          clearTimeout(timer);
          reject(new Error("error"));
        },
        { once: true },
      );
    });
  try {
    const loaded = wait("loadeddata");
    video.src = url;
    await loaded;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!(w > 0 && h > 0)) return null;
    const scale = 160 / Math.max(w, h);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const out: string[] = [];
    const end = Number.isFinite(video.duration) ? video.duration : seconds;
    for (const t of cardTrimFrameTimes(seconds)) {
      if (signal.aborted) return null;
      const seeked = wait("seeked");
      video.currentTime = Math.min(t, Math.max(0, end - 0.05));
      await seeked;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      out.push(canvas.toDataURL("image/jpeg", 0.7));
    }
    return signal.aborted ? null : out;
  } catch {
    return null;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}
