/**
 * Overload 2.0 B (spec §7.5, §15; RD-B-47, RD-B-48): the Blocks tab's lines
 * and order, and the Workouts tile's dot row.
 */
import type {
  MesocycleSummaryDto,
  PlanLibraryDto,
} from "@overload/shared/contracts/plan";
import type { HistoryMonthDto } from "@overload/shared/contracts/history";
import {
  WORKOUT_TILE_MAX_DOTS,
  blockMetaLine,
  monthWorkouts,
  orderBlocks,
  profileMonthName,
  workoutTile,
  workoutTileDate,
} from "@overload/shared/profile/blocks";

function block(over: Partial<MesocycleSummaryDto>): MesocycleSummaryDto {
  return {
    id: "m",
    name: "Block",
    status: "active",
    splitType: "upper_lower",
    splitLabel: "Upper/lower",
    startDate: "2026-11-16",
    endDate: "2026-12-27",
    lengthWeeks: 6,
    deloadEveryWeeks: 5,
    sessionCount: 4,
    issueCount: 0,
    ...over,
  } as MesocycleSummaryDto;
}

describe("blockMetaLine (design §6.4)", () => {
  const today = "2026-12-10";

  it("active: week of length, split and sessions (RD-B-48)", () => {
    expect(blockMetaLine(block({}), today, 9)).toBe(
      "Week 4 of 6 · Upper/lower · 4 sessions",
    );
    expect(blockMetaLine(block({ sessionCount: 1 }), today, undefined)).toBe(
      "Week 4 of 6 · Upper/lower · 1 session",
    );
  });

  it("active: the week is clamped to 1…L", () => {
    expect(blockMetaLine(block({ startDate: "2026-12-20" }), today, 0)).toMatch(
      /^Week 1 of 6 /,
    );
    expect(blockMetaLine(block({ startDate: "2026-01-05" }), today, 0)).toMatch(
      /^Week 6 of 6 /,
    );
    expect(blockMetaLine(block({ startDate: "2026-12-10" }), today, 0)).toMatch(
      /^Week 1 of 6 /,
    );
  });

  it("draft: length and not started", () => {
    expect(
      blockMetaLine(
        block({
          status: "draft",
          startDate: null,
          endDate: null,
          lengthWeeks: 4,
        }),
        today,
        undefined,
      ),
    ).toBe("4 weeks · not started");
    expect(
      blockMetaLine(
        block({ status: "draft", lengthWeeks: 1 }),
        today,
        undefined,
      ),
    ).toBe("1 week · not started");
  });

  it("archived: range, length and finished workouts; the count omitted when unknown", () => {
    const archived = block({
      status: "archived",
      startDate: "2026-10-05",
      endDate: "2026-11-15",
    });
    expect(blockMetaLine(archived, today, 22)).toBe(
      "Oct 5 – Nov 15 · 6 weeks · 22 workouts",
    );
    expect(blockMetaLine(archived, today, 1)).toBe(
      "Oct 5 – Nov 15 · 6 weeks · 1 workout",
    );
    expect(blockMetaLine(archived, today, undefined)).toBe(
      "Oct 5 – Nov 15 · 6 weeks",
    );
    expect(
      blockMetaLine(
        block({
          status: "archived",
          startDate: "2025-08-24",
          endDate: "2025-10-04",
        }),
        today,
        21,
      ),
    ).toBe("Aug 24, 2025 – Oct 4, 2025 · 6 weeks · 21 workouts");
  });

  it("archived without a start date (an archived draft): no range", () => {
    expect(
      blockMetaLine(
        block({
          status: "archived",
          startDate: null,
          endDate: null,
          lengthWeeks: 4,
        }),
        today,
        undefined,
      ),
    ).toBe("4 weeks");
  });
});

describe("orderBlocks (design §6.4)", () => {
  it("active, drafts in the library's order (newest first), archived newest first", () => {
    const lib: PlanLibraryDto = {
      today: "2026-12-10",
      active: block({ id: "active" }),
      drafts: [
        block({ id: "d-new", status: "draft" }),
        block({ id: "d-old", status: "draft" }),
      ],
      archived: [
        block({ id: "a-2025", status: "archived", startDate: "2025-08-24" }),
        block({ id: "a-none", status: "archived", startDate: null }),
        block({ id: "a-2026", status: "archived", startDate: "2026-10-05" }),
      ],
    };
    expect(orderBlocks(lib).map((b) => b.id)).toEqual([
      "active",
      "d-new",
      "d-old",
      "a-2026",
      "a-2025",
      "a-none",
    ]);
  });

  it("no active block", () => {
    const lib: PlanLibraryDto = {
      today: "2026-12-10",
      active: null,
      drafts: [],
      archived: [],
    };
    expect(orderBlocks(lib)).toEqual([]);
  });
});

