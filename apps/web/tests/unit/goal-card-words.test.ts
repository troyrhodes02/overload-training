import type {
  ActiveGoalDto,
  GoalHistoryDto,
} from "@overload/shared/contracts/goals";
import {
  goalBestLine,
  goalCardMeta,
  goalCardSentence,
  goalContextArchived,
  goalDetailLine,
  goalHistoryRow,
  goalOutcomeLine,
  goalRingLabel,
  goalRingSpoken,
  goalRingValue,
  goalScopeFootnote,
  goalTargetLine,
} from "@overload/shared/goals/goal-card";
import { icons } from "@overload/shared/design/icons";

/**
 * Overload 2.0 A4 Goals' shared words (spec §11; design.md §8, §17): both
 * clients print the server's numbers the same way. Nothing here estimates.
 */

const BENCH: ActiveGoalDto = {
  goalId: "g",
  exerciseId: "e",
  exerciseName: "Barbell Bench Press",
  exerciseArchived: false,
  gymId: null,
  gymName: null,
  gymArchived: false,
  targetWeightLbs: 225,
  targetReps: 5,
  targetLabel: "225 lb × 5",
  createdAtIso: "2026-11-02T15:00:00.000Z",
  createdLabel: "Nov 2",
  percent: 86,
  targetE1rm: 263,
  best: {
    e1rm: 228,
    weightLbs: 180,
    reps: 8,
    dateIso: "2026-12-03",
    dateLabel: "Dec 3",
  },
};

describe("the goal ring", () => {
  it("is the whole percent as one string, or '—' (never 0%)", () => {
    expect(goalRingLabel(86)).toBe("86%");
    expect(goalRingLabel(0)).toBe("0%");
    expect(goalRingLabel(null)).toBe("—");
    expect(goalRingSpoken(86)).toBe("86 percent of goal");
    expect(goalRingSpoken(null)).toBe("No performance recorded yet");
  });

  it("draws the server's percent, clamped, and nothing before a performance", () => {
    expect(goalRingValue(86)).toBeCloseTo(0.86);
    expect(goalRingValue(140)).toBe(1);
    expect(goalRingValue(null)).toBe(0);
  });
});

describe("the GoalCard's lines", () => {
  it("the current e1RM against the target's, with a machine goal's gym", () => {
    expect(goalCardMeta(BENCH)).toBe("e1RM 228 of 263 lb");
    expect(goalCardMeta({ ...BENCH, gymName: "Northside Strength" })).toBe(
      "e1RM 228 of 263 lb · Northside Strength",
    );
    expect(
      goalCardMeta({ ...BENCH, best: null, gymName: "Northside Strength" }),
    ).toBe("No performance recorded yet · Northside Strength");
  });

  it("one spoken sentence, archived context included", () => {
    expect(goalCardSentence(BENCH)).toBe(
      "Goal, Barbell Bench Press, 225 pounds for 5, 86 percent of goal, e1RM 228 of 263 lb",
    );
    expect(
      goalCardSentence({
        ...BENCH,
        percent: null,
        best: null,
        gymName: "Northside",
        gymArchived: true,
      }),
    ).toBe(
      "Goal, Barbell Bench Press, 225 pounds for 5, No performance recorded yet, at Northside, gym archived",
    );
    expect(goalContextArchived(BENCH)).toBe(false);
    expect(goalContextArchived({ ...BENCH, exerciseArchived: true })).toBe(
      true,
    );
  });
});

describe("the detail and history lines", () => {
  it("names the lift, gym and set date; Best and Target in the shipped words", () => {
    expect(goalDetailLine(BENCH)).toBe("Barbell Bench Press · set Nov 2");
    expect(goalDetailLine({ ...BENCH, gymName: "Northside Strength" })).toBe(
      "Barbell Bench Press · Northside Strength · set Nov 2",
    );
    expect(goalBestLine(BENCH.best!)).toBe(
      "228 lb e1RM · from 180 × 8 · Dec 3",
    );
    expect(goalTargetLine(263)).toBe("263 lb e1RM");
    expect(goalScopeFootnote(BENCH)).toBe(
      "Best session across all gyms. Epley estimate, same as the trend.",
    );
    expect(goalScopeFootnote({ gymName: "Northside" })).toMatch(
      /^Only sessions at Northside count toward this goal\./,
    );
  });

  it("a history row is Exercise · target · outcome", () => {
    const past: GoalHistoryDto = {
      ...BENCH,
      gymName: "Northside",
      outcome: "manual",
      archivedAtIso: "2026-12-04T00:00:00.000Z",
      archivedLabel: "Dec 4, 2026",
    };
    expect(goalOutcomeLine(past)).toBe("Archived Dec 4, 2026");
    expect(goalOutcomeLine({ ...past, outcome: "completed" })).toBe(
      "Reached Dec 4, 2026",
    );
    expect(goalHistoryRow(past)).toEqual({
      title: "Barbell Bench Press · Northside",
      subtitle: "225 lb × 5 · Archived Dec 4, 2026",
    });
  });
});

it("the goal icons are in the map (A4 G1, G2)", () => {
  expect(icons.goalReached).toEqual({
    lucide: "circle-check",
    sf: "checkmark.circle",
  });
  expect(icons.archive).toEqual({ lucide: "archive", sf: "archivebox" });
});
