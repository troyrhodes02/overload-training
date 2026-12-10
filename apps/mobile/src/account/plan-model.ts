import type { MeDto, MePlanDto } from "@overload/shared/contracts/account";
import { billingCopy } from "@overload/shared/billing/copy";
import { PLAN_LIST_HEADINGS } from "@overload/shared/billing/features";

/**
 * A3 Plan & access's rows (Pitch 21j design §6 A3; RD-15). The label, the
 * explanation, and the Pro lines are the server's words; this only chooses
 * the headings. Nothing here offers a purchase. "Free always includes" is the
 * shared list (`@overload/shared/billing/features`, Overload 2.0 A6 RD-A6-15).
 */

export const BILLING_FOOTNOTE =
  "Plans and billing are managed on the Overload website.";

/**
 * `unknown` (Overload 2.0 A6, RD-A6-12): the cached plan's latest refresh
 * failed or is paused. The plan then names nothing: the Pro list reads "Pro
 * includes" (neither "Pro adds" nor "Included in your plan", which would say
 * which plan the account is on), and there is no payment-problem banner. The
 * screen shows the plan-check line in place of the label and explanation.
 */
export function planSections(
  plan: MePlanDto,
  opts: { unknown?: boolean } = {},
): {
  proHeading: string;
  proLines: string[];
  problemBanner: string | null;
} {
  if (opts.unknown) {
    return {
      proHeading: PLAN_LIST_HEADINGS.proIncludes,
      proLines: plan.proIncludes,
      problemBanner: null,
    };
  }
  return {
    proHeading:
      plan.displayState === "free"
        ? PLAN_LIST_HEADINGS.proAdds
        : PLAN_LIST_HEADINGS.included,
    proLines: plan.proIncludes,
    problemBanner: plan.problem ? "We couldn't take your last payment." : null,
  };
}

/** A cached read whose latest fetch failed or is waiting for a connection. */
export function readUnconfirmed(read: {
  isError: boolean;
  isPaused: boolean;
}): boolean {
  return read.isError || read.isPaused;
}

/**
 * Settings' plan row value (Overload 2.0 A6, RD-A6-43): the shipped short
 * label from `me`, or no value at all when `me` has not loaded, and when its
 * latest refetch failed or is paused with a cached `me`, so a plan label is
 * never shown from a read that couldn't happen (RD-A6-7).
 */
export function planRowValue(me: {
  data: MeDto | undefined;
  isError: boolean;
  isPaused: boolean;
}): string | undefined {
  if (!me.data || readUnconfirmed(me)) return undefined;
  return billingCopy(me.data.entitlement.displayState, {
    trialDaysLeft: me.data.entitlement.trialDaysLeft,
    endsOn: null,
  }).shortLabel;
}
