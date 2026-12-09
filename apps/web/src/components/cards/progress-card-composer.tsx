"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  Crop,
  Download,
  Film,
  ImageIcon,
  RefreshCw,
  Scissors,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { LayeredCard } from "@/components/layered/card";
import {
  ACTION_CHIP,
  BACK_LINK,
  CHIP,
  CONTROL_LABEL,
  TITLE,
} from "./card-classes";
import { Skeleton } from "@/components/ui/skeleton";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { refreshCardSourceAction } from "@/app/(app)/cards/actions";
import { AdjustPanel, useFramingGestures } from "./card-adjust";
import { TrimPanel, makeWebCardFrames } from "./card-trim";
import { PositionGrid } from "./card-position";
import {
  CARD_DEFAULT_BACKGROUND,
  CARD_DEFAULT_SELECTION,
  CARD_DEFAULT_TEMPLATE,
  CARD_TEMPLATES,
  cardFileName,
  cardImageFormat,
  cardLines,
  cardSummary,
  sameCardContent,
  type CardBackground,
  type CardDesign,
  type CardFraming,
  type CardLines,
  type CardPosition,
  type CardSelection,
  type CardTemplate,
} from "@overload/shared/cards/content";
import {
  describeCardFraming,
  resetCardFraming,
} from "@overload/shared/cards/framing";
import { CARD_COPY } from "@overload/shared/cards/copy";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  drawProgressCard,
  CARD_TEMPLATE_POSITION,
  type Card2D,
  type CardImage,
} from "@overload/shared/cards/render";
import {
  cardExportLine,
  clipLength,
  defaultCardClip,
  formatClipLength,
  type CardClip,
  type CardRecorderType,
} from "@overload/shared/cards/video";
import type { CardSourceDto } from "@overload/shared/contracts/cards";
import {
  CardVideoCancelled,
  cardRecorderType,
  disposeCardVideo,
  drawVideoFrame,
  loadCardVideo,
  recordCardVideo,
  startVideoPreview,
  type CardVideoSource,
} from "./card-video";

/**
 * W4 — the progress card composer (Pitch 28 design §12 and §16.3, spec §7.1
 * and §21.2). The card is drawn on THIS device by the one shared renderer;
 * the image is the preview's pixels, and a video is recorded from the same
 * frames in this tab. Nothing is uploaded or stored: media is decoded in
 * memory (object URLs revoked on change and on leave), the selections are
 * component state, and the only server call is the read-only re-read
 * before an export (RD-14).
 */

type Status =
  | "ready"
  | "preparing"
  | "recording"
  | "render-failed"
  | "video-failed"
  | "changed"
  | "share-ready";

type Media =
  | { kind: "photo"; bitmap: ImageBitmap }
  | { kind: "video"; video: CardVideoSource };

const MARK_SRC = "/brand/overload-mark.png";
const TILE = { width: 270, height: 480 };

function loadMark(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = MARK_SRC;
  });
}

/** next/font's Geist family (RD-2), loaded in the three weights the card uses. */
async function loadCardFont(): Promise<string | undefined> {
  const family = getComputedStyle(document.body)
    .getPropertyValue("--font-geist")
    .trim();
  if (!family || !document.fonts) return family || undefined;
  try {
    await Promise.all(
      [400, 500, 600].map((w) => document.fonts.load(`${w} 100px ${family}`)),
    );
  } catch {
    // Draw with whatever loaded; the fallback stack still reads correctly.
  }
  return family;
}

