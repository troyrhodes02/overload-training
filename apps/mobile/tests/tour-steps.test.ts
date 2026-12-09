/**
 * Pitch 21k spec §7.3 (RD-2, RD-3, RD-24) and Overload 2.0 A5 spec §12.1
 * (OVE-365): the native anchor map over the shared tours and their words.
 */
import fs from "node:fs";
import path from "node:path";
import {
  TOUR_CONTENT,
  TOUR_LOGGING_NO_START_BODY,
  TOUR_NATIVE_BODIES,
} from "@overload/shared/tour/content";
import {
  FIRST_RUN_TOUR,
  TOUR_IDS,
  TOURS,
  type TourId,
} from "@overload/shared/tour/tours";
import {
  nativeTourSteps,
  TOUR_ANCHORS,
  WEB_ONLY_TOUR_STEPS,
} from "../src/tour/steps";
import { TOUR_TAB_PATHS } from "../src/tour/types";

const SRC = path.resolve(__dirname, "..", "src");
function walk(dir: string, acc: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, acc);
    else if (/\.tsx?$/.test(e.name)) acc.push(full);
  }
  return acc;
}

/** Each tour on iPhone: [step id, tab, kind, anchors]. */
const EXPECTED: Record<TourId, [string, string, string, string[]][]> = {
  "first-workout": [
    ["today", "today", "anchored", ["today-header"]],
    ["today-block", "today", "anchored", ["today-block"]],
    ["logging", "today", "anchored", ["today-start", "today-day"]],
    ["today-call", "today", "anchored", ["today-call"]],
    ["today-schedule", "today", "anchored", ["today-schedule"]],
    ["in-workout", "today", "note", []],
  ],
  "fix-logged-workout": [
    ["history", "history", "anchored", ["history-header"]],
    ["history-open", "history", "anchored", ["history-first-row"]],
    ["edit-workout", "history", "note", []],
    ["correct", "history", "note", []],
  ],
  // plan-import is web-only: the phone's Plan your week has four steps.
  "plan-week": [
    ["plan", "plan", "anchored", ["plan-header"]],
    ["plan-block", "plan", "anchored", ["plan-block"]],
    ["change-week", "plan", "anchored", ["plan-change-week"]],
    ["plan-resources", "plan", "anchored", ["plan-resources"]],
  ],
  "share-friend": [
    ["you-profile", "more", "anchored", ["more-header"]],
    ["friends", "more", "anchored", ["more-friends"]],
    ["shared", "more", "anchored", ["more-shared"]],
    ["share-structure", "more", "note", []],
    ["privacy", "more", "anchored", ["more-settings"]],
  ],
  "whats-moved": [
    ["today", "today", "anchored", ["today-header"]],
    ["navigation", "today", "note", []],
    ["history", "history", "anchored", ["history-header"]],
    ["plan-resources", "plan", "anchored", ["plan-resources"]],
    ["settings", "more", "anchored", ["more-settings"]],
    ["help", "more", "anchored", ["more-help"]],
  ],
};

