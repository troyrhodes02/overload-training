"use client";

import * as React from "react";
import { startTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  CreditCard,
  ExternalLink,
  Info,
  Loader2,
  TriangleAlert,
} from "lucide-react";
import { LayeredCard, Panel } from "@/components/layered/card";
import { SectionLabel } from "@/components/layered/section-label";
import { Button } from "@/components/ui/button";
import { CopyCode } from "@/components/marketing/copy-code";
import { BillingQuestions } from "@/components/settings/billing-questions";
import { PlanCheckFailed } from "@/components/billing/plan-check-failed";
import {
  checkoutOutcomeAction,
  createCheckoutSessionAction,
  createPortalSessionAction,
} from "@/app/(app)/settings/billing/actions";
import { sendVerificationEmailAction } from "@/app/(app)/settings/actions";
import type { BillingScreenDto } from "@/lib/billing/screen";
import { FREE_PRO_PERIOD_NOTE } from "@overload/shared/billing/copy";
import {
  isConfirmingCheckout,
  subscriptionConfirmed,
} from "@/lib/billing/pending";
import {
  CHECKOUT_CANCELLED_MESSAGE,
  checkoutReturn,
  notePendingCheckout,
  takePendingCheckout,
} from "@/lib/billing/checkout-return";

/** This tab's sessionStorage, or null where it can't be used. */
function tabStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Plans, Billing & Promo Codes — the Plan & Billing screen (design Screen 1/2/5).
 * One interactive island: the resolved state, subscribe (hosted Checkout) or
 * manage (Customer Portal), the verify-before-checkout step, and the return
 * states. The success return shows a calm "finishing up" line and never asserts
 * Pro from the query param — the server's resolved state is the only truth.
 */

const FREE = [
  "Build splits, mesocycles & sessions",
  "Log workouts, RIR, bodyweight & cardio",
  "Full logged history & corrections",
  "Goals & their progress",
  "Export all your data",
];
const PRO = [
  "Everything in Free",
  "Progress / hold / deload calls + why",
  "e1RM trends & stall detection",
  "RIR used in recommendations",
  "Exercise history & PR intelligence",
];

type Busy = "checkout" | "manage" | "verify" | null;
type Pick = "month" | "year";

/**
 * The plain-words disclosure shown before leaving for Stripe (OVE-112). A
 * trial account is told plainly that subscribing now starts paid billing
 * today rather than at the end of the trial. Exported for tests.
 */
export function checkoutDisclosure(
  pick: Pick,
  prices: { monthly: string; annual: string },
  trial: boolean,
): { summary: string; detail: string; leave: string } {
  const price = pick === "year" ? prices.annual : prices.monthly;
  const per = pick === "year" ? "year" : "month";
  return {
    summary: `Pro ${pick === "year" ? "Annual" : "Monthly"} — ${price}/${per}.`,
    detail: trial
      ? `Subscribing now starts paid billing today: ${price} is charged when you complete checkout, then every ${per}. The rest of your free trial isn't added on.`
      : `${price} is charged when you complete checkout, then every ${per}. Cancel anytime.`,
    leave: trial
      ? "Checkout is on Stripe. Leaving it without paying changes nothing, and your trial continues."
      : "Checkout is on Stripe. Leaving it without paying changes nothing.",
  };
}

/**
 * The Plan & Billing screen. `screen: null` is Overload 2.0 A6's unknown
 * mode (spec §8.2 and §8.3; RD-A6-7, RD-A6-17): the plan couldn't be read.
 */
export function PlanBilling(
  props:
    | { screen: BillingScreenDto; status: "success" | "cancelled" | null }
    | {
        screen: null;
        prices: BillingScreenDto["prices"];
        inAppShell: boolean;
      },
) {
  if (props.screen === null) {
    return (
      <PlanBillingUnknown prices={props.prices} inAppShell={props.inAppShell} />
    );
  }
  return <PlanBillingResolved screen={props.screen} status={props.status} />;
}

/**
 * A6 unknown mode: the plan card holds the plan-check line instead of the
 * label and explanation. No checkout, Manage billing, verify or trial action;
 * neither list card is "Current", and the annual-price sentence is left out.
 * The lists and Questions stay, because they describe the plans, not this
 * account's.
 */
