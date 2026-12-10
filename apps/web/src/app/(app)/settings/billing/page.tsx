import { requireAccount } from "@/lib/data/account";
import { getBillingScreen, type BillingScreenDto } from "@/lib/billing/screen";
import { proHighlights } from "@/lib/billing/pro-highlights";
import { logViewFailure } from "@/lib/entitlements/plan-check";
import { refreshBillingFromStripe } from "@/lib/billing/sync";
import { PlanBilling } from "@/components/billing/plan-billing";
import { SETTINGS_TITLE } from "@/components/settings/settings-subpage";
import { isAppShellRequest } from "@/lib/platform/request";

export const metadata = { title: "Plan & Billing · Overload" };

/**
 * Plans, Billing & Promo Codes — the Plan & Billing leaf (design Screen 1).
 * Reads the resolved billing state server-side and hands it to the interactive
 * island. The `?status` return param only tints the panel (success/cancelled);
 * it is never authoritative for Pro access — the resolved entitlement is.
 */
export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const account = await requireAccount();
  // Converge the mirror on Stripe's current truth first, so a missed or late
  // webhook can't leave this screen asserting a stale state (e.g. "renews"
  // after a scheduled cancellation). Best-effort — never breaks the page.
  await refreshBillingFromStripe(account);
  const inAppShell = await isAppShellRequest();
  // Overload 2.0 A6 (spec §8.2; RD-A6-7, RD-A6-51): when the plan can't be
  // read, the page shows the plan-check line in the plan card, the lists and
  // Questions, and nothing else about the plan: no label, no purchase or
  // billing action, no price sentence.
  let screen: BillingScreenDto | null;
  try {
    screen = await getBillingScreen(account, { inAppShell });
  } catch (error) {
    logViewFailure("billing", "billing", error);
    screen = null;
  }
  // The shared Pro lines (A6, RD-A6-49), import only while it is on: a
  // server setting, so they are read here and handed to the island.
  const proLines = proHighlights({ client: "web" });
  const raw = (await searchParams).status;
  const status =
    raw === "success" ? "success" : raw === "cancelled" ? "cancelled" : null;

  // Overload 2.0 A4 S2 (`p3e-dBilling-*`): the plan card, with the plan
  // lists in a side column from 1024 (RD-A4-21; A6 RD-A6-17).
  return (
    <section
      data-wide-page
      className="mx-auto grid w-full max-w-[1040px] gap-5 pb-24 md:pb-0"
    >
      {/* A navigation destination of its own since OVE-119: no "‹ Settings". */}
      <h1 className={SETTINGS_TITLE}>Plan &amp; Billing</h1>
      {screen ? (
        <PlanBilling screen={screen} status={status} proLines={proLines} />
      ) : (
        <PlanBilling
          screen={null}
          inAppShell={inAppShell}
          proLines={proLines}
        />
      )}
    </section>
  );
}
