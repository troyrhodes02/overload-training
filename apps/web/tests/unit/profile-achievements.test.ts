/**
 * Overload 2.0 B (spec §6.2, §7.3, §15; RD-B-8, RD-B-9): achievements and
 * when a block counts as finished. Pure and shared; computed on read.
 */
import type {
  AchievementDto,
  WorkoutMilestone,
} from "@overload/shared/contracts/profile";
import {
  ACHIEVEMENTS_MAX,
  WORKOUT_MILESTONES,
  achievementDateLine,
  achievementLabel,
  achievementTitle,
  achievementsOf,
  blockFinishedOn,
} from "@overload/shared/profile/achievements";
import {
  addDays,
  isoDateInZone,
  todayIso,
} from "@overload/shared/plan/calendar";

/** `n` finished workouts, one a day from `start`, in training order. */
function workouts(n: number, start = "2026-01-01") {
  return Array.from({ length: n }, (_, i) => ({
    id: `w${String(i + 1).padStart(4, "0")}`,
    dateIso: addDays(start, i),
  }));
}

const none = { goalsReached: [], blocksFinished: [] };
const milestones = (a: AchievementDto[]) =>
  a.flatMap((x) => (x.kind === "workouts" ? [x.count] : []));

describe("achievementsOf: workouts and milestones", () => {
  it("WORKOUT_MILESTONES and the contract's WorkoutMilestone name the same counts", () => {
    type Listed = (typeof WORKOUT_MILESTONES)[number];
    const same: [Listed] extends [WorkoutMilestone]
      ? [WorkoutMilestone] extends [Listed]
        ? true
        : false
      : false = true;
    expect(same).toBe(true);
    expect([...WORKOUT_MILESTONES]).toEqual([10, 25, 50, 100, 250, 500, 1000]);
  });

  it("is empty for a new account", () => {
    expect(achievementsOf({ finished: [], ...none })).toEqual([]);
  });

  it("the first workout is the first in training order", () => {
    const a = achievementsOf({ finished: workouts(3), ...none });
    expect(a).toEqual([
      {
        kind: "first_workout",
        dateIso: "2026-01-01",
        loggedSessionId: "w0001",
      },
    ]);
  });

  it.each(WORKOUT_MILESTONES.map((n) => [n]))(
    "%i workouts is reached at exactly N finished workouts, not at N − 1",
    (n) => {
      expect(
        milestones(achievementsOf({ finished: workouts(n - 1), ...none })),
      ).not.toContain(n);
      const at = achievementsOf({ finished: workouts(n), ...none });
      expect(milestones(at)).toContain(n);
      const m = at.find((x) => x.kind === "workouts" && x.count === n);
      expect(m?.dateIso).toBe(addDays("2026-01-01", n - 1));
    },
  );

  it("milestones follow training order: a late-logged earlier workout moves the date", () => {
    const ten = workouts(10, "2026-03-01"); // 10th on Mar 10
    const before = achievementsOf({ finished: ten, ...none });
    expect(before.find((x) => x.kind === "workouts")?.dateIso).toBe(
      "2026-03-10",
    );
    // A workout scheduled Feb 20 is logged late: it arrives last from a
    // careless caller, but training order puts it first.
    const late = achievementsOf({
      finished: [...ten, { id: "late", dateIso: "2026-02-20" }],
      ...none,
    });
    expect(late.find((x) => x.kind === "workouts")?.dateIso).toBe("2026-03-09");
    expect(late.find((x) => x.kind === "first_workout")).toEqual({
      kind: "first_workout",
      dateIso: "2026-02-20",
      loggedSessionId: "late",
    });
  });

  it("keeps the caller's order within one date (completedAt, then id)", () => {
    const a = achievementsOf({
      finished: [
        { id: "second-by-id", dateIso: "2026-05-01" },
        { id: "first-by-id", dateIso: "2026-05-01" },
      ],
      ...none,
    });
    expect(a[0]).toMatchObject({ loggedSessionId: "second-by-id" });
  });

  it("planned and Wing-It workouts count alike (the caller passes both)", () => {
    const mixed = workouts(10).map((w, i) => ({
      ...w,
      id: i % 2 ? `wing-${i}` : w.id,
    }));
    expect(milestones(achievementsOf({ finished: mixed, ...none }))).toEqual([
      10,
    ]);
  });
});

