import fs from "node:fs";
import path from "node:path";

/**
 * A3b RD-A3b-3: reads that split "has a plan" from "open-ended" history
 * decide by the exercise's own plan snapshot, never by the workout's kind.
 * A planned workout can hold an added, open-ended exercise (migration 9x),
 * and a kind filter would let it into a progression call.
 */
const read = (p: string) =>
  fs.readFileSync(path.join(process.cwd(), "src", p), "utf8");

describe("plan-context reads (A3b)", () => {
  const files = ["lib/progression/queries.ts", "lib/logging/queries.ts"];

  it("no logged-exercise read in the progression or card reads filters by workout kind", () => {
    for (const f of files) {
      expect(read(f)).not.toMatch(/loggedSession:\s*\{\s*kind:/);
    }
  });

  it("History judges only rows with a plan: open-ended rows are marked, never picked by workout kind (review #1)", () => {
    const history = read("lib/progression/history-queries.ts");
    expect(history).toMatch(/r\.openEnded !== true/);
    expect(history).not.toMatch(/r\.wingIt !== true/);
    expect(read("lib/progression/queries.ts")).toMatch(
      /export async function gatherOpenEndedRows[\s\S]*?openEnded: true/,
    );
  });

  it("an open-ended row takes its block's deload week, if it has a block (review #2)", () => {
    // Since OVE-352's review the week rule lives in one shared mapping
    // (strength-rows.ts over performanceWeek, history.ts), which every
    // strength read uses; its behaviour is pinned in spotlight-shared.test.ts.
    expect(read("lib/progression/queries.ts")).toMatch(
      /export async function gatherOpenEndedRows[\s\S]*?strengthFactsOf\(le\)/,
    );
    expect(read("lib/progression/strength-rows.ts")).toMatch(
      /openEnded: le\.plannedSets === null/,
    );
    const history = fs.readFileSync(
      path.join(
        process.cwd(),
        "..",
        "..",
        "packages/shared/src/progression/history.ts",
      ),
      "utf8",
    );
    expect(history).toMatch(
      /export function performanceWeek[\s\S]*?start \|\| !opts\.openEnded[\s\S]*?isScheduledDeloadWeek/,
    );
  });

  it("progression rows and the card's history take exercises with a plan; strength rows take the open-ended ones", () => {
    const progression = read("lib/progression/queries.ts");
    expect(
      progression.match(/plannedSets: \{ not: null \}/g)?.length,
    ).toBeGreaterThanOrEqual(1);
    expect(progression).toMatch(
      /export async function gatherOpenEndedRows[\s\S]{0,400}plannedSets: null/,
    );
    expect(progression).not.toMatch(/gatherWingItRows/);
    expect(read("lib/logging/queries.ts")).toMatch(
      /async function loadCardHistory[\s\S]{0,600}plannedSets: \{ not: null \}/,
    );
  });
});
