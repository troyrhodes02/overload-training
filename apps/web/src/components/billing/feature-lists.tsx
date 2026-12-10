import { Check } from "lucide-react";
import {
  FREE_ALWAYS,
  FREE_ALWAYS_WEB_ONLY,
  PLAN_LIST_HEADINGS,
} from "@overload/shared/billing/features";
import { LayeredCard } from "@/components/layered/card";
import { cn } from "@/lib/utils";

/**
 * Plan & Billing's two list cards (Overload 2.0 A6 FL; design §9 and §12;
 * spec §7.2 and §8.3; RD-A6-2, RD-A6-15, RD-A6-17), as `p3e-dBilling-*` draws
 * them: "Pro adds" (accent checks) above "Free always includes" (quiet
 * checks, four rows on the web: the shared three and "No ads, ever").
 *
 * `proLines` are the server's `proHighlights({ client: "web" })`, the shared
 * `PRO_FEATURES` lines, with the import line only while plan import is on.
 * They describe the plans, not this account's: the plan card says which plan
 * the account has.
 *
 * `unknown` (the plan couldn't be read, RD-A6-7): the Pro card is headed "Pro
 * includes", which names no plan, as the preview draws it (RD-A6-84).
 *
 * Layout (RD-A6-17): stacked in the 360 px right column from 1024, two
 * across from 768 to 1023, one column below 768.
 */
export function FeatureLists({
  proLines,
  unknown = false,
}: {
  proLines: readonly string[];
  unknown?: boolean;
}) {
  return (
    <div
      data-testid="feature-lists"
      className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1"
    >
      <FeatureList
        heading={
          unknown ? PLAN_LIST_HEADINGS.proIncludes : PLAN_LIST_HEADINGS.proAdds
        }
        lines={proLines}
        accent
      />
      <FeatureList
        heading={PLAN_LIST_HEADINGS.freeAlways}
        lines={[...FREE_ALWAYS, ...FREE_ALWAYS_WEB_ONLY]}
      />
    </div>
  );
}

function FeatureList({
  heading,
  lines,
  accent = false,
}: {
  heading: string;
  lines: readonly string[];
  accent?: boolean;
}) {
  return (
    <LayeredCard className="pb-1.5">
      <h2 className="text-[13px] leading-[18px] font-medium text-text-secondary">
        {heading}
      </h2>
      <ul className="mt-1.5 divide-y divide-edge text-sm leading-5">
        {lines.map((line) => (
          <li key={line} className="flex items-start gap-2.5 py-2.5">
            <Check
              aria-hidden
              strokeWidth={2}
              className={cn(
                "mt-0.5 size-4 shrink-0",
                accent ? "text-accent-text" : "text-text-secondary",
              )}
            />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </LayeredCard>
  );
}
