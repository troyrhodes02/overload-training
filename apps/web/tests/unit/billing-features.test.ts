import {
  ALL_CAPABILITIES,
  PLAN_CAPABILITIES,
  type Capability,
} from "@overload/shared/billing/plans";
import {
  EVERYTHING_IN_FREE,
  FREE_ALWAYS,
  FREE_ALWAYS_WEB_ONLY,
  FREE_FEATURES,
  PLAN_LIST_HEADINGS,
  PRO_FEATURES,
  proFeatures,
  type FeatureLine,
} from "@overload/shared/billing/features";
import * as marketing from "@/lib/marketing/copy";

/**
 * Overload 2.0 A6 (spec §7.2, §15; RD-A6-2, RD-A6-15, RD-A6-16, RD-A6-49):
 * the Free and Pro lists live once, in the boards' words, and the consumers
 * rewired in PR 1 show exactly the words they showed before.
 */
describe("the Pro lines (p3e-dBilling-*, p3e-access-*)", () => {
  it("pins every line to the boards", () => {
    expect(PRO_FEATURES).toEqual({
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
      plan_import: {
        web: "Import a written plan",
        app: "Import a written plan, on the web",
        helpTerm: "import",
      },
    });
  });

  it("has a line for every capability, and nothing else", () => {
    expect(Object.keys(PRO_FEATURES).sort()).toEqual(
      [...ALL_CAPABILITIES].sort(),
    );
    for (const cap of ALL_CAPABILITIES) {
      const line = PRO_FEATURES[cap];
      expect(line.web.length).toBeGreaterThan(0);
      expect(line.app.length).toBeGreaterThan(0);
      // Each line names its Help term, so help parity can check it (PR 4).
      expect(line.web.toLowerCase()).toContain(line.helpTerm.toLowerCase());
    }
  });

  it("is a type error when a Pro capability has no line", () => {
    // @ts-expect-error -- plan_import has no line: Record<Capability, …> refuses it.
    const missing: Record<Capability, FeatureLine> = {
      progression_insights: PRO_FEATURES.progression_insights,
      e1rm_trends: PRO_FEATURES.e1rm_trends,
      exercise_history_intelligence: PRO_FEATURES.exercise_history_intelligence,
    };
    expect(Object.keys(missing)).toHaveLength(3);
  });

  it("proFeatures follows PLAN_CAPABILITIES.pro order, with import only when switched on", () => {
    const order = (caps: readonly Capability[], client: "web" | "app") =>
      caps.map((c) => PRO_FEATURES[c][client]);
    expect(proFeatures({ client: "web", planImport: true })).toEqual(
      order(PLAN_CAPABILITIES.pro, "web"),
    );
    expect(proFeatures({ client: "app", planImport: true })).toEqual(
      order(PLAN_CAPABILITIES.pro, "app"),
    );
    const off = PLAN_CAPABILITIES.pro.filter((c) => c !== "plan_import");
    expect(proFeatures({ client: "web", planImport: false })).toEqual(
      order(off, "web"),
    );
    expect(proFeatures({ client: "app", planImport: false })).toEqual(
      order(off, "app"),
    );
    expect(proFeatures({ client: "web", planImport: true }).at(-1)).toBe(
      "Import a written plan",
    );
    // Plan import is web-only: the iPhone says where it lives.
    expect(proFeatures({ client: "app", planImport: true }).at(-1)).toBe(
      "Import a written plan, on the web",
    );
    for (const client of ["web", "app"] as const) {
      expect(
        proFeatures({ client, planImport: false }).join(" ").toLowerCase(),
      ).not.toContain("import");
    }
  });
});

describe("the list headings (design §7, §9; RD-A6-12)", () => {
  it("pins the four headings; the unknown one names no plan state", () => {
    expect(PLAN_LIST_HEADINGS).toEqual({
      proAdds: "Pro adds",
      included: "Included in your plan",
      proIncludes: "Pro includes",
      freeAlways: "Free always includes",
    });
    // "Pro includes" stands while the plan is unknown: it must not say which
    // plan the account is on ("adds" implies Free, "your plan" implies Pro).
    expect(PLAN_LIST_HEADINGS.proIncludes).not.toMatch(/adds|your plan|free/i);
  });
});

describe("the Free lists", () => {
  it("Free always includes: three rows on iPhone, and the web adds No ads, ever (RD-A6-15)", () => {
    expect(FREE_ALWAYS).toEqual([
      "Logging every set",
      "Your full history",
      "Your data export",
    ]);
    expect(FREE_ALWAYS_WEB_ONLY).toEqual(["No ads, ever"]);
  });

  it("the long Free list is the shipped marketing eight", () => {
    expect(FREE_FEATURES).toEqual([
      "Plans, mesocycles, and sessions",
      "Guided logging, with RIR and bodyweight sets",
      "Full history, editable",
      "Goals and their progress",
      "Gyms, with machine weights per gym",
      "Cardio log",
      "Export and account deletion",
      "No ads, ever",
    ]);
  });
});

/**
 * PR 1 rewires the public pages to the shared lists with no visible change:
 * these are the strings `src/lib/marketing/copy.ts` held before the move
 * (copy.ts:223-239 at 5ef16ae), byte for byte.
 */
describe("/pricing and /welcome read the shared lists, words unchanged (PR 1)", () => {
  const SHIPPED_FREE = [
    "Plans, mesocycles, and sessions",
    "Guided logging, with RIR and bodyweight sets",
    "Full history, editable",
    "Goals and their progress",
    "Gyms, with machine weights per gym",
    "Cardio log",
    "Export and account deletion",
    "No ads, ever",
  ];
  const SHIPPED_PRO = [
    "Everything in Free",
    "Progress, hold, and deload calls, with the weight to try and the reason",
    "e1RM trend and stall detection",
    "Rep records and the call each past session led to",
  ];

  it("FREE_FEATURES is the shared list and the shipped strings", () => {
    expect(marketing.FREE_FEATURES).toBe(FREE_FEATURES);
    expect([...marketing.FREE_FEATURES]).toEqual(SHIPPED_FREE);
  });

  it("PRO_FEATURES is Everything in Free plus the shared web lines, without import, and the shipped strings", () => {
    expect([...marketing.PRO_FEATURES]).toEqual([
      EVERYTHING_IN_FREE,
      ...proFeatures({ client: "web", planImport: false }),
    ]);
    expect([...marketing.PRO_FEATURES]).toEqual(SHIPPED_PRO);
  });
});
