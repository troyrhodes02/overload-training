"use client";

import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { FlipHorizontal2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { CHIP } from "./card-classes";
import type { CardFraming } from "@overload/shared/cards/content";
import { CARD_COPY } from "@overload/shared/cards/copy";
import {
  CARD_FRAMING_LIMITS,
  CARD_HEIGHT,
  CARD_WIDTH,
} from "@overload/shared/cards/render";
import {
  cardPixelsPerPoint,
  describeCardFraming,
  flipCardFraming,
  framingFromPointers,
  isDefaultCardFraming,
  pinchCardFraming,
  resetCardFraming,
  setCardFramingMode,
  stepCardMove,
  stepCardZoom,
  type CardMediaSize,
  type FramingGestureStart,
  type FramingPointer,
} from "@overload/shared/cards/framing";

/**
 * Pitch 28 R3 — framing on the web (design §17.3, RD-59). While the Adjust
 * panel is open, the preview takes pointer drags (mouse, pen, and touch),
 * two-finger pinches, Ctrl/⌘ + wheel (a trackpad pinch), and, when it has
 * focus, the arrow keys and + / −. Every change goes through the shared
 * framing functions, so the preview, the tiles, the download, and the
 * recording are framed by the same rules as the iPhone.
 */

const CENTER = { x: CARD_WIDTH / 2, y: CARD_HEIGHT / 2 };

/** Zoom to `zoom` about the card's center (the slider). */
export function zoomCardFramingTo(
  framing: CardFraming,
  zoom: number,
  media: CardMediaSize,
): CardFraming {
  return pinchCardFraming(
    framing,
    framing.zoom > 0 ? zoom / framing.zoom : 1,
    CENTER,
    media,
  );
}

/** The wheel's zoom factor: Ctrl/⌘ + wheel is how a trackpad pinches. */
export function wheelZoomFactor(deltaY: number): number {
  return Math.exp(-deltaY / 100);
}

/** The framing a key on the focused preview asks for, or null. */
export function framingForKey(
  key: string,
  framing: CardFraming,
  media: CardMediaSize,
): CardFraming | null {
  switch (key) {
    case "ArrowLeft":
      return stepCardMove(framing, "left", media);
    case "ArrowRight":
      return stepCardMove(framing, "right", media);
    case "ArrowUp":
      return stepCardMove(framing, "up", media);
    case "ArrowDown":
      return stepCardMove(framing, "down", media);
    case "+":
    case "=":
      return stepCardZoom(framing, 1, media);
    case "-":
    case "_":
      return stepCardZoom(framing, -1, media);
    default:
      return null;
  }
}

type GestureProps = {
  onPointerDown?: (e: PointerEvent<HTMLCanvasElement>) => void;
  onPointerMove?: (e: PointerEvent<HTMLCanvasElement>) => void;
  onPointerUp?: (e: PointerEvent<HTMLCanvasElement>) => void;
  onPointerCancel?: (e: PointerEvent<HTMLCanvasElement>) => void;
  onLostPointerCapture?: (e: PointerEvent<HTMLCanvasElement>) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLCanvasElement>) => void;
};

