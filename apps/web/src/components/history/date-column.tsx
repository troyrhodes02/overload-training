import { dateColumnParts } from "@overload/shared/progression/logged-exercise-list";
import { cn } from "@/lib/utils";

/**
 * A History row's date column (A4 design.md §6 H1): the weekday in `caption`
 * over the day number in `title2`, tabular; today's planned row in
 * `accentText`. Hidden from assistive technology: the row's sentence says it.
 */
export function DateColumn({
  dateIso,
  accent = false,
  blank = false,
}: {
  dateIso: string;
  accent?: boolean;
  /** A second row on the same day keeps the column's width, empty. */
  blank?: boolean;
}) {
  const { weekday, day } = dateColumnParts(dateIso);
  return (
    <span aria-hidden className="block w-10 text-center">
      {blank ? null : (
        <>
          <span className="block text-[13px] leading-[18px] text-text-secondary">
            {weekday}
          </span>
          <span
            className={cn(
              "block text-xl leading-[26px] font-semibold tabular-nums",
              accent && "text-accent-text",
            )}
          >
            {day}
          </span>
        </>
      )}
    </span>
  );
}
