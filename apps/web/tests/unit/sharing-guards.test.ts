import fs from "node:fs";
import path from "node:path";

/**
 * Friends & Workout Sharing static guards (Pitch 27 spec §10):
 *  - the one cross-account read of a share lives in src/lib/data and no other
 *    module reads workout_shares by code;
 *  - the snapshot builders never READ a performance value, a date, or a gym,
 *    so a structure share cannot carry one;
 *  - a template import never displaces a session (`replace` is never passed);
 *  - Record my workout writes no LoggedSet.
 */

const ROOT = path.join(__dirname, "..", "..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return walk(p);
    return /\.(ts|tsx)$/.test(d.name) ? [p] : [];
  });
}

const SRC = walk(path.join(ROOT, "src")).map((f) => path.relative(ROOT, f));

function functionBody(source: string, name: string): string {
  const start = source.indexOf(`export async function ${name}(`);
  if (start < 0) throw new Error(`${name} not found`);
  const next = source.indexOf("\nexport ", start + 10);
  return source.slice(start, next < 0 ? undefined : next);
}

describe("sharing guards (Pitch 27)", () => {
  it("only src/lib/data/workout-share-access.ts reads workout_shares with raw SQL", () => {
    const readers = SRC.filter((f) =>
      /"workout_shares"|workout_shares\b/.test(read(f)),
    );
    expect(readers).toEqual(["src/lib/data/workout-share-access.ts"]);
  });

  it("the cross-account read returns no owner, source, or timestamp column", () => {
    const sql = read("src/lib/data/workout-share-access.ts")
      .split("SELECT")
      .slice(1)
      .map((s) => s.split("FROM")[0]);
    expect(sql.length).toBeGreaterThanOrEqual(1);
    for (const select of sql) {
      expect(select).not.toMatch(/"user_id"\s*(,|AS|$)/);
      expect(select).not.toMatch(/source_|created_at|updated_at|"code"/);
      // user_id appears only inside the isOwn comparison with the acting account.
      expect(select.match(/user_id/g)?.length ?? 0).toBe(1);
      expect(select).toMatch(
        /\("user_id" = \$\{account\.userId\}::uuid\) AS "isOwn"/,
      );
    }
  });

  it("no feature module queries a share by code through the scoped client", () => {
    const offenders = SRC.filter(
      (f) =>
        f !== "src/lib/data/workout-share-access.ts" &&
        /workoutShare\.(find\w*|count|update\w*|delete\w*)\(\s*\{\s*where:\s*\{[^}]*\bcode\b/.test(
          read(f),
        ),
    );
    expect(offenders).toEqual([]);
  });

  it("snapshot builders never read weight, reps, RIR, dates, gyms, or derived values", () => {
    const src = read("src/lib/sharing/snapshots.ts").replace(
      /\/\*[\s\S]*?\*\/|\/\/.*$/gm,
      "",
    );
    for (const field of [
      "weightLbs",
      "reps",
      "rir",
      "performedOn",
      "scheduledFor",
      "completedAt",
      "gym",
      "gymId",
      "goal",
      "baseline",
      "userId",
    ]) {
      expect([field, new RegExp(`\\b${field}\\b`).test(src)]).toEqual([
        field,
        false,
      ]);
    }
    // Sets are read for their count only.
    expect(src).toMatch(/sets: \{ select: \{ id: true \} \}/);
  });

  it("a template import never displaces a session from its day", () => {
    const body = functionBody(
      read("src/lib/plan/sessions.ts"),
      "importSharedSession",
    );
    expect(body).toMatch(/replace: false/);
    expect(body).not.toMatch(/replace: (true|input)/);
  });

  it("Record my workout writes no LoggedSet", () => {
    const body = functionBody(
      read("src/lib/logging/wing-it.ts"),
      "prepareSharedWorkout",
    );
    expect(body).not.toMatch(/loggedSet\.(create|update|upsert|delete)/);
    const imports = read("src/lib/sharing/imports.ts");
    expect(imports).not.toMatch(/loggedSet|logSet|logged-sets/);
  });

  it("imported rows never reference the share", () => {
    for (const f of [
      "src/lib/sharing/imports.ts",
      "src/lib/plan/sessions.ts",
      "src/lib/logging/wing-it.ts",
    ]) {
      expect([f, /shareId|workoutShareId/.test(read(f))]).toEqual([f, false]);
    }
  });
});