/** The preview's gesture handlers while adjusting (empty otherwise). */
export function useFramingGestures({
  canvasRef,
  enabled,
  framing,
  media,
  onChange,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  enabled: boolean;
  framing: CardFraming;
  media: CardMediaSize | null;
  onChange: (framing: CardFraming) => void;
}): GestureProps {
  const latest = useRef(framing);
  useEffect(() => {
    latest.current = framing;
  }, [framing]);
  // The pointers down, oldest first (an array, not a Map: card code never
  // calls anything named like a write; cards-guards).
  const pointers = useRef<(FramingPointer & { id: number })[]>([]);
  const fingers = () =>
    pointers.current
      .slice(0, 2)
      .map(({ pageX, pageY }): FramingPointer => ({ pageX, pageY }));
  const start = useRef<FramingGestureStart | null>(null);
  // Closing Adjust drops any finger still down: its pointerup never reaches
  // these handlers, and a stale finger would turn the next drag into a pinch.
  useEffect(() => {
    if (enabled) return;
    pointers.current = [];
    start.current = null;
  }, [enabled]);

  // Ctrl/⌘ + wheel zooms about the pointer. React's wheel listener is
  // passive, so this one is added by hand to keep the page from zooming.
  useEffect(() => {
    const el = canvasRef.current;
    if (!enabled || !el || !media) return;
    function onWheel(e: WheelEvent) {
      if (!(e.ctrlKey || e.metaKey) || !el || !media) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const k = cardPixelsPerPoint(r.width);
      const next = pinchCardFraming(
        latest.current,
        wheelZoomFactor(e.deltaY),
        { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k },
        media,
      );
      latest.current = next;
      onChange(next);
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [canvasRef, enabled, media, onChange]);

  if (!enabled || !media) return {};
  const size = media;

  function restart() {
    const el = canvasRef.current;
    const touches = fingers();
    if (!el || touches.length === 0) {
      start.current = null;
      return;
    }
    const r = el.getBoundingClientRect();
    start.current = {
      framing: latest.current,
      touches,
      origin: { x: r.left, y: r.top },
    };
  }

  function release(e: PointerEvent<HTMLCanvasElement>) {
    pointers.current = pointers.current.filter((p) => p.id !== e.pointerId);
    restart();
  }

  return {
    onPointerDown(e) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      pointers.current = [
        ...pointers.current.filter((p) => p.id !== e.pointerId),
        { id: e.pointerId, pageX: e.clientX, pageY: e.clientY },
      ];
      restart();
    },
    onPointerMove(e) {
      if (!pointers.current.some((p) => p.id === e.pointerId)) return;
      pointers.current = pointers.current.map((p) =>
        p.id === e.pointerId ? { ...p, pageX: e.clientX, pageY: e.clientY } : p,
      );
      const s = start.current;
      const touches = fingers();
      if (!s || touches.length !== s.touches.length) {
        restart();
        return;
      }
      const width = canvasRef.current?.getBoundingClientRect().width ?? 0;
      const next = framingFromPointers(s, touches, size, width);
      const was = latest.current;
      if (next.zoom === was.zoom && next.x === was.x && next.y === was.y) {
        return;
      }
      latest.current = next;
      onChange(next);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
    onKeyDown(e) {
      const next = framingForKey(e.key, latest.current, size);
      if (!next) return;
      e.preventDefault();
      latest.current = next;
      onChange(next);
    },
  };
}

/** The Adjust panel (design §17.3): hint, zoom, Fill | Fit, Flip, Reset, Done. */
export function AdjustPanel({
  framing,
  media,
  disabled,
  onChange,
  onDone,
}: {
  framing: CardFraming;
  media: CardMediaSize;
  disabled: boolean;
  onChange: (framing: CardFraming) => void;
  onDone: () => void;
}) {
  const percent = Math.round(framing.zoom * 100);
  return (
    <div
      role="group"
      aria-labelledby="card-adjust-title"
      data-testid="card-adjust-panel"
      className="layered-panel space-y-3 rounded-panel p-3.5"
    >
      <div className="flex items-center justify-between gap-3">
        <p
          id="card-adjust-title"
          className="text-[15px] leading-5 font-semibold"
        >
          {CARD_COPY.adjust.webTitle}
        </p>
        <Button size="sm" className="h-9 rounded-full" onClick={onDone}>
          {CARD_COPY.adjust.done}
        </Button>
      </div>
      <p id="card-adjust-hint" className="text-sm text-text-secondary">
        {CARD_COPY.adjust.webHint}
      </p>
      <div className="space-y-1">
        <div className="flex items-center justify-between text-sm">
          <label htmlFor="card-adjust-zoom">{CARD_COPY.adjust.zoom}</label>
          <span className="text-text-secondary tabular-nums">{percent} %</span>
        </div>
        <input
          id="card-adjust-zoom"
          type="range"
          min={CARD_FRAMING_LIMITS.minZoom * 100}
          max={CARD_FRAMING_LIMITS.maxZoom * 100}
          step={1}
          value={percent}
          disabled={disabled}
          aria-valuetext={describeCardFraming(framing)}
          onChange={(e) =>
            onChange(
              zoomCardFramingTo(framing, Number(e.target.value) / 100, media),
            )
          }
          className="h-11 w-full accent-primary"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          type="single"
          value={framing.mode}
          onValueChange={(v) => {
            if (v === "fill" || v === "fit") {
              onChange(setCardFramingMode(framing, v, media));
            }
          }}
          disabled={disabled}
          aria-label={CARD_COPY.adjust.modeLabel}
          className="gap-2"
        >
          <ToggleGroupItem value="fill" className={CHIP}>
            {CARD_COPY.adjust.fill}
          </ToggleGroupItem>
          <ToggleGroupItem value="fit" className={CHIP}>
            {CARD_COPY.adjust.fit}
          </ToggleGroupItem>
        </ToggleGroup>
        <Toggle
          className={CHIP}
          pressed={framing.flip}
          disabled={disabled}
          onPressedChange={() => onChange(flipCardFraming(framing, media))}
        >
          <FlipHorizontal2 aria-hidden className="size-4" />
          {CARD_COPY.adjust.flip}
        </Toggle>
        <Button
          variant="ghost"
          className="h-11 rounded-full"
          disabled={disabled || isDefaultCardFraming(framing)}
          onClick={() => onChange(resetCardFraming())}
        >
          <RotateCcw aria-hidden className="size-4" />
          {CARD_COPY.adjust.reset}
        </Button>
      </div>
    </div>
  );
}
