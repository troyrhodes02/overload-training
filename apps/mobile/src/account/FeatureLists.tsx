import {
  FREE_ALWAYS,
  PLAN_LIST_HEADINGS,
} from "@overload/shared/billing/features";
import { icons } from "@overload/shared/design/icons";
import { GroupedList, ListRow } from "../ui/GroupedList";

/**
 * Plan & access's two lists (Overload 2.0 A6 FL; design §9 and §13; spec
 * §7.2; RD-A6-2, RD-A6-15), as `p3e-access-*` draws them: the Pro lines
 * (accent checks) under `proHeading`, then "Free always includes" (quiet
 * checks, the shared three rows; "No ads, ever" is web-only).
 *
 * `proLines` are the server's words (`GET /me/plan` `proIncludes`, the shared
 * `PRO_FEATURES` app lines), shown as they arrive, so the lines can change
 * on the server with no app update. Nothing here offers a purchase.
 */
export function FeatureLists({
  proHeading,
  proLines,
}: {
  proHeading: string;
  proLines: readonly string[];
}) {
  return (
    <>
      {proLines.length > 0 ? (
        <GroupedList header={proHeading}>
          {proLines.map((line) => (
            <ListRow
              key={line}
              title={line}
              icon={icons.included.sf as never}
            />
          ))}
        </GroupedList>
      ) : null}
      <GroupedList header={PLAN_LIST_HEADINGS.freeAlways}>
        {FREE_ALWAYS.map((line) => (
          <ListRow
            key={line}
            title={line}
            icon={icons.included.sf as never}
            iconTone="muted"
          />
        ))}
      </GroupedList>
    </>
  );
}
