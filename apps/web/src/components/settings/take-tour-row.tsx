import { Compass } from "lucide-react";
import { settingsRowTitle } from "@overload/shared/settings/rows";
import { IconTile, Row } from "@/components/layered/grouped-list";

/**
 * Settings → Take a tour (Onboarding Tour design doc Screen 4; Overload 2.0
 * A4 design.md §9 S1, the chevron row of `p3s-settings-*`): opens Help &
 * guides at Guided tours, where any tour replays (A5 spec §10.1, RD-A5-19,
 * RD-A5-75). Always available, after a finished or skipped tour or for an
 * account older than the tours, and never re-arms the automatic offer.
 */
export const TAKE_TOUR_HREF = "/you/help?section=tours";

export function TakeTourRow() {
  return (
    <Row
      href={TAKE_TOUR_HREF}
      lead={<IconTile icon={Compass} />}
      title={settingsRowTitle("tour", "web")}
    />
  );
}
