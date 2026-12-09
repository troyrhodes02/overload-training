"use client";

import { Compass } from "lucide-react";
import { settingsRowTitle } from "@overload/shared/settings/rows";
import { IconTile, Row } from "@/components/layered/grouped-list";
import { useTour } from "@/components/tour/tour-provider";
import { tourAnchor } from "@/lib/tour/steps";

/**
 * Settings → Take a tour (Onboarding Tour design doc Screen 4; Overload 2.0
 * A4 design.md §9 S1, the Tour section become a row): replays the same
 * maintained tour from its first step. Always available, after a finished
 * or skipped tour or for an account older than the tour, and never re-arms
 * the automatic offer. It keeps the `settings-replay` anchor, so it is still
 * the last step's target. The chevron is the board's (`p3s-settings-*`).
 */
export function TakeTourRow() {
  const tour = useTour();
  return (
    <Row
      onClick={() => tour.start()}
      lead={<IconTile icon={Compass} />}
      title={settingsRowTitle("tour", "web")}
      data={tourAnchor("settings-replay")}
    />
  );
}
