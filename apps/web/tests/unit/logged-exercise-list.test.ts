import {
  filterLoggedExercises,
  formatBestSet,
  historyBlockLine,
  historyRowChip,
  historyRowMeta,
  historyWeekLabel,
  listCallTag,
  LOGGED_EXERCISES_COPY,
  loggedExerciseMeta,
  loggedExerciseSpoken,
  shortWeekRange,
  sortLoggedExercises,
} from "@overload/shared/progression/logged-exercise-list";
import type { LoggedExerciseListItemDto } from "@overload/shared/contracts/exercise-history";

/** Overload 2.0 A4 — the shared History → Exercises helpers (spec §6.3). */

const TODAY = "2026-12-09";

const item = (
  over: Partial<LoggedExerciseListItemDto> = {},
): LoggedExerciseListItemDto => ({
  exerciseId: "e1",
  name: "Barbell Bench Press",
  isArchived: false,
  kind: "loaded",
  lastIso: "2026-12-03",
  bestSet: { weightLbs: 180, reps: 8, dateIso: "2026-12-03" },
  machine: null,
  newBest: false,
  historyHref: "/history/exercises/e1",
  ...over,
});

describe("loggedExerciseMeta", () => {
  it("a loaded lift: its best set and the last date", () => {
    expect(loggedExerciseMeta(item(), TODAY)).toBe("Best 180 × 8 · last Dec 3");
  });

  it("a machine: the stored working weight at its last gym", () => {
    expect(
      loggedExerciseMeta(
        item({
          kind: "machine",
          lastIso: "2026-11-30",
          machine: {
            gymId: "g",
            gymName: "Northside",
            workingWeightLbs: 130,
          },
        }),
        TODAY,
      ),
    ).toBe("130 lb at Northside · last Nov 30");
  });

  it("a machine with no working weight there: its best set at that gym", () => {
    expect(
      loggedExerciseMeta(
        item({
          kind: "machine",
          lastIso: "2026-11-30",
          bestSet: { weightLbs: 140, reps: 10, dateIso: "2026-11-30" },
          machine: { gymId: "g", gymName: "Northside", workingWeightLbs: null },
        }),
        TODAY,
      ),
    ).toBe("Best 140 × 10 at Northside · last Nov 30");
    // No gym recorded: no "at".
    expect(
      loggedExerciseMeta(
        item({
          kind: "machine",
          bestSet: { weightLbs: 140, reps: 10, dateIso: "2026-11-30" },
          machine: { gymId: null, gymName: null, workingWeightLbs: null },
        }),
        TODAY,
      ),
    ).toBe("Best 140 × 10 · last Dec 3");
  });

  it("a bodyweight lift: most reps", () => {
    expect(
      loggedExerciseMeta(
        item({
          kind: "bodyweight",
          lastIso: "2026-11-28",
          bestSet: { weightLbs: null, reps: 12, dateIso: "2026-11-28" },
        }),
        TODAY,
      ),
    ).toBe("Most reps 12 · last Nov 28");
  });

  it("no finished working set yet: the last date only, for every kind", () => {
    for (const kind of ["loaded", "machine", "bodyweight"] as const) {
      expect(
        loggedExerciseMeta(
          item({
            kind,
            lastIso: TODAY,
            bestSet: null,
            machine:
              kind === "machine"
                ? { gymId: "g", gymName: "Northside", workingWeightLbs: null }
                : null,
          }),
          TODAY,
        ),
      ).toBe("Last Dec 9");
    }
  });

  it("another year's date carries its year", () => {
    expect(
      loggedExerciseMeta(
        item({
          lastIso: "2025-09-30",
          bestSet: { weightLbs: 270, reps: 10, dateIso: "2025-09-30" },
        }),
        TODAY,
      ),
    ).toBe("Best 270 × 10 · last Sep 30, 2025");
  });
});

describe("filterLoggedExercises", () => {
  const items = [
    { name: "Romanian Deadlift" },
    { name: "Développé couché" },
    { name: "Barbell Bench Press" },
  ];
  it("matches case- and accent-insensitively, as a substring", () => {
    expect(filterLoggedExercises(items, "DEAD").map((i) => i.name)).toEqual([
      "Romanian Deadlift",
    ]);
    expect(filterLoggedExercises(items, "develop").map((i) => i.name)).toEqual([
      "Développé couché",
    ]);
    expect(filterLoggedExercises(items, "bench press")).toHaveLength(1);
  });
  it("an empty query returns everything, in order", () => {
    expect(filterLoggedExercises(items, "  ")).toEqual(items);
  });
  it("no match is an empty list", () => {
    expect(filterLoggedExercises(items, "rdl")).toEqual([]);
  });
});

