import Link from "next/link";
import { Image as ImageIcon } from "lucide-react";
import type { NewBestSetDto } from "@overload/shared/contracts/logging";
import {
  formatBestSet,
  NEW_BEST_COPY,
} from "@overload/shared/progression/logged-exercise-list";
import { formatMonthDay } from "@overload/shared/plan/calendar";
import { LayeredCard } from "@/components/layered/card";
import { NewBestTag } from "@/components/layered/new-best-tag";
import { Button } from "@/components/ui/button";

/**
 * The summary's New best set card (Overload 2.0 A4 design §10 entry 2,
 * `p3t-summary-*`; RD-A4-22): the record pair's tag, the lift, the set at
 * the Spotlight's figure size, the best it beat, and "Make a progress card",
 * which opens the composer on that set. The words "best" stay here, on the
 * lifter's own summary; the card the composer makes never says them
 * (Pitch 28). Free: the lifter's own logged sets, read by the workout record.
 */
export function NewBestSetCard({
  exerciseName,
  best,
  referenceIso,
  cardHref,
}: {
  exerciseName: string;
  best: NewBestSetDto;
  /** For the year on the previous best's date ("Dec 3" or "Dec 3, 2025"). */
  referenceIso: string;
  cardHref: string;
}) {
  const set = formatBestSet(best);
  return (
    <LayeredCard
      data-testid="new-best-set-card"
      className="grid justify-items-start gap-1 p-4"
    >
      <NewBestTag variant="card" />
      <p className="mt-1.5 text-[13px] leading-[18px] text-text-secondary">
        {exerciseName}
      </p>
      <p className="text-[44px] leading-[48px] font-semibold tracking-[-0.02em] tabular-nums">
        {set}
      </p>
      <p className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
        {NEW_BEST_COPY.previous(
          formatBestSet(best.previousBest),
          formatMonthDay(best.previousBest.dateIso, referenceIso),
        )}
      </p>
      <Button
        asChild
        variant="secondary"
        className="mt-2.5 h-11 w-full rounded-full"
      >
        <Link
          href={cardHref}
          aria-label={`${NEW_BEST_COPY.makeCard} of your new best ${exerciseName} set`}
        >
          <ImageIcon aria-hidden className="size-4" />
          {NEW_BEST_COPY.makeCard}
        </Link>
      </Button>
    </LayeredCard>
  );
}
