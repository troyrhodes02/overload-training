"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, Copy, Send, Share2 } from "lucide-react";
import {
  revokeShareAction,
  shareWorkoutAction,
} from "@/app/(app)/share/actions";
import {
  recipientFriendsAction,
  sendInvitationAction,
} from "@/app/(app)/shared/actions";
import { PeopleSearch } from "@/components/social/people-search";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LayeredCard } from "@/components/layered/card";
import { Tag } from "@/components/layered/tag";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  formatShareCode,
  spokenShareCode,
} from "@overload/shared/sharing/code";
import {
  SHARE_COPY,
  SHARE_KIND_LABEL,
  shareExplanation,
  shareSheetMessage,
  shareSummaryLine,
} from "@overload/shared/sharing/copy";
import { SOCIAL_COPY, personLabel } from "@overload/shared/social/copy";
import type { ShareDto } from "@overload/shared/contracts/sharing";
import type { PersonDto } from "@overload/shared/contracts/social";

export type ShareSource =
  | { kind: "template"; sessionId: string }
  | { kind: "structure"; loggedSessionId: string }
  | { kind: "block"; mesocycleId: string };
type Source = ShareSource;

function sourceId(source: Source): string {
  return source.kind === "template"
    ? source.sessionId
    : source.kind === "structure"
      ? source.loggedSessionId
      : source.mesocycleId;
}

/**
 * Pitch 27 S1, updated by Pitch 27B (design W4): the Share action and its
 * dialog, for a session, a finished workout, or a whole block. Opening it
 * creates the link (or returns the live one, refreshed). Three actions:
 * Send in Overload (primary; pick a person, confirm, send), Copy link (the
 * URL only, announced), and Share via… (the system sheet with the three-line
 * message, or a copy of it where the browser has none).
 */
/**
 * The Share flow without its button (Pitch 28 R1, spec §21.2): `create()`
 * makes or refreshes the link and opens the dialog. ShareWorkoutButton and
 * the workout's share menu both use it, so the flow stays one.
 */
export function useShareWorkout(source: Source, title?: string) {
  const [open, setOpen] = useState(false);
  const [share, setShare] = useState<ShareDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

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

  const dialog = share ? (
    <ShareDialog
      key={share.id}
      share={share}
      source={source}
      title={title ?? share.title}
      open={open}
      onOpenChange={setOpen}
    />
  ) : null;

  return { create, pending, error, dialog };
}

export function ShareWorkoutButton({
  source,
  title,
  disabledReason,
  className,
  buttonClassName,
}: {
  source: Source;
  /** The workout or block name, for the confirmation line. */
  title?: string;
  /** When set, the button is disabled and the reason is its hint. */
  disabledReason?: string;
  className?: string;
  /** The button's own classes, for a larger target in a card (OVE-341). */
  buttonClassName?: string;
}) {
  const { create, pending, error, dialog } = useShareWorkout(source, title);
  const label =
    source.kind === "template"
      ? SHARE_COPY.shareTemplate
      : source.kind === "structure"
        ? SHARE_COPY.shareStructure
        : SHARE_COPY.shareBlock;

  return (
    <div className={className}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={buttonClassName}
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
          className="mt-1 text-[13px] leading-[18px] text-text-secondary"
        >
          {disabledReason}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="mt-1 text-[13px] leading-[18px] text-destructive-text"
        >
          {error}
        </p>
      ) : null}
      {dialog}
    </div>
  );
}

type Stage = "actions" | "pick" | "confirm" | "sent" | "stop" | "stopped";

