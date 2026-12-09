import fs from "node:fs";
import path from "node:path";
import { TOUR_ANCHORS, TOUR_STEPS, tourAnchor } from "@/lib/tour/steps";

/**
 * The onboarding tour registry (Onboarding Tour spec §12–§14.1; R9, R32): one
 * valid, ordered list whose copy is the design doc's, covering the pitch's
 * seven areas, where every anchor it names is really rendered somewhere.
 */

const REPO_ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(REPO_ROOT, "src");
// The web app is apps/web of the npm workspace (Pitch 21a); docs/ stays at the
// workspace root, two levels above it.
const MONOREPO_ROOT = path.resolve(REPO_ROOT, "..", "..");

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}
const rel = (f: string) => path.relative(REPO_ROOT, f).replace(/\\/g, "/");

describe("registry validity", () => {
  it("has unique, stable-looking ids", () => {
    const ids = TOUR_STEPS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9-]*$/);
  });

  it("every step has an absolute route, at least one known target, and copy", () => {
    for (const s of TOUR_STEPS) {
      expect([s.id, s.route.startsWith("/")]).toEqual([s.id, true]);
      expect(s.targets.length).toBeGreaterThan(0);
      for (const t of s.targets) {
        expect(TOUR_ANCHORS).toContain(t.anchor);
        expect([undefined, "right", "below"]).toContain(t.side);
      }
      expect([undefined, "phone", "desktop"]).toContain(s.layout);
      for (const text of [s.title, s.body, ...s.targets.map((t) => t.body)]) {
        if (text === undefined) continue;
        expect(text.trim().length).toBeGreaterThan(0);
        // Plain copy: no emoji, no exclamation marks, no "simply".
        expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
        expect(text).not.toMatch(/!|\bsimply\b/i);
      }
    }
  });

  it("tourAnchor writes the data-tour attribute", () => {
    expect(tourAnchor("page-plan")).toEqual({ "data-tour": "page-plan" });
  });

  it("covers the pitch's seven areas, from today's workout outward", () => {
    expect(TOUR_STEPS.map((s) => s.id)).toEqual([
      "today",
      "logging",
      "navigation",
      "plan",
      // Added by Workout Plan Import & Review (OVE-110), after the Plan step.
      "plan-import",
      "history",
      "goals",
      // Added by Exercise History & PR Intelligence (OVE-72), in rail order.
      "exercises",
      "gyms",
      // Added by Plans, Billing & Promo Codes (OVE-95), before the settings step.
      "plan-billing",
      "settings",
    ]);
    const routes = new Set(TOUR_STEPS.map((s) => s.route));
    for (const r of [
      "/",
      "/plan",
      "/history",
      "/goals",
      "/exercises",
      "/gyms",
      "/settings/billing",
      "/settings",
    ]) {
      expect(routes).toContain(r);
    }
  });

  it("the only phone-only step is the tab bar (Overload 2.0 A2); rail targets ask for the right side", () => {
    expect(
      TOUR_STEPS.filter((s) => s.layout !== undefined).map((s) => [
        s.id,
        s.layout,
      ]),
    ).toEqual([["navigation", "phone"]]);
    for (const s of TOUR_STEPS) {
      for (const t of s.targets) {
        if (t.anchor.startsWith("nav-") && t.anchor !== "nav-tabs") {
          expect([t.anchor, t.side]).toEqual([t.anchor, "right"]);
        }
      }
    }
  });
});