function PlanBillingUnknown({
  prices,
  inAppShell,
}: {
  prices: BillingScreenDto["prices"];
  inAppShell: boolean;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
      <section className="grid min-w-0 gap-3">
        <LayeredCard className="p-5">
          <div className="mb-1.5">
            <SectionLabel>Your plan</SectionLabel>
          </div>
          <PlanCheckFailed compact />
        </LayeredCard>
        {inAppShell ? null : <BillingQuestions />}
      </section>

      <section className="grid min-w-0 gap-3">
        <SectionLabel>Compare plans</SectionLabel>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1">
          <PlanCard name="Free" price="$0" features={FREE} current={false} />
          <PlanCard
            name="Pro"
            price={`${prices.monthly}/mo`}
            features={PRO}
            current={false}
          />
        </div>
      </section>
    </div>
  );
}

function PlanBillingResolved({
  screen,
  status,
}: {
  screen: BillingScreenDto;
  status: "success" | "cancelled" | null;
}) {
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifySent, setVerifySent] = useState(false);
  const [pick, setPick] = useState<Pick | null>(null);
  const router = useRouter();

  // The "finishing up" indicator shows only while a checkout-success return is
  // still waiting for the webhook to record the subscription; it clears the
  // moment the resolved state reflects it (and never shows on an ordinary load).
  const confirming = isConfirmingCheckout(status, screen.displayState);

  // While genuinely pending, re-read the server state a few times so the
  // indicator clears on its own when the webhook lands — bounded, so a delayed
  // payment doesn't poll forever (it just stays on the message until reload).
  React.useEffect(() => {
    if (!confirming) return;
    let tries = 0;
    const id = setInterval(() => {
      tries += 1;
      router.refresh();
      if (tries >= 8) clearInterval(id);
    }, 3000);
    return () => clearInterval(id);
  }, [confirming, router]);

  // Coming back from Stripe without its redirect (OVE-112): the browser's
  // back button restores this page from the back/forward cache exactly as it
  // was left ("Starting checkout…", buttons disabled), and a reload loses
  // track of the session. Either way, reset the controls and settle the
  // return once: Stripe took the payment → the existing "finishing up" state;
  // otherwise a quiet toast that nothing changed. Stripe's own cancel redirect
  // (?status=cancelled) gets the same toast.
  const settling = React.useRef(false);
  const settleReturn = React.useCallback(async () => {
    if (settling.current) return;
    const sessionId = takePendingCheckout(tabStorage());
    if (!sessionId) return;
    settling.current = true;
    try {
      const result = await checkoutOutcomeAction(sessionId).catch(() => null);
      const next = checkoutReturn(result?.ok ? result.data.outcome : null);
      if (next.kind === "confirming") {
        router.replace("/settings/billing?status=success", { scroll: false });
      } else {
        toast(next.message);
      }
    } finally {
      settling.current = false;
    }
  }, [router]);

  const handledStatus = React.useRef(false);
  React.useEffect(() => {
    if (handledStatus.current) return;
    handledStatus.current = true;
    if (status === "success") {
      takePendingCheckout(tabStorage()); // Stripe's redirect settled it.
      return;
    }
    if (status === "cancelled") {
      takePendingCheckout(tabStorage());
      toast(CHECKOUT_CANCELLED_MESSAGE);
      // Drop ?status so a reload doesn't repeat the toast.
      router.replace("/settings/billing", { scroll: false });
      return;
    }
    void settleReturn();
  }, [status, router, settleReturn]);

  React.useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (!event.persisted) return; // a fresh load runs the mount effect
      // Restored from the back/forward cache (from Checkout or the billing
      // portal): unstick the controls and re-read the plan from the server.
      setBusy(null);
      router.refresh();
      void settleReturn();
    }
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [router, settleReturn]);

  async function go(
    key: Busy,
    run: () => Promise<
      | { ok: true; data: { url: string; sessionId?: string } }
      | { ok: false; error: { message: string } }
    >,
  ) {
    setBusy(key);
    setError(null);
    const result = await run();
    if (result.ok) {
      if (result.data.sessionId) {
        notePendingCheckout(tabStorage(), result.data.sessionId);
      }
      window.location.href = result.data.url;
    } else {
      setError(result.error.message);
      setBusy(null);
    }
  }

  const showSubscribe = screen.canSubscribe && !confirming;
  // Billing disabled on this deployment (kill switch) and the lifter is on a
  // plan that could otherwise subscribe: show a plain note instead of buttons.
  const showUnavailable =
    !screen.billingEnabled &&
    !screen.inAppShell &&
    !confirming &&
    (screen.displayState === "free" || screen.displayState === "trial");
  const trial = screen.displayState === "trial";
  // The free-Pro period (OVE-266) changes no real subscription: a paying
  // lifter is told so plainly, never that it was paused or canceled.
  const subscriptionDuringPeriod =
    screen.freeProPeriod && subscriptionConfirmed(screen.displayState);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
      <section className="grid min-w-0 gap-3">
        {/* The label sits inside the card, as on `p3e-dBilling-*`. */}
        <LayeredCard className="p-5">
          <div className="mb-1.5">
            <SectionLabel>Your plan</SectionLabel>
          </div>
          <div className="flex items-center gap-2">
            {screen.problem ? (
              <TriangleAlert
                className="size-5 shrink-0 text-text-secondary"
                aria-hidden
              />
            ) : null}
            <span className="text-[22px] leading-7 font-semibold tracking-[-0.02em]">
              {screen.label}
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-5 text-text-secondary">
            {screen.explanation}
          </p>

          {subscriptionDuringPeriod ? (
            <p className="mt-3 text-sm text-text-secondary">
              {FREE_PRO_PERIOD_NOTE}{" "}
              {screen.displayState === "canceling"
                ? "Your subscription hasn’t changed and still ends as scheduled; after that you keep Pro while it’s included for everyone."
                : "Your subscription hasn’t changed. Use Manage billing to change or cancel it."}
            </p>
          ) : null}

          {confirming ? (
            <Panel
              role="status"
              aria-live="polite"
              className="mt-3 flex items-center gap-2 text-sm text-text-secondary"
            >
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Finishing up — confirming your subscription. We&apos;ll update
              your plan as soon as payment is confirmed.
            </Panel>
          ) : null}
          {error ? (
            <Panel className="mt-3 flex items-start gap-2 text-sm">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-text-secondary" />
              <span>{error}</span>
            </Panel>
          ) : null}

          {showUnavailable ? (
            <p className="mt-3 text-sm text-text-secondary">
              Pro subscriptions aren&apos;t available yet. Everything you log
              stays free, and we&apos;ll let you know when Pro opens.
            </p>
          ) : null}

          {showSubscribe && screen.promoReminder ? (
            <div className="mt-3 flex flex-col gap-2 rounded-panel bg-accent-soft p-3 text-sm ring-1 ring-accent-edge sm:flex-row sm:items-center sm:justify-between">
              <p>
                Have the {screen.promoReminder} code? Enter{" "}
                <span className="font-mono">{screen.promoReminder}</span> at
                checkout. Stripe shows whether it applies.
              </p>
              <CopyCode code={screen.promoReminder} size="xs" />
            </div>
          ) : null}

          {showSubscribe && screen.emailVerified ? (
            <div
              id="subscribe"
              className="mt-4 space-y-2 border-t border-edge pt-4"
            >
              <p className="text-sm font-medium">Subscribe to Pro</p>
              {pick === null ? (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    className="h-11 flex-1 tabular-nums"
                    onClick={() => setPick("month")}
                  >
                    Monthly — {screen.prices.monthly}/mo
                  </Button>
                  <Button
                    variant="outline"
                    className="h-11 flex-1 tabular-nums"
                    onClick={() => setPick("year")}
                  >
                    Annual — {screen.prices.annual}/yr
                  </Button>
                </div>
              ) : (
                <CheckoutConfirm
                  disclosure={checkoutDisclosure(pick, screen.prices, trial)}
                  busy={busy === "checkout"}
                  disabled={busy !== null}
                  onBack={() => {
                    setPick(null);
                    setError(null);
                  }}
                  onContinue={() =>
                    go("checkout", () => createCheckoutSessionAction(pick))
                  }
                />
              )}
            </div>
          ) : null}

          {screen.canManage ? (
            <div className="mt-4">
              <Button
                variant="outline"
                className="h-11"
                disabled={busy !== null}
                onClick={() => go("manage", () => createPortalSessionAction())}
              >
                {busy === "manage" ? (
                  <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                ) : (
                  <CreditCard className="size-4" />
                )}
                Manage billing
                <ExternalLink className="size-3.5 text-text-secondary" />
              </Button>
            </div>
          ) : null}

          {screen.inAppShell ? (
            <p className="mt-3 text-sm text-text-secondary">
              Your plan is shown here. Plan changes aren&apos;t available in the
              app.
            </p>
          ) : null}

          {screen.displayState === "comp" ? (
            <p className="mt-3 text-[13px] leading-[18px] text-text-secondary">
              Complimentary access is managed by Overload — there&apos;s nothing
              to pay or cancel.
            </p>
          ) : null}
        </LayeredCard>

        {/* The verify-email step, as its own note under the card (A4 S2). */}
        {showSubscribe && !screen.emailVerified ? (
          <LayeredCard className="flex gap-3">
            <Info
              aria-hidden
              strokeWidth={1.75}
              className="mt-0.5 size-5 shrink-0 text-text-secondary"
            />
            <div className="min-w-0">
              <p className="text-sm font-medium">
                Verify your email to subscribe
              </p>
              <p className="mt-1 text-sm text-text-secondary">
                Verifying protects your subscription and receipts. It isn&apos;t
                needed to use Free.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-11 sm:h-9"
                  disabled={busy !== null}
                  onClick={() => {
                    setBusy("verify");
                    setVerifySent(false);
                    setError(null);
                    startTransition(async () => {
                      const r = await sendVerificationEmailAction();
                      if (r.ok) setVerifySent(true);
                      else setError(r.error.message);
                      setBusy(null);
                    });
                  }}
                >
                  {busy === "verify"
                    ? "Sending…"
                    : "Send the verification email"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-11 sm:h-9"
                  onClick={() => window.location.reload()}
                >
                  Already verified? Refresh
                </Button>
              </div>
              {verifySent ? (
                <p className="mt-2 text-sm text-text-secondary">
                  Check your inbox for the link, then choose Refresh.
                </p>
              ) : null}
            </div>
          </LayeredCard>
        ) : null}
        {/* Overload 2.0 A5 CX4 (`p3e-dBilling-*`; RD-A5-27): under the plan
            card in every billing state. Not inside an app shell, which shows
            no purchase words (RD-A5-43, OVE-112). */}
        {screen.inAppShell ? null : <BillingQuestions />}
      </section>

      <section className="grid min-w-0 gap-3">
        <SectionLabel>Compare plans</SectionLabel>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-1">
          <PlanCard
            name="Free"
            price="$0"
            features={FREE}
            current={screen.displayState === "free"}
          />
          <PlanCard
            name="Pro"
            price={`${screen.prices.monthly}/mo`}
            features={PRO}
            current={screen.displayState !== "free"}
          />
        </div>
        {screen.displayState === "included" ? null : (
          <p className="px-1 text-[13px] leading-[18px] text-text-secondary">
            Annual is {screen.prices.annual}/yr (about two months free). Billed
            through Stripe. Renews automatically. Cancel anytime in Manage
            billing.
          </p>
        )}
      </section>
    </div>
  );
}

