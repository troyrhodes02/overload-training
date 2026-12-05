"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { refreshCardSourceAction } from "@/app/(app)/cards/actions";
import {
  CARD_DEFAULT_SELECTION,
  CARD_DEFAULT_TEMPLATE,
  cardFileName,
  cardImageFormat,
  cardLines,
  cardSummary,
  sameCardContent,
  type CardSelection,
} from "@overload/shared/cards/content";
import { CARD_COPY } from "@overload/shared/cards/copy";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  drawProgressCard,
  type Card2D,
  type CardImage,
} from "@overload/shared/cards/render";
import type { CardSourceDto } from "@overload/shared/contracts/cards";

/** The still backgrounds this composer offers until R1's redesign (OVE-300). */
const CARD_STYLES = ["dark", "light", "photo"] as const;
type CardStyle = (typeof CARD_STYLES)[number];
const CARD_DEFAULT_STYLE: CardStyle = "dark";

/**
 * W4 — the progress card composer (Pitch 28 design §12, spec §7.1). The card
 * is drawn on THIS device by the one shared renderer; the image is the
 * preview's pixels. Nothing is uploaded or stored: the photo is decoded in
 * memory, the selections are component state, and the only server call is
 * the read-only re-read before an export (RD-14).
 */

type Status =
  "ready" | "preparing" | "render-failed" | "changed" | "share-ready";

const MARK_SRC = "/brand/overload-mark.png";

function loadMark(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = MARK_SRC;
  });
}

