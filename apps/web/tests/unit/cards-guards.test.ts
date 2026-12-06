import fs from "node:fs";
import path from "node:path";

/**
 * Pitch 28 static guards (spec §14.2, RD-2, RD-5).
 *
 * Card code is read-only: making, previewing, or exporting a progress card
 * never writes a row, never runs goal completion, and never stores or uploads
 * anything (no Storage, no fetch to a third party). The card sources reach
 * data only through the scoped client.
 */

const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(ROOT, "src");
const SHARED = path.resolve(ROOT, "..", "..", "packages", "shared", "src");

function walk(dir: string, acc: string[] = []): string[] {
  if (!fs.existsSync(dir)) return acc;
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

/** Every web file that belongs to progress cards. */
function cardFiles(): string[] {
  return [
    ...walk(path.join(SRC, "lib", "cards")),
    ...walk(path.join(SRC, "app", "api", "mobile", "v1", "cards")),
    ...walk(path.join(SRC, "app", "(app)", "cards")),
    ...walk(path.join(SRC, "components", "cards")),
  ];
}

const WRITES =
  /\.(create|createMany|update|updateMany|upsert|delete|deleteMany|executeRaw|executeRawUnsafe|queryRaw|queryRawUnsafe)\s*\(/;
const RECONCILE =
  /reconcileGoalCompletions|reconcileGoalCompletionsSafely|@\/lib\/logging\/workflows|@\/lib\/logging\/logged-sets|@\/lib\/goals\/goals"/;
const STORAGE_OR_UPLOAD =
  /@\/lib\/supabase|\.storage\b|@\/lib\/db"|createSignedUrl|\bupload\s*\(/;

describe("progress cards are read-only (Pitch 28 RD-2, RD-5)", () => {
  it("the card files exist (the guard is not vacuous)", () => {
    const files = cardFiles().map(rel);
    expect(files).toEqual(
      expect.arrayContaining([
        "src/lib/cards/sources.ts",
        "src/app/api/mobile/v1/cards/goals/[goalId]/route.ts",
        "src/app/api/mobile/v1/cards/sets/[loggedSetId]/route.ts",
        "src/app/api/mobile/v1/cards/workouts/[loggedSessionId]/route.ts",
        "src/app/(app)/cards/actions.ts",
      ]),
    );
  });

  it("no card file writes a row", () => {
    expect(
      cardFiles()
        .filter((f) => WRITES.test(code(f)))
        .map(rel),
    ).toEqual([]);
  });

  it("no card file runs goal completion or imports a write module", () => {
    expect(
      cardFiles()
        .filter((f) => RECONCILE.test(code(f)))
        .map(rel),
    ).toEqual([]);
  });

  it("no card file touches Storage, the raw client, or an upload", () => {
    expect(
      cardFiles()
        .filter((f) => STORAGE_OR_UPLOAD.test(code(f)))
        .map(rel),
    ).toEqual([]);
  });

  it("the composer and its video recorder make no network call (R1, RD-36)", () => {
    // Photos and videos are decoded and recorded in the tab; the only server
    // call is the read-only re-read (a server action), never an upload.
    const client = walk(path.join(SRC, "components", "cards"));
    expect(client.map(rel)).toEqual(
      expect.arrayContaining([
        "src/components/cards/card-video.ts",
        "src/components/cards/progress-card-composer.tsx",
      ]),
    );
    const NETWORK =
      /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|https?:\/\//;
    expect(client.filter((f) => NETWORK.test(code(f))).map(rel)).toEqual([]);
  });

  it("every mobile card route is a GET only", () => {
    const routes = walk(path.join(SRC, "app", "api", "mobile", "v1", "cards"));
    expect(routes.length).toBe(3);
    for (const f of routes) {
      expect(code(f)).not.toMatch(/export const (POST|PUT|PATCH|DELETE)\b/);
    }
  });

  it("the shared card modules have no runtime imports beyond the shared package", () => {
    const files = walk(path.join(SHARED, "cards"));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const imports = [...code(f).matchAll(/from\s+"([^"]+)"/g)].map(
        (m) => m[1],
      );
      expect(imports.filter((i) => !i.startsWith("."))).toEqual([]);
    }
  });
});
