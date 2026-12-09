"use client";

import { useEffect, useRef } from "react";
import type { LucideIcon } from "lucide-react";
import type { IconConcept } from "@overload/shared/design/icons";
import { HELP_COPY } from "@overload/shared/help/copy";
import {
  LISTED_TOURS,
  tourCardLabel,
  tourDefinition,
  tourLengthWords,
  type TourDefinition,
  type TourId,
} from "@overload/shared/tour/tours";
import { Button } from "@/components/ui/button";
import { useOptionalTour } from "@/components/tour/tour-context";
import { tourStarter } from "@/lib/tour/steps";
import { cn } from "@/lib/utils";
import { HELP_ICONS } from "./help-icons";

/** Each tour's disc icon, by its concept in the shared icon map. */
const TOUR_ICONS: Partial<Record<IconConcept, LucideIcon>> = HELP_ICONS;

/** `?section=tours` (Settings → Take a tour, RD-A5-19). */
export function wantsToursSection(search: string): boolean {
  return new URLSearchParams(search).get("section") === "tours";
}

/**
 * TR1 Guided tours on Help home (Overload 2.0 A5, spec §10.1, §12; design
 * §6, §13; `p3h-help-*`, `p3w-dHelp-*`): the four listed tours as cards, a
 * horizontal snapping row on a phone and tablet, two columns in the desktop
 * reading pane. A card starts its tour; nothing marks a tour as done
 * (RD-A5-32). Opened with `?section=tours`, the visible section scrolls into
 * view and its label takes focus, once, unless a finished tour is bringing
 * focus back to its card (RD-A5-123).
 */
export function GuidedTours({
  layout,
  className,
}: {
  /** "row": the snapping row; "grid": the reading pane's two columns. */
  layout: "row" | "grid";
  className?: string;
}) {
  const label = useRef<HTMLHeadingElement>(null);
  const id = `help-tours-${layout}`;
  const returningFocus = useOptionalTour()?.returningFocus;

  useEffect(() => {
    const el = label.current;
    if (!el || !wantsToursSection(window.location.search)) return;
    // Both layouts are rendered; only the one on screen at this width moves.
    if (el.getClientRects().length === 0) return;
    // A finished tour is handing focus back to its card (RD-A5-123).
    if (returningFocus?.()) return;
    el.scrollIntoView({ block: "start" });
    el.focus({ preventScroll: true });
  }, [returningFocus]);

  return (
    <section
      aria-labelledby={id}
      data-help-tours={layout}
      className={cn("grid gap-2", className)}
    >
      <h2
        id={id}
        ref={label}
        tabIndex={-1}
        className="scroll-mt-4 px-1 text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase outline-none"
      >
        {HELP_COPY.guidedTours}
      </h2>
      <ul
        className={cn(
          "m-0 list-none p-0",
          layout === "row"
            ? "-mx-4 flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-4 px-4 pb-1 motion-reduce:snap-none"
            : "grid grid-cols-2 gap-2.5",
        )}
      >
        {LISTED_TOURS.map((tour) => (
          <li
            key={tour.id}
            className={cn(
              "grid",
              layout === "row" && "w-[172px] flex-none snap-start",
            )}
          >
            <TourCard tour={tour} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One tour card (design §6): the accent disc, the title, "60 sec · replay any time". */
export function TourCard({ tour }: { tour: TourDefinition }) {
  const tours = useOptionalTour();
  const Icon = TOUR_ICONS[tour.icon] ?? HELP_ICONS.tour;
  return (
    <button
      type="button"
      onClick={() => tours?.start(tour.id)}
      aria-label={tourCardLabel(tour)}
      {...tourStarter(tour.id)}
      className="layered-card flex min-h-32 flex-col items-start gap-3 rounded-card p-4 text-left hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span
        aria-hidden
        className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground"
      >
        <Icon
          className={cn("size-[17px]", tour.icon === "start" && "fill-current")}
          strokeWidth={2}
        />
      </span>
      <span className="grid gap-1">
        <span className="text-base leading-[21px] font-semibold">
          {tour.title}
        </span>
        <span className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
          {HELP_COPY.sec(tour.seconds)} · {HELP_COPY.replayAnyTime}
        </span>
      </span>
    </button>
  );
}

/**
 * An article's "Take the 45-second tour" (design §9, `p3h-article-*`): the
 * tour the article names, started in place. Signed in only, and never in a
 * help sheet (RD-A5-9). This is also how "What moved in Overload 2.0" starts
 * from its article before the invitation (A5 PR 6) exists.
 */
export function ArticleTourButton({ tourId }: { tourId: TourId }) {
  const tours = useOptionalTour();
  const tour = tourDefinition(tourId);
  return (
    <Button
      type="button"
      variant="secondary"
      className="max-sm:w-full"
      onClick={() => tours?.start(tourId)}
      {...tourStarter(tourId)}
    >
      <HELP_ICONS.tour aria-hidden />
      {HELP_COPY.takeTour(tourLengthWords(tour))}
    </Button>
  );
}