function CheckoutConfirm({
  disclosure,
  busy,
  disabled,
  onBack,
  onContinue,
}: {
  disclosure: { summary: string; detail: string; leave: string };
  busy: boolean;
  disabled: boolean;
  onBack: () => void;
  onContinue: () => void;
}) {
  return (
    <Panel className="space-y-3">
      <p className="text-sm">
        <span className="font-medium tabular-nums">{disclosure.summary}</span>{" "}
        {disclosure.detail}
      </p>
      <p className="text-[13px] leading-[18px] text-text-secondary">
        {disclosure.leave}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Button
          className="h-11 sm:h-9"
          disabled={disabled}
          onClick={onContinue}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
          ) : null}
          {busy ? "Starting checkout…" : "Continue to checkout"}
        </Button>
        <Button
          variant="ghost"
          className="h-11 sm:h-9"
          disabled={disabled}
          onClick={onBack}
        >
          Back
        </Button>
      </div>
    </Panel>
  );
}

function PlanCard({
  name,
  price,
  features,
  current,
}: {
  name: string;
  price: string;
  features: string[];
  current: boolean;
}) {
  return (
    <LayeredCard
      className={current ? "ring-1 ring-accent-edge ring-inset" : undefined}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[17px] leading-6 font-semibold">{name}</h3>
        {current ? (
          <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent-text ring-1 ring-accent-edge">
            Current
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-[22px] leading-7 font-semibold tracking-[-0.02em] tabular-nums">
        {price}
      </p>
      <ul className="mt-2 divide-y divide-edge text-sm">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2 py-2.5">
            <Check
              aria-hidden
              strokeWidth={2}
              className="mt-0.5 size-4 shrink-0 text-accent-text"
            />
            <span>{f}</span>
          </li>
        ))}
      </ul>
    </LayeredCard>
  );
}
