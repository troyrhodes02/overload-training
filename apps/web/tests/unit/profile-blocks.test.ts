/**
 * Overload 2.0 B (spec §7.5, §15; RD-B-47, RD-B-48): the Blocks tab's lines
 * and order, and the Workouts tile's dot row.
 */
import type {
  MesocycleSummaryDto,
  PlanLibraryDto,
} from "@overload/shared/contracts/plan";
import {
  WORKOUT_TILE_MAX_DOTS,
  blockMetaLine,
  orderBlocks,
  workoutTile,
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
