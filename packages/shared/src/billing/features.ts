/**
 * The Free and Pro feature lists, once (Overload 2.0 A6, spec §7.2; RD-A6-2,
 * RD-A6-15, RD-A6-16, RD-A6-49), in the words of the approved boards
 * (`p3e-dBilling-*`, `p3e-access-*`). Both clients and the public pages read
 * them.
 *
 * Display only: what a plan grants is `PLAN_CAPABILITIES`, and access is
 * enforced on the server from capabilities, never from these words.
 */
import { PLAN_CAPABILITIES, type Capability } from "./plans";

/** One Pro line: the web's words, the iPhone's words, and the Help term. */
export type FeatureLine = {
  readonly web: string;
  readonly app: string;
  /** The key term the Help articles must use for this line (help parity). */
  readonly helpTerm: string;
};

/**
 * Pro, keyed by capability: a new Pro capability is a type error until it
 * has a line, so no list promises a feature that is not gated, or omits one
 * that is.
 */
export const PRO_FEATURES: Record<Capability, FeatureLine> = {
  progression_insights: {
    web: "Progress, hold, and deload calls, with the weight to try and the reason",
    app: "Progress, hold, and deload calls, with the weight to try and the reason",
    helpTerm: "deload",
  },
  e1rm_trends: {
    web: "e1RM trend and stall detection",
    app: "e1RM trend and stall detection",
    helpTerm: "e1RM",
  },
  exercise_history_intelligence: {
    web: "Rep records and the call each past session led to",
    app: "Rep records and the call each past session led to",
    helpTerm: "rep record",
  },
  // Listed only while importing is switched on (RD-A5-69, RD-A6-16). It is
  // web-only, so the iPhone says where it lives.
  plan_import: {
    web: "Import a written plan",
    app: "Import a written plan, on the web",
    helpTerm: "import",
  },
};

/**
 * The Pro lines in `PLAN_CAPABILITIES.pro` order, in one client's words. The
 * import line is included only when `planImport` is true; the public pages
 * never pass true.
 */
export function proFeatures(opts: {
  client: "web" | "app";
  planImport: boolean;
}): string[] {
  return PLAN_CAPABILITIES.pro
    .filter((cap) => cap !== "plan_import" || opts.planImport)
    .map((cap) => PRO_FEATURES[cap][opts.client]);
}

/**
 * "Free always includes" (RD-A6-15): three rows on iPhone (`p3e-access-*`),
 * and the web adds `FREE_ALWAYS_WEB_ONLY` (`p3e-dBilling-*`).
 */
export const FREE_ALWAYS = [
  "Logging every set",
  "Your full history",
  "Your data export",
] as const;

export const FREE_ALWAYS_WEB_ONLY = ["No ads, ever"] as const;

/**
 * The headings over the two lists (design §7, §9; `p3e-access-*`). "Pro
 * adds" on Free, "Included in your plan" on every Pro state, and "Pro
 * includes" while the plan is unknown (RD-A6-12), because that heading says
 * nothing about which plan the account is on.
 */
export const PLAN_LIST_HEADINGS = {
  proAdds: "Pro adds",
  included: "Included in your plan",
  proIncludes: "Pro includes",
  freeAlways: "Free always includes",
} as const;

/** The long Free list for /pricing and /welcome (the shipped marketing words). */
export const FREE_FEATURES = [
  "Plans, mesocycles, and sessions",
  "Guided logging, with RIR and bodyweight sets",
  "Full history, editable",
  "Goals and their progress",
  "Gyms, with machine weights per gym",
  "Cardio log",
  "Export and account deletion",
  "No ads, ever",
] as const;

/** The public Pro list's first line. */
export const EVERYTHING_IN_FREE = "Everything in Free";
