"use client";

import { useState, useTransition } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import {
  revokeShareAction,
  shareWorkoutAction,
} from "@/app/(app)/share/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatShareCode,
  spokenShareCode,
} from "@overload/shared/sharing/code";
import {
  SHARE_COPY,
  SHARE_KIND_LABEL,
  shareExplanation,
  shareSummaryLine,
} from "@overload/shared/sharing/copy";
import type { ShareDto } from "@overload/shared/contracts/sharing";

type Source =
  | { kind: "template"; sessionId: string }
  | { kind: "structure"; loggedSessionId: string };

/**
 * Pitch 27 S1: the Share action and its dialog (preview.tsx, ShareDialog).
 * Opening it creates the link — or returns the live one, refreshed — so a
 * repeat is harmless. Copy is in-place feedback ("Copied", announced), Stop
 * sharing confirms inline, and nothing about who opened or used the link is
 * ever shown.
 */
export function ShareWorkoutButton({
  source,
  disabledReason,
  className,
}: {
  source: Source;
  /** When set, the button is disabled and the reason is its hint. */
  disabledReason?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [share, setShare] = useState<ShareDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const label =
    source.kind === "template"
      ? SHARE_COPY.shareTemplate
      : SHARE_COPY.shareStructure;

  function create() {
    setError(null);
    start(async () => {
      const result = await shareWorkoutAction(source);
      if (result.ok) {
        setShare(result.data);
        setOpen(true);
      } else {
        setError(result.error.message);
      }
    });
  }

  return (
    <div className={className}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={create}
        disabled={pending || disabledReason !== undefined}
        aria-describedby={disabledReason ? "share-disabled-hint" : undefined}
      >
        <Share2 aria-hidden />
        {label}
      </Button>
      {disabledReason ? (
        <p
          id="share-disabled-hint"
          className="mt-1 text-xs text-muted-foreground"
        >
          {disabledReason}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {share ? (
        <ShareDialog share={share} open={open} onOpenChange={setOpen} />
      ) : null}
    </div>
  );
}

function ShareDialog({
  share,
  open,
  onOpenChange,
}: {
  share: ShareDto;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  const [stage, setStage] = useState<"live" | "confirm" | "stopped">("live");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const code = formatShareCode(share.code);

  async function copy(what: "link" | "code") {
    try {
      await navigator.clipboard.writeText(what === "link" ? share.url : code);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setError("Couldn't copy. Select the text and copy it instead.");
    }
  }

  function stop() {
    setError(null);
    start(async () => {
      const result = await revokeShareAction({ shareId: share.id });
      if (result.ok) setStage("stopped");
      else setError(result.error.message);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setStage((s) => (s === "confirm" ? "live" : s));
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{SHARE_COPY.dialogTitle}</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-foreground">
                <Badge variant="secondary">
                  {SHARE_KIND_LABEL[share.kind]}
                </Badge>
                <span className="font-medium">{share.title}</span>
              </div>
              <p>{shareSummaryLine(share.kind, share.exerciseCount)}</p>
            </div>
          </DialogDescription>
        </DialogHeader>

        {stage === "stopped" ? (
          <p
            role="status"
            className="rounded-md border bg-muted/40 p-3 text-sm"
          >
            {SHARE_COPY.stopped}
          </p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="share-link">{SHARE_COPY.linkLabel}</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="share-link"
                  readOnly
                  value={share.url}
                  onFocus={(e) => e.currentTarget.select()}
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="shrink-0"
                  onClick={() => copy("link")}
                >
                  {copied === "link" ? (
                    <Check aria-hidden />
                  ) : (
                    <Copy aria-hidden />
                  )}
                  {copied === "link" ? SHARE_COPY.copied : SHARE_COPY.copyLink}
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm">
                <span className="text-muted-foreground">
                  {SHARE_COPY.codeLabel}{" "}
                </span>
                <span
                  aria-hidden
                  className="font-mono font-medium tracking-wide tabular-nums"
                >
                  {code}
                </span>
                <span className="sr-only">{spokenShareCode(share.code)}</span>
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => copy("code")}
              >
                {copied === "code" ? (
                  <Check aria-hidden />
                ) : (
                  <Copy aria-hidden />
                )}
                {copied === "code" ? SHARE_COPY.copied : SHARE_COPY.copyCode}
              </Button>
            </div>
            <p className="sr-only" aria-live="polite">
              {copied ? SHARE_COPY.copied : ""}
            </p>
            <p className="text-sm text-muted-foreground">
              {shareExplanation(share.kind)}
            </p>
          </div>
        )}

        {stage === "confirm" ? (
          <div
            role="alertdialog"
            aria-labelledby="stop-sharing-title"
            className="rounded-md border p-3"
          >
            <p id="stop-sharing-title" className="text-sm">
              {SHARE_COPY.stopConfirmTitle} {SHARE_COPY.stopConfirmBody}
            </p>
            <div className="mt-3 flex gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={pending}
                onClick={stop}
              >
                {SHARE_COPY.stop}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setStage("live")}
              >
                {SHARE_COPY.keep}
              </Button>
            </div>
          </div>
        ) : null}

        {error ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <DialogFooter className="flex-row items-center justify-between sm:justify-between">
          {stage === "live" ? (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={() => setStage("confirm")}
            >
              {SHARE_COPY.stop}
            </Button>
          ) : (
            <span />
          )}
          <Button type="button" onClick={() => onOpenChange(false)}>
            {SHARE_COPY.done}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
