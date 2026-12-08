import {
  blockSegments,
  blockTitle,
  deloadLine,
  longDateLabel,
  recentSetsLabel,
  setRing,
  splitGreeting,
  workoutGymName,
  workoutMetaLine,
} from "@overload/shared/today/today";
import type { DashboardTodayDto } from "@overload/shared/contracts/logging";
import type { ThisWeekDto } from "@overload/shared/contracts/schedule";

const day = (over: Partial<DashboardTodayDto> = {}): DashboardTodayDto => ({
  kind: "pending",
  sessionId: "s",
  loggedSessionId: null,
  sessionName: "Upper B",
  scheduledFor: "2026-12-07",
  week: 4,
  scheduledDeloadWeek: false,
  gymName: null,
  exercises: [
    {
      name: "Bench",
      scheme: "3 × 6–8",
      done: false,
      exerciseId: "a",
      isGymVariable: false,
      plannedSets: 3,
      setsDone: 0,
    },
    {
      name: "Row",
      scheme: "3 × 10–12",
      done: false,
      exerciseId: "b",
      isGymVariable: true,
      plannedSets: 3,
      setsDone: 0,
    },
  ],
  setsLogged: 0,
  cardio: [],
  ...over,
});

const week = (over: Partial<ThisWeekDto> = {}): ThisWeekDto => ({
  mesocycleId: "m",
  weekNumber: 4,
  lengthWeeks: 6,
  rangeLabel: "",
  scheduledDeloadWeek: false,
  blockName: "Strength Block 2",
  deloadWeeks: [6],
  nextDeload: { week: 6, startsOn: "2026-12-21" },
  today: "2026-12-07",
  days: [],
  blockedReason: null,
  ...over,
});

describe("Today's shared presentation (Overload 2.0 A3)", () => {
  it("the brand row's long date is the server's calendar date", () => {
    expect(longDateLabel("2026-12-07")).toBe("Monday, December 7");
  });

  it("splits the greeting into its two clauses", () => {
    expect(splitGreeting("Good evening, Sam. Upper B is up.")).toEqual([
      "Good evening, Sam.",
      "Upper B is up.",
    ]);
    expect(splitGreeting("Welcome to Overload")).toEqual([
      "Welcome to Overload",
      null,
    ]);
  });

  it("the set ring counts working sets, and falls back on an older server", () => {
    expect(setRing(day())).toMatchObject({
      done: 0,
      planned: 6,
      label: "0 of 6",
    });
    const old = day({
      kind: "in_progress",
      setsLogged: 2,
      exercises: day().exercises.map((e) => ({
        ...e,
        plannedSets: undefined,
        setsDone: undefined,
      })),
    });
    expect(setRing(old)).toMatchObject({ done: 2, planned: 0 });
  });

  it("the meta line names last trained, or the in-progress count", () => {
    expect(workoutMetaLine(day())).toBe("2 exercises");
    expect(
      workoutMetaLine(day({ lastTrained: { on: "2026-11-30", gymName: "N" } })),
    ).toBe("2 exercises · last trained Mon, Nov 30");
    expect(
      workoutMetaLine(
        day({
          kind: "in_progress",
          exercises: [
            { ...day().exercises[0], done: true },
            day().exercises[1],
          ],
        }),
      ),
    ).toBe("1 of 2 exercises logged");
  });

  it("the gym line is today's gym, else the last one", () => {
    expect(workoutGymName(day({ gymName: "Today Gym" }))).toBe("Today Gym");
    expect(
      workoutGymName(day({ lastTrained: { on: "2026-11-30", gymName: "N" } })),
    ).toBe("N");
    expect(workoutGymName(day())).toBeNull();
  });

  it("segments: past, current, future, and the deload week", () => {
    expect(
      blockSegments(week()).map((s) => `${s.state[0]}${s.deload ? "D" : ""}`),
    ).toEqual(["p", "p", "p", "c", "f", "fD"]);
  });

  it("the deload line: next week's date, this week, or none", () => {
    expect(deloadLine(week())).toBe("Week 6 · Mon, Dec 21");
    expect(deloadLine(week({ scheduledDeloadWeek: true }))).toBe("This week");
    expect(deloadLine(week({ nextDeload: null }))).toBeNull();
    expect(deloadLine(week({ nextDeload: undefined }))).toBeNull();
  });

  it("the title is the block's name, with a fallback", () => {
    expect(blockTitle(week())).toBe("Strength Block 2");
    expect(blockTitle(week({ blockName: undefined }))).toBe("This block");
  });

  it("recent sets wording", () => {
    expect(recentSetsLabel(1)).toBe("1 set");
    expect(recentSetsLabel(12)).toBe("12 sets");
  });
});
