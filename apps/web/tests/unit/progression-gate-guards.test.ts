import fs from "node:fs";
import path from "node:path";

/**
 * OVE-137 (mobile audit F-T11): the builders that compute Pro content with NO
 * capability check stay inside the progression read layer. Every surface —
 * page, server action, component, or a future mobile API route — must go
 * through a gated reader (getPlannedProgression, getOccurrenceProgression,
 * getSessionProgressionSummary, getExerciseHistory), which withholds Pro
 * fields from a Free account.
 *
 * `gatherRows` and `describeScope` are shared with history-queries.ts, which
 * gates its result through gateHistory; `getExerciseProgression` is used only
 * by the integration suites that verify the engine. So they stay exported, and
 * this guard pins who may import them.
 */

const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(ROOT, "src");
const UNGATED = /\b(gatherRows|describeScope|getExerciseProgression)\b/;
const ALLOWED = new Set([
  "src/lib/progression/queries.ts",
  "src/lib/progression/history-queries.ts",
]);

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

it("no surface outside the progression read layer uses an ungated builder", () => {
  const offenders = walk(SRC)
    .filter((f) => !ALLOWED.has(rel(f)))
    .filter((f) => UNGATED.test(code(f)))
    .map(rel);
  expect(offenders).toEqual([]);
});

