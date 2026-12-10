"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  INVITATION_COPY,
  invitationVisible,
} from "@overload/shared/help/invitation";
import { INVITATION_TOUR } from "@overload/shared/tour/tours";
import { motion } from "@overload/shared/design/motion";
import { recordTourOutcomeAction } from "@/app/(app)/tour-actions";
import { LayeredCard } from "@/components/layered/card";
import { HELP_ICONS } from "@/components/help/help-icons";
import { useOptionalTour } from "@/components/tour/tour-context";
import { cn } from "@/lib/utils";

/**
 * INV1 "Overload 2.0 is here" (Overload 2.0 A5, spec §5.3, §6.1, §7.6;
 * design §14; `p3h-invite-*`): on Today, above the block card, for an
 * account the server found eligible. Drawn only while `invitationVisible`
 * holds: never over a workout in progress, a due or running tour, or a
 * pending What's New dialog. Showing it spends nothing and writes nothing.
 *
 * Take the tour starts "What moved in Overload 2.0"; that run's own outcome
 * spends the invitation. Not now and ✕ record "skipped" through the shipped
 * `recordTourOutcomeAction` (no new write path, RD-A5-12), close the card
 * (a height collapse, a fade with Reduce Motion, the `exit` preset) and
 * refresh. A failed write is silent: the card is gone for this visit and
 * returns next time (design §14). Every answer closes it for the rest of the
 * app session (RD-A5-135): the answer is also held by the tour provider, so a
 * Today rendered again before the server has it (Done's way back from the
 * tour) never draws the card a second time. Not now and ✕ hand keyboard
 * focus to Today's heading, never to the page body.
 */
export function InvitationCard({
  eligible,
  workoutInProgress,
  tourDue,
  whatsNewPending,
}: {
  eligible: boolean;
  workoutInProgress: boolean;
  /** The server's `getTourAutoStart`: the web always starts a due tour. */
  tourDue: boolean;
  whatsNewPending: boolean;
}) {
  const router = useRouter();
  const tours = useOptionalTour();
  const [answer, setAnswer] = useState<"none" | "closing" | "gone">("none");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const self = useRef<HTMLDivElement>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const visible = invitationVisible({
    eligible,
    workoutInProgress,
    tourDueOrActive: tourDue || (tours?.active ?? false),
    whatsNewPending,
  });
  // Answered earlier in this app session, on a Today drawn before this one;
  // a card closing on its own answer keeps its exit motion.
  const answeredEarlier = answer === "none" && tours?.invitationAnswered;
  if (!visible || answer === "gone" || answeredEarlier) return null;

  const decline = () => {
    if (answer !== "none") return;
    // The control is about to go: keyboard focus moves to Today's heading
    // rather than falling to the page body.
    if (self.current?.contains(document.activeElement)) {
      document
        .querySelector<HTMLElement>("[data-today-heading]")
        ?.focus({ preventScroll: true });
    }
    tours?.answerInvitation();
    setAnswer("closing");
    timer.current = setTimeout(() => setAnswer("gone"), motion.exit.durationMs);
    void recordTourOutcomeAction("skipped").then(
      (res) => {
        if (res.ok) router.refresh();
      },
      () => undefined, // transport failure: silent, it returns next time
    );
  };
  const takeTour = () => {
    if (answer !== "none") return;
    setAnswer("gone");
    tours?.answerInvitation();
    tours?.start(INVITATION_TOUR);
  };

  return (
    <div
      ref={self}
      data-invitation=""
      className={cn(
        "grid grid-rows-[1fr] transition-[grid-template-rows,opacity] duration-160 ease-exit motion-reduce:transition-opacity",
        answer === "closing" &&
          "pointer-events-none grid-rows-[0fr] opacity-0 motion-reduce:grid-rows-[1fr]",
      )}
    >
      <section
        aria-labelledby="overload2-invitation-title"
        // Clipped only while it collapses, so the card keeps its elevation.
        className={cn("min-h-0", answer === "closing" && "overflow-hidden")}
      >
        <LayeredCard className="flex gap-3">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-surface-raised text-text-secondary ring-1 ring-edge ring-inset"
          >
            <HELP_ICONS.whatsNew className="size-[18px]" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="overload2-invitation-title"
              className="text-[17px] leading-[22px] font-semibold"
            >
              {INVITATION_COPY.title}
            </h2>
            <p className="mt-1 text-[15px] leading-5 text-text-secondary">
              {INVITATION_COPY.caption}
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={takeTour}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent-soft px-3.5 text-[15px] font-semibold text-accent-text ring-1 ring-accent-edge ring-inset hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <HELP_ICONS.start
                  aria-hidden
                  className="size-4 fill-current"
                  strokeWidth={2}
                />
                {INVITATION_COPY.takeTour}
              </button>
              <button
                type="button"
                onClick={decline}
                className="inline-flex min-h-11 items-center rounded-full px-2 text-[15px] font-semibold text-text-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {INVITATION_COPY.notNow}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={decline}
            aria-label={INVITATION_COPY.dismiss}
            className="-mt-2.5 -mr-2.5 grid size-11 shrink-0 place-items-center rounded-full text-text-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <HELP_ICONS.close
              aria-hidden
              className="size-[18px]"
              strokeWidth={2}
            />
          </button>
        </LayeredCard>
      </section>
    </div>
  );
}
