import "server-only";
import type { Capability } from "@/lib/billing/config";
import type { ResolvedEntitlement } from "@overload/shared/entitlements/types";

/**
 * Overload 2.0 A6 (spec §8.1; RD-A6-9, RD-A6-46): what the exercise page's
 * gate is given while the plan is unknown. No capabilities and nothing else:
 * no plan, display state, sources or trial days, so it can never be passed
 * to anything that reads a plan (`billingCopy`, `toEntitlementDto`), and it
 * claims no plan. `gateHistory` reads only `capabilities`, so it strips
 * exactly what it strips for an account without Pro; the caller then clears
 * `locked`, because nothing is known to be locked.
 *
 * Imported only by `lib/progression/history-queries.ts` (pinned by
 * `plan-check.test.ts`).
 */
const NONE: ReadonlySet<Capability> = new Set<Capability>();

export const WITHHOLD_ALL: Pick<ResolvedEntitlement, "capabilities"> =
  Object.freeze({ capabilities: NONE });
