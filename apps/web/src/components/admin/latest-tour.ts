import type { AdminAccountRowDto } from "@/lib/admin/types";

/**
 * The admin's tour column (Overload 2.0 A5 spec §5.4, §12.2, RD-A5-50):
 * `TourProgress` keeps one outcome per account, which since the five tours
 * means the latest finished or skipped outcome of any tour. Metadata only:
 * no tour id, no training content. The values are unchanged.
 */
export const LATEST_TOUR_LABEL = "Latest tour";
export const LATEST_TOUR_DESCRIPTION =
  "The latest finished or skipped tour, of any tour";

export const LATEST_TOUR_VALUE: Record<AdminAccountRowDto["tour"], string> = {
  finished: "Finished",
  skipped: "Skipped",
  not_yet: "Not yet",
};
