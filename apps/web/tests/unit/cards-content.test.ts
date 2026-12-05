import {
  CARD_DEFAULT_SELECTION,
  CARD_BACKGROUNDS,
  CARD_DEFAULT_BACKGROUND,
  CARD_DEFAULT_TEMPLATE,
  CARD_PIXELS,
  CARD_TEMPLATES,
  cardStats,
  cardFileName,
  cardImageFormat,
  cardLines,
  cardSummary,
  CARD_PHOTO_MAX_PIXELS,
  coverResize,
  formatCardDate,
  sameCardContent,
  type CardSelection,
} from "@overload/shared/cards/content";
import { CARD_COPY } from "@overload/shared/cards/copy";
import type {
  GoalCardSourceDto,
  SetCardSourceDto,
} from "@overload/shared/contracts/cards";

/**
 * Pitch 28 — the card content model (spec §8, §14.4). What a card draws comes
 * only from `cardLines`; identity is off by default; nothing the lifter
 * didn't choose, and nothing a card must never show, reaches the lines.
 */

const goal: GoalCardSourceDto = {
  kind: "goal",
  goalId: "11111111-1111-4111-8111-111111111111",
  exerciseName: "Barbell Bench Press",
  targetWeightLbs: 315,
  targetReps: 1,
  achieved: { weightLbs: 320, reps: 1 },
  reachedOnIso: "2026-11-30",
  identity: { displayName: "Troy R.", username: "troy" },
};

const set: SetCardSourceDto = {
  kind: "set",
  loggedSetId: "22222222-2222-4222-8222-222222222222",
  loggedSessionId: "33333333-3333-4333-8333-333333333333",
  exerciseName: "Hack Squat",
  weightLbs: 1002.5,
  reps: 8,
  performedOnIso: "2026-12-01",
  identity: { displayName: "Troy R.", username: "troy" },
};

const ALL_SELECTIONS: CardSelection[] = [];
for (let mask = 0; mask < 16; mask++) {
  ALL_SELECTIONS.push({
    date: Boolean(mask & 1),
    achieved: Boolean(mask & 2),
    displayName: Boolean(mask & 4),
    username: Boolean(mask & 8),
  });
}

describe("defaults", () => {
  it("identity is off; date and the achieved line are on; no branding switch (RD-27)", () => {
    expect(CARD_DEFAULT_SELECTION).toEqual({
      date: true,
      achieved: true,
      displayName: false,
      username: false,
    });
    expect(Object.keys(CARD_DEFAULT_SELECTION)).not.toContain("branding");
    expect(Object.keys(CARD_COPY.switches)).not.toContain("branding");
    const lines = cardLines(goal, CARD_DEFAULT_SELECTION);
    expect(JSON.stringify(lines)).not.toMatch(/Troy|@troy/);
  });
});

describe("goal card lines", () => {
  it("draws the target, the achieved set, and the completion date", () => {
    expect(cardLines(goal, CARD_DEFAULT_SELECTION)).toEqual({
      eyebrow: "GOAL REACHED",
      name: "Barbell Bench Press",
      result: "315 lb × 1",
      stats: [
        { label: "WEIGHT", value: "315", unit: "lb" },
        { label: "REPS", value: "1", unit: null },
      ],
      second: "Reached with 320 lb × 1",
      meta: "Reached Nov 30, 2026",
    });
  });

  it("identity appears only when chosen and present", () => {
    const all = {
      ...CARD_DEFAULT_SELECTION,
      displayName: true,
      username: true,
    };
    expect(cardLines(goal, all).meta).toBe(
      "Reached Nov 30, 2026 · Troy R. · @troy",
    );
    const blank = { ...goal, identity: { displayName: "  ", username: null } };
    expect(cardLines(blank, all).meta).toBe("Reached Nov 30, 2026");
    expect(cardLines(blank, { ...all, date: false }).meta).toBeNull();
  });

  it("no achieved line when switched off or when none reaches it any more", () => {
    expect(
      cardLines(goal, { ...CARD_DEFAULT_SELECTION, achieved: false }).second,
    ).toBeNull();
    expect(
      cardLines({ ...goal, achieved: null }, CARD_DEFAULT_SELECTION).second,
    ).toBeNull();
  });
});