function canShareFile(file: File): boolean {
  try {
    return Boolean(
      typeof navigator !== "undefined" &&
      navigator.canShare?.({ files: [file] }),
    );
  } catch {
    return false;
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

function isVideoFile(file: File): boolean {
  if (file.type) return file.type.startsWith("video/");
  return /\.(mov|mp4|m4v|webm)$/i.test(file.name);
}

type Assets = { mark: HTMLImageElement | null; family: string | undefined };

/**
 * Draw a still card (Dark, Light, Photo), or the transparent overlay (Video).
 * `framing` places the photo (R3, RD-57); the overlay never takes it.
 * `position` places the information block (R4, RD-68), on both.
 */
function drawCard(
  ctx: CanvasRenderingContext2D,
  lines: CardLines,
  template: CardTemplate,
  background: CardBackground,
  assets: Assets,
  photo: ImageBitmap | null,
  framing: CardFraming | undefined,
  position: CardPosition | null,
) {
  const design: CardDesign = { template, background };
  if (framing) design.framing = framing;
  if (position) design.position = position;
  drawProgressCard(ctx as unknown as Card2D, lines, design, {
    mark: assets.mark as CardImage | null,
    photo: photo as CardImage | null,
    fontFamily: assets.family,
  });
}

/** A live mini render of one template, for the template picker. */
function TemplateTile({
  template,
  selected,
  focusable,
  disabled,
  draw,
  onSelect,
  onKeyDown,
  tileRef,
}: {
  template: CardTemplate;
  selected: boolean;
  focusable: boolean;
  disabled: boolean;
  draw: (ctx: CanvasRenderingContext2D, template: CardTemplate) => void;
  onSelect: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
  tileRef: (el: HTMLButtonElement | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(
      TILE.width / CARD_WIDTH,
      0,
      0,
      TILE.height / CARD_HEIGHT,
      0,
      0,
    );
    try {
      draw(ctx, template);
    } catch {
      // The big preview reports a failure; a tile just stays as it was.
    }
    ctx.restore();
  }, [draw, template]);
  return (
    <button
      ref={tileRef}
      type="button"
      role="radio"
      aria-checked={selected}
      tabIndex={focusable ? 0 : -1}
      disabled={disabled}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      className="group flex min-w-0 flex-col items-center gap-1.5 rounded-control p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
    >
      <canvas
        ref={canvasRef}
        width={TILE.width}
        height={TILE.height}
        aria-hidden
        className={`block aspect-[9/16] w-full rounded-[10px] bg-surface-raised ${
          selected
            ? "ring-2 ring-primary"
            : "ring-1 ring-edge group-hover:ring-edge-strong"
        }`}
      />
      <span
        className={`text-[13px] leading-[18px] ${selected ? "font-semibold text-accent-text" : "font-medium text-text-secondary"}`}
      >
        {CARD_COPY.templates[template]}
      </span>
    </button>
  );
}

function DetailToggle({
  label,
  pressed,
  onChange,
  disabled,
}: {
  label: string;
  pressed: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Toggle
      pressed={pressed}
      onPressedChange={onChange}
      disabled={disabled}
      className={CHIP}
    >
      {pressed ? <Check aria-hidden className="size-4" /> : null}
      {label}
    </Toggle>
  );
}

export function ProgressCardComposer({
  initialSource,
  backHref,
  backLabel,
}: {
  initialSource: CardSourceDto;
  backHref: string;
  backLabel: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  /** The latest pick; an older pick that finishes later, or one that finishes
   *  after the composer closed, is released instead of shown (review R1). */
  const pickRef = useRef(0);
  const [source, setSource] = useState(initialSource);
  const [template, setTemplate] = useState<CardTemplate>(CARD_DEFAULT_TEMPLATE);
  const [background, setBackground] = useState<CardBackground>(
    CARD_DEFAULT_BACKGROUND,
  );
  const [selection, setSelection] = useState<CardSelection>(
    CARD_DEFAULT_SELECTION,
  );
  const [media, setMedia] = useState<Media | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [assets, setAssets] = useState<Assets | null>(null);
  const [recorder, setRecorder] = useState<CardRecorderType | null>(null);
  const [status, setStatus] = useState<Status>("ready");
  const [progress, setProgress] = useState(0);
  // A failed drawing blocks export until "Try again" redraws (review #2).
  const [drawFailed, setDrawFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Safari lets navigator.share run only inside a fresh click. When the
  // re-read (or a recording) outlasts it, the encoded file waits here for
  // the next click, and any change to the card discards it (review #1).
  const [prepared, setPrepared] = useState<{ file: File; key: string } | null>(
    null,
  );
  const [mediaVersion, setMediaVersion] = useState(0);
  /** How the photo or video sits (R3, RD-57/58): kept across templates,
   *  reset with new media, never sent or stored. */
  const [framing, setFraming] = useState<CardFraming>(resetCardFraming);
  const [adjusting, setAdjusting] = useState(false);
  /** The part of a video the card uses (R5, RD-75): reset with new media,
   *  never sent or stored. */
  const [clip, setClip] = useState<CardClip | null>(null);
  /** Trim (R5, design §19.4): the range when the panel opened (Cancel), the
   *  time a moving handle holds, and the timeline's frames (memory only). */
  const [trimFrom, setTrimFrom] = useState<CardClip | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const [frames, setFrames] = useState<{
    url: string;
    list: string[] | null;
  } | null>(null);
  const framesAbort = useRef<AbortController | null>(null);
  /** Where the card's text sits (R4, RD-68): null until picked, so each
   *  template opens at its own default; once picked it holds across
   *  templates and media. Never sent or stored. */
  const [position, setPosition] = useState<CardPosition | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  const [webShare, setWebShare] = useState(false);

  const lines = useMemo(
    () => cardLines(source, selection),
    [source, selection],
  );
  const id = source.kind === "goal" ? source.goalId : source.loggedSetId;
  const isVideo = background === "video" && media?.kind === "video";
  const photo = media?.kind === "photo" ? media.bitmap : null;
  const recording = status === "recording";
  // The media is the background: it can be framed (design §17.3).
  const framed = media !== null && background === media.kind;
  const mediaWidth =
    media?.kind === "photo"
      ? media.bitmap.width
      : (media?.video.element.videoWidth ?? 0);
  const mediaHeight =
    media?.kind === "photo"
      ? media.bitmap.height
      : (media?.video.element.videoHeight ?? 0);
  const mediaSize = useMemo(
    () =>
      mediaWidth > 0 && mediaHeight > 0
        ? { width: mediaWidth, height: mediaHeight }
        : null,
    [mediaWidth, mediaHeight],
  );
  const cardFraming = framed ? framing : undefined;
  const inAdjust = adjusting && framed && mediaSize !== null;
  const inTrim = trimFrom !== null && background === "video";
  // What the card shows; a prepared file is good only for the same key.
  const designKey = JSON.stringify([
    lines,
    template,
    background,
    mediaVersion,
    cardFraming ?? null,
    position,
    clip,
  ]);
  const ready = prepared?.key === designKey ? prepared.file : null;
  const shareReady = status === "share-ready" && ready !== null;
  const busy =
    status === "preparing" || recording || assets === null || drawFailed;

  // Fonts and the mark, once; the share and recorder probes.
  useEffect(() => {
    let live = true;
    void Promise.all([loadMark(), loadCardFont()]).then(([mark, family]) => {
      if (!live) return;
      setAssets({ mark, family });
      setWebShare(
        canShareFile(new File([""], "probe.png", { type: "image/png" })),
      );
      setRecorder(cardRecorderType());
    });
    return () => {
      live = false;
    };
  }, []);

  // Media lives in memory only; release it when replaced or on leave.
  useEffect(
    () => () => {
      if (media?.kind === "photo") media.bitmap.close();
      if (media?.kind === "video") disposeCardVideo(media.video);
    },
    [media],
  );
  // Leaving mid-recording stops it and drops the chunks; a pick still
  // loading is released when it lands.
  useEffect(() => {
    // Mounted (again, under StrictMode's re-run): picks are accepted.
    if (pickRef.current < 0) pickRef.current = 0;
    return () => {
      abortRef.current?.abort();
      framesAbort.current?.abort();
      pickRef.current = -1;
    };
  }, []);

  // Still cards: redraw on every change (next frame).
  useEffect(() => {
    if (isVideo) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !assets) return;
    const frame = requestAnimationFrame(() => {
      try {
        drawCard(
          ctx,
          lines,
          template,
          background,
          assets,
          photo,
          cardFraming,
          position,
        );
        setDrawFailed(false);
      } catch {
        setDrawFailed(true);
        setStatus("render-failed");
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [
    assets,
    lines,
    template,
    background,
    photo,
    cardFraming,
    position,
    isVideo,
    attempt,
  ]);

  // Video: the overlay is redrawn on change; the frames loop the clip's
  // range (R5, RD-76), the very range the recording makes.
  const videoClip =
    media?.kind === "video"
      ? (clip ?? defaultCardClip(media.video.seconds))
      : null;
  // A moving Trim handle holds the preview on its edge (design §19.4).
  const clipStart = scrub ?? videoClip?.start ?? 0;
  const clipEnd = scrub !== null ? scrub + 0.05 : (videoClip?.end ?? 0);
  const holding = scrub !== null;
  useEffect(() => {
    if (!isVideo || !assets || media?.kind !== "video") return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const stop = { fn: () => {} };
    const frame = requestAnimationFrame(() => {
      const overlay = document.createElement("canvas");
      overlay.width = CARD_WIDTH;
      overlay.height = CARD_HEIGHT;
      const octx = overlay.getContext("2d");
      try {
        if (!octx) throw new Error("no canvas");
        drawCard(
          octx,
          lines,
          template,
          "video",
          assets,
          null,
          undefined,
          position,
        );
        setDrawFailed(false);
      } catch {
        setDrawFailed(true);
        setStatus("render-failed");
        return;
      }
      stop.fn = startVideoPreview({
        ctx,
        video: media.video.element,
        overlay,
        clip: { start: clipStart, end: clipEnd },
        // While recording, the recorder drives the clip; the preview follows.
        follow: recording,
        // Reduce Motion holds the first frame (design §16.9); so does a
        // moving Trim handle.
        still: prefersReducedMotion() || holding,
        framing: cardFraming,
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      stop.fn();
    };
  }, [
    isVideo,
    assets,
    media,
    lines,
    template,
    recording,
    cardFraming,
    position,
    attempt,
    clipStart,
    clipEnd,
    holding,
  ]);

  // Template tiles: the same renderer at a quarter size.
  const drawTile = useCallback(
    (ctx: CanvasRenderingContext2D, t: CardTemplate) => {
      if (!assets) return;
      if (isVideo && media?.kind === "video") {
        // The tile's transform scales the card's own coordinates.
        drawVideoFrame(
          ctx,
          media.video.element,
          null,
          { width: CARD_WIDTH, height: CARD_HEIGHT },
          cardFraming,
        );
        const overlay = document.createElement("canvas");
        overlay.width = CARD_WIDTH;
        overlay.height = CARD_HEIGHT;
        const octx = overlay.getContext("2d");
        if (!octx) return;
        drawCard(octx, lines, t, "video", assets, null, undefined, position);
        ctx.drawImage(overlay, 0, 0);
        return;
      }
      drawCard(ctx, lines, t, background, assets, photo, cardFraming, position);
    },
    [assets, isVideo, media, lines, background, photo, cardFraming, position],
  );

  function set(key: keyof CardSelection) {
    return (value: boolean) => setSelection((s) => ({ ...s, [key]: value }));
  }

  function chooseTemplate(next: CardTemplate) {
    setTemplate(next);
  }

  function onTileKey(index: number) {
    return (e: KeyboardEvent<HTMLButtonElement>) => {
      const step =
        e.key === "ArrowRight" || e.key === "ArrowDown"
          ? 1
          : e.key === "ArrowLeft" || e.key === "ArrowUp"
            ? -1
            : 0;
      if (!step) return;
      e.preventDefault();
      const next =
        (index + step + CARD_TEMPLATES.length) % CARD_TEMPLATES.length;
      chooseTemplate(CARD_TEMPLATES[next]);
      tileRefs.current[next]?.focus();
    };
  }

  function chooseBackground(value: string) {
    if (value === "dark" || value === "light") {
      setBackground(value);
    } else if (value === "media" && media) {
      setBackground(media.kind);
    }
  }

  async function onMedia(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = "";
    if (!file || pickRef.current < 0) return;
    const pick = ++pickRef.current;
    const stale = () => pickRef.current !== pick;
    setMediaError(null);
    if (isVideoFile(file)) {
      // The probe also runs once the fonts load; a pick before then asks
      // directly, so an early pick is never refused as unusable.
      if (!(recorder ?? cardRecorderType())) {
        setMediaError(CARD_COPY.videoUnusable);
        return;
      }
      const result = await loadCardVideo(file);
      if (stale()) {
        if (result.ok) disposeCardVideo(result.video);
        return;
      }
      if (!result.ok) {
        setMediaError(
          result.reason === "too-large"
            ? CARD_COPY.videoTooLarge
            : result.reason === "too-short"
              ? CARD_COPY.videoTooShort
              : CARD_COPY.videoUnusable,
        );
        return;
      }
      // R5 (RD-77): new media keeps the template, details, and position;
      // its framing and range start fresh, and any panel closes.
      setMedia({ kind: "video", video: result.video });
      setFraming(resetCardFraming());
      setClip(defaultCardClip(result.video.seconds));
      setAdjusting(false);
      closeTrim();
      dropFrames();
      setMediaVersion((v) => v + 1);
      setBackground("video");
      return;
    }
    try {
      // Decoded on the device; re-encoding on export drops EXIF (RD-10).
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      if (stale()) {
        bitmap.close();
        return;
      }
      setMedia({ kind: "photo", bitmap });
      setFraming(resetCardFraming());
      setClip(null);
      setAdjusting(false);
      closeTrim();
      dropFrames();
      setMediaVersion((v) => v + 1);
      setBackground("photo");
    } catch {
      if (!stale()) setMediaError(CARD_COPY.photoFailed);
    }
  }

  /** R5 (design §19.4): opens over the current range; the frames are made
   *  once per clip, in memory. */
  function openTrim() {
    if (media?.kind !== "video") return;
    const { url, seconds } = media.video;
    setAdjusting(false);
    setTrimFrom(clip ?? defaultCardClip(seconds));
    if (frames?.url === url) return;
    framesAbort.current?.abort();
    const controller = new AbortController();
    framesAbort.current = controller;
    setFrames({ url, list: null });
    void makeWebCardFrames(url, seconds, controller.signal).then((list) =>
      setFrames((f) => (f?.url === url ? { url, list } : f)),
    );
  }

  function closeTrim() {
    setTrimFrom(null);
    setScrub(null);
  }

  /** New or removed media: its frames go with it (RD-82, review). */
  function dropFrames() {
    framesAbort.current?.abort();
    framesAbort.current = null;
    setFrames(null);
  }

  /** R5 (RD-77): Remove drops the media and returns to Dark. */
  function removeMedia() {
    pickRef.current += 1; // a pick still loading lands stale
    setMedia(null);
    setFraming(resetCardFraming());
    setClip(null);
    setAdjusting(false);
    closeTrim();
    dropFrames();
    setMediaError(null);
    if (background === "photo" || background === "video") {
      setBackground("dark");
    }
  }

  /** Re-read and compare (RD-14). False when the card can't be exported as is. */
  async function stillCurrent(): Promise<boolean> {
    const fresh = await refreshCardSourceAction({ kind: source.kind, id });
    if (!fresh.ok) {
      if (
        fresh.error.code === "not_found" ||
        fresh.error.code === "invalid_state_transition"
      ) {
        setGone(fresh.error.message);
      } else {
        setStatus("render-failed");
      }
      return false;
    }
    if (!sameCardContent(source, fresh.data)) {
      setSource(fresh.data);
      setStatus("changed");
      return false;
    }
    return true;
  }

  async function exportImage(): Promise<File | null> {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    setStatus("preparing");
    if (!(await stillCurrent())) return null;
    const format = cardImageFormat(background);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, format.mime, format.quality),
    );
    if (!blob) {
      setStatus("render-failed");
      return null;
    }
    setStatus("ready");
    return new File([blob], cardFileName(source, format.extension), {
      type: format.mime,
    });
  }

  async function exportVideo(): Promise<File | null> {
    if (media?.kind !== "video" || !recorder || !assets) return null;
    setStatus("preparing");
    if (!(await stillCurrent())) return null;
    // A fresh overlay from the re-read lines (they matched, so identical).
    const overlay = document.createElement("canvas");
    overlay.width = CARD_WIDTH;
    overlay.height = CARD_HEIGHT;
    const octx = overlay.getContext("2d");
    if (!octx) {
      setStatus("video-failed");
      return null;
    }
    drawCard(octx, lines, template, "video", assets, null, undefined, position);
    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(0);
    setStatus("recording");
    try {
      const blob = await recordCardVideo({
        video: media.video.element,
        overlay,
        seconds: media.video.seconds,
        clip: clip ?? defaultCardClip(media.video.seconds),
        type: recorder,
        onProgress: setProgress,
        signal: controller.signal,
        // Every recorded frame is framed like the preview (RD-57).
        framing: cardFraming,
      });
      setStatus("ready");
      return new File([blob], cardFileName(source, recorder.extension), {
        type: blob.type,
      });
    } catch (error) {
      setStatus(error instanceof CardVideoCancelled ? "ready" : "video-failed");
      return null;
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }

  function exportFile(): Promise<File | null> {
    return (isVideo ? exportVideo() : exportImage()).catch(() => {
      setStatus(isVideo ? "video-failed" : "render-failed");
      return null;
    });
  }

  function save(file: File) {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    toast.success(
      file.type.startsWith("video/")
        ? CARD_COPY.videoDownloaded
        : CARD_COPY.downloaded,
    );
  }

  async function download() {
    // R5 (review): Trim open means the range isn't settled (as on the iPhone).
    if (inTrim) return;
    const file = await exportFile();
    if (file) save(file);
  }

  /** Opens the sheet; false when the browser wants a fresh click first. */
  async function openSheet(file: File): Promise<boolean> {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      const name = (error as { name?: string })?.name;
      if (name === "NotAllowedError") return false;
      // Cancelling the share sheet is not an error.
      if (name !== "AbortError") {
        setStatus(
          file.type.startsWith("video/") ? "video-failed" : "render-failed",
        );
      }
    }
    return true;
  }

  async function share() {
    if (inTrim) return;
    if (ready) {
      // Called straight from the click, before any await (review #1).
      const file = ready;
      setPrepared(null);
      setStatus("ready");
      if (!(await openSheet(file))) setStatus("render-failed");
      return;
    }
    const file = await exportFile();
    if (!file) return;
    // This browser can share images but not this video: download it.
    if (!canShareFile(file)) {
      save(file);
      return;
    }
    if (!(await openSheet(file))) {
      setPrepared({ file, key: designKey });
      setStatus("share-ready");
    }
  }

  const gestures = useFramingGestures({
    canvasRef,
    enabled: inAdjust && !busy,
    framing,
    media: mediaSize,
    onChange: setFraming,
  });

  if (gone) {
    return (
      <section className="grid gap-3">
        <Link href={backHref} className={BACK_LINK}>
          <ChevronLeft aria-hidden className="size-4" /> {backLabel}
        </Link>
        <h1 className={TITLE}>{CARD_COPY.composerTitle}</h1>
        <LayeredCard>
          <p className="text-[15px] leading-[21px] text-text-secondary">
            {gone}
          </p>
        </LayeredCard>
      </section>
    );
  }

  const { displayName, username } = source.identity;
  const hasDisplayName = Boolean(displayName?.trim());
  const hasUsername = Boolean(username?.trim());
  const hasAchieved = source.kind === "goal" && source.achieved !== null;
  const mediaLabel =
    media?.kind === "video"
      ? CARD_COPY.mediaVideo(formatClipLength(clipLength(videoClip!)))
      : CARD_COPY.photoChip;
  const backgroundValue =
    background === "photo" || background === "video" ? "media" : background;
  const percent = Math.round(progress * 100);

  return (
    <section className="grid gap-4 pb-24 md:pb-0">
      <div className="grid gap-1">
        <Link href={backHref} className={BACK_LINK}>
          <ChevronLeft aria-hidden className="size-4" /> {backLabel}
        </Link>
        <h1 className={TITLE}>{CARD_COPY.composerTitle}</h1>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,320px)_1fr] md:items-start">
        <div className="relative mx-auto w-[240px] md:sticky md:top-6 md:w-[320px]">
          <canvas
            ref={canvasRef}
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            // While adjusting it takes drags and keys: an application region,
            // so a screen reader passes the arrow keys through (review R3).
            role={inAdjust ? "application" : "img"}
            aria-label={
              inAdjust
                ? `${cardSummary(lines)} ${CARD_COPY.adjust.media}, ${describeCardFraming(framing)}`
                : cardSummary(lines)
            }
            aria-describedby={inAdjust ? "card-adjust-hint" : undefined}
            tabIndex={inAdjust ? 0 : undefined}
            data-testid="card-preview"
            className={`block aspect-[9/16] w-full rounded-[18px] bg-black ring-1 ring-card-ring ${
              assets ? "" : "invisible"
            } ${
              inAdjust
                ? "cursor-grab touch-none ring-2 ring-primary ring-offset-2 ring-offset-background outline-none active:cursor-grabbing"
                : ""
            }`}
            {...gestures}
          />
          {assets ? null : (
            <Skeleton className="absolute inset-0 rounded-[18px]" />
          )}
        </div>

        <div className="min-w-0 space-y-5">
          {status === "changed" ? (
            <Alert>
              <AlertDescription>
                {source.kind === "goal"
                  ? CARD_COPY.goalChanged
                  : CARD_COPY.setChanged}
              </AlertDescription>
            </Alert>
          ) : null}
          {shareReady ? (
            <Alert>
              <AlertDescription>
                {ready?.type.startsWith("video/")
                  ? CARD_COPY.videoShareReady
                  : CARD_COPY.shareReady}
              </AlertDescription>
            </Alert>
          ) : null}
          {status === "render-failed" || status === "video-failed" ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-3">
                {status === "video-failed"
                  ? CARD_COPY.videoFailed
                  : CARD_COPY.renderFailed}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setStatus("ready");
                    setAttempt((a) => a + 1);
                  }}
                >
                  {CARD_COPY.tryAgain}
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <p id="card-template-label" className={CONTROL_LABEL}>
              {CARD_COPY.templateLabel}
            </p>
            <div
              role="radiogroup"
              aria-labelledby="card-template-label"
              className="-mx-1 grid max-w-[22rem] grid-cols-3 gap-2"
            >
              {CARD_TEMPLATES.map((t, i) => (
                <TemplateTile
                  key={t}
                  template={t}
                  selected={t === template}
                  focusable={t === template}
                  disabled={busy}
                  draw={drawTile}
                  onSelect={() => chooseTemplate(t)}
                  onKeyDown={onTileKey(i)}
                  tileRef={(el) => {
                    tileRefs.current[i] = el;
                  }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p id="card-background-label" className={CONTROL_LABEL}>
              {CARD_COPY.backgroundLabel}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <ToggleGroup
                type="single"
                value={backgroundValue}
                onValueChange={chooseBackground}
                disabled={busy}
                aria-labelledby="card-background-label"
                className="flex-wrap gap-2"
              >
                <ToggleGroupItem value="dark" className={CHIP}>
                  {CARD_COPY.backgrounds.dark}
                </ToggleGroupItem>
                <ToggleGroupItem value="light" className={CHIP}>
                  {CARD_COPY.backgrounds.light}
                </ToggleGroupItem>
                {media ? (
                  <ToggleGroupItem value="media" className={CHIP}>
                    {media.kind === "video" ? (
                      <Film aria-hidden className="size-4" />
                    ) : (
                      <ImageIcon aria-hidden className="size-4" />
                    )}
                    {mediaLabel}
                  </ToggleGroupItem>
                ) : null}
              </ToggleGroup>
              <Button
                variant="outline"
                className={ACTION_CHIP}
                disabled={busy}
                aria-label={media ? CARD_COPY.changeLabel : undefined}
                title={media ? CARD_COPY.changeHint : undefined}
                onClick={() => fileRef.current?.click()}
              >
                {media ? (
                  <>
                    <RefreshCw aria-hidden className="size-4" />
                    {CARD_COPY.changeWeb}
                  </>
                ) : (
                  CARD_COPY.mediaWeb
                )}
              </Button>
              {media ? (
                <Button
                  variant="outline"
                  className={ACTION_CHIP}
                  disabled={busy}
                  aria-label={CARD_COPY.removeLabel}
                  onClick={removeMedia}
                >
                  {CARD_COPY.remove}
                </Button>
              ) : null}
              {framed && mediaSize ? (
                <Button
                  variant="outline"
                  className={ACTION_CHIP}
                  disabled={busy}
                  aria-expanded={inAdjust}
                  aria-controls="card-adjust-panel"
                  title={CARD_COPY.adjust.actionHint}
                  onClick={() => {
                    closeTrim();
                    setAdjusting((a) => !a);
                  }}
                >
                  <Crop aria-hidden className="size-4" />
                  {CARD_COPY.adjust.action}
                </Button>
              ) : null}
              {isVideo ? (
                <Button
                  variant="outline"
                  className={ACTION_CHIP}
                  disabled={busy}
                  aria-expanded={inTrim}
                  aria-controls="card-trim-panel"
                  title={CARD_COPY.trim.actionHint}
                  data-testid="card-trim-button"
                  onClick={() => (inTrim ? closeTrim() : openTrim())}
                >
                  <Scissors aria-hidden className="size-4" />
                  {CARD_COPY.trim.action}
                </Button>
              ) : null}
            </div>
            {inAdjust && mediaSize ? (
              <div id="card-adjust-panel">
                <AdjustPanel
                  framing={framing}
                  media={mediaSize}
                  disabled={busy}
                  onChange={setFraming}
                  onDone={() => setAdjusting(false)}
                />
              </div>
            ) : null}
            {inTrim && media?.kind === "video" && videoClip && trimFrom ? (
              <div id="card-trim-panel">
                <TrimPanel
                  clip={videoClip}
                  seconds={media.video.seconds}
                  frames={frames?.url === media.video.url ? frames.list : null}
                  disabled={busy}
                  onChange={setClip}
                  onScrub={setScrub}
                  onCancel={() => {
                    setClip(trimFrom);
                    closeTrim();
                  }}
                  onReset={() => setClip(defaultCardClip(media.video.seconds))}
                  onDone={closeTrim}
                />
              </div>
            ) : null}
            <input
              ref={fileRef}
              type="file"
              accept={recorder ? "image/*,video/*" : "image/*"}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              data-testid="card-photo-input"
              onChange={(e) => void onMedia(e.target.files?.[0])}
            />
            {isVideo && media?.kind === "video" && videoClip ? (
              <p
                className="text-[13px] leading-[18px] text-text-secondary tabular-nums"
                data-testid="card-export-line"
              >
                {cardExportLine(videoClip, media.video.seconds, CARD_COPY)}
              </p>
            ) : null}
            {mediaError ? (
              <p
                role="alert"
                className="text-[13px] leading-[18px] text-destructive-text"
              >
                {mediaError}
              </p>
            ) : null}
          </div>

          {inAdjust || inTrim ? null : (
            <PositionGrid
              value={position ?? CARD_TEMPLATE_POSITION[template]}
              onChange={setPosition}
              disabled={busy}
            />
          )}

          <div className="space-y-2">
            <p className={CONTROL_LABEL}>{CARD_COPY.detailsLabel}</p>
            <div className="flex flex-wrap gap-2">
              <DetailToggle
                label={CARD_COPY.details.date}
                pressed={selection.date}
                onChange={set("date")}
                disabled={busy}
              />
              {hasAchieved ? (
                <DetailToggle
                  label={CARD_COPY.details.achieved}
                  pressed={selection.achieved}
                  onChange={set("achieved")}
                  disabled={busy}
                />
              ) : null}
              {hasDisplayName ? (
                <DetailToggle
                  label={CARD_COPY.details.displayName}
                  pressed={selection.displayName}
                  onChange={set("displayName")}
                  disabled={busy}
                />
              ) : null}
              {hasUsername ? (
                <DetailToggle
                  label={CARD_COPY.details.username}
                  pressed={selection.username}
                  onChange={set("username")}
                  disabled={busy}
                />
              ) : null}
            </div>
            {!hasDisplayName && !hasUsername ? (
              <p className="text-[13px] leading-[18px] text-text-secondary">
                {CARD_COPY.identityMissing}
              </p>
            ) : null}
          </div>

          <p className="px-1 text-[13px] leading-[18px] text-text-secondary">
            {isVideo ? CARD_COPY.exportNoteVideo : CARD_COPY.exportNote}
          </p>

          {/* Actions: fixed thumb bar on phones, inline at md+. */}
          <div className="fixed inset-x-0 bottom-(--tabbar-space) z-10 border-t border-glass-edge bg-glass-solid px-4 py-3 md:static md:border-0 md:bg-transparent md:p-0">
            {recording ? (
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                    aria-label={CARD_COPY.making(percent)}
                    className="h-2 overflow-hidden rounded-full bg-surface-raised"
                  >
                    <div
                      className="h-full bg-primary transition-[width]"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <p
                    className="text-[13px] leading-[18px] text-text-secondary"
                    aria-live="polite"
                  >
                    {CARD_COPY.making(percent)} {CARD_COPY.keepOpen}
                  </p>
                </div>
                <Button
                  variant="outline"
                  className="h-11 rounded-full"
                  onClick={() => abortRef.current?.abort()}
                >
                  {CARD_COPY.cancelExport}
                </Button>
              </div>
            ) : (
              <div className="flex gap-2">
                {webShare ? (
                  <Button
                    className="h-12 flex-1 rounded-full md:flex-none"
                    disabled={busy || inTrim}
                    onClick={() => void share()}
                  >
                    <Share2 aria-hidden className="size-4" />
                    {isVideo ? CARD_COPY.shareVideo : CARD_COPY.webShare}
                  </Button>
                ) : null}
                <Button
                  variant={webShare ? "outline" : "default"}
                  className="h-12 flex-1 rounded-full md:flex-none"
                  disabled={busy || inTrim}
                  onClick={() => void download()}
                >
                  <Download aria-hidden className="size-4" />
                  {status === "preparing"
                    ? isVideo
                      ? CARD_COPY.making(0)
                      : CARD_COPY.preparing
                    : isVideo
                      ? CARD_COPY.downloadVideo
                      : CARD_COPY.download}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
