import fs from "node:fs";
import path from "node:path";

/**
 * OD-15 (OVE-347): on iPhone a shadow has no spread, so any elevation on a
 * button reads as a halo. Elevation belongs to the card surface only: the
 * helper may be called from Surface and nowhere else, and no source sets
 * shadow props by hand.
 */
const SRC = path.join(__dirname, "..", "src");

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return files(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

describe("no shadow on iPhone buttons (OD-15)", () => {
  const sources = files(SRC).map((f) => ({
    rel: path.relative(SRC, f),
    text: fs.readFileSync(f, "utf8"),
  }));

  it("elevationStyle is used by the card surface only", () => {
    const users = sources
      .filter((s) => /elevationStyle\(/.test(s.text))
      .map((s) => s.rel)
      .filter((r) => r !== path.join("ui", "theme.ts"));
    expect(users).toEqual([path.join("ui", "Surface.tsx")]);
  });

  it("no source sets shadow props by hand", () => {
    const offenders = sources
      .filter((s) => /\bshadow(Color|Opacity|Radius|Offset)\s*:/.test(s.text))
      .map((s) => s.rel)
      .filter((r) => r !== path.join("ui", "theme.ts"));
    expect(offenders).toEqual([]);
  });
});