describe("the native tours (A5 spec §12.1)", () => {
  it.each(TOUR_IDS.map((id) => [id]))(
    "%s: the shared tour's steps in order, placed for iOS",
    (id) => {
      const steps = nativeTourSteps(id);
      expect(
        steps.map((s) => [s.id, s.tab, s.kind, s.targets.map((t) => t.anchor)]),
      ).toEqual(EXPECTED[id]);
      const shared = TOURS.find((t) => t.id === id)!.steps.filter(
        (s) => !WEB_ONLY_TOUR_STEPS.includes(s),
      );
      expect(steps.map((s) => s.id)).toEqual(shared);
    },
  );

  it("only plan import is web-only, and every shared step is used by some tour", () => {
    expect(WEB_ONLY_TOUR_STEPS).toEqual(["plan-import"]);
    const used = new Set(TOURS.flatMap((t) => t.steps as readonly string[]));
    expect(TOUR_CONTENT.map((s) => s.id).filter((id) => !used.has(id))).toEqual(
      [],
    );
  });

  it("only Calls is skipped when absent (design §13: Pro accounts with a call; RD-A5-124)", () => {
    const optional = new Set(
      TOUR_IDS.flatMap((id) =>
        nativeTourSteps(id)
          .filter((s) => s.optional)
          .map((s) => s.id),
      ),
    );
    expect([...optional]).toEqual(["today-call"]);
    // Every other anchored step still falls back to words (design §13, §23).
    const history = nativeTourSteps("fix-logged-workout").find(
      (s) => s.id === "history-open",
    )!;
    expect(history.optional).toBeUndefined();
  });

  it("the first-run tour is Your first workout (RD-A5-18)", () => {
    expect(FIRST_RUN_TOUR).toBe("first-workout");
    expect(TOURS.find((t) => t.id === FIRST_RUN_TOUR)!.title).toBe(
      "Your first workout",
    );
  });

  it("use the shared words: titles verbatim, bodies verbatim or the shared native adaptation", () => {
    for (const id of TOUR_IDS) {
      for (const step of nativeTourSteps(id)) {
        const shared = TOUR_CONTENT.find((s) => s.id === step.id)!;
        expect(step.title).toBe(shared.title);
        const native = (TOUR_NATIVE_BODIES as Record<string, string>)[step.id];
        expect(step.body).toBe(native ?? shared.body);
      }
    }
    const logging = nativeTourSteps("first-workout").find(
      (s) => s.id === "logging",
    )!;
    expect(logging.fallbackBody).toBe(TOUR_LOGGING_NO_START_BODY);
  });

  it("notes never point; every anchored step names a target and a place", () => {
    for (const id of TOUR_IDS) {
      for (const step of nativeTourSteps(id)) {
        expect(Object.keys(TOUR_TAB_PATHS)).toContain(step.tab);
        if (step.kind === "note") {
          expect(step.targets).toEqual([]);
          continue;
        }
        expect(step.targets.length).toBeGreaterThan(0);
        expect(step.where.length).toBeGreaterThan(0);
        for (const t of step.targets) {
          expect(TOUR_ANCHORS).toContain(t.anchor);
          expect(t.label).toMatch(/^the |^today's /);
        }
      }
    }
  });

  it("every registered anchor is used by some tour", () => {
    const used = new Set(
      TOUR_IDS.flatMap((id) =>
        nativeTourSteps(id).flatMap((s) => s.targets.map((t) => t.anchor)),
      ),
    );
    expect(TOUR_ANCHORS.filter((a) => !used.has(a))).toEqual([]);
  });

  it("Settings points at You's gear and says Take a tour opens Guided tours", () => {
    const settings = nativeTourSteps("whats-moved").find(
      (s) => s.id === "settings",
    )!;
    expect(settings.body).toBe(
      "Your account, appearance and data live behind this gear. Take a tour in Settings opens Guided tours, where any tour replays.",
    );
    expect(settings.targets).toEqual([
      { anchor: "more-settings", label: "the Settings button" },
    ]);
    expect([settings.tab, settings.where]).toEqual(["more", "You"]);
  });
});

describe("the anchors in the source", () => {
  const files = walk(SRC).filter(
    (f) => !f.includes(`${path.sep}tour${path.sep}`),
  );
  const uses = (name: string) =>
    files.filter((f) => {
      const code = fs.readFileSync(f, "utf8");
      return (
        code.includes(`name="${name}"`) || code.includes(`tourAnchor="${name}"`)
      );
    });

  it.each(TOUR_ANCHORS.map((a) => [a]))(
    "%s is rendered by exactly one screen",
    (name) => {
      expect(uses(name).map((f) => path.relative(SRC, f))).toHaveLength(1);
    },
  );

  it("removed anchors are gone from the screens", () => {
    for (const name of ["goals-header", "plan-exercises", "plan-gyms"]) {
      expect(uses(name)).toEqual([]);
    }
  });

  it("You's header, Help and Settings buttons carry their anchors", () => {
    const you = fs.readFileSync(
      path.join(SRC, "app", "(tabs)", "more", "index.tsx"),
      "utf8",
    );
    expect(you).toMatch(
      /<TourAnchor name="more-settings">\s*<HeaderButton\s+symbol="gearshape"\s+label="Settings"/,
    );
    expect(you).toMatch(
      /<TourAnchor name="more-help">\s*<HeaderButton\s+symbol="questionmark\.circle"\s+label="Help"/,
    );
  });

  it("no tour sentence is written outside the shared package", () => {
    const sentences = [
      ...TOUR_CONTENT.map((s) => s.body),
      ...Object.values(TOUR_NATIVE_BODIES),
      TOUR_LOGGING_NO_START_BODY,
    ];
    for (const f of walk(SRC)) {
      const code = fs.readFileSync(f, "utf8");
      for (const sentence of sentences) {
        expect([
          path.relative(SRC, f),
          code.includes(sentence.slice(0, 40)),
        ]).toEqual([path.relative(SRC, f), false]);
      }
    }
  });
});
