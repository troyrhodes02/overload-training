import fs from "node:fs";
import path from "node:path";

/**
 * Overload 2.0 A6 (spec §8.1, §13 and §15; RD-A6-7, RD-A6-9, RD-A6-38,
 * RD-A6-44 to RD-A6-46, RD-A6-51): the web's view-layer plan check.
 *
 * - `checkPlan` answers resolved, or unknown when resolution throws. Unknown
 *   is never a plan.
 * - `logViewFailure` writes the kind, a fixed route and the error's name,
 *   never its message, an id or an email.
 * - `WITHHOLD_ALL` carries an empty capability set and nothing else.
 * - Guards: who may import `WITHHOLD_ALL`; no "free" literal in the A6 view
 *   layer; the view-layer catches are exactly the three kinds; the mobile
 *   API never sets an A6 option, so its responses are unchanged.
 */

const mockResolve = jest.fn();
jest.mock("@/lib/entitlements/resolve", () => ({
  resolveRequestEntitlement: (...args: unknown[]) => mockResolve(...args),
}));

import { checkPlan, logViewFailure } from "@/lib/entitlements/plan-check";
import { WITHHOLD_ALL } from "@/lib/entitlements/unknown";
import type { Account } from "@/lib/data/account";

const account = { userId: "u-1", timeZone: "UTC" } as unknown as Account;

function failure(): Error {
  const e = new Error("could not reach the database for ada@example.com u-1");
  e.name = "PlanReadError";
  return e;
}

