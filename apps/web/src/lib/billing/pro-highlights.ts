import { proFeatures } from "@overload/shared/billing/features";
import { isPlanImportEnabled } from "@/lib/import/config";

/**
 * What Pro adds, in one short line per capability (OVE-112). The trial
 * notices, Plan & Billing's "Pro adds" and iPhone Plan & access (through
 * `GET /me/plan` `proIncludes`) list these.
 *
 * Overload 2.0 A6 (spec §7.2; RD-A6-2, RD-A6-49): the lines are the shared
 * `PRO_FEATURES`, in the approved boards' words (`p3e-dBilling-*`,
 * `p3e-access-*`). They are keyed by capability, so every Pro capability
 * names its line (a new capability is a type error until it does), and a list
 * never promises a feature that isn't gated, or omits one that is.
 *
 * Plan import is listed only while its kill switch is on in this deployment,
 * so Production never promises AI import while its provider is disabled
 * (RD-A5-69, RD-A6-16). Plan import is web-only (CLAUDE.md, mobile app
 * rules): the app's line says where it lives (Pitch 21j RD-15).
 */
export function proHighlights(
  opts: { planImportEnabled?: boolean; client?: "web" | "app" } = {},
): string[] {
  return proFeatures({
    client: opts.client ?? "web",
    planImport: opts.planImportEnabled ?? isPlanImportEnabled(),
  });
}
