import {
  ACTIVE_DAY_LOCKED,
  ACTIVE_START_DATE_LOCKED,
  PLAN_BUILDER_COPY,
} from "@overload/shared/plan/builder-copy";
import { moveInOrder, sameMembers } from "@overload/shared/plan/order";

/**
 * Overload 2.0 A4b (spec §9.3, §9.4, §14 Unit): the plan builder's shared
 * words and the absolute-order helper.
 */

describe("moveInOrder", () => {
  const ids = ["a", "b", "c"];

  it("swaps an id with its neighbor, as a new array", () => {
    expect(moveInOrder(ids, "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveInOrder(ids, "b", "down")).toEqual(["a", "c", "b"]);
    expect(moveInOrder(ids, "a", "down")).toEqual(["b", "a", "c"]);
    expect(moveInOrder(ids, "c", "up")).toEqual(["a", "c", "b"]);
    expect(ids).toEqual(["a", "b", "c"]);
  });

  it("returns the same array at either end or for an unknown id", () => {
    expect(moveInOrder(ids, "a", "up")).toBe(ids);
    expect(moveInOrder(ids, "c", "down")).toBe(ids);
    expect(moveInOrder(ids, "z", "up")).toBe(ids);
    const empty: string[] = [];
    expect(moveInOrder(empty, "a", "down")).toBe(empty);
  });

  it("always yields a permutation of the input", () => {
    for (const id of ids) {
      for (const dir of ["up", "down"] as const) {
        expect(sameMembers(ids, moveInOrder(ids, id, dir))).toBe(true);
      }
    }
  });
});

describe("sameMembers", () => {
  it("is true for any order of the same ids", () => {
    expect(sameMembers([], [])).toBe(true);
    expect(sameMembers(["a", "b", "c"], ["c", "a", "b"])).toBe(true);
  });

  it("is false for a missing, extra, replaced, or repeated id", () => {
    expect(sameMembers(["a", "b"], ["a"])).toBe(false);
    expect(sameMembers(["a"], ["a", "b"])).toBe(false);
    expect(sameMembers(["a", "b"], ["a", "c"])).toBe(false);
    expect(sameMembers(["a", "b"], ["a", "a"])).toBe(false);
    expect(sameMembers(["a", "a"], ["a", "b"])).toBe(false);
  });
});

describe("PLAN_BUILDER_COPY", () => {
  it("keeps the web's words verbatim (nothing visible changes on the web)", () => {
    expect(ACTIVE_DAY_LOCKED).toBe(
      "This block is active, so its training days can't move — that would rewrite the weeks you've already trained. Make the change in a new block instead.",
    );
    expect(ACTIVE_START_DATE_LOCKED).toBe(
      "This block is active, so its start date can't change — that would rewrite the weeks you've already trained. Make the change in a new block instead.",
    );
    expect(PLAN_BUILDER_COPY.occupiedDayTitle(4, "Pull Day 1")).toBe(
      "Thursday already has Pull Day 1.",
    );
    expect(PLAN_BUILDER_COPY.replaceBody("Pull Day 1", "mesocycle")).toBe(
      "Replace it? Pull Day 1 stays in this mesocycle under Not on the schedule. Nothing is deleted.",
    );
    expect(PLAN_BUILDER_COPY.removeSessionBody(0, "mesocycle")).toBe(
      "It has no planned exercises. Your exercise library, gyms, and other mesocycles are not affected.",
    );
    expect(PLAN_BUILDER_COPY.removeSessionBody(1, "mesocycle")).toBe(
      "Its 1 planned exercise goes with it. Your exercise library, gyms, and other mesocycles are not affected.",
    );
    expect(PLAN_BUILDER_COPY.removeSessionBody(4, "mesocycle")).toBe(
      "Its 4 planned exercises go with it. Your exercise library, gyms, and other mesocycles are not affected.",
    );
    expect(PLAN_BUILDER_COPY.sessionHasHistory).toBe(
      "This session has logged workouts and can't be removed.",
    );
  });

  it("says 'block' where the iPhone uses it (RD-13)", () => {
    expect(PLAN_BUILDER_COPY.replaceBody("Pull Day 1", "block")).toBe(
      "Replace it? Pull Day 1 stays in this block under Not on the schedule. Nothing is deleted.",
    );
    expect(PLAN_BUILDER_COPY.removeSessionBody(4, "block")).toBe(
      "Its 4 planned exercises go with it. Your exercise library, gyms, and other blocks are not affected.",
    );
  });

  it("explains the active-block replace refusal with both names (RD-2)", () => {
    expect(PLAN_BUILDER_COPY.activeDayTaken(4, "Pull Day 1")).toBe(
      "Thursday already has Pull Day 1. This block is active, so its sessions can't move off their days. Choose a free day or Not on the schedule.",
    );
  });

  it("has the active block's notes (design A1, E1; RD-34)", () => {
    expect(PLAN_BUILDER_COPY.activeLockLine).toBe(
      "The start date and training days are fixed while this block is active.",
    );
    expect(PLAN_BUILDER_COPY.activeAddNote).toBe(
      "It counts from today. Earlier weeks stay as they were.",
    );
    expect(PLAN_BUILDER_COPY.appliesFromNextWorkout).toBe(
      "Applies from your next workout. A workout already started keeps what it started with.",
    );
  });
});
