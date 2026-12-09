import fs from "node:fs";
import path from "node:path";
import { walkCode } from "../support/code-roots";

/**
 * Prescription-Aware Intelligence (spec §7.2–§7.3; RD-9): the gym baseline is
 * no longer a weight source for the card's offer, a progression number, or a
 * scheduled-deload number. Only `src/lib/gyms/baselines.ts` touches the table
 * in feature code: its write path (`applyBaselineOnCompletion`, in the set's
 * transaction) and its one display-only read (`readWorkingWeights`, Overload
 * 2.0 A4 RD-A4-3). The account's own data export and account deletion still
 * reach it. No other module may touch the table.
 */
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const relPath = (f: string) => path.relative(REPO_ROOT, f).replace(/\\/g, "/");

const ALLOWED = new Set([
  "src/lib/gyms/baselines.ts", // establish / correct, and the display-only read
  "src/lib/accounts/export.ts", // the account's own data export
  "src/lib/accounts/deletion.ts", // account deletion removes it
]);

it("no module but baselines.ts, export, and deletion reads gym baselines", () => {
  const offenders: string[] = [];
  const re = /\.\s*gymExerciseBaseline\s*\./;
  for (const file of walkCode()) {
    const rel = relPath(file);
    if (!rel.startsWith("src/") || ALLOWED.has(rel)) continue;
    if (re.test(fs.readFileSync(file, "utf8"))) offenders.push(rel);
  }
  expect(offenders).toEqual([]);
});

/**
 * `readWorkingWeights` is a display-only read of the stored baseline (History
 * → Exercises' machine meta line). Imported anywhere else it could become an
 * offer, progression or deload weight, which RD-9 forbids, so only the
 * History → Exercises list may import it.
 */
const WORKING_WEIGHT_READERS = new Set([
  "src/lib/progression/logged-exercise-list.ts",
]);

it("only History → Exercises imports the display-only working-weight read", () => {
  const offenders: string[] = [];
  const re = /\breadWorkingWeights\b/;
  for (const file of walkCode()) {
    const rel = relPath(file);
    if (rel === "src/lib/gyms/baselines.ts") continue;
    if (WORKING_WEIGHT_READERS.has(rel)) continue;
    if (re.test(fs.readFileSync(file, "utf8"))) offenders.push(rel);
  }
  expect(offenders).toEqual([]);
});

it("the allowed working-weight reader still exists and uses it", () => {
  for (const rel of WORKING_WEIGHT_READERS) {
    const src = fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");
    expect(src).toMatch(/\breadWorkingWeights\b/);
  }
});
