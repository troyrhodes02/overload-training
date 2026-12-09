import {
  bestSetOf,
  chooseSpotlight,
  isNewBest,
  spotlightChange,
  spotlightSentence,
} from "@overload/shared/progression/spotlight";
import {
  changeTone,
  spotlightCallLine,
  spotlightFigure,
  spotlightPill,
  spotlightSourceLine,
} from "@overload/shared/progression/spotlight-display";
import type { SpotlightDto } from "@overload/shared/contracts/views";

/**
 * Overload 2.0 A3 Spotlight (OVE-352; spec §12, §16): the pure rules — which
 * lift is featured, what a new best set is, the change over the window, and
 * the one accessible sentence — plus the shared display words both clients
 * draw from.
 */

describe("chooseSpotlight", () => {
  const today = [
    { exerciseId: "bench", tag: "progress" as const },
    { exerciseId: "press", tag: "deload" as const },
    { exerciseId: "fly", tag: "stalled" as const },
  ];
  const lastWorkout = [
    { exerciseId: "row", newBest: false },
    { exerciseId: "curl", newBest: true },
    { exerciseId: "squat", newBest: true },
  ];

  it("rule 1: a deload or flat-trend lift today wins, first in workout order", () => {
    expect(chooseSpotlight({ today, lastWorkout }, { insights: true })).toEqual(
      { exerciseId: "press", rule: 1 },
    );
    const flatFirst = [today[2], today[1]];
    expect(
      chooseSpotlight({ today: flatFirst, lastWorkout }, { insights: true }),
    ).toEqual({ exerciseId: "fly", rule: 1 });
  });

  it("rule 2: a new best set beats a progress call; ties go to the last workout's order", () => {
    expect(
      chooseSpotlight({ today: [today[0]], lastWorkout }, { insights: true }),
    ).toEqual({ exerciseId: "curl", rule: 2 });
  });

  it("rule 3: a progress lift today when nothing is flagged and no best was set", () => {
    expect(
      chooseSpotlight(
        {
          today: [{ exerciseId: "x", tag: null }, today[0]],
          lastWorkout: [{ exerciseId: "row", newBest: false }],
        },
        { insights: true },
      ),
    ).toEqual({ exerciseId: "bench", rule: 3 });
  });

  it("rule 4: the first lift of the last workout; a rest day has no today candidates", () => {
    expect(
      chooseSpotlight(
        { today: [], lastWorkout: [{ exerciseId: "row", newBest: false }] },
        { insights: true },
      ),
    ).toEqual({ exerciseId: "row", rule: 4 });
  });

  it("nothing finished: no Spotlight", () => {
    expect(
      chooseSpotlight({ today, lastWorkout: [] }, { insights: false }),
    ).toBeNull();
  });

  it("Free skips rules 1 and 3 even when tags are supplied, and never reads them", () => {
    const read = jest.fn(() => "deload" as const);
    const trapped = [
      {
        exerciseId: "press",
        get tag() {
          return read();
        },
      },
    ];
    expect(
      chooseSpotlight(
        {
          today: trapped,
          lastWorkout: [{ exerciseId: "row", newBest: false }],
        },
        { insights: false },
      ),
    ).toEqual({ exerciseId: "row", rule: 4 });
    expect(read).not.toHaveBeenCalled();
    expect(
      chooseSpotlight({ today, lastWorkout }, { insights: false }),
    ).toEqual({ exerciseId: "curl", rule: 2 });
  });
});

