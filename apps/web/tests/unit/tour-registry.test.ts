import fs from "node:fs";
import path from "node:path";
import {
  TOUR_ANCHORS,
  TOUR_STEPS,
  tourAnchor,
  tourStarter,
  tourSteps,
} from "@/lib/tour/steps";
import { icons } from "@overload/shared/design/icons";
import { HELP_ARTICLES } from "@overload/shared/help/catalog";
import {
  FIRST_RUN_TOUR,
  INVITATION_TOUR,
  LISTED_TOURS,
  TOURS,
  TOUR_IDS,
  tourCardLabel,
  tourDefinition,
  tourLengthWords,
  type TourId,
} from "@overload/shared/tour/tours";

/**
 * The tour registry (Onboarding Tour spec §12–§14.1; R9, R32; Overload 2.0
 * A5 spec §12, §15): one valid step dictionary whose copy is the design
 * docs', five tours over it, and every anchor it names really rendered
 * somewhere.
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

  it("every step has an absolute route and copy; a note has no target, every other step a known one", () => {
    for (const s of TOUR_STEPS) {
      expect([s.id, s.route.startsWith("/")]).toEqual([s.id, true]);
      if (s.kind === "note") {
        expect([s.id, s.targets.length]).toEqual([s.id, 0]);
      } else {
        expect([s.id, s.targets.length > 0]).toEqual([s.id, true]);
      }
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

  it("tourAnchor and tourStarter write their data attributes", () => {
    expect(tourAnchor("page-plan")).toEqual({ "data-tour": "page-plan" });
    expect(tourStarter("plan-week")).toEqual({
      "data-tour-start": "plan-week",
    });
  });

  it("the steps, in the lifter's journey order (A5 design §23)", () => {
    expect(TOUR_STEPS.map((s) => s.id)).toEqual([
      "today",
      "today-block",
      "logging",
      "today-call",
      "today-schedule",
      "in-workout",
      "navigation",
      "history",
      "history-open",
      "edit-workout",
      "correct",
      "plan",
      "plan-block",
      "change-week",
      "plan-resources",
      "plan-import",
      "you-profile",
      "friends",
      "shared",
      "share-structure",
      "settings",
      "privacy",
      "help",
    ]);
    // The eleven-step tour's leftovers are gone with their anchors (A5).
    for (const gone of ["goals", "exercises", "gyms", "plan-billing"]) {
      expect(TOUR_STEPS.map((s) => s.id)).not.toContain(gone);
    }
    for (const gone of [
      "nav-goals",
      "nav-exercises",
      "nav-gyms",
      "page-goals",
      "page-exercises",
      "page-gyms",
      "page-billing",
      "settings-replay",
    ]) {
      expect(TOUR_ANCHORS as readonly string[]).not.toContain(gone);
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

describe("the five tours (A5 spec §12.1, design §13)", () => {
  it("are the five ids, with design §13's titles, lengths, icons and listing", () => {
    expect(TOURS.map((t) => t.id)).toEqual([...TOUR_IDS]);
    expect(
      TOURS.map((t) => [t.id, t.title, t.seconds, t.icon, t.listed]),
    ).toEqual([
      ["first-workout", "Your first workout", 60, "start", true],
      [
        "fix-logged-workout",
        "Fix a logged workout",
        45,
        "tourFixWorkout",
        true,
      ],
      ["plan-week", "Plan your week", 45, "topicPlans", true],
      ["share-friend", "Share with a friend", 40, "topicSharing", true],
      ["whats-moved", "What moved in Overload 2.0", 60, "whatsNew", false],
    ]);
    expect(LISTED_TOURS.map((t) => t.id)).toEqual([
      "first-workout",
      "fix-logged-workout",
      "plan-week",
      "share-friend",
    ]);
    expect(FIRST_RUN_TOUR).toBe("first-workout");
    expect(INVITATION_TOUR).toBe("whats-moved");
    for (const t of TOURS) expect(icons[t.icon]).toBeDefined();
  });

  it("each tour's steps, in design §13's order", () => {
    expect(Object.fromEntries(TOURS.map((t) => [t.id, [...t.steps]]))).toEqual({
      "first-workout": [
        "today",
        "today-block",
        "logging",
        "today-call",
        "today-schedule",
        "in-workout",
      ],
      "fix-logged-workout": [
        "history",
        "history-open",
        "edit-workout",
        "correct",
      ],
      "plan-week": [
        "plan",
        "plan-block",
        "change-week",
        "plan-resources",
        "plan-import",
      ],
      "share-friend": [
        "you-profile",
        "friends",
        "shared",
        "share-structure",
        "privacy",
      ],
      "whats-moved": [
        "today",
        "navigation",
        "history",
        "plan-resources",
        "settings",
        "help",
      ],
    });
  });

  it("every tour step exists, every step is used by a tour, and no tour repeats a step", () => {
    const ids = TOUR_STEPS.map((s) => s.id);
    for (const t of TOURS) {
      for (const step of t.steps) expect(ids).toContain(step);
      expect(new Set(t.steps).size).toBe(t.steps.length);
    }
    const used = new Set(TOURS.flatMap((t) => t.steps as readonly string[]));
    expect(ids.filter((id) => !used.has(id))).toEqual([]);
  });

  it("tourSteps joins each tour to its web placement, in order", () => {
    for (const t of TOURS) {
      expect(tourSteps(t.id).map((s) => s.id)).toEqual([...t.steps]);
    }
    expect(() => tourDefinition("nope" as TourId)).toThrow();
  });

  it("the web placements (spec §12.1)", () => {
    const where = Object.fromEntries(
      TOUR_STEPS.map((s) => [
        s.id,
        s.kind === "note"
          ? `${s.route} note`
          : `${s.route} ${s.targets.map((t) => t.anchor).join(",")}`,
      ]),
    );
    expect(where).toEqual({
      today: "/ today-heading",
      "today-block": "/ today-block",
      logging: "/ today-start,today-day",
      "today-call": "/ today-call",
      "today-schedule": "/ today-schedule",
      "in-workout": "/ note",
      navigation: "/ nav-tabs",
      history: "/history nav-history,page-history",
      "history-open": "/history history-first-row",
      "edit-workout": "/history note",
      correct: "/history note",
      plan: "/plan nav-plan,page-plan",
      "plan-block": "/plan plan-block",
      "change-week": "/plan plan-change-week",
      "plan-resources": "/plan plan-resources",
      "plan-import": "/plan plan-import",
      "you-profile": "/you you-title",
      friends: "/you you-friends",
      shared: "/you you-shared",
      "share-structure": "/you note",
      settings: "/you nav-settings,you-settings",
      privacy: "/you nav-settings,you-settings",
      help: "/you nav-help,you-help",
    });
  });

  it("each tour is linked from its article, which names it back", () => {
    for (const t of TOURS) {
      const article = HELP_ARTICLES.find((a) => a.id === t.articleId);
      expect([t.id, article?.tour]).toEqual([t.id, t.id]);
    }
  });

  it("the stated lengths and the card's spoken label (design §21)", () => {
    const first = tourDefinition("first-workout");
    expect(tourLengthWords(first)).toBe("60-second");
    expect(tourCardLabel(first)).toBe(
      "Your first workout, 60-second tour, replay any time",
    );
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

  // Overload 2.0 A5 (OVE-365): design §23 is the step table for the five
  // tours. A row with words is the step's words; a row whose body is a
  // parenthesis ("(shipped words)", "(A4 words)") keeps the earlier pitch's
  // words above.
  const a5 = fs.readFileSync(
    path.join(
      MONOREPO_ROOT,
      "docs/pitches/overload-2-0/o2-a5-help-learning-center/design.md",
    ),
    "utf8",
  );
  const a5Section = a5.slice(
    a5.indexOf("## 23. User guidance"),
    a5.indexOf("## 24."),
  );
  const a5Rows = a5Section
    .split("\n")
    .filter((l) => /^\| `[a-z-]+` \|/.test(l))
    .map((l) => {
      const cols = l
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim());
      return { id: cols[0].replace(/`/g, ""), title: cols[1], body: cols[2] };
    });

  it("design §23 lists every step, and only the steps", () => {
    expect(a5Rows.map((r) => r.id).sort()).toEqual(
      TOUR_STEPS.map((s) => s.id).sort(),
    );
  });

  it.each(TOUR_STEPS.map((s) => [s.id, s]))(
    "%s: title and every body match",
    (_id, step) => {
      const row = a5Rows.find((r) => r.id === step.id)!;
      expect(row.title).toBe(step.title);
      if (!row.body.startsWith("(")) {
        expect(step.body).toBe(row.body);
        expect(step.targets.every((t) => t.body === undefined)).toBe(true);
        return;
      }
      // Shipped words: the earlier design docs' rows, as before A5.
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

  it("RD-A5-48: the share step says exactly what is shared, and the block step names the deload week", () => {
    const share = TOUR_STEPS.find((s) => s.id === "share-structure")!;
    expect(share.body).toBe(
      "A finished workout shares its exercises, their order and set counts. A planned workout or block shares its exercises with planned sets and reps. Never what you lifted, your dates or your gyms.",
    );
    const block = TOUR_STEPS.find((s) => s.id === "today-block")!;
    expect(block.body).toMatch(/the planned deload week/);
    expect(block.body).not.toMatch(/\b(green|blue|orange|red|colou?r)\b/i);
  });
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

  it("A5: the Settings step points at the gear on You, and Settings → Take a tour opens Help at Guided tours", () => {
    expect(step("settings").route).toBe("/you");
    // Overload 2.0 B (RD-B-78): from 1024 px You draws no gear, so the
    // sidebar's gear (on your account row) comes first; on a phone and the
    // rail, You's gear. The words stay A5's.
    expect(step("settings").targets).toEqual([
      { anchor: "nav-settings", side: "right" },
      { anchor: "you-settings" },
    ]);
    expect(step("privacy").targets).toEqual([
      { anchor: "nav-settings", side: "right" },
      { anchor: "you-settings" },
    ]);
    const nav = fs.readFileSync(
      path.join(SRC, "components/shell/app-nav.tsx"),
      "utf8",
    );
    // On the sidebar's gear, which shows from 1024 px only.
    expect(nav).toMatch(
      /href=\{SETTINGS_LINK\.href\}[\s\S]{0,400}\{\.\.\.tourAnchor\("nav-settings"\)\}[\s\S]{0,40}className="hidden [^"]*lg:grid"/,
    );
    const header = fs.readFileSync(
      path.join(SRC, "components/profile/profile-header.tsx"),
      "utf8",
    );
    // You's capsules: the bar goes from 1024, the "?" from 768.
    expect(header).toMatch(/md:absolute md:top-0 md:right-0 lg:hidden/);
    expect(header).toMatch(
      /\{\.\.\.tourAnchor\("you-help"\)\}\s*className=\{cn\(CAPSULE, "md:hidden"\)\}/,
    );
    expect(header).toMatch(
      /\{\.\.\.tourAnchor\("you-settings"\)\}\s*className=\{CAPSULE\}/,
    );
    expect(step("settings").body).toBe(
      "Your account, appearance and data live behind the gear on You. Take a tour in Settings opens Guided tours, where any tour replays.",
    );
    const row = fs.readFileSync(
      path.join(SRC, "components/settings/take-tour-row.tsx"),
      "utf8",
    );
    expect(row).toContain('TAKE_TOUR_HREF = "/you/help?section=tours"');
    expect(row).toMatch(/href=\{TAKE_TOUR_HREF\}/);
    expect(row).not.toMatch(/useTour|\.start\(/);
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
    // Help & guides in the footer (A5): the rail and sidebar only.
    expect(rail).toMatch(/tourAnchor\(l\.tourAnchor\)/);
  });
});
