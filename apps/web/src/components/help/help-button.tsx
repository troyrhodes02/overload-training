"use client";

import { useEffect, useState } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  HELP_CONTEXTS,
  type CallHelpInput,
  type HelpContextId,
} from "@overload/shared/help/contextual";
import { cn } from "@/lib/utils";
import { prefetchHelpCatalog } from "./help-catalog-loader";
import { HELP_ICONS } from "./help-icons";
import { HelpSheet, type HelpPlace } from "./help-sheet";

/**
 * The "?" (Overload 2.0 A5, design §12, §19, §21; spec §8.7, §10.2): a 24 px
 * `help` glyph with a 44 px target, labelled for its question ("Why this
 * call?", "What is RIR?"), that opens its context's help sheet in place.
 *
 * A call's "?" (`workout.call`, `exercise.call`) renders only with a call:
 * the caller passes the call the server already returned and gated, so a
 * Free account (whose call is withheld) and a lift with no call have no "?"
 * at all. Nothing here computes a call. A context not offered on the web
 * renders nothing. Once the page is idle it warms the catalogue chunk, so
 * the article opens without a wait (RD-A5-52).
 */
export function HelpButton({
  context,
  call = null,
  place,
  labelSuffix = null,
  className,
}: {
  context: HelpContextId;
  /** The call exactly as the screen shows it; required by a call's context. */
  call?: CallHelpInput | null;
  /** Inside a workout the sheet closes with "Back to the set". */
  place?: HelpPlace;
  /**
   * Names which of several alike "?" this is ("Why this call? Push, 6–8
   * reps"), so a screen reader's list of buttons tells them apart.
   */
  labelSuffix?: string | null;
  className?: string;
}) {
  const ctx = HELP_CONTEXTS[context];
  const shown = ctx.platforms.includes("web") && (!ctx.byCall || call !== null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!shown) return;
    return prefetchHelpCatalog();
  }, [shown]);

  if (!shown) return null;
  const where = place ?? (context.startsWith("workout.") ? "workout" : "page");
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label={labelSuffix ? `${ctx.label} ${labelSuffix}` : ctx.label}
          data-help-context={context}
          data-no-swipe
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-full text-text-secondary hover:bg-surface-raised hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            className,
          )}
        >
          <HELP_ICONS.help aria-hidden className="size-6" strokeWidth={1.75} />
        </button>
      </DialogPrimitive.Trigger>
      {/* Always rendered: Radix mounts the sheet only while open and keeps
          it through its exit animation (RD-A5-111). */}
      <HelpSheet context={context} call={call} place={where} />
    </DialogPrimitive.Root>
  );
}