describe("set card lines", () => {
  it("draws the set exactly, without a thousands separator", () => {
    expect(cardLines(set, CARD_DEFAULT_SELECTION)).toEqual({
      eyebrow: "LOGGED SET",
      name: "Hack Squat",
      result: "1002.5 lb × 8",
      stats: [
        { label: "WEIGHT", value: "1002.5", unit: "lb" },
        { label: "REPS", value: "8", unit: null },
      ],
      second: null,
      meta: "Dec 1, 2026",
    });
  });

  it("a bodyweight set shows reps and 'Bodyweight'", () => {
    const bw = { ...set, weightLbs: null, reps: 1 };
    expect(cardLines(bw, CARD_DEFAULT_SELECTION)).toMatchObject({
      result: "1 rep",
      stats: [
        { label: "LOAD", value: "Bodyweight", unit: null, word: true },
        { label: "REPS", value: "1", unit: null },
      ],
      second: "Bodyweight",
    });
    expect(cardLines({ ...bw, reps: 12 }, CARD_DEFAULT_SELECTION).result).toBe(
      "12 reps",
    );
  });

  it("the 'achieved' switch never affects a set card", () => {
    expect(
      cardLines(set, { ...CARD_DEFAULT_SELECTION, achieved: false }),
    ).toEqual(cardLines(set, CARD_DEFAULT_SELECTION));
  });
});

describe("privacy: only drawable fields reach the lines", () => {
  const SENTINELS = {
    goalId: "SENTINEL-GOAL-ID",
    loggedSetId: "SENTINEL-SET-ID",
    loggedSessionId: "SENTINEL-SESSION-ID",
  };
  // Fields a source could be (wrongly) widened with: must never be drawn.
  const extra = {
    email: "sentinel@example.test",
    firstName: "SENTINEL-FIRST",
    lastName: "SENTINEL-LAST",
    gymName: "SENTINEL-GYM",
    rir: 7,
    sessionName: "SENTINEL-PLAN",
    userId: "SENTINEL-USER",
  };

  it.each(ALL_SELECTIONS.map((s) => [JSON.stringify(s), s] as const))(
    "selection %s draws no id, no unselected identity, and no extra field",
    (_label, selection) => {
      for (const source of [
        { ...goal, goalId: SENTINELS.goalId, ...extra },
        {
          ...set,
          loggedSetId: SENTINELS.loggedSetId,
          loggedSessionId: SENTINELS.loggedSessionId,
          ...extra,
        },
      ]) {
        const lines = cardLines(source, selection);
        const text = JSON.stringify(lines) + cardSummary(lines);
        expect(text).not.toMatch(/SENTINEL|sentinel@/);
        if (!selection.displayName) expect(text).not.toContain("Troy R.");
        if (!selection.username) expect(text).not.toContain("@troy");
        if (!selection.date) expect(text).not.toMatch(/2026/);
        // Never a record label, a percentage, or an e1RM (RD-8).
        expect(text).not.toMatch(/\bPR\b|record|\bbest\b|%|e1RM/i);
      }
    },
  );
});

describe("accessible summary", () => {
  it("reads exactly what is drawn, in order, with spoken units", () => {
    expect(cardSummary(cardLines(goal, CARD_DEFAULT_SELECTION))).toBe(
      "Progress card. Goal reached. Barbell Bench Press. 315 pounds, 1 rep. Reached with 320 pounds, 1 rep. Reached Nov 30, 2026. Overload",
    );
    expect(
      cardSummary(
        cardLines(set, {
          ...CARD_DEFAULT_SELECTION,
          date: false,
        }),
      ),
    ).toBe(
      "Progress card. Logged set. Hack Squat. 1002.5 pounds, 8 reps. Overload",
    );
  });
});

describe("freshness", () => {
  it("is the same for the same drawable content and different after any change", () => {
    expect(sameCardContent(set, { ...set })).toBe(true);
    expect(sameCardContent(set, { ...set, reps: 9 })).toBe(false);
    expect(sameCardContent(set, { ...set, exerciseName: "Leg Press" })).toBe(
      false,
    );
    expect(sameCardContent(set, { ...set, performedOnIso: "2026-12-02" })).toBe(
      false,
    );
    expect(
      sameCardContent(set, {
        ...set,
        identity: { displayName: "New", username: "troy" },
      }),
    ).toBe(false);
    expect(sameCardContent(goal, { ...goal, achieved: null })).toBe(false);
    expect(sameCardContent(goal, set)).toBe(false);
  });
});