describe("isNewBest and bestSetOf", () => {
  it("a strictly higher e1RM is new; an equal one is not", () => {
    expect(
      isNewBest({ weightLbs: 205, reps: 8 }, { weightLbs: 200, reps: 8 }),
    ).toBe(true);
    expect(
      isNewBest({ weightLbs: 200, reps: 8 }, { weightLbs: 200, reps: 8 }),
    ).toBe(false);
    // Same e1RM by a different set (Epley): 240 × 1 vs 200 × 6 = 240.
    expect(
      isNewBest({ weightLbs: 240, reps: 1 }, { weightLbs: 200, reps: 6 }),
    ).toBe(false);
  });

  it("a first performance is never a new best", () => {
    expect(isNewBest({ weightLbs: 100, reps: 5 }, null)).toBe(false);
    expect(isNewBest(null, { weightLbs: 100, reps: 5 })).toBe(false);
  });

  it("bodyweight: strictly more reps", () => {
    const bw = { bodyweight: true };
    expect(
      isNewBest(
        { weightLbs: null, reps: 15 },
        { weightLbs: null, reps: 12 },
        bw,
      ),
    ).toBe(true);
    expect(
      isNewBest(
        { weightLbs: null, reps: 12 },
        { weightLbs: null, reps: 12 },
        bw,
      ),
    ).toBe(false);
  });

  it("bestSetOf uses the one best-set rule and keeps the earliest on a tie", () => {
    const sets = [
      { weightLbs: 100, reps: 10, setNumber: 1 },
      // 110 × 6 is lighter by e1RM (132) than 100 × 10 (133.3).
      { weightLbs: 110, reps: 6, setNumber: 2 },
      { weightLbs: 100, reps: 10, setNumber: 3 },
    ];
    expect(bestSetOf(sets, { bodyweight: false })).toBe(sets[0]);
    expect(
      bestSetOf(
        [
          { weightLbs: null, reps: 12, setNumber: 1 },
          { weightLbs: null, reps: 12, setNumber: 2 },
        ],
        { bodyweight: true },
      )?.setNumber,
    ).toBe(1);
    expect(
      bestSetOf([{ weightLbs: null, reps: 8 }], { bodyweight: false }),
    ).toBeNull();
  });
});

describe("spotlightChange", () => {
  const pt = (value: number, dateIso: string, scheduledDeload = false) => ({
    value,
    dateIso,
    scheduledDeload,
  });

  it("latest minus the first of the last eight points", () => {
    const pts = [
      pt(190, "2026-09-01"),
      pt(210, "2026-10-19"),
      pt(213, "2026-10-26"),
      pt(213, "2026-11-02"),
      pt(204, "2026-11-09", true),
      pt(217, "2026-11-16"),
      pt(221, "2026-11-23"),
      pt(224, "2026-11-30"),
      pt(228, "2026-12-07"),
    ];
    expect(spotlightChange(pts)).toEqual({
      amount: 18,
      sinceDateIso: "2026-10-19",
    });
  });

  it("scheduled-deload points are excluded at either end", () => {
    expect(
      spotlightChange([
        pt(150, "2026-10-01", true),
        pt(200, "2026-10-08"),
        pt(205, "2026-10-15"),
        pt(180, "2026-10-22", true),
      ]),
    ).toEqual({ amount: 5, sinceDateIso: "2026-10-08" });
  });

  it("fewer than two counted points: no change", () => {
    expect(spotlightChange([pt(200, "2026-10-08")])).toBeNull();
    expect(
      spotlightChange([pt(200, "2026-10-08"), pt(190, "2026-10-15", true)]),
    ).toBeNull();
  });

  it("neutral band: within ±1 lb, or no change in reps", () => {
    expect(changeTone(1, "lb")).toBe("flat");
    expect(changeTone(-1, "lb")).toBe("flat");
    expect(changeTone(2, "lb")).toBe("up");
    expect(changeTone(-2, "lb")).toBe("down");
    expect(changeTone(0, "reps")).toBe("flat");
    expect(changeTone(1, "reps")).toBe("up");
  });
});