describe("achievementsOf: goals, blocks, order and cap", () => {
  const goal = {
    goalId: "g1",
    exerciseName: "Barbell Bench Press",
    gymName: null,
    targetWeightLbs: 225,
    targetReps: 5,
    dateIso: "2026-11-02",
  };

  it("every completed goal is an achievement, an archived exercise's included", () => {
    const a = achievementsOf({
      finished: [],
      goalsReached: [
        goal,
        {
          ...goal,
          goalId: "g2",
          exerciseName: "Old Archived Curl",
          dateIso: "2026-10-01",
        },
      ],
      blocksFinished: [],
    });
    expect(a.map(achievementTitle)).toEqual([
      "Barbell Bench Press 225 × 5",
      "Old Archived Curl 225 × 5",
    ]);
  });

  it("a goal's date line shows the calendar date the caller passes (isoDateInZone puts an instant across midnight on the zone's day)", () => {
    // 03:30 UTC on Dec 2 is still Dec 1 in Chicago; the server dates
    // archivedAt this way before calling achievementsOf (PR 2 tests that).
    const chicago = isoDateInZone(
      new Date("2026-12-02T03:30:00Z"),
      "America/Chicago",
    );
    expect(chicago).toBe("2026-12-01");
    expect(
      achievementDateLine(
        { kind: "goal_reached", ...goal, dateIso: chicago },
        "2026-12-10",
      ),
    ).toBe("Goal reached Dec 1");
  });

  it("newest first; on one date: block, goal, workouts, first workout; then title", () => {
    const a = achievementsOf({
      // Ten workouts logged on one date: the first and the tenth share it.
      finished: workouts(10).map((w) => ({ ...w, dateIso: "2026-06-10" })),
      goalsReached: [
        { ...goal, goalId: "gb", exerciseName: "Squat", dateIso: "2026-06-10" },
        {
          ...goal,
          goalId: "ga",
          exerciseName: "Deadlift",
          dateIso: "2026-06-10",
        },
      ],
      blocksFinished: [
        {
          mesocycleId: "m1",
          blockName: "Strength Block 1",
          dateIso: "2026-06-10",
        },
        { mesocycleId: "m0", blockName: "Base", dateIso: "2026-05-01" },
      ],
    });
    expect(a.map(achievementTitle)).toEqual([
      "Finished Strength Block 1",
      "Deadlift 225 × 5",
      "Squat 225 × 5",
      "10 workouts",
      "First workout",
      "Finished Base",
    ]);
  });

  it(`keeps the newest ${ACHIEVEMENTS_MAX}`, () => {
    const goals = Array.from({ length: 60 }, (_, i) => ({
      ...goal,
      goalId: `g${i}`,
      dateIso: addDays("2026-01-01", i),
    }));
    const a = achievementsOf({
      finished: [],
      goalsReached: goals,
      blocksFinished: [],
    });
    expect(a).toHaveLength(50);
    expect(a[0].dateIso).toBe(addDays("2026-01-01", 59));
    expect(a[49].dateIso).toBe(addDays("2026-01-01", 10));
  });
});