/** next/font's Inter family, loaded in the three weights the card uses. */
async function loadInter(): Promise<string | undefined> {
  const family = getComputedStyle(document.body)
    .getPropertyValue("--font-inter")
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

function canShareFiles(): boolean {
  try {
    const probe = new File([""], "probe.png", { type: "image/png" });
    return Boolean(
      typeof navigator !== "undefined" &&
      navigator.canShare?.({ files: [probe] }),
    );
  } catch {
    return false;
  }
}

function SwitchRow({
  id,
  label,
  checked,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 px-4">
      <Label htmlFor={id} className="text-sm font-normal">
        {label}
      </Label>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
      />
    </div>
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
  const [source, setSource] = useState(initialSource);
  const [style, setStyle] = useState<CardStyle>(CARD_DEFAULT_STYLE);
  const [selection, setSelection] = useState<CardSelection>(
    CARD_DEFAULT_SELECTION,
  );
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [assets, setAssets] = useState<{
    mark: HTMLImageElement | null;
    family: string | undefined;
  } | null>(null);
  const [status, setStatus] = useState<Status>("ready");
  // A failed drawing blocks export until "Try again" redraws (review #2).
  const [drawFailed, setDrawFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Safari lets navigator.share run only inside a fresh click. When the
  // re-read outlasts it, the encoded file waits here for the next click,
  // and any change to the card discards it (review #1).
  const [prepared, setPrepared] = useState<File | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  const [webShare, setWebShare] = useState(false);

  const lines = useMemo(
    () => cardLines(source, selection),
    [source, selection],
  );
  const id = source.kind === "goal" ? source.goalId : source.loggedSetId;
  const busy = status === "preparing" || assets === null || drawFailed;

  // Fonts and the mark, once; the browser-share probe.
  useEffect(() => {
    let live = true;
    void Promise.all([loadMark(), loadInter()]).then(([mark, family]) => {
      if (!live) return;
      setAssets({ mark, family });
      setWebShare(canShareFiles());
    });
    return () => {
      live = false;
    };
  }, []);

  // The photo lives in memory only; release it when replaced or on leave.
  useEffect(() => () => photo?.close(), [photo]);

  // Redraw on every change (next frame).
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !assets) return;
    const frame = requestAnimationFrame(() => {
      setPrepared(null);
      setStatus((s) => (s === "share-ready" ? "ready" : s));
      try {
        drawProgressCard(
          ctx as unknown as Card2D,
          lines,
          { template: CARD_DEFAULT_TEMPLATE, background: style },
          {
            mark: assets.mark as CardImage | null,
            photo: photo as CardImage | null,
            fontFamily: assets.family,
          },
        );
        setDrawFailed(false);
      } catch {
        setDrawFailed(true);
        setStatus("render-failed");
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [assets, lines, style, photo, attempt]);

  function set(key: keyof CardSelection) {
    return (value: boolean) => setSelection((s) => ({ ...s, [key]: value }));
  }

  function chooseStyle(value: string) {
    if (!(CARD_STYLES as readonly string[]).includes(value)) return;
    if (value === "photo" && !photo) {
      // Photo becomes the style only once a photo has decoded.
      fileRef.current?.click();
      return;
    }
    setPhotoFailed(false);
    setStyle(value as CardStyle);
  }

  async function onPhoto(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    try {
      // Decoded on the device; re-encoding on export drops EXIF (RD-10).
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      setPhoto(bitmap);
      setPhotoFailed(false);
      setStyle("photo");
    } catch {
      setPhotoFailed(true);
    }
  }

  /** Re-read, compare, then encode the canvas (RD-14). Null = nothing to export. */
  async function exportImage(): Promise<File | null> {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    setStatus("preparing");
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
      return null;
    }
    if (!sameCardContent(source, fresh.data)) {
      setSource(fresh.data);
      setStatus("changed");
      return null;
    }
    const format = cardImageFormat(style);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, format.mime, format.quality),
    );
    if (!blob) {
      setStatus("render-failed");
      return null;
    }
    setStatus("ready");
    return new File(
      [blob],
      cardFileName(source, cardImageFormat(style).extension),
      {
        type: format.mime,
      },
    );
  }

  async function download() {
    const file = await exportImage().catch(() => {
      setStatus("render-failed");
      return null;
    });
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    toast.success(CARD_COPY.downloaded);
  }

  /** Opens the sheet; false when the browser wants a fresh click first. */
  async function openSheet(file: File): Promise<boolean> {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      const name = (error as { name?: string })?.name;
      if (name === "NotAllowedError") return false;
      // Cancelling the share sheet is not an error.
      if (name !== "AbortError") setStatus("render-failed");
    }
    return true;
  }

  async function share() {
    if (prepared) {
      // Called straight from the click, before any await (review #1).
      const file = prepared;
      setPrepared(null);
      setStatus("ready");
      if (!(await openSheet(file))) setStatus("render-failed");
      return;
    }
    const file = await exportImage().catch(() => {
      setStatus("render-failed");
      return null;
    });
    if (!file) return;
    if (!(await openSheet(file))) {
      setPrepared(file);
      setStatus("share-ready");
    }
  }

  if (gone) {
    return (
      <section className="space-y-4">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground"
        >
          <ChevronLeft aria-hidden className="size-4" /> {backLabel}
        </Link>
        <h1 className="text-lg font-semibold">{CARD_COPY.composerTitle}</h1>
        <p className="text-sm text-muted-foreground">{gone}</p>
      </section>
    );
  }

  const { displayName, username } = source.identity;
  const hasDisplayName = Boolean(displayName?.trim());
  const hasUsername = Boolean(username?.trim());
  const hasAchieved = source.kind === "goal" && source.achieved !== null;

  return (
    <section className="space-y-5 pb-24 md:pb-0">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground"
      >
        <ChevronLeft aria-hidden className="size-4" /> {backLabel}
      </Link>
      <h1 className="text-lg font-semibold">{CARD_COPY.composerTitle}</h1>

      <div className="grid gap-6 md:grid-cols-[minmax(0,320px)_1fr] md:items-start">
        <div className="relative mx-auto w-[240px] md:sticky md:top-6 md:w-[320px]">
          <canvas
            ref={canvasRef}
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            role="img"
            aria-label={cardSummary(lines)}
            className={`block aspect-[9/16] w-full rounded-xl border border-border shadow-sm ${
              assets ? "" : "invisible"
            }`}
          />
          {assets ? null : <Skeleton className="absolute inset-0 rounded-xl" />}
        </div>

        <div className="space-y-5">
          {status === "changed" ? (
            <Alert>
              <AlertDescription>
                {source.kind === "goal"
                  ? CARD_COPY.goalChanged
                  : CARD_COPY.setChanged}
              </AlertDescription>
            </Alert>
          ) : null}
          {status === "share-ready" ? (
            <Alert>
              <AlertDescription>{CARD_COPY.shareReady}</AlertDescription>
            </Alert>
          ) : null}
          {status === "render-failed" ? (
            <Alert variant="destructive">
              <AlertDescription className="flex items-center justify-between gap-3">
                {CARD_COPY.renderFailed}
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
            <p id="card-style-label" className="text-sm font-medium">
              {CARD_COPY.styleLabel}
            </p>
            <ToggleGroup
              type="single"
              value={style}
              onValueChange={chooseStyle}
              variant="outline"
              className="w-full"
              disabled={busy}
              aria-labelledby="card-style-label"
            >
              {CARD_STYLES.map((s) => (
                <ToggleGroupItem
                  key={s}
                  value={s}
                  className="h-11 flex-1"
                  // Re-pick a photo by tapping Photo again.
                  onClick={
                    s === "photo" && style === "photo"
                      ? () => fileRef.current?.click()
                      : undefined
                  }
                >
                  {CARD_COPY.styles[s]}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              data-testid="card-photo-input"
              onChange={(e) => void onPhoto(e.target.files?.[0])}
            />
            {style === "photo" ? (
              <Button
                variant="link"
                className="h-auto px-0"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
              >
                {CARD_COPY.changePhoto}
              </Button>
            ) : null}
            {photoFailed ? (
              <p role="alert" className="text-sm text-destructive">
                {CARD_COPY.photoFailed}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">{CARD_COPY.showOnCard}</p>
            <div className="divide-y divide-border rounded-lg border border-border bg-card">
              <SwitchRow
                id="card-date"
                label={CARD_COPY.switches.date}
                checked={selection.date}
                onChange={set("date")}
              />
              {hasAchieved ? (
                <SwitchRow
                  id="card-achieved"
                  label={CARD_COPY.switches.achieved}
                  checked={selection.achieved}
                  onChange={set("achieved")}
                />
              ) : null}
              {hasDisplayName ? (
                <SwitchRow
                  id="card-display-name"
                  label={CARD_COPY.switches.displayName}
                  checked={selection.displayName}
                  onChange={set("displayName")}
                />
              ) : null}
              {hasUsername ? (
                <SwitchRow
                  id="card-username"
                  label={CARD_COPY.switches.username}
                  checked={selection.username}
                  onChange={set("username")}
                />
              ) : null}
              {!hasDisplayName && !hasUsername ? (
                <p className="px-4 py-3 text-sm text-muted-foreground">
                  {CARD_COPY.identityMissing}
                </p>
              ) : null}
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            {CARD_COPY.exportNote}
          </p>

          {/* Actions: fixed thumb bar on phones, inline at md+. */}
          <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
            <Button
              className="h-11 flex-1 md:flex-none"
              disabled={busy}
              onClick={() => void download()}
            >
              <Download aria-hidden className="size-4" />
              {status === "preparing"
                ? CARD_COPY.preparing
                : CARD_COPY.download}
            </Button>
            {webShare ? (
              <Button
                variant="outline"
                className="h-11"
                disabled={busy}
                onClick={() => void share()}
              >
                <Share2 aria-hidden className="size-4" /> {CARD_COPY.webShare}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