describe("export", () => {
  it("PNG for Dark and Light, JPEG for Photo, PNG (the overlay) for Video", () => {
    expect(cardImageFormat("dark")).toEqual({
      mime: "image/png",
      extension: "png",
      quality: undefined,
    });
    expect(cardImageFormat("light").mime).toBe("image/png");
    expect(cardImageFormat("photo")).toEqual({
      mime: "image/jpeg",
      extension: "jpg",
      quality: 0.92,
    });
    // The transparent overlay composited onto every frame (RD-28).
    expect(cardImageFormat("video").mime).toBe("image/png");
  });

  it("names the file by type and date only", () => {
    expect(cardFileName(goal, "png")).toBe("overload-goal-2026-11-30.png");
    expect(cardFileName(set, "jpg")).toBe("overload-set-2026-12-01.jpg");
    expect(cardFileName(set, "mp4")).toBe("overload-set-2026-12-01.mp4");
    expect(cardFileName(set, "webm")).toBe("overload-set-2026-12-01.webm");
    expect(cardFileName({ ...set, performedOnIso: "../x" }, "png")).toBe(
      "overload-set-card.png",
    );
  });

  it("formats a calendar date without shifting it", () => {
    expect(formatCardDate("2026-01-01")).toBe("Jan 1, 2026");
    expect(formatCardDate("2026-12-31")).toBe("Dec 31, 2026");
  });

  it("downscales a photo only to twice the size that covers the card", () => {
    expect(CARD_PIXELS).toEqual({ width: 1080, height: 1920 });
    // Twice the cover size, so a zoomed photo stays sharp (R3, RD-60).
    // A 48 MP landscape: twice its cover size would be 19.7 MP, so it keeps
    // the 16.7 MP budget instead, in its own shape.
    const big = coverResize(8064, 6048)!;
    expect(big.width * big.height).toBeLessThanOrEqual(CARD_PHOTO_MAX_PIXELS);
    expect(big.width / big.height).toBeCloseTo(8064 / 6048, 3);
    expect(big.height).toBeGreaterThanOrEqual(1920);
    expect(coverResize(6048, 8064)).toEqual({ width: 2880, height: 3840 });
    // A 12 MP landscape is within twice the cover size (kept as is); the
    // portrait one comes down to twice the card.
    expect(coverResize(4032, 3024)).toBeNull();
    expect(coverResize(3024, 4032)).toEqual({ width: 2880, height: 3840 });
    expect(coverResize(800, 600)).toBeNull();
    // A panorama: twice its cover size would be 57.6 MP; capped, in shape,
    // and still covering the card at 1× (review R3).
    const pano = coverResize(16000, 3600)!;
    expect(pano.width * pano.height).toBeLessThanOrEqual(CARD_PHOTO_MAX_PIXELS);
    expect(pano.width / pano.height).toBeCloseTo(16000 / 3600, 2);
    expect(pano.height).toBeGreaterThanOrEqual(1920);
    // So wide its cover size alone passes the budget: the cover size wins,
    // or Fill at 1× would show an empty band.
    const strip = coverResize(40000, 3000)!;
    expect(strip.height).toBe(1920);
    expect(strip.width).toBe(25600);
    expect(coverResize(0, 100)).toBeNull();
  });
});

describe("words", () => {
  it("the export note promises nothing it can't keep", () => {
    expect(CARD_COPY.exportNote).toBe(
      "Only what's on the card is in the image. Once shared, it can't be taken back.",
    );
  });
});

describe("templates and backgrounds (R1, RD-25, RD-26)", () => {
  it("three templates and four backgrounds, Classic on Dark by default", () => {
    expect(CARD_TEMPLATES).toEqual(["classic", "spotlight", "panel"]);
    expect(CARD_BACKGROUNDS).toEqual(["dark", "light", "photo", "video"]);
    expect(CARD_DEFAULT_TEMPLATE).toBe("classic");
    expect(CARD_DEFAULT_BACKGROUND).toBe("dark");
    for (const t of CARD_TEMPLATES) expect(CARD_COPY.templates[t]).toBeTruthy();
  });

  it("the scoreboard stats are the result split, from the same numbers (RD-51)", () => {
    expect(cardStats(310, 11)).toEqual([
      { label: "WEIGHT", value: "310", unit: "lb" },
      { label: "REPS", value: "11", unit: null },
    ]);
    expect(cardStats(1002.5, 1)[0]).toEqual({
      label: "WEIGHT",
      value: "1002.5",
      unit: "lb",
    });
    // Bodyweight: the LOAD column says it once, then the reps.
    expect(cardStats(null, 12)).toEqual([
      { label: "LOAD", value: "Bodyweight", unit: null, word: true },
      { label: "REPS", value: "12", unit: null },
    ]);
    for (const source of [goal, set, { ...set, weightLbs: null }]) {
      const l = cardLines(source, CARD_DEFAULT_SELECTION);
      const reps = l.stats.find((st) => st.label === "REPS")!;
      const weight = l.stats.find((st) => st.label === "WEIGHT");
      expect(
        weight
          ? `${weight.value} ${weight.unit} × ${reps.value}`
          : `${reps.value} ${reps.value === "1" ? "rep" : "reps"}`,
      ).toBe(l.result);
    }
    // A goal's scoreboard is its target, never the achieved set.
    expect(
      cardLines(goal, CARD_DEFAULT_SELECTION).stats.map((s) => s.value),
    ).toEqual([String(goal.targetWeightLbs), String(goal.targetReps)]);
  });

  it("the summary always names Overload: branding is on every card (RD-27)", () => {
    for (const selection of ALL_SELECTIONS) {
      for (const source of [goal, set]) {
        expect(cardSummary(cardLines(source, selection))).toMatch(
          /\. Overload$/,
        );
      }
    }
  });
});