function ShareDialog({
  share,
  source,
  title,
  open,
  onOpenChange,
}: {
  share: ShareDto;
  source: Source;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [stage, setStage] = useState<Stage>("actions");
  const [notice, setNotice] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [recipient, setRecipient] = useState<PersonDto | null>(null);
  const [sentLine, setSentLine] = useState<string>("");
  const [pending, start] = useTransition();
  const code = formatShareCode(share.code);
  const message = shareSheetMessage(share.url, code, share.kind);

  function flash(text: string) {
    setNotice(text);
    setTimeout(() => setNotice(""), 2500);
  }

  async function copyLink() {
    setError(null);
    try {
      await navigator.clipboard.writeText(share.url);
      flash(SHARE_COPY.linkCopied);
    } catch {
      setError(SHARE_COPY.copyFailed);
    }
  }

  async function shareVia() {
    setError(null);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ text: message });
        return;
      }
      await navigator.clipboard.writeText(message);
      flash(SHARE_COPY.messageCopied);
    } catch (e) {
      // Dismissing the system sheet is not an error.
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError(SHARE_COPY.copyFailed);
    }
  }

  function send() {
    if (!recipient) return;
    setError(null);
    start(async () => {
      const r = await sendInvitationAction({
        username: recipient.username,
        kind: source.kind,
        sourceId: sourceId(source),
      });
      if (r.ok) {
        setSentLine(
          r.data.refreshed
            ? SOCIAL_COPY.refreshed(recipient.username)
            : SOCIAL_COPY.sent(recipient.username),
        );
        setStage("sent");
      } else {
        setError(r.error.message);
      }
    });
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
        if (!next) {
          setStage((s) => (s === "stopped" ? s : "actions"));
          setError(null);
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-[17px] leading-[22px] font-semibold">
            {share.kind === "block"
              ? SHARE_COPY.blockDialogTitle
              : SHARE_COPY.dialogTitle}
          </DialogTitle>
          {/* A4 design §11: the kind tag, the title and the summary line. */}
          <DialogDescription asChild>
            <div className="grid justify-items-start gap-1 pt-1">
              <Tag tone="neutral">{SHARE_KIND_LABEL[share.kind]}</Tag>
              <span className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-foreground">
                {share.title}
              </span>
              <span className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
                {share.kind === "block"
                  ? `${share.exerciseCount} exercises across the block`
                  : shareSummaryLine(share.kind, share.exerciseCount)}
              </span>
            </div>
          </DialogDescription>
        </DialogHeader>

        {stage === "actions" ? (
          <div className="grid gap-3">
            <LayeredCard className="p-3.5">
              <p className="text-[14px] leading-5 text-text-secondary">
                {shareExplanation(share.kind)}
              </p>
            </LayeredCard>
            <div className="grid gap-1 rounded-control bg-surface-raised px-3.5 py-3">
              <p className="text-[15px]">
                <span className="text-text-secondary">
                  {SHARE_COPY.codeLabel}{" "}
                </span>
                <span
                  aria-hidden
                  className="font-mono font-medium tracking-[0.08em] tabular-nums"
                >
                  {code}
                </span>
                <span className="sr-only">{spokenShareCode(share.code)}</span>
              </p>
              <p className="font-mono text-xs break-all text-text-secondary">
                {share.url}
              </p>
            </div>
            <div className="grid gap-2.5 pt-1">
              <Button
                type="button"
                className="h-12 rounded-full"
                onClick={() => setStage("pick")}
              >
                <Send aria-hidden />
                {SHARE_COPY.sendInOverload}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="h-11 rounded-full"
                onClick={copyLink}
              >
                {notice === SHARE_COPY.linkCopied ? (
                  <Check aria-hidden />
                ) : (
                  <Copy aria-hidden />
                )}
                {SHARE_COPY.copyLink}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="h-11 rounded-full"
                onClick={shareVia}
              >
                <Share2 aria-hidden />
                {SHARE_COPY.shareVia}
              </Button>
            </div>
            <p
              role="status"
              aria-live="polite"
              className="min-h-5 text-center text-[13px] leading-[18px] text-text-secondary"
            >
              {notice}
            </p>
          </div>
        ) : null}

        {stage === "pick" ? (
          <RecipientPicker
            onPick={(p) => {
              setRecipient(p);
              setStage("confirm");
            }}
          />
        ) : null}

        {stage === "confirm" && recipient ? (
          <div className="space-y-3">
            <LayeredCard className="grid gap-0.5">
              <p className="text-[13px] leading-[18px] text-text-secondary">
                {SOCIAL_COPY.pickRecipient}
              </p>
              <p className="text-[15px] font-semibold">
                {personLabel(recipient)}
              </p>
            </LayeredCard>
            <p className="text-[15px] leading-[21px]">
              {SOCIAL_COPY.confirmBody(
                recipient.displayName ?? `@${recipient.username}`,
                title,
              )}
            </p>
          </div>
        ) : null}

        {stage === "sent" ? (
          <div role="status" className="space-y-1">
            <p className="text-[15px] font-semibold">{sentLine}</p>
            <p className="text-[13px] leading-[18px] text-text-secondary">
              {SOCIAL_COPY.sentHelp}
            </p>
          </div>
        ) : null}

        {stage === "stop" ? (
          <div
            role="alertdialog"
            aria-labelledby="stop-sharing-title"
            className="layered-panel rounded-panel p-3.5"
          >
            <p id="stop-sharing-title" className="text-[15px] leading-[21px]">
              {SHARE_COPY.stopConfirmTitle} {SHARE_COPY.stopSharingHelp}
            </p>
            <div className="mt-3 flex gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="rounded-full"
                disabled={pending}
                onClick={stop}
              >
                {SHARE_COPY.stop}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="rounded-full"
                onClick={() => setStage("actions")}
              >
                {SHARE_COPY.keep}
              </Button>
            </div>
          </div>
        ) : null}

        {stage === "stopped" ? (
          <p
            role="status"
            className="layered-panel rounded-panel p-3.5 text-[15px] leading-[21px]"
          >
            {SHARE_COPY.stopped}
          </p>
        ) : null}

        {error ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <DialogFooter className="flex-row items-center justify-between sm:justify-between">
          {stage === "actions" ? (
            <Button
              type="button"
              variant="ghost"
              className="h-11 rounded-full text-destructive-text hover:text-destructive-text"
              onClick={() => setStage("stop")}
            >
              {SHARE_COPY.stop}
            </Button>
          ) : stage === "pick" || stage === "confirm" ? (
            <Button
              type="button"
              variant="ghost"
              className="h-11 rounded-full"
              onClick={() => setStage(stage === "confirm" ? "pick" : "actions")}
            >
              Back
            </Button>
          ) : (
            <span />
          )}
          {stage === "confirm" ? (
            <Button
              type="button"
              className="h-11 rounded-full"
              disabled={pending}
              onClick={send}
            >
              <Send aria-hidden />
              {SOCIAL_COPY.send}
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              className="h-11 rounded-full"
              onClick={() => onOpenChange(false)}
            >
              {SHARE_COPY.done}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Friends first, then a username search (design W4). */
function RecipientPicker({ onPick }: { onPick: (p: PersonDto) => void }) {
  const [friends, setFriends] = useState<PersonDto[] | null>(null);
  useEffect(() => {
    let live = true;
    recipientFriendsAction().then((r) => {
      if (live) setFriends(r.ok ? r.data.friends : []);
    });
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="space-y-4">
      {friends && friends.length > 0 ? (
        <section className="space-y-2">
          <h3 className="px-1 text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase">
            {SOCIAL_COPY.friends}
          </h3>
          <ul className="layered-card divide-y divide-edge overflow-hidden rounded-card">
            {friends.map((p) => (
              <li key={p.username}>
                <button
                  type="button"
                  onClick={() => onPick(p)}
                  className="flex min-h-14 w-full flex-col justify-center px-4 py-2 text-left outline-none hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <span className="truncate text-[15px] font-semibold">
                    {p.displayName ?? `@${p.username}`}
                  </span>
                  <span className="truncate text-[13px] leading-[18px] text-text-secondary">
                    @{p.username}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <PeopleSearch id="share-recipient-q" onPick={onPick} />
    </div>
  );
}