it("history-queries gates what it builds from the shared builders", () => {
  const history = code(path.join(SRC, "lib/progression/history-queries.ts"));
  expect(history).toMatch(/\bgateHistory\(/);
  expect(history).not.toMatch(/\bgetExerciseProgression\b/);
});

it("scripts never use an ungated builder either", () => {
  const offenders = walk(path.join(ROOT, "scripts"))
    .filter((f) => UNGATED.test(code(f)))
    .map(rel);
  expect(offenders).toEqual([]);
});

it("the Today Spotlight reads only the gated readers (Overload 2.0 A3, OVE-352)", () => {
  // spec §13: no ungated builder, no raw history gathering of its own for Pro
  // values, and its Pro numbers come from getExerciseHistory (gateHistory).
  const spotlight = code(path.join(SRC, "lib/progression/spotlight.ts"));
  expect(spotlight).not.toMatch(UNGATED);
  expect(spotlight).not.toMatch(
    /\b(gatherOpenEndedRows|getQualifyingSessionE1rms|computeExerciseHistory|computePlannedProgression)\b/,
  );
  expect(spotlight).toMatch(/\bgetExerciseHistory\(/);
  // The capability is checked by name, never by plan.
  expect(spotlight).toMatch(/can\(resolved, "progression_insights"\)/);
  expect(spotlight).not.toMatch(/\bplan\s*===|"pro"|'pro'/);
  // No raw client: only the acting account's scoped one.
  expect(spotlight).not.toMatch(/from\s+["']@\/lib\/db["']/);
  // And the Today view reaches it only through getSpotlight.
  const today = code(path.join(SRC, "lib/views/today.ts"));
  expect(today).toMatch(/\bgetSpotlight\(/);
  expect(today).not.toMatch(UNGATED);
});

it("History → Exercises reads only the gated readers (Overload 2.0 A4, OVE-354)", () => {
  // spec §6.2, §10: the list and the new-best facts are Free values from the
  // lifter's own sets; the only Pro value, the call tag, comes from the gated
  // getExerciseListCalls, which checks the capability by name and reads calls
  // through the gated occurrence reader. No ungated builder anywhere.
  const list = code(path.join(SRC, "lib/progression/logged-exercise-list.ts"));
  const calls = code(path.join(SRC, "lib/progression/list-calls.ts"));
  const route = code(
    path.join(SRC, "app/api/mobile/v1/history/exercises/route.ts"),
  );
  for (const file of [list, calls, route]) {
    expect(file).not.toMatch(UNGATED);
    expect(file).not.toMatch(
      /\b(gatherOpenEndedRows|getQualifyingSessionE1rms|computeExerciseHistory|computePlannedProgression|computeOccurrenceProgression|evaluateReactiveDecision)\b/,
    );
    expect(file).not.toMatch(/from\s+["']@\/lib\/db["']/);
    expect(file).not.toMatch(/\bplan\s*===|"pro"|'pro'/);
  }
  expect(calls).toMatch(/can\(resolved, "progression_insights"\)/);
  expect(calls).toMatch(/\bgetOccurrenceProgression\(/);
  // The list's only call source is the gated batch read.
  expect(list).toMatch(/\bgetExerciseListCalls\(/);
  expect(list).not.toMatch(/\bgetOccurrenceProgression\b/);
  expect(route).toMatch(/\blistLoggedExercises\(/);
  // The exercise page's desktop list pane reads the same gated list through
  // a read-only server action (review of #486), nothing ungated.
  const actions = code(path.join(SRC, "app/(app)/history/actions.ts"));
  expect(actions).not.toMatch(UNGATED);
  expect(actions).not.toMatch(/\bgetExerciseListCalls\b/);
  // Overload 2.0 A6 (RD-A6-45): with the plan checked first, the gated list
  // with that entitlement, or, while the plan is unknown, the list without
  // calls; never anything else.
  expect(actions).toMatch(
    /\blistLoggedExercises\(account, \{ entitlement: plan\.entitlement \}\)/,
  );
  expect(actions).toMatch(
    /\blistLoggedExercises\(account, \{ calls: false \}\)/,
  );
  expect(actions.match(/\blistLoggedExercises\(/g)).toHaveLength(2);
  expect(actions).toMatch(
    /\bcheckPlan\(account, \{ route: "exercise-list-pane" \}\)/,
  );
});

it("the profile summary reads the exercise list only without calls (Overload 2.0 B, RD-B-43)", () => {
  // spec §10.4: Highlights come from the History → Exercises list read
  // WITHOUT calls, inside lib/profile/summary.ts, exactly once. The summary
  // resolves no entitlement, checks no plan, reads no call and uses no
  // ungated builder, so its answer is the same on every plan state.
  const summary = code(path.join(SRC, "lib/profile/summary.ts"));
  expect(summary.match(/\blistLoggedExercises\(/g)).toHaveLength(1);
  expect(summary).toMatch(
    /\blistLoggedExercises\(account, \{ calls: false \}\)/,
  );
  expect(summary).not.toMatch(UNGATED);
  expect(summary).not.toMatch(
    /\b(getExerciseListCalls|resolveRequestEntitlement|resolveEntitlement|computeEntitlement|checkPlan|requireCapability|getOccurrenceProgression|getExerciseHistory)\b/,
  );
  expect(summary).not.toMatch(/from\s+["']@\/lib\/db["']/);
  expect(summary).not.toMatch(/\bplan\s*===|"pro"|'pro'/);
  // The web You page takes Highlights from the summary, never from the list.
  const you = code(path.join(SRC, "app/(app)/you/page.tsx"));
  expect(you).not.toMatch(/\blistLoggedExercises\b/);
  // Overload 2.0 B PR 3: and from nothing else. The page and its reads
  // resolve no plan and read no call; Highlights are getProfileSummary's.
  const reads = code(path.join(SRC, "app/(app)/you/reads.ts"));
  const workouts = code(path.join(SRC, "app/(app)/you/workouts-section.tsx"));
  expect(you).toMatch(/\bgetProfileSummary\(account\)/);
  expect(you).toMatch(/summaryValue\.highlights/);
  for (const src of [you, reads, workouts]) {
    expect(src).not.toMatch(UNGATED);
    expect(src).not.toMatch(
      /\b(listLoggedExercises|getExerciseListCalls|resolveRequestEntitlement|resolveEntitlement|computeEntitlement|checkPlan|requireCapability|getOccurrenceProgression|getExerciseHistory|getPlannedProgression)\b/,
    );
  }
  // The profile's components show no Pro value: no call, no lock line, no
  // Pro note, no plan word (RD-B-6, RD-B-43).
  for (const f of walk(path.join(SRC, "components/profile"))) {
    const src = code(f);
    const pro = src.match(
      /\b(calls|LockLine|UpgradeNote|PlanCheckFailed|LOCK_COPY|EXPLORE_PRO|requireCapability|checkPlan)\b/,
    );
    expect([rel(f), pro?.[0] ?? null]).toEqual([rel(f), null]);
    // Rendered from what the page passes; no component reads data itself.
    expect(src).not.toMatch(
      /from\s+["']@\/lib\/(data|db|entitlements|progression|social|profile)\b/,
    );
  }
});