describe("workoutTile (spec §6.2, RD-B-47)", () => {
  it("below the plan: one dot per planned set, filled per working set", () => {
    expect(workoutTile(9, 12)).toEqual({
      dots: 12,
      filled: 9,
      label: "9 sets",
      a11y: "9 of 12 planned sets",
    });
  });

  it("at the plan", () => {
    expect(workoutTile(12, 12)).toEqual({
      dots: 12,
      filled: 12,
      label: "12 sets",
      a11y: "12 of 12 planned sets",
    });
  });

  it("above the plan (an A3b addition): every dot filled, '14 sets, 12 planned'", () => {
    expect(workoutTile(14, 12)).toEqual({
      dots: 12,
      filled: 12,
      label: "14 sets, 12 planned",
      a11y: "14 sets, 12 planned",
    });
    expect(workoutTile(9, 6)).toEqual({
      dots: 9,
      filled: 9,
      label: "9 sets, 6 planned",
      a11y: "9 sets, 6 planned",
    });
  });

  it("Wing-It (no plan): one filled dot per set", () => {
    expect(workoutTile(7, null)).toEqual({
      dots: 7,
      filled: 7,
      label: "7 sets",
      a11y: "7 sets",
    });
    expect(workoutTile(1, null)).toEqual({
      dots: 1,
      filled: 1,
      label: "1 set",
      a11y: "1 set",
    });
  });

  it("a planned sum of 0 reads as no plan", () => {
    expect(workoutTile(5, 0)).toEqual(workoutTile(5, null));
  });

  it(`never draws more than ${WORKOUT_TILE_MAX_DOTS} dots`, () => {
    expect(WORKOUT_TILE_MAX_DOTS).toBe(12);
    expect(workoutTile(30, null)).toMatchObject({
      dots: 12,
      filled: 12,
      label: "30 sets",
    });
    expect(workoutTile(3, 20)).toMatchObject({
      dots: 12,
      filled: 3,
      label: "3 sets",
      a11y: "3 of 20 planned sets",
    });
    expect(workoutTile(25, 20)).toMatchObject({
      dots: 12,
      filled: 12,
      label: "25 sets, 20 planned",
    });
  });

  it("nothing logged", () => {
    expect(workoutTile(0, 12)).toEqual({
      dots: 12,
      filled: 0,
      label: "0 sets",
      a11y: "0 of 12 planned sets",
    });
    expect(workoutTile(0, null)).toEqual({
      dots: 0,
      filled: 0,
      label: "0 sets",
      a11y: "0 sets",
    });
  });
});

describe("the Workouts tab's months (B PR 3; design §6.5, §10; RD-B-12)", () => {
  type E = {
    id: string | null;
    state?: "complete" | "in_progress";
    kind?: "planned" | "wing_it";
    working?: number | null;
    planned?: number | null;
  };
  function monthOf(days: Record<string, (E | "cardio")[]>): HistoryMonthDto {
    return {
      month: "2026-12",
      days: Object.entries(days).map(([dateIso, entries]) => ({
        dateIso,
        entries: entries.map((e) =>
          e === "cardio"
            ? {
                type: "cardio",
                id: "c",
                cardioType: "Run",
                durationMinutes: 20,
              }
            : {
                type: "workout",
                loggedSessionId: e.id,
                sessionName: `S ${e.id}`,
                kind: e.kind ?? "planned",
                state: e.state ?? "complete",
                workingSetCount: e.working === undefined ? 9 : e.working,
                plannedSetCount: e.planned === undefined ? 12 : e.planned,
              },
        ),
      })),
    } as unknown as HistoryMonthDto;
  }

  it("lists finished workouts only, newest first, once each", () => {
    const m = monthOf({
      "2026-12-01": [{ id: "a" }, "cardio"],
      "2026-12-03": [
        { id: "b" },
        { id: "open", state: "in_progress" },
        { id: null },
      ],
      "2026-12-04": [{ id: "a" }],
    });
    expect(monthWorkouts(m).map((w) => [w.loggedSessionId, w.dateIso])).toEqual(
      [
        ["a", "2026-12-04"],
        ["b", "2026-12-03"],
      ],
    );
  });

  it("Wing-It has no plan; a missing count is 0 sets, a missing plan none", () => {
    const m = monthOf({
      "2026-12-02": [
        { id: "w", kind: "wing_it", working: 7, planned: 9 },
        { id: "p", working: null, planned: null },
      ],
    });
    expect(monthWorkouts(m)).toEqual([
      {
        loggedSessionId: "w",
        dateIso: "2026-12-02",
        sessionName: "S w",
        working: 7,
        planned: null,
      },
      {
        loggedSessionId: "p",
        dateIso: "2026-12-02",
        sessionName: "S p",
        working: 0,
        planned: null,
      },
    ]);
  });

  it("names the month, with its year when it is not this year", () => {
    expect(profileMonthName("2026-12", "2026-12-10")).toBe("December");
    expect(profileMonthName("2026-01", "2026-12-10")).toBe("January");
    expect(profileMonthName("2025-12", "2026-12-10")).toBe("December 2025");
  });

  it("dates a tile short and spoken", () => {
    expect(workoutTileDate("2026-12-04", "2026-12-10")).toEqual({
      label: "Fri · Dec 4",
      spoken: "Friday, Dec 4",
    });
    expect(workoutTileDate("2025-11-21", "2026-12-10")).toEqual({
      label: "Fri · Nov 21, 2025",
      spoken: "Friday, Nov 21, 2025",
    });
  });
});
