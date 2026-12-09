import type {
  ThisWeekDay,
  ThisWeekDto,
} from "@overload/shared/contracts/schedule";
import {
  canChangeThisWeek,
  firstChangeableDay,
  sessionMetaLine,
} from "@overload/shared/plan/plan-root";

/**
 * Overload 2.0 A4 (design.md P1; RD-A4-12, RD-A4-30): the shared words and
 * rules both clients use on Plan.
 */
describe("sessionMetaLine", () => {
  it("says the day, the exercises and the planned sets", () => {
    expect(
      sessionMetaLine({ dayOfWeek: 1, exerciseCount: 4, plannedSetCount: 12 }),
    ).toBe("Mon · 4 exercises · 12 sets");
    expect(
      sessionMetaLine({ dayOfWeek: 7, exerciseCount: 1, plannedSetCount: 1 }),
    ).toBe("Sun · 1 exercise · 1 set");
  });

  it("names an unscheduled session and an empty one", () => {
    expect(
      sessionMetaLine({
        dayOfWeek: null,
        exerciseCount: 2,
        plannedSetCount: 6,
      }),
    ).toBe("Not on the schedule · 2 exercises · 6 sets");
    expect(
      sessionMetaLine({ dayOfWeek: 4, exerciseCount: 0, plannedSetCount: 0 }),
    ).toBe("Thu · No exercises yet");
  });

  it("leaves the sets out when an older server sends no count", () => {
    expect(sessionMetaLine({ dayOfWeek: 3, exerciseCount: 5 })).toBe(
      "Wed · 5 exercises",
    );
  });
});

const day = (
  dateIso: string,
  over: Partial<ThisWeekDay> = {},
): ThisWeekDay => ({
  dateIso,
  weekday: "Mon",
  dayOfMonth: dateIso.slice(-2),
  dayLabel: dateIso,
  isToday: false,
  isPast: false,
  workout: null,
  skipped: [],
  ...over,
});
const workout = (adjustable: boolean) => ({
  sessionId: "s1",
  scheduledFor: "2026-11-25",
  sessionName: "Lower A",
  state: "upcoming" as const,
  loggedSessionId: null,
  movedFrom: null,
  adjustable,
  exercises: [],
});
const week = (days: ThisWeekDay[]): ThisWeekDto => ({
  mesocycleId: "m1",
  weekNumber: 1,
  lengthWeeks: 4,
  rangeLabel: "Nov 23 – 29",
  scheduledDeloadWeek: false,
  today: "2026-11-24",
  days,
  blockedReason: null,
});

describe("canChangeThisWeek", () => {
  it("is true only while some workout this week can still change", () => {
    expect(canChangeThisWeek(null)).toBe(false);
    expect(canChangeThisWeek(undefined)).toBe(false);
    expect(
      canChangeThisWeek(week([day("2026-11-23", { workout: workout(false) })])),
    ).toBe(false);
    expect(
      canChangeThisWeek(
        week([
          day("2026-11-23", { workout: workout(false) }),
          day("2026-11-25", { workout: workout(true) }),
        ]),
      ),
    ).toBe(true);
  });
});

describe("firstChangeableDay", () => {
  it("prefers today, then the first day that can change, then today", () => {
    const today = day("2026-11-24", { isToday: true });
    expect(
      firstChangeableDay(
        week([
          day("2026-11-23"),
          { ...today, workout: workout(true) },
          day("2026-11-25", { workout: workout(true) }),
        ]),
      ),
    ).toBe("2026-11-24");
    expect(
      firstChangeableDay(
        week([
          day("2026-11-23", { workout: workout(false) }),
          today,
          day("2026-11-25", { workout: workout(true) }),
        ]),
      ),
    ).toBe("2026-11-25");
    expect(firstChangeableDay(week([day("2026-11-23"), today]))).toBe(
      "2026-11-24",
    );
  });
});
