import {
  addMonths,
  dateHeading,
  lastDayOf,
  monthDays,
  monthGrid,
  monthLabel,
  monthOf,
  parseMonth,
} from "@overload/shared/history/month";
import {
  dayAccessibilityLabel,
  dayMarks,
  defaultSelectedDate,
  entryContext,
  entryMark,
  entryStateLabel,
  entryTitle,
  HISTORY_STATE_LABEL,
  isOpenable,
  selectedDateFor,
} from "@overload/shared/history/calendar";
import { weekEntriesByDate } from "@overload/shared/history/calendar-entries";
import { addDays } from "@overload/shared/plan/calendar";
import type {
  CalendarEntryDto,
  HistoryWeekView,
} from "@overload/shared/contracts/history";

const workout = (
  over: Partial<Extract<CalendarEntryDto, { type: "workout" }>> = {},
): CalendarEntryDto => ({
  type: "workout",
  loggedSessionId: "ls-1",
  sessionName: "Upper A",
  kind: "planned",
  state: "complete",
  blockName: "Hypertrophy Block 3",
  gymName: "Downtown Gym",
  exerciseCount: 5,
  ...over,
});
const cardio = (
  over: Partial<Extract<CalendarEntryDto, { type: "cardio" }>> = {},
): CalendarEntryDto => ({
  type: "cardio",
  cardioLogId: "c-1",
  activity: "Incline Walk",
  durationMin: 20,
  state: "complete",
  ...over,
});

