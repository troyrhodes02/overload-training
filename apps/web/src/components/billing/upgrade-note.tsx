"use client";

import * as React from "react";
import Link from "next/link";
import { Sparkles, X } from "lucide-react";
import {
  EXPLORE_PRO,
  PRO_NOTE,
  PRO_NOTE_DISMISS_KEY,
  type ProNoteSurface,
} from "@overload/shared/entitlements/copy";
import { Button } from "@/components/ui/button";
import { UPGRADE_HREF } from "@/lib/billing/config";
import { cn } from "@/lib/utils";

/**
 * The Pro note (Overload 2.0 A6 N1; design §4 and §5; spec §8.3; RD-A6-3,
 * RD-A6-4, RD-A6-5, RD-A6-18): the one quiet, dismissible note shown where a
 * Pro result was withheld beside Free content. One per surface, never a
 * banner, countdown, modal or toast, and never a blurred or faked preview of
 * the withheld value. The Free content around it stays fully usable.
 *
 * One form everywhere, as `p3e-entStates-*` draws it: tinted `accentSoft`
 * with an `accentEdge` ring, the sparkles mark (sparkles explain; a lock
 * withholds), the message with "Explore Pro", and a 44 px ×. No glow
 * (OD-15). The words are the shared `PRO_NOTE` for the surface, so the web
 * and the iPhone say the same thing.
 *
 * It renders only when the server marked a result as withheld (`locked`), so
 * a Pro, trial or comp account never sees it, and it is never shown while
 * the plan is unknown (the page shows the plan-check line instead).
 *
 * Dismissal is a cosmetic preference kept in localStorage per surface, under
 * the shipped keys (`PRO_NOTE_DISMISS_KEY`), so earlier dismissals carry
 * over. The server already withheld the Pro value; hiding the note is never
 * the enforcement.
 */
export function UpgradeNote({
  surface,
  className,
}: {
  surface: ProNoteSurface;
  /** Spacing from the content above, set by the surface. */
  className?: string;
}) {
  const storageKey = `overload.upgradeNote.dismissed.${PRO_NOTE_DISMISS_KEY[surface]}`;
  // Initial dismissed state is read from localStorage on the client (true on
  // the server, so the note is never rendered into the HTML and there is no
  // hydration flash of a note the lifter already dismissed). A local flag
  // handles the just-clicked case without a setState-in-effect.
  const persisted = React.useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return window.localStorage.getItem(storageKey) === "1";
      } catch {
        return false;
      }
    },
    () => true,
  );
  const [dismissedNow, setDismissedNow] = React.useState(false);

  if (persisted || dismissedNow) return null;

  return (
    <UpgradeNoteView
      surface={surface}
      className={className}
      onDismiss={() => {
        try {
          window.localStorage.setItem(storageKey, "1");
        } catch {
          // A private-mode failure just means the note returns next visit.
        }
        setDismissedNow(true);
      }}
    />
  );
}

/**
 * The note's markup, with no state: exported so it can be rendered and
 * asserted on its own (and drawn in the gallery). Only `UpgradeNote` (above)
 * decides whether it shows.
 */
export function UpgradeNoteView({
  surface,
  onDismiss,
  className,
}: {
  surface: ProNoteSurface;
  /** Absent only in the gallery, which draws the note with no state. */
  onDismiss?: () => void;
  className?: string;
}) {
  const { title, message } = PRO_NOTE[surface];
  return (
    <div
      role="note"
      aria-label={title ?? "Pro"}
      data-testid="upgrade-note"
      data-surface={surface}
      className={cn(
        "flex items-start gap-2.5 rounded-[14px] bg-accent-soft py-3 pr-1.5 pl-3.5 text-foreground ring-1 ring-accent-edge ring-inset",
        className,
      )}
    >
      <Sparkles
        aria-hidden
        strokeWidth={2}
        className="mt-px size-[18px] shrink-0 text-accent-text"
      />
      <div className="min-w-0 flex-1 text-sm leading-5">
        {title ? (
          <p className="text-[15px] leading-[21px] font-medium tracking-[-0.01em]">
            {title}
          </p>
        ) : null}
        <p>
          {message}{" "}
          <Link
            href={UPGRADE_HREF}
            className="rounded-sm font-semibold text-accent-text underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {EXPLORE_PRO}
          </Link>
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="-my-3 size-11 shrink-0 text-text-secondary [&_svg]:size-[18px]"
        aria-label="Dismiss the Pro note"
        onClick={onDismiss}
      >
        <X aria-hidden />
      </Button>
    </div>
  );
}
