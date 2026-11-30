/**
 * Pitch 27C — the Plan Library's pure rules (packages/shared/src/plan/library)
 * and the privacy line (social/copy).
 */
import {
  activatedMessage,
  activationBlockers,
  activationBody,
  defaultStartDate,
  libraryCountsLine,
  startDateOptions,
} from "@overload/shared/plan/library";
import { privacyLine } from "@overload/shared/social/copy";

describe("activation words (RD-7)", () => {
  it("names both blocks when one is active", () => {
    expect(
      activationBody({
        next: "Upper/Lower — 4 Days",
        current: "Strength Block 2",
        startDate: "2026-12-01",
      }),
    ).toEqual([
      "You're currently training with Strength Block 2.",
      "Activating Upper/Lower — 4 Days will move your current block to Archived.",
      "Your completed workouts and training history will remain intact.",
    ]);
    expect(activatedMessage("A", "B")).toBe("A is active. B is in Archived.");
  });

  it("with nothing active, says when it starts and warns of nothing", () => {
    const [line] = activationBody({
      next: "Upper/Lower",
      current: null,
      startDate: "2026-12-01",
    });
    expect(line).toMatch(/^Upper\/Lower becomes your current plan, starting /);
    expect(activatedMessage("A", null)).toBe("A is active.");
  });
});

describe("activation blockers (RD-8)", () => {
  it("a missing start date alone never blocks; anything else does", () => {
    expect(
      activationBlockers({
        ready: false,
        issues: [{ code: "start_date_missing" }],
      }),
    ).toEqual([]);
    expect(
      activationBlockers({
        ready: false,
        issues: [{ code: "start_date_missing" }, { code: "nothing_scheduled" }],
      }),
    ).toEqual([{ code: "nothing_scheduled" }]);
  });
});

describe("start-date choices (RD-3)", () => {
  it("today, tomorrow, and the next five dates; never a past date", () => {
    const o = startDateOptions("2026-11-29", null);
    expect(o.map((x) => x.iso)).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
    ]);
    expect(o.slice(0, 2).map((x) => x.label)).toEqual(["Today", "Tomorrow"]);
    expect(startDateOptions("2026-11-29", "2026-11-01")).toHaveLength(7);
  });

  it("adds the draft's own later date, and defaults to it unless it has passed", () => {
    const o = startDateOptions("2026-11-29", "2026-12-14");
    expect(o.at(-1)?.iso).toBe("2026-12-14");
    expect(defaultStartDate("2026-11-29", "2026-12-14")).toBe("2026-12-14");
    expect(defaultStartDate("2026-11-29", "2026-11-01")).toBe("2026-11-29");
    expect(defaultStartDate("2026-11-29", null)).toBe("2026-11-29");
  });
});

describe("library counts", () => {
  it("names drafts and archived blocks, or nothing", () => {
    expect(libraryCountsLine(1, 2)).toBe("1 draft · 2 archived");
    expect(libraryCountsLine(2, 0)).toBe("2 drafts");
    expect(libraryCountsLine(0, 0)).toBeNull();
  });
});

describe("privacy line (RD-12)", () => {
  it("says the defaults plainly", () => {
    expect(privacyLine(false, "friends")).toBe(
      "Hidden from search · Friends can send you workouts",
    );
    expect(privacyLine(true, "anyone")).toBe(
      "Findable by username · Anyone can send you workouts",
    );
  });
});