describe("sortLoggedExercises", () => {
  const items = [
    { name: "b lift", lastIso: "2026-12-01" },
    { name: "A lift", lastIso: "2026-12-03" },
    { name: "c lift", lastIso: "2026-12-03" },
    { name: "a lift", lastIso: "2026-11-01" },
  ];
  it("recent: newest first, ties keep the server's order", () => {
    expect(sortLoggedExercises(items, "recent").map((i) => i.name)).toEqual([
      "A lift",
      "c lift",
      "b lift",
      "a lift",
    ]);
  });
  it("A to Z: base sensitivity, stable on equal names", () => {
    expect(sortLoggedExercises(items, "az").map((i) => i.name)).toEqual([
      "A lift",
      "a lift",
      "b lift",
      "c lift",
    ]);
  });
  it("never mutates its input", () => {
    const copy = items.slice();
    sortLoggedExercises(items, "az");
    expect(items).toEqual(copy);
  });
});

describe("words", () => {
  it("the count line names the order", () => {
    expect(LOGGED_EXERCISES_COPY.count(14, "recent")).toBe(
      "14 exercises · most recent first",
    );
    expect(LOGGED_EXERCISES_COPY.count(1, "az")).toBe("1 exercise · A to Z");
    expect(LOGGED_EXERCISES_COPY.noMatch("rdl")).toBe(
      "No logged exercise matches “rdl”.",
    );
  });

  it("best sets print as the records do", () => {
    expect(formatBestSet({ weightLbs: 102.5, reps: 8 })).toBe("102.5 × 8");
    expect(formatBestSet({ weightLbs: null, reps: 12 })).toBe("12 reps");
  });

  it("a list call maps to the engine's tag; a plain hold has none", () => {
    expect(listCallTag("progress")).toBe("progress");
    expect(listCallTag("deload")).toBe("deload");
    expect(listCallTag("hold_flat")).toBe("stalled");
    expect(listCallTag("hold")).toBeNull();
    expect(listCallTag(undefined)).toBeNull();
  });

  it("a row reads as one sentence", () => {
    const it = item({ newBest: true, isArchived: true });
    expect(
      loggedExerciseSpoken(it, loggedExerciseMeta(it, TODAY), "progress"),
    ).toBe(
      "Barbell Bench Press, Best 180 × 8, last Dec 3, new best set, Progress, Archived",
    );
  });
});

describe("History week words", () => {
  it("labels this week, last week, and a range", () => {
    const base = { thisWeekStart: "2026-12-07" };
    expect(
      historyWeekLabel(
        { ...base, weekStart: "2026-12-07", weekEnd: "2026-12-13" },
        TODAY,
      ),
    ).toBe("This week");
    expect(
      historyWeekLabel(
        { ...base, weekStart: "2026-11-30", weekEnd: "2026-12-06" },
        TODAY,
      ),
    ).toBe("Last week");
    expect(
      historyWeekLabel(
        { ...base, weekStart: "2026-11-23", weekEnd: "2026-11-29" },
        TODAY,
      ),
    ).toBe("Nov 23 – 29");
  });

  it("ranges cross months and years plainly", () => {
    expect(shortWeekRange("2026-11-30", "2026-12-06", TODAY)).toBe(
      "Nov 30 – Dec 6",
    );
    expect(shortWeekRange("2025-11-23", "2025-11-29", TODAY)).toBe(
      "Nov 23 – 29, 2025",
    );
    expect(shortWeekRange("2025-12-29", "2026-01-04", TODAY)).toBe(
      "Dec 29, 2025 – Jan 4",
    );
  });

  it("the block line", () => {
    expect(
      historyBlockLine({
        kind: "active",
        blockName: "Strength Block 2",
        weekNumber: 4,
        lengthWeeks: 6,
        days: [],
        cardio: [],
      }),
    ).toBe("Strength Block 2 · Week 4 of 6");
    expect(historyBlockLine({ kind: "logged", blocks: [], days: [] })).toBe(
      "Between blocks",
    );
    expect(
      historyBlockLine({
        kind: "logged",
        blocks: [
          { mesocycleId: "m", name: "Hypertrophy Base", status: "archived" },
        ],
        days: [],
      }),
    ).toBe("Hypertrophy Base");
  });

  it("row meta: gym and working sets; planned today; nothing for a bare state", () => {
    expect(
      historyRowMeta({
        state: "complete",
        facts: { gymName: "Northside", workingSetCount: 9, newBest: true },
        isToday: false,
      }),
    ).toBe("Northside · 9 sets");
    expect(
      historyRowMeta({
        state: "complete",
        facts: { gymName: null, workingSetCount: 1, newBest: false },
        isToday: false,
      }),
    ).toBe("1 set");
    expect(
      historyRowMeta({ state: "upcoming", facts: undefined, isToday: true }),
    ).toBe("Planned today");
    // An older server: no facts, no meta line.
    expect(
      historyRowMeta({ state: "complete", facts: undefined, isToday: false }),
    ).toBeNull();
  });

  it("row chip: Done shows nothing; today's plan neither; the rest keep theirs", () => {
    expect(historyRowChip("complete", false)).toBeNull();
    expect(historyRowChip("upcoming", true)).toBeNull();
    expect(historyRowChip("upcoming", false)).toBe("upcoming");
    expect(historyRowChip("skipped", false)).toBe("skipped");
    expect(historyRowChip("in_progress", true)).toBe("in_progress");
  });
});
