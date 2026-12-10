import fs from "node:fs";
import path from "node:path";
import { assertIphoneWords } from "@overload/shared/billing/iphone-words";
import {
  EXPLORE_PRO,
  LOCK_COPY,
  PLAN_CHECK_COPY,
  PRO_NOTE,
  PRO_NOTE_DISMISS_KEY,
  PRO_NOTE_SURFACES,
} from "@overload/shared/entitlements/copy";
import { LOGGED_EXERCISES_COPY } from "@overload/shared/progression/logged-exercise-list";
import { SPOTLIGHT_COPY } from "@overload/shared/progression/spotlight-display";
import { walkTs, WEB_SRC } from "../support/code-roots";

/**
 * Overload 2.0 A6 (spec §6.2, §7.1, §15; design §5 to §7; RD-A6-3, RD-A6-8,
 * RD-A6-18): every Pro note, lock line and plan-check line, once.
 */
describe("PRO_NOTE (design §5)", () => {
  it("pins one sentence per surface", () => {
    expect(PRO_NOTE).toEqual({
      todayPlan: {
        message:
          "Progress, hold, and deload calls, with the weight to try, are part of Pro.",
      },
      exerciseCard: {
        message:
          "Progress, hold, and deload calls for this lift are part of Pro.",
      },
      dayComplete: {
        message: "What to do next time on each lift, and why, is part of Pro.",
      },
      historyExercises: {
        title: "Calls are part of Pro.",
        message:
          "See whether to progress, hold, or deload each lift, based on your training history.",
      },
      exerciseHistory: {
        message:
          "Strength insights are part of Pro: estimated strength trends, personal-record insights, and progression calls from your history.",
      },
    });
    expect([...PRO_NOTE_SURFACES].sort()).toEqual(Object.keys(PRO_NOTE).sort());
  });

  it("History → Exercises references the already-shared words", () => {
    expect(PRO_NOTE.historyExercises.title).toBe(
      LOGGED_EXERCISES_COPY.proNoteTitle,
    );
    expect(PRO_NOTE.historyExercises.message).toBe(
      LOGGED_EXERCISES_COPY.proNoteBody,
    );
  });
});

describe("LOCK_COPY (design §6)", () => {
  it("pins the lock lines, with the Spotlight's from SPOTLIGHT_COPY", () => {
    expect(LOCK_COPY).toEqual({
      spotlight: "The e1RM trend and today's call are part of Pro.",
      spotlightBodyweight: "The trend and today's call are part of Pro.",
      planImport: "Importing a written plan is part of Pro.",
      trend: "The e1RM and weight trends are part of Pro.",
      tile: "Part of Pro",
      spokenSuffix: ", part of Pro",
    });
    expect(LOCK_COPY.spotlight).toBe(SPOTLIGHT_COPY.locked);
    expect(LOCK_COPY.spotlightBodyweight).toBe(SPOTLIGHT_COPY.lockedBodyweight);
    expect(EXPLORE_PRO).toBe("Explore Pro");
  });
});

describe("PLAN_CHECK_COPY (spec §6.2)", () => {
  it("pins the words", () => {
    expect(PLAN_CHECK_COPY).toEqual({
      title: "Couldn't check your plan.",
      body: "Logging and your history work as usual.",
      retry: "Retry",
      retrying: "Retrying…",
      workoutCalls: "Couldn't load the calls for this workout.",
      todayCalls: "Couldn't load today's calls.",
      todayCallsRetryHint: "Loads today's calls again",
      insights: "Couldn't load your strength insights.",
      listCalls: "Couldn't load the calls for your exercises.",
      card: "Couldn't load the call for this lift.",
      summary: "Couldn't load next-time calls.",
    });
  });

  it.each(Object.entries(PLAN_CHECK_COPY))(
    "%s names no plan: unknown is never Free (RD-A6-7)",
    (_key, words) => {
      expect(words).not.toMatch(/free|pro\b|locked/i);
    },
  );
});

describe("PRO_NOTE_DISMISS_KEY (RD-A6-18)", () => {
  it("holds the five shipped web keys, so earlier dismissals carry over", () => {
    expect(PRO_NOTE_DISMISS_KEY).toEqual({
      todayPlan: "today-plan",
      exerciseCard: "exercise-card",
      dayComplete: "day-complete",
      historyExercises: "history-exercises",
      exerciseHistory: "exercise-page",
    });
  });

  it("the web has no other dismissal key: one storage prefix, and every note's surface is in the map", () => {
    const files = walkTs(WEB_SRC);
    const prefix = files.filter((f) =>
      fs.readFileSync(f, "utf8").includes("overload.upgradeNote.dismissed."),
    );
    expect(prefix.map((f) => path.relative(WEB_SRC, f))).toEqual([
      path.join("components", "billing", "upgrade-note.tsx"),
    ]);

    // A6 PR 4: every note names its shared surface, and the note stores its
    // dismissal under that surface's shipped key (`PRO_NOTE_DISMISS_KEY`).
    const used = new Set<string>();
    for (const f of files) {
      const src = fs.readFileSync(f, "utf8");
      for (const m of src.matchAll(/<UpgradeNote\b/g)) {
        const props = src.slice(m.index, src.indexOf("/>", m.index));
        const surface = /surface="([^"]+)"/.exec(props);
        expect([f, surface?.[1] ?? null]).toEqual([f, expect.any(String)]);
        used.add(surface![1]);
      }
    }
    expect([...used].sort()).toEqual([...PRO_NOTE_SURFACES].sort());
    const note = fs.readFileSync(
      path.join(WEB_SRC, "components", "billing", "upgrade-note.tsx"),
      "utf8",
    );
    expect(note).toContain(
      "`overload.upgradeNote.dismissed.${PRO_NOTE_DISMISS_KEY[surface]}`",
    );
  });
});

describe("the purchase guard over every value (spec §9.3)", () => {
  it("no note, lock or plan-check line carries a purchase word", () => {
    const all = [
      ...Object.values(PRO_NOTE).flatMap((n) =>
        n.title ? [n.title, n.message] : [n.message],
      ),
      ...Object.values(LOCK_COPY),
      ...Object.values(PLAN_CHECK_COPY),
      EXPLORE_PRO,
    ];
    expect(all.length).toBeGreaterThan(20);
    for (const w of all) expect(() => assertIphoneWords(w)).not.toThrow();
  });
});
