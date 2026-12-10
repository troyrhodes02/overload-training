/**
 * Overload 2.0 B (spec §7.2, §15; RD-B-7, RD-B-43): which best-set tiles your
 * own profile shows, and a tile's words. Pure and shared.
 */
import type { LoggedExerciseListItemDto } from "@overload/shared/contracts/exercise-history";
import {
  HIGHLIGHTS_MAX,
  highlightTileWords,
  selectHighlights,
} from "@overload/shared/profile/highlights";

let seq = 0;
function lift(
  over: Partial<LoggedExerciseListItemDto> & { name: string },
): LoggedExerciseListItemDto {
  seq += 1;
  return {
    exerciseId: `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
    isArchived: false,
    kind: "loaded",
    lastIso: "2026-12-01",
    bestSet: { weightLbs: 180, reps: 8, dateIso: "2026-12-01" },
    machine: null,
    newBest: false,
    historyHref: "/history/exercises/x",
    ...over,
  };
}

const names = (list: LoggedExerciseListItemDto[]) => list.map((l) => l.name);

describe("selectHighlights (RD-B-7)", () => {
  it("orders new best first, then loaded, machine, bodyweight, then recency, then name", () => {
    const list = [
      lift({
        name: "Push-up",
        kind: "bodyweight",
        lastIso: "2026-12-05",
        bestSet: { weightLbs: null, reps: 20, dateIso: "2026-12-05" },
      }),
      lift({ name: "Leg Press", kind: "machine", lastIso: "2026-12-06" }),
      lift({ name: "Overhead Press", lastIso: "2026-11-20" }),
      lift({ name: "Barbell Bench Press", lastIso: "2026-12-03" }),
      lift({ name: "Romanian Deadlift", lastIso: "2026-11-01", newBest: true }),
      lift({ name: "Barbell Back Squat", lastIso: "2026-12-03" }),
    ];
    expect(names(selectHighlights(list))).toEqual([
      "Romanian Deadlift", // new best, though trained longest ago
      "Barbell Back Squat", // loaded, Dec 3, name before "Barbell Bench…"
      "Barbell Bench Press",
      "Overhead Press", // loaded, Nov 20, before any machine
    ]);
  });

  it("returns at most four, and fewer when fewer lifts have a best set", () => {
    const many = Array.from({ length: 7 }, (_, i) =>
      lift({ name: `Lift ${i}`, lastIso: `2026-12-0${i + 1}` }),
    );
    expect(HIGHLIGHTS_MAX).toBe(4);
    expect(selectHighlights(many)).toHaveLength(4);
    expect(names(selectHighlights(many))).toEqual([
      "Lift 6",
      "Lift 5",
      "Lift 4",
      "Lift 3",
    ]);
    const two = [lift({ name: "A" }), lift({ name: "B", bestSet: null })];
    expect(names(selectHighlights(two))).toEqual(["A"]);
    expect(selectHighlights([])).toEqual([]);
  });

  it("leaves out archived (soft-deleted) lifts and lifts with no best set, though History lists them", () => {
    const list = [
      lift({ name: "Archived Press", isArchived: true, newBest: true }),
      lift({ name: "No Best", bestSet: null, newBest: true }),
      lift({ name: "Kept Row" }),
    ];
    expect(names(selectHighlights(list))).toEqual(["Kept Row"]);
  });

  it("breaks ties on new best by kind, and a full tie by name with a locale-independent compare", () => {
    const list = [
      lift({ name: "b row", newBest: true, kind: "machine" }),
      lift({ name: "Z Press", newBest: true }),
      lift({ name: "a curl", newBest: true }),
    ];
    // Code-unit order: "Z" (0x5a) sorts before "a" (0x61).
    expect(names(selectHighlights(list))).toEqual([
      "Z Press",
      "a curl",
      "b row",
    ]);
  });

  it("does not change its input", () => {
    const list = [lift({ name: "B" }), lift({ name: "A", newBest: true })];
    const before = names(list);
    selectHighlights(list);
    expect(names(list)).toEqual(before);
  });

  it("its input type holds no call or lock (RD-B-43)", () => {
    type Item = Parameters<typeof selectHighlights>[0][number];
    const noCalls: "calls" extends keyof Item ? false : true = true;
    const noLocked: "locked" extends keyof Item ? false : true = true;
    const noCall: "call" extends keyof Item ? false : true = true;
    expect([noCalls, noLocked, noCall]).toEqual([true, true, true]);
  });
});

describe("highlightTileWords (design §6.3, §10)", () => {
  const today = "2026-12-10";

  it("a loaded lift: value, meta and one spoken label", () => {
    const w = highlightTileWords(
      lift({
        name: "Barbell Bench Press",
        bestSet: { weightLbs: 180, reps: 8, dateIso: "2026-12-03" },
      }),
      today,
    );
    expect(w).toEqual({
      value: "180 × 8",
      meta: "Best set · Dec 3",
      isNew: false,
      gymLine: null,
      a11y: "Barbell Bench Press, best set 180 pounds for 8 reps, Dec 3",
    });
  });

  it("a new best set and a bodyweight lift", () => {
    const w = highlightTileWords(
      lift({
        name: "Pull-up",
        kind: "bodyweight",
        newBest: true,
        bestSet: { weightLbs: null, reps: 15, dateIso: "2026-12-04" },
      }),
      today,
    );
    expect(w?.value).toBe("BW × 15");
    expect(w?.isNew).toBe(true);
    expect(w?.a11y).toBe(
      "Pull-up, best set bodyweight for 15 reps, Dec 4, new best set",
    );
  });

  it("a machine names your own gym on your own profile (RD-B-46), and a past year shows", () => {
    const w = highlightTileWords(
      lift({
        name: "Leg Press",
        kind: "machine",
        bestSet: { weightLbs: 362.5, reps: 1, dateIso: "2025-11-30" },
        machine: {
          gymId: "g",
          gymName: "Northside Strength",
          workingWeightLbs: 340,
        },
      }),
      today,
    );
    expect(w).toMatchObject({
      value: "362.5 × 1",
      meta: "Best set · Nov 30, 2025",
      gymLine: "at Northside Strength",
      a11y: "Leg Press, best set 362.5 pounds for 1 rep, at Northside Strength, Nov 30, 2025",
    });
  });

  it("no tile for a lift with no best set", () => {
    expect(
      highlightTileWords(lift({ name: "X", bestSet: null }), today),
    ).toBeNull();
  });
});