let errorSpy: jest.SpyInstance;
beforeEach(() => {
  mockResolve.mockReset();
  errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => errorSpy.mockRestore());

describe("checkPlan", () => {
  it("answers resolved with the request's entitlement", async () => {
    const entitlement = { account, resolved: { capabilities: new Set() } };
    mockResolve.mockResolvedValue(entitlement);
    const now = new Date("2026-12-09T12:00:00Z");
    await expect(checkPlan(account, { route: "today", now })).resolves.toEqual({
      status: "resolved",
      entitlement,
    });
    expect(mockResolve).toHaveBeenCalledWith(account, now);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("answers unknown, never a plan, when resolution throws", async () => {
    mockResolve.mockRejectedValue(failure());
    const result = await checkPlan(account, { route: "workout" });
    expect(result).toEqual({ status: "unknown" });
    expect(Object.keys(result)).toEqual(["status"]);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(
      "[a6] plan_check workout PlanReadError",
    );
  });
});

describe("logViewFailure", () => {
  it("writes only the kind, the route and the error's name", () => {
    logViewFailure("calls", "summary", failure());
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy.mock.calls[0]).toEqual([
      "[a6] calls summary PlanReadError",
    ]);
    const written = JSON.stringify(errorSpy.mock.calls);
    expect(written).not.toMatch(/ada@example\.com|u-1|database/);
  });

  it("never writes a name that could carry personal data", () => {
    const e = new Error("x");
    e.name = "ada@example.com";
    logViewFailure("billing", "billing", e);
    logViewFailure("plan_check", "plan", "a string with ada@example.com");
    logViewFailure("plan_check", "plan", null);
    expect(errorSpy.mock.calls).toEqual([
      ["[a6] billing billing Error"],
      ["[a6] plan_check plan Error"],
      ["[a6] plan_check plan Error"],
    ]);
  });
});

describe("WITHHOLD_ALL", () => {
  it("is an empty capability set and nothing else", () => {
    expect(Object.keys(WITHHOLD_ALL)).toEqual(["capabilities"]);
    expect(WITHHOLD_ALL.capabilities.size).toBe(0);
    for (const cap of [
      "progression_insights",
      "e1rm_trends",
      "exercise_history_intelligence",
      "plan_import",
    ] as const) {
      expect(WITHHOLD_ALL.capabilities.has(cap)).toBe(false);
    }
    expect(Object.isFrozen(WITHHOLD_ALL)).toBe(true);
    // No plan, display state, sources or trial days: it claims no plan.
    expect(WITHHOLD_ALL).not.toHaveProperty("plan");
    expect(WITHHOLD_ALL).not.toHaveProperty("displayState");
  });
});

// ---------------------------------------------------------------------------
// Guards
// ---------------------------------------------------------------------------

const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(ROOT, "src");

function walk(dir: string, acc: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx)$/.test(e.name)) acc.push(full);
  }
  return acc;
}
const rel = (f: string) => path.relative(ROOT, f).replace(/\\/g, "/");
const code = (f: string) =>
  fs
    .readFileSync(f, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
const files = walk(SRC);

describe("A6 guards", () => {
  it("only the exercise-history read imports WITHHOLD_ALL", () => {
    const importers = files
      .filter((f) => /\bWITHHOLD_ALL\b/.test(code(f)))
      .map(rel)
      .filter((f) => f !== "src/lib/entitlements/unknown.ts");
    expect(importers).toEqual(["src/lib/progression/history-queries.ts"]);
  });

  it("checkPlan is called exactly from the pages, builders and action of spec §8.2", () => {
    const sites = files
      .filter((f) => rel(f) !== "src/lib/entitlements/plan-check.ts")
      .flatMap((f) =>
        [
          ...code(f).matchAll(
            /\bcheckPlan\(\s*account,\s*\{\s*route:\s*"([^"]+)"/g,
          ),
        ].map((m) => `${rel(f)}|${m[1]}`),
      )
      .sort();
    expect(sites).toEqual(
      [
        "src/app/(app)/page.tsx|today",
        "src/app/(app)/log/[loggedSessionId]/page.tsx|workout",
        "src/app/(app)/log/[loggedSessionId]/summary/page.tsx|summary",
        "src/app/(app)/history/exercises/page.tsx|history-exercises",
        "src/app/(app)/history/exercises/[exerciseId]/page.tsx|exercise",
        "src/app/(app)/exercises/[id]/page.tsx|exercise",
        "src/app/(app)/history/actions.ts|exercise-list-pane",
        "src/components/plan/import-entry.tsx|plan",
        "src/app/(app)/plan/import/page.tsx|plan-import",
      ].sort(),
    );
    // Every call names its route literally (the call-site count matches).
    const allCalls = files
      .filter((f) => rel(f) !== "src/lib/entitlements/plan-check.ts")
      .reduce((n, f) => n + [...code(f).matchAll(/\bcheckPlan\(/g)].length, 0);
    expect(allCalls).toBe(sites.length);
  });

  it("the view-layer catches A6 adds are exactly the three kinds (RD-A6-51)", () => {
    const sites = files
      .filter((f) => rel(f) !== "src/lib/entitlements/plan-check.ts")
      .flatMap((f) =>
        [
          ...code(f).matchAll(/\blogViewFailure\(\s*"([^"]+)",\s*"([^"]+)"/g),
        ].map((m) => `${rel(f)}|${m[1]}|${m[2]}`),
      )
      .sort();
    expect(sites).toEqual(
      [
        // The calls fallbacks after a resolved plan (RD-A6-10).
        "src/app/(app)/page.tsx|calls|today",
        "src/app/(app)/log/[loggedSessionId]/page.tsx|calls|workout",
        "src/app/(app)/log/[loggedSessionId]/summary/page.tsx|calls|summary",
        // Plan & Billing's getBillingScreen.
        "src/app/(app)/settings/billing/page.tsx|billing|billing",
      ].sort(),
    );
    const allCalls = files
      .filter((f) => rel(f) !== "src/lib/entitlements/plan-check.ts")
      .reduce(
        (n, f) => n + [...code(f).matchAll(/\blogViewFailure\(/g)].length,
        0,
      );
    expect(allCalls).toBe(sites.length);
    // checkPlan's own catch is the third kind.
    const planCheck = code(path.join(SRC, "lib/entitlements/plan-check.ts"));
    expect(planCheck).toMatch(
      /logViewFailure\("plan_check", opts\.route, error\)/,
    );
  });

  it("no A6 view-layer code maps unknown to Free", () => {
    const a6 = [
      "src/lib/entitlements/plan-check.ts",
      "src/lib/entitlements/unknown.ts",
      "src/components/billing/plan-check-failed.tsx",
      "src/app/(app)/page.tsx",
      "src/app/(app)/log/[loggedSessionId]/page.tsx",
      "src/app/(app)/log/[loggedSessionId]/summary/page.tsx",
      "src/app/(app)/history/exercises/page.tsx",
      "src/app/(app)/history/exercises/[exerciseId]/page.tsx",
      "src/app/(app)/history/exercises/load.ts",
      "src/app/(app)/exercises/[id]/page.tsx",
      "src/app/(app)/history/actions.ts",
      "src/components/plan/import-entry.tsx",
      "src/app/(app)/plan/import/page.tsx",
      "src/app/(app)/settings/billing/page.tsx",
    ];
    for (const f of a6) {
      const src = code(path.join(ROOT, f));
      expect({ f, hit: src.match(/["'`]free["'`]/)?.[0] ?? null }).toEqual({
        f,
        hit: null,
      });
      expect(src).not.toMatch(/capabilitiesFor\(/);
      expect(src).not.toMatch(/\b(plan|displayState)\s*:\s*["']free/);
    }
  });

  it("the mobile API never sets an A6 view option, so its answers are unchanged", () => {
    const mobile = files.filter((f) =>
      /^src\/(app\/api\/mobile|lib\/api\/mobile)\//.test(rel(f)),
    );
    expect(mobile.length).toBeGreaterThan(10);
    const offenders = mobile
      .filter((f) =>
        /\b(withoutPro|planUnknown|checkPlan|WITHHOLD_ALL|logViewFailure)\b|\bcalls\s*:\s*false\b/.test(
          code(f),
        ),
      )
      .map(rel);
    expect(offenders).toEqual([]);
    // Overload 2.0 B (spec §10.4, RD-B-43): the mobile profile summary reaches
    // the no-calls exercise list ONLY through getProfileSummary, whose read
    // lives in lib/profile/summary.ts. That is not an A6 unknown-plan view
    // option: the profile shows no call on any plan, so the mobile answer is
    // identical for every plan state. The mobile file itself sets nothing.
    const profile = code(path.join(SRC, "lib/api/mobile/profile.ts"));
    expect(profile).toMatch(
      /import \{ getProfileSummary \} from "@\/lib\/profile\/summary"/,
    );
    expect(profile).not.toMatch(/\bcalls\s*:/);
    expect(profile).not.toMatch(/\blistLoggedExercises\b/);
    // RD-A6-61: the checked entitlement is a web-page option only. The mobile
    // workout read never passes one to getWorkoutView.
    const passesEntitlement = mobile
      .filter((f) =>
        /getWorkoutView\([^;]*?\{[^}]*\bentitlement\b/.test(code(f)),
      )
      .map(rel);
    expect(passesEntitlement).toEqual([]);
    expect(mobile.some((f) => /getWorkoutView\(/.test(code(f)))).toBe(true);
  });
});