describe("copy is the design doc's, verbatim (R32)", () => {
  type Row = { id: string; title: string; body: string; file?: string };
  function tableRows(section: string, file?: string): Row[] {
    const rows: Row[] = [];
    for (const line of section.split("\n")) {
      if (!/^\| (\d+)? *\|/.test(line)) continue;
      const cols = line
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim());
      const id = cols[1].replace(/`/g, "") || rows[rows.length - 1].id;
      rows.push({
        id,
        title: cols[4].replace(/\*\*/g, ""),
        body: cols[5],
        file,
      });
    }
    return rows;
  }
  const doc = fs.readFileSync(
    path.join(
      MONOREPO_ROOT,
      "docs/pitches/mvp-2-multi-user/11-onboarding-tour/design.md",
    ),
    "utf8",
  );
  const initial = tableRows(
    doc.slice(
      doc.indexOf("### The initial tour"),
      doc.indexOf("Width behavior"),
    ),
  );
  // A later pitch that adds a step records its copy in its own design doc,
  // under "### Tour steps added", in the same columns (overload-onboarding).
  const designDir = path.join(MONOREPO_ROOT, "docs/pitches");
  const added = fs
    .readdirSync(designDir, { recursive: true, encoding: "utf8" })
    .filter((f) => path.basename(f) === "design.md")
    .sort()
    .flatMap((f) => {
      const text = fs.readFileSync(path.join(designDir, f), "utf8");
      const at = text.indexOf("### Tour steps added");
      if (at < 0) return [];
      const rest = text.slice(at + 1);
      const end = rest.search(/\n#{2,3} /);
      return tableRows(end < 0 ? rest : rest.slice(0, end));
    });
  // A later change to an existing step's copy is recorded under "### Tour
  // steps changed" (OVE-119); its rows replace that step's earlier rows.
  const changed = fs
    .readdirSync(designDir, { recursive: true, encoding: "utf8" })
    .filter((f) => path.basename(f) === "design.md")
    .sort()
    .flatMap((f) => {
      const text = fs.readFileSync(path.join(designDir, f), "utf8");
      const at = text.indexOf("### Tour steps changed");
      if (at < 0) return [];
      const rest = text.slice(at + 1);
      const end = rest.search(/\n#{2,3} /);
      return tableRows(end < 0 ? rest : rest.slice(0, end), f);
    });
  // A step changed again later (Overload 2.0 A2 after OVE-119) keeps only
  // its latest rows: the last design doc (path order) that changes it wins.
  const latest = new Map<string, Row[]>();
  for (const r of changed) {
    const prev = latest.get(r.id);
    const last = prev?.[prev.length - 1];
    latest.set(r.id, last && last.file === r.file ? [...prev!, r] : [r]);
  }
  const rows = [
    ...[...initial, ...added].filter((r) => !latest.has(r.id)),
    ...[...latest.values()].flat(),
  ];

  it("the design doc tables were found", () => {
    expect(initial.length).toBe(9); // eight steps + the logging step's (b) body
    expect(added.map((r) => r.id)).toEqual([
      "exercises",
      "plan-billing",
      "plan-import",
    ]);
    expect(changed.map((r) => r.id)).toEqual([
      "settings", // OVE-119
      "navigation", // Overload 2.0 A2
      "settings", // Overload 2.0 A2
      "history", // Overload 2.0 A4 (OVE-359)
    ]);
  });

  it.each(TOUR_STEPS.map((s) => [s.id, s]))(
    "%s: title and every body match",
    (_id, step) => {
      const mine = rows.filter((r) => r.id === step.id);
      expect(mine.length).toBeGreaterThan(0);
      for (const r of mine) expect(r.title).toBe(step.title);
      const bodies = [
        step.body,
        ...step.targets.flatMap((t) => (t.body ? [t.body] : [])),
      ];
      expect(mine.map((r) => r.body)).toEqual(bodies);
    },
  );
});

describe("Overload 2.0 A4 guidance (OVE-359, spec §12, RD-A4-50)", () => {
  const step = (id: string) => TOUR_STEPS.find((s) => s.id === id)!;

  it("the History step names Calendar and Exercises, on the rail item or the History title", () => {
    expect(step("history").body).toBe(
      "Every workout you log is kept here, week by week, with a calendar and every lift's records under Exercises. Open a day to see what you lifted or correct a set.",
    );
    expect(step("history").targets).toEqual([
      { anchor: "nav-history", side: "right" },
      { anchor: "page-history" },
    ]);
    const header = fs.readFileSync(
      path.join(SRC, "components/history/history-header.tsx"),
      "utf8",
    );
    expect(header).toMatch(/<h1[^>]*\{\.\.\.tourAnchor\("page-history"\)\}/);
  });

  it("the Settings step stays on the Take a tour row (settings-replay)", () => {
    expect(step("settings").route).toBe("/settings");
    expect(step("settings").targets).toEqual([{ anchor: "settings-replay" }]);
    const row = fs.readFileSync(
      path.join(SRC, "components/settings/take-tour-row.tsx"),
      "utf8",
    );
    expect(row).toContain('tourAnchor("settings-replay")');
  });
});

describe("every anchor names a control the app renders", () => {
  const files = walk(SRC).filter((f) => !rel(f).startsWith("src/lib/tour/"));
  const code = files.map((f) => fs.readFileSync(f, "utf8")).join("\n");

  it.each(TOUR_ANCHORS.map((a) => [a]))("%s is rendered", (anchor) => {
    const placed =
      code.includes(`tourAnchor("${anchor}")`) ||
      code.includes(`tourAnchor: "${anchor}"`);
    expect([anchor, placed]).toEqual([anchor, true]);
  });

  it("every anchor in TOUR_ANCHORS is used by some step", () => {
    const used = new Set(
      TOUR_STEPS.flatMap((s) => s.targets.map((t) => t.anchor)),
    );
    expect([...TOUR_ANCHORS].filter((a) => !used.has(a))).toEqual([]);
  });

  it("sidebar anchors live on the md+ sidebar only, never on the phone tab bar", () => {
    const tabs = fs.readFileSync(
      path.join(SRC, "components/shell/tab-bar.tsx"),
      "utf8",
    );
    expect(tabs).not.toMatch(/d\.tourAnchor/);
    const rail = fs.readFileSync(
      path.join(SRC, "components/shell/app-nav.tsx"),
      "utf8",
    );
    expect(rail).toMatch(/tourAnchor\(d\.tourAnchor\)/);
    expect(rail).toMatch(/tourAnchor\(c\.tourAnchor\)/);
  });
});