const base: Omit<SpotlightDto, "accessibilityLabel"> = {
  exerciseId: "e1",
  exerciseName: "Barbell Bench Press",
  historyHref: "/exercises/e1",
  rule: 3,
  source: { kind: "today", dateIso: "2026-12-07", dateLabel: "Dec 7" },
  state: "progress",
  bodyweight: false,
  bestSet: {
    weightLbs: 180,
    reps: 8,
    dateIso: "2026-12-03",
    dateLabel: "Dec 3",
  },
  previousBest: null,
  value: { amount: 228, unit: "lb", caption: "Estimated 1RM" },
  change: { amount: 18, sinceDateIso: "2026-10-19", sinceLabel: "Oct 19" },
  sparkline: [
    { value: 210, scheduledDeload: false },
    { value: 228, scheduledDeload: false },
  ],
  call: {
    tag: "progress",
    recommendation: {
      kind: "progress",
      tone: "strong",
      action: "Try 185 lb today (+5 lb)",
      evidence: "8 reps on every set, 2 sessions running at Northside Strength",
    },
  },
  locked: null,
};
const dto = (over: Partial<SpotlightDto>): SpotlightDto => {
  const d = { ...base, ...over };
  return { ...d, accessibilityLabel: spotlightSentence(d) };
};

describe("spotlightSentence (design.md §10.5)", () => {
  it("Pro progress", () => {
    expect(spotlightSentence(base)).toBe(
      "Progress spotlight: Barbell Bench Press, estimated 1RM 228 pounds, up 18 since October 19. Progress: try 185 pounds today. Opens exercise history.",
    );
  });

  it("hold — trend flat and deload", () => {
    expect(
      spotlightSentence({
        ...base,
        state: "hold_flat",
        change: { ...base.change!, amount: 1 },
        call: {
          tag: "stalled",
          recommendation: {
            ...base.call!.recommendation!,
            kind: "hold",
            action: "Stay at 60 lb today",
          },
        },
      }),
    ).toBe(
      "Progress spotlight: Barbell Bench Press, estimated 1RM 228 pounds, no change since October 19. Hold, trend flat: stay at 60 pounds today. Opens exercise history.",
    );
    expect(
      spotlightSentence({
        ...base,
        state: "deload",
        change: { ...base.change!, amount: -9 },
        call: {
          tag: "deload",
          recommendation: {
            ...base.call!.recommendation!,
            kind: "deload",
            action: "Lower the weight today",
          },
        },
      }),
    ).toContain("down 9 since October 19. Deload: lower the weight today.");
  });

  it("new best set, with the previous best and an untagged next-time call", () => {
    expect(
      spotlightSentence({
        ...base,
        rule: 2,
        state: "new_best",
        exerciseName: "Seated Cable Rows",
        bestSet: {
          weightLbs: 205,
          reps: 8,
          dateIso: "2026-12-03",
          dateLabel: "Dec 3",
        },
        previousBest: {
          weightLbs: 200,
          reps: 8,
          dateIso: "2026-11-21",
          dateLabel: "Nov 21",
        },
        change: { amount: 7, sinceDateIso: "2026-10-22", sinceLabel: "Oct 22" },
        call: {
          tag: null,
          recommendation: {
            ...base.call!.recommendation!,
            kind: "hold",
            action: "Stay at 205 lb next time",
          },
        },
      }),
    ).toBe(
      "Progress spotlight: Seated Cable Rows, new best set 205 pounds for 8 on December 3, previous best 200 for 8. Estimated 1RM up 7 since October 22. Stay at 205 pounds next time. Opens exercise history.",
    );
  });

  it("not enough history", () => {
    expect(
      spotlightSentence({
        ...base,
        rule: 4,
        state: "insufficient",
        value: null,
        change: null,
        sparkline: null,
        call: null,
      }),
    ).toBe(
      "Progress spotlight: Barbell Bench Press. Log it in one more session and its trend shows up here. Opens exercise history.",
    );
  });

  it("Free: the best set only, no Pro value", () => {
    const free = {
      ...base,
      rule: 4 as const,
      state: "free" as const,
      value: null,
      change: null,
      sparkline: null,
      call: null,
      locked: "progression_insights" as const,
    };
    expect(spotlightSentence(free)).toBe(
      "Progress spotlight: Barbell Bench Press, best set 180 pounds for 8, December 3. Opens exercise history.",
    );
  });

  it("bodyweight: most reps", () => {
    expect(
      spotlightSentence({
        ...base,
        exerciseName: "Pullups",
        bodyweight: true,
        value: { amount: 15, unit: "reps", caption: "Most reps" },
        change: { amount: 3, sinceDateIso: "2026-10-19", sinceLabel: "Oct 19" },
        call: {
          tag: "progress",
          recommendation: {
            ...base.call!.recommendation!,
            action: "Today, go past 15 reps or make it harder",
          },
        },
      }),
    ).toBe(
      "Progress spotlight: Pullups, most reps 15, up 3 since October 19. Progress: today, go past 15 reps or make it harder. Opens exercise history.",
    );
  });

  it("a date from another year is spoken with its year", () => {
    expect(
      spotlightSentence({
        ...base,
        change: {
          amount: 18,
          sinceDateIso: "2025-12-29",
          sinceLabel: "Dec 29, 2025",
        },
      }),
    ).toContain("up 18 since December 29, 2025.");
  });
});

