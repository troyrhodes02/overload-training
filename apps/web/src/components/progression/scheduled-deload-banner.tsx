import { HelpButton } from "@/components/help/help-button";
import type { HelpPlace } from "@/components/help/help-sheet";

/**
 * The scheduled-deload week banner (design §2 "Two deloads, two voices"; spec §7).
 * A quiet, mesocycle-wide note that this week is planned recovery at 90% load —
 * deliberately distinct from a reactive per-exercise Deload tag, and it never
 * appears alongside reactive tags (they are suppressed this week, R37).
 *
 * Overload 2.0 A5 (design §12 CX3, `workout.deloadWeek`): its "?" opens
 * "Planned deload weeks" in a sheet, on the workout and on Today.
 */
export function ScheduledDeloadBanner({
  place = "workout",
}: {
  /** Where the banner sits: the workout's sheet closes with "Back to the set". */
  place?: HelpPlace;
} = {}) {
  return (
    <div className="flex items-center gap-2 rounded-md bg-muted py-0.5 pr-0.5 pl-3">
      <p className="min-w-0 flex-1 py-1.5 text-xs font-medium tracking-wide text-muted-foreground">
        Deload week · 90% load across the split
      </p>
      <HelpButton context="workout.deloadWeek" place={place} />
    </div>
  );
}
