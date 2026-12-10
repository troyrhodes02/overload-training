import "server-only";
import type { Account } from "@/lib/data/account";
import {
  resolveRequestEntitlement,
  type RequestEntitlement,
} from "@/lib/entitlements/resolve";

/**
 * Overload 2.0 A6 — the web's view-layer plan check (spec §6 and §8.1;
 * RD-A6-7, RD-A6-9, RD-A6-38, RD-A6-51).
 *
 * A page asks for the account's plan once, here. When the entitlement cannot
 * be resolved (`resolveEntitlement` threw), the answer is `unknown`: a third
 * state that is never a plan. The page then takes a path that computes no Pro
 * value for display, or the shipped gate with no capabilities
 * (`WITHHOLD_ALL`), and shows one neutral plan-check line instead of the
 * generic error page. Server enforcement does not change: every gated reader
 * still resolves the entitlement itself and still throws if that fails.
 */

/** A fixed route segment for the log line; never a URL, id or account value. */
export type PlanCheckRoute =
  | "today"
  | "workout"
  | "summary"
  | "history-exercises"
  | "exercise"
  | "exercise-list-pane"
  | "plan"
  | "plan-import"
  | "billing";

export type PlanCheck =
  | { status: "resolved"; entitlement: RequestEntitlement }
  | { status: "unknown" };

/** The three kinds of view-layer catch A6 adds (RD-A6-51). */
export type ViewFailureKind = "plan_check" | "calls" | "billing";

/** The view layer's plan check. Never maps a failure to a plan. */
export async function checkPlan(
  account: Account,
  opts: { route: PlanCheckRoute; now?: Date },
): Promise<PlanCheck> {
  try {
    return {
      status: "resolved",
      entitlement: await resolveRequestEntitlement(account, opts.now),
    };
  } catch (error) {
    logViewFailure("plan_check", opts.route, error);
    return { status: "unknown" };
  }
}

/** An error's class name, reduced to identifier characters (never a message). */
function errorName(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  return /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(name) ? name : "Error";
}

/**
 * One log line for every view-layer catch A6 adds:
 * `[a6] <kind> <route> <error name>`. Never the account, an id, a URL, an
 * email or the error's message (CLAUDE.md personal data; RD-A6-38).
 */
export function logViewFailure(
  kind: ViewFailureKind,
  route: PlanCheckRoute,
  error: unknown,
): void {
  console.error(`[a6] ${kind} ${route} ${errorName(error)}`);
}