describe("the shared display words", () => {
  it("source lines per rule", () => {
    expect(spotlightSourceLine(dto({}))).toBe("In today's workout");
    expect(
      spotlightSourceLine(
        dto({
          source: {
            kind: "last_workout",
            dateIso: "2026-12-03",
            dateLabel: "Dec 3",
          },
        }),
      ),
    ).toBe("From your last workout");
    expect(
      spotlightSourceLine(
        dto({
          source: { kind: "recent", dateIso: "2026-12-03", dateLabel: "Dec 3" },
        }),
      ),
    ).toBe("Last trained Dec 3");
  });

  it("figures: e1RM, the new best set with its previous best, Free's best set, bodyweight", () => {
    expect(spotlightFigure(dto({}))).toEqual({
      big: "228",
      unit: "lb",
      caption: "Estimated 1RM",
      previous: null,
    });
    expect(
      spotlightFigure(
        dto({
          state: "new_best",
          previousBest: {
            weightLbs: 200,
            reps: 8,
            dateIso: "2026-11-21",
            dateLabel: "Nov 21",
          },
        }),
      ),
    ).toEqual({
      big: "180 × 8",
      unit: null,
      caption: "Best set · Dec 3",
      previous: "Previous best 200 × 8 · Nov 21",
    });
    expect(spotlightFigure(dto({ state: "free", value: null }))?.big).toBe(
      "180 × 8",
    );
    expect(
      spotlightFigure(
        dto({
          state: "free",
          value: null,
          bodyweight: true,
          bestSet: {
            weightLbs: null,
            reps: 15,
            dateIso: "2026-12-03",
            dateLabel: "Dec 3",
          },
        }),
      ),
    ).toEqual({
      big: "15",
      unit: "reps",
      caption: "Most reps · Dec 3",
      previous: null,
    });
    expect(spotlightFigure(dto({ state: "insufficient" }))).toBeNull();
  });

  it("pills carry a sign or words; a loaded new best says it measures the e1RM", () => {
    expect(spotlightPill(dto({}))).toEqual({
      text: "+18 lb since Oct 19",
      tone: "up",
    });
    expect(
      spotlightPill(dto({ change: { ...base.change!, amount: -9 } })),
    ).toEqual({ text: "−9 lb since Oct 19", tone: "down" });
    expect(
      spotlightPill(dto({ change: { ...base.change!, amount: 0.5 } })),
    ).toEqual({ text: "No change since Oct 19", tone: "flat" });
    expect(
      spotlightPill(
        dto({
          state: "new_best",
          change: { ...base.change!, amount: 7, sinceLabel: "Oct 22" },
        }),
      )?.text,
    ).toBe("e1RM +7 lb since Oct 22");
    expect(spotlightPill(dto({ change: null }))).toBeNull();
  });

  it("the call line is the shipped action and its evidence", () => {
    expect(spotlightCallLine(dto({}))).toEqual({
      tag: "progress",
      action: "Try 185 lb today (+5 lb)",
      reason: "8 reps on every set, 2 sessions running at Northside Strength",
    });
    expect(spotlightCallLine(dto({ call: null }))).toBeNull();
  });
});