describe("blockFinishedOn (RD-B-9)", () => {
  // Six weeks from Mon Oct 5: final week Nov 9 … Nov 15.
  const block = {
    status: "active" as const,
    startDate: "2026-10-05",
    lengthWeeks: 6,
  };

  it("an active block still in its final week is not finished", () => {
    expect(blockFinishedOn(block, ["2026-11-10"], "2026-11-15")).toBeNull();
    expect(blockFinishedOn(block, ["2026-11-10"], "2026-11-12")).toBeNull();
  });

  it("an active block past its final day is finished, dated by its latest final-week workout", () => {
    expect(
      blockFinishedOn(
        block,
        ["2026-11-02", "2026-11-09", "2026-11-13", "2026-11-11"],
        "2026-11-16",
      ),
    ).toBe("2026-11-13");
  });

  it("a workout exactly on the block's last day counts, and dates it", () => {
    expect(
      blockFinishedOn(block, ["2026-11-13", "2026-11-15"], "2026-11-16"),
    ).toBe("2026-11-15");
  });

  it("a workout on the first day of the final week, as the only date, counts; the day before does not", () => {
    expect(blockFinishedOn(block, ["2026-11-09"], "2026-11-16")).toBe(
      "2026-11-09",
    );
    expect(blockFinishedOn(block, ["2026-11-08"], "2026-11-16")).toBeNull();
  });

  it("an archived block is over at once, and finished when it was trained in its final week", () => {
    const archived = { ...block, status: "archived" as const };
    expect(blockFinishedOn(archived, ["2026-11-14"], "2026-11-14")).toBe(
      "2026-11-14",
    );
  });

  it("an ended or archived block with no workout in its final week is not finished", () => {
    expect(
      blockFinishedOn(block, ["2026-11-08", "2026-11-16"], "2026-12-01"),
    ).toBeNull();
    expect(
      blockFinishedOn(
        { ...block, status: "archived" },
        ["2026-10-20"],
        "2026-10-21",
      ),
    ).toBeNull();
    expect(blockFinishedOn(block, [], "2026-12-01")).toBeNull();
  });

  it("a draft, or a block without a start date, never is", () => {
    expect(
      blockFinishedOn(
        { ...block, status: "draft" },
        ["2026-11-10"],
        "2027-01-01",
      ),
    ).toBeNull();
    expect(
      blockFinishedOn(
        { ...block, status: "archived", startDate: null },
        ["2026-11-10"],
        "2027-01-01",
      ),
    ).toBeNull();
  });

  it("decides 'today' in the account's time zone", () => {
    // 03:00 UTC on Nov 16 is still Nov 15, the final day, in Chicago.
    const now = new Date("2026-11-16T03:00:00Z");
    expect(
      blockFinishedOn(block, ["2026-11-13"], todayIso("America/Chicago", now)),
    ).toBeNull();
    expect(blockFinishedOn(block, ["2026-11-13"], todayIso("UTC", now))).toBe(
      "2026-11-13",
    );
  });
});

describe("achievement words (design §6.3, §10)", () => {
  const today = "2026-12-10";

  it("titles", () => {
    expect(
      achievementTitle({
        kind: "first_workout",
        dateIso: "2026-08-24",
        loggedSessionId: "x",
      }),
    ).toBe("First workout");
    expect(
      achievementTitle({ kind: "workouts", count: 100, dateIso: "2026-11-20" }),
    ).toBe("100 workouts");
    expect(
      achievementTitle({
        kind: "workouts",
        count: 1000,
        dateIso: "2026-11-20",
      }),
    ).toBe("1,000 workouts");
    expect(
      achievementTitle({
        kind: "goal_reached",
        goalId: "g",
        exerciseName: "Leg Press",
        gymName: "Northside Strength",
        targetWeightLbs: 402.5,
        targetReps: 8,
        dateIso: "2026-11-02",
      }),
    ).toBe("Leg Press 402.5 × 8 at Northside Strength");
    expect(
      achievementTitle({
        kind: "block_finished",
        mesocycleId: "m",
        blockName: "Strength Block 1",
        dateIso: "2026-11-15",
      }),
    ).toBe("Finished Strength Block 1");
  });

  it("date lines: the year only when it is not this year, the first workout's too (RD-B-56)", () => {
    expect(
      achievementDateLine(
        { kind: "first_workout", dateIso: "2026-08-24", loggedSessionId: "x" },
        today,
      ),
    ).toBe("Aug 24");
    expect(
      achievementDateLine(
        { kind: "first_workout", dateIso: "2025-08-24", loggedSessionId: "x" },
        today,
      ),
    ).toBe("Aug 24, 2025");
    expect(
      achievementDateLine(
        { kind: "workouts", count: 100, dateIso: "2026-11-20" },
        today,
      ),
    ).toBe("Reached Nov 20");
    expect(
      achievementDateLine(
        { kind: "workouts", count: 10, dateIso: "2025-11-20" },
        today,
      ),
    ).toBe("Reached Nov 20, 2025");
    expect(
      achievementDateLine(
        {
          kind: "block_finished",
          mesocycleId: "m",
          blockName: "B",
          dateIso: "2026-11-15",
        },
        today,
      ),
    ).toBe("Nov 15");
  });

  it("one accessible label per row", () => {
    expect(
      achievementLabel(
        { kind: "workouts", count: 100, dateIso: "2026-11-20" },
        today,
      ),
    ).toBe("100 workouts, reached Nov 20");
    expect(
      achievementLabel(
        {
          kind: "block_finished",
          mesocycleId: "m",
          blockName: "Base",
          dateIso: "2026-11-15",
        },
        today,
      ),
    ).toBe("Finished Base, Nov 15");
  });
});