describe("month math", () => {
  it("parses only real months", () => {
    expect(parseMonth("2026-11")).toBe("2026-11");
    expect(parseMonth(" 2026-01 ")).toBe("2026-01");
    for (const bad of [
      "2026-13",
      "2026-00",
      "2026-1",
      "26-11",
      "2026-11-01",
      "",
      null,
      undefined,
      "1899-12",
    ])
      expect(parseMonth(bad as string)).toBeNull();
    expect(parseMonth(["2026-11"])).toBeNull();
    expect(parseMonth(202611)).toBeNull();
  });

  it("moves across years both ways", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(addMonths("2026-11", -23)).toBe("2024-12");
    expect(addMonths("2026-11", 0)).toBe("2026-11");
  });

  it("knows month lengths, leap years included", () => {
    expect(lastDayOf("2028-02")).toBe("2028-02-29");
    expect(lastDayOf("2027-02")).toBe("2027-02-28");
    expect(lastDayOf("2100-02")).toBe("2100-02-28");
    expect(lastDayOf("2000-02")).toBe("2000-02-29");
    expect(monthDays("2026-11")).toHaveLength(30);
    expect(monthDays("2026-12")).toHaveLength(31);
  });

  it("lists every date of a US daylight-saving month exactly once (date math has no clock)", () => {
    for (const m of ["2027-03", "2026-11"]) {
      const days = monthDays(m);
      days.slice(1).forEach((d, i) => expect(d).toBe(addDays(days[i], 1)));
      expect(new Set(days).size).toBe(days.length);
      expect(days.every((d) => monthOf(d) === m)).toBe(true);
    }
  });

  it("words months and dates", () => {
    expect(monthLabel("2026-11")).toBe("November 2026");
    expect(dateHeading("2026-11-27")).toBe("Friday, November 27");
  });

  it("lays out Monday-first grids of four to six rows", () => {
    // Feb 2027 starts on a Monday and has 28 days: exactly four rows.
    const feb = monthGrid("2027-02");
    expect(feb).toHaveLength(4);
    expect(feb[0][0]).toBe("2027-02-01");
    // Nov 2026 starts on a Sunday: six padding cells, six rows.
    const nov = monthGrid("2026-11");
    expect(nov[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(nov[0][6]).toBe("2026-11-01");
    expect(nov).toHaveLength(6);
    for (const row of [...feb, ...nov]) expect(row).toHaveLength(7);
    expect(nov.flat().filter(Boolean)).toEqual(monthDays("2026-11"));
  });
});

describe("day marks and words", () => {
  it("marks each state with its own shape, and planned cardio with none", () => {
    expect(entryMark(workout())).toBe("workout");
    expect(entryMark(workout({ kind: "wing_it" }))).toBe("wing_it");
    expect(entryMark(workout({ state: "in_progress" }))).toBe("in_progress");
    expect(entryMark(workout({ kind: "wing_it", state: "in_progress" }))).toBe(
      "in_progress",
    );
    expect(
      entryMark(workout({ state: "upcoming", loggedSessionId: null })),
    ).toBe("planned");
    expect(entryMark(workout({ state: "skipped" }))).toBe("skipped");
    expect(entryMark(workout({ state: "shifted" }))).toBe("skipped");
    expect(entryMark(cardio())).toBe("cardio");
    for (const state of ["pending", "upcoming", "missed"] as const)
      expect(entryMark(cardio({ state }))).toBeNull();
  });

  it("shows at most three marks, then a plus", () => {
    const four = [
      workout(),
      workout({ kind: "wing_it" }),
      workout({ kind: "wing_it" }),
      cardio(),
    ];
    expect(dayMarks(four)).toEqual({
      marks: ["workout", "wing_it", "wing_it"],
      more: true,
    });
    expect(dayMarks(four.slice(0, 3)).more).toBe(false);
    // An entry with no mark never counts toward the plus.
    expect(
      dayMarks([...four.slice(0, 3), cardio({ state: "missed" })]).more,
    ).toBe(false);
  });

  it("uses the list's words", () => {
    expect(HISTORY_STATE_LABEL).toEqual({
      upcoming: "Upcoming",
      in_progress: "In progress",
      complete: "Done",
      skipped: "Skipped",
      shifted: "Shifted",
    });
    expect(entryStateLabel(cardio({ state: "pending" }))).toBe("Today");
    expect(entryStateLabel(cardio({ state: "missed" }))).toBe("Missed");
    expect(entryTitle(cardio())).toBe("Cardio · Incline Walk · 20 min");
  });

  it("gives each row a second line from what exists", () => {
    expect(entryContext(workout())).toBe(
      "Hypertrophy Block 3 · Downtown Gym · 5 exercises",
    );
    expect(entryContext(workout({ exerciseCount: 1 }))).toBe(
      "Hypertrophy Block 3 · Downtown Gym · 1 exercise",
    );
    expect(
      entryContext(
        workout({
          kind: "wing_it",
          blockName: null,
          gymName: "Home Garage",
          exerciseCount: 3,
        }),
      ),
    ).toBe("Home Garage · 3 exercises");
    expect(
      entryContext(
        workout({
          state: "upcoming",
          loggedSessionId: null,
          gymName: null,
          exerciseCount: null,
        }),
      ),
    ).toBe("Hypertrophy Block 3");
    expect(entryContext(cardio())).toBe("");
  });

  it("opens only logged workouts that are done or in progress (the list's rule)", () => {
    expect(isOpenable(workout())).toBe(true);
    expect(isOpenable(workout({ state: "in_progress" }))).toBe(true);
    expect(
      isOpenable(workout({ state: "upcoming", loggedSessionId: null })),
    ).toBe(false);
    expect(
      isOpenable(workout({ state: "skipped", loggedSessionId: null })),
    ).toBe(false);
    expect(isOpenable(cardio())).toBe(false);
  });

  it("speaks every entry of a date, and an empty date plainly", () => {
    expect(
      dayAccessibilityLabel("2026-11-27", [
        workout({
          state: "upcoming",
          sessionName: "Upper B",
          loggedSessionId: null,
        }),
        workout({ kind: "wing_it", sessionName: "Wing-It workout" }),
      ]),
    ).toBe("Friday, November 27: Upper B, Upcoming; Wing-It workout, Done");
    expect(dayAccessibilityLabel("2026-11-26", [])).toBe(
      "Thursday, November 26: nothing logged",
    );
  });
});

describe("default selection", () => {
  const days = (entries: Record<string, CalendarEntryDto[]>) =>
    monthDays("2026-10").map((dateIso) => ({
      dateIso,
      entries: entries[dateIso] ?? [],
    }));

  it("is today in this month, the latest entry elsewhere, and none for an empty month", () => {
    expect(
      defaultSelectedDate({
        month: "2026-11",
        todayIso: "2026-11-28",
        days: [],
      }),
    ).toBe("2026-11-28");
    expect(
      defaultSelectedDate({
        month: "2026-10",
        todayIso: "2026-11-28",
        days: days({ "2026-10-03": [workout()], "2026-10-21": [cardio()] }),
      }),
    ).toBe("2026-10-21");
    expect(
      defaultSelectedDate({
        month: "2026-10",
        todayIso: "2026-11-28",
        days: days({}),
      }),
    ).toBeNull();
  });

  it("keeps a requested date of the month, and ignores one from another month", () => {
    const m = { month: "2026-10", todayIso: "2026-11-28", days: days({}) };
    expect(selectedDateFor(m, "2026-10-09")).toBe("2026-10-09");
    expect(selectedDateFor(m, "2026-11-09")).toBeNull();
    expect(selectedDateFor(m, "junk")).toBeNull();
  });
});

describe("weekEntriesByDate (the one flattening)", () => {
  it("orders an active week's date as the list does: planned, Wing-It, cardio", () => {
    const view: HistoryWeekView = {
      kind: "active",
      blockName: "Hypertrophy Block 3",
      weekNumber: 2,
      lengthWeeks: 5,
      days: [
        {
          dateIso: "2026-11-27",
          dayLabel: "Fri, Nov 27",
          sessionName: "Upper B",
          state: "upcoming",
          loggedSessionId: null,
        },
      ],
      cardio: [
        {
          scheduledFor: "2026-11-27",
          dateIso: "2026-11-27",
          planned: { type: "Bike", durationMin: 30 },
          state: "missed",
          log: null,
          differsFromPlan: false,
          mesocycleId: "m",
          dateLabel: "Fri, Nov 27",
        },
      ],
      wingItWorkouts: [
        {
          loggedSessionId: "w1",
          dateIso: "2026-11-27",
          dayLabel: "Fri, Nov 27",
          sessionName: "Wing-It workout",
          state: "complete",
        },
      ],
    };
    const entries = weekEntriesByDate(view).get("2026-11-27")!;
    expect(
      entries.map((e) => (e.type === "workout" ? e.kind : e.type)),
    ).toEqual(["planned", "wing_it", "cardio"]);
    expect(entries[0]).toMatchObject({
      state: "upcoming",
      loggedSessionId: null,
    });
    expect(entries[2]).toMatchObject({
      activity: "Bike",
      cardioLogId: null,
      state: "missed",
    });
  });

  it("keeps a logged week's kinds and block names, Wing-It without a block", () => {
    const view: HistoryWeekView = {
      kind: "logged",
      blocks: [],
      days: [
        {
          dateIso: "2026-09-01",
          dayLabel: "Tue, Sep 1",
          workouts: [
            {
              mesocycleId: "m",
              name: "Strength Block",
              status: "archived",
              loggedSessionId: "a",
              sessionName: "Leg Day",
              state: "complete",
            },
            {
              mesocycleId: "",
              name: "",
              status: "",
              loggedSessionId: "b",
              sessionName: "Wing-It workout",
              state: "complete",
              kind: "wing_it",
            },
          ],
          cardio: [
            {
              mesocycleId: "m",
              name: "Strength Block",
              status: "archived",
              cardioLogId: "c",
              type: "Cycling",
              durationMin: 30,
            },
          ],
        },
      ],
    };
    expect(weekEntriesByDate(view).get("2026-09-01")).toEqual([
      expect.objectContaining({
        loggedSessionId: "a",
        kind: "planned",
        blockName: "Strength Block",
      }),
      expect.objectContaining({
        loggedSessionId: "b",
        kind: "wing_it",
        blockName: null,
      }),
      {
        type: "cardio",
        cardioLogId: "c",
        activity: "Cycling",
        durationMin: 30,
        state: "complete",
      },
    ]);
  });
});
