import type { Account } from "@/lib/data/account";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import {
  createActiveTestMesocycle,
  createTestExercise,
  createTestSession,
  createTestSessionExercise,
} from "./support/plan-factories";
import { snapshotAccount } from "./isolation/support";
import { createGym } from "@/lib/gyms/gyms";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout, startOrResumeWorkout } from "@/lib/logging/sessions";
import { resolveMissedDay } from "@/lib/logging/missed-days";
import { getLoggedWorkoutDetail, getWeekSchedule } from "@/lib/logging/queries";
import { getHistoryWeek } from "@/lib/logging/history-week";
import { getHistoryMonth } from "@/lib/logging/history-month";
import { weekEntriesByDate } from "@overload/shared/history/calendar-entries";
import { addMonths, monthDays, monthOf } from "@overload/shared/history/month";
import { addDays, isoWeekday, todayIso } from "@overload/shared/plan/calendar";
import type {
  CalendarEntryDto,
  HistoryWeekDto,
} from "@overload/shared/contracts/history";

/**
 * History Calendar (Pitch 26): the month is the History list, date by date.
 *
 * Timeline (T = the account's today), built through the app's own write
 * paths where they allow the date, raw only where they can't (past Wing-It):
 *  - "Strength Block" (archived): starts T-77, two weeks, Leg Day trained on
 *    its first day and a week later; one cardio log at T-75.
 *  - A gap (no block) T-63 … T-22.
 *  - "Hypertrophy Block 3" (active): starts T-21, 8 weeks (to T+34).
 *    Upper A (start weekday), Lower A (+2), Upper B (+4); planned cardio on +1.
 *    Week 1: Upper A done, Lower A done, Upper B skipped, cardio logged.
 *    Week 2: Upper A done plus TWO Wing-It workouts that day; Lower A shifted.
 *    Week 3: Upper A in progress (one set).
 *    Week 4 (this week): Upper B moved to the day after (OVE-240).
 *  - A Wing-It workout at T-40, inside the gap.
 */

const db = () => getTestPrisma();
const iso = (d: string) => new Date(`${d}T00:00:00.000Z`);

type Seeded = {
  account: Account;
  today: string;
  oldStart: string;
  activeStart: string;
  activeLastDay: string;
  ids: Record<string, string>;
};

async function rawWingIt(
  account: Account,
  gymId: string,
  exerciseId: string,
  date: string,
): Promise<string> {
  const ls = await db().loggedSession.create({
    data: {
      userId: account.userId,
      kind: "wing_it",
      gymId,
      status: "complete",
      scheduledFor: iso(date),
      performedOn: new Date(`${date}T18:00:00.000Z`),
    },
  });
  const le = await db().loggedExercise.create({
    data: {
      userId: account.userId,
      loggedSessionId: ls.id,
      exerciseId,
      plannedExerciseId: exerciseId,
    },
  });
  await db().loggedSet.create({
    data: {
      userId: account.userId,
      loggedExerciseId: le.id,
      setNumber: 1,
      weightLbs: 135,
      reps: 10,
    },
  });
  return ls.id;
}

async function seed(timeZone: string): Promise<Seeded> {
  const account = await createTestAccount(timeZone);
  const userId = account.userId;
  const today = todayIso(timeZone);
  const oldStart = addDays(today, -77);
  const activeStart = addDays(today, -21);
  const ids: Record<string, string> = {};

  const bench = await createTestExercise({
    userId,
    name: "Barbell Bench Press",
  });
  const squat = await createTestExercise({
    userId,
    name: "Hack Squat",
    primaryMuscle: "quads",
  });
  const downtown = await createGym(account, { name: "Downtown Gym" });
  const garage = await createGym(account, { name: "Home Garage" });

  const train = async (
    sessionId: string,
    day: string,
    finish = true,
  ): Promise<string> => {
    const { loggedSessionId } = await startOrResumeWorkout(account, {
      sessionId,
      scheduledFor: day,
      gymId: downtown.id,
    });
    const le = await db().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId },
      orderBy: { position: "asc" },
    });
    await logSet(account, {
      loggedExerciseId: le.id,
      setNumber: 1,
      weightLbs: 185,
      reps: 8,
    });
    if (finish) await completeWorkout(account, { loggedSessionId });
    return loggedSessionId;
  };

  // The old block, trained while active, then archived by the next one.
  const old = await createActiveTestMesocycle({
    userId,
    name: "Strength Block",
    startDate: iso(oldStart),
    lengthWeeks: 2,
    deloadEveryWeeks: 2,
  });
  const leg = await createTestSession(old.id, {
    userId,
    name: "Leg Day",
    dayOfWeek: isoWeekday(oldStart),
  });
  await createTestSessionExercise(leg.id, squat.id, {
    userId,
    plannedSets: 1,
  });
  ids.old1 = await train(leg.id, oldStart);
  ids.old2 = await train(leg.id, addDays(oldStart, 7));
  await db().cardioLog.create({
    data: {
      userId,
      mesocycleId: old.id,
      scheduledFor: iso(addDays(oldStart, 2)),
      plannedType: "Cycling",
      plannedDurationMin: 30,
      type: "Cycling",
      durationMin: 30,
      performedOn: new Date(`${addDays(oldStart, 2)}T12:00:00.000Z`),
    },
  });

  // The active block.
  const active = await createActiveTestMesocycle({
    userId,
    name: "Hypertrophy Block 3",
    startDate: iso(activeStart),
    lengthWeeks: 8,
    deloadEveryWeeks: 5,
  });
  const session = async (name: string, offset: number) => {
    const s = await createTestSession(active.id, {
      userId,
      name,
      dayOfWeek: isoWeekday(addDays(activeStart, offset)),
    });
    await createTestSessionExercise(s.id, bench.id, {
      userId,
      plannedSets: 1,
    });
    return s;
  };
  const upperA = await session("Upper A", 0);
  const lowerA = await session("Lower A", 2);
  const upperB = await session("Upper B", 4);
  await db().plannedCardio.create({
    data: {
      userId,
      mesocycleId: active.id,
      dayOfWeek: isoWeekday(addDays(activeStart, 1)),
      type: "Incline Walk",
      durationMin: 20,
      createdAt: iso(addDays(activeStart, -30)),
    },
  });

  // Week 1.
  ids.w1UpperA = await train(upperA.id, activeStart);
  ids.w1LowerA = await train(lowerA.id, addDays(activeStart, 2));
  await resolveMissedDay(account, {
    mesocycleId: active.id,
    missedOn: addDays(activeStart, 4),
    outcome: "skipped",
  });
  await db().cardioLog.create({
    data: {
      userId,
      mesocycleId: active.id,
      scheduledFor: iso(addDays(activeStart, 1)),
      plannedType: "Incline Walk",
      plannedDurationMin: 20,
      type: "Incline Walk",
      durationMin: 25,
      performedOn: new Date(`${addDays(activeStart, 1)}T12:00:00.000Z`),
    },
  });

  // Week 2: a planned workout and two Wing-It workouts on one date.
  const w2 = addDays(activeStart, 7);
  ids.w2UpperA = await train(upperA.id, w2);
  ids.wingItA = await rawWingIt(account, garage.id, squat.id, w2);
  ids.wingItB = await rawWingIt(account, garage.id, bench.id, w2);
  await resolveMissedDay(account, {
    mesocycleId: active.id,
    missedOn: addDays(w2, 2),
    outcome: "shifted",
  });

  // A Wing-It workout in the gap between blocks.
  ids.gapWingIt = await rawWingIt(
    account,
    garage.id,
    bench.id,
    addDays(today, -40),
  );

  // Week 3: an unfinished workout.
  ids.w3UpperA = await train(upperA.id, addDays(activeStart, 14), false);

  // This week: Upper B moved one day later. Written raw: the app's own
  // "Train today / Swap days" path refuses while the seeded past days are
  // unanswered, which is beside the point here (the list reads the row).
  const w4 = addDays(activeStart, 21);
  await db().scheduleMove.create({
    data: {
      userId,
      mesocycleId: active.id,
      sessionId: upperB.id,
      authoredOn: iso(addDays(w4, 4)),
      movedTo: iso(addDays(w4, 5)),
    },
  });

  return {
    account,
    today,
    oldStart,
    activeStart,
    activeLastDay: addDays(activeStart, 8 * 7 - 1),
    ids,
  };
}

/** The calendar's entries without the day panel's context fields. */
const bare = (entries: CalendarEntryDto[]) =>
  entries.map((e) => {
    if (e.type !== "workout") return e;
    // Context the list's week view doesn't carry (spec RD-25; Overload 2.0 B
    // adds the two set counts, pinned in profile-summary.int.test.ts).
    const copy = { ...e, gymName: null, exerciseCount: null };
    delete copy.workingSetCount;
    delete copy.plannedSetCount;
    return copy;
  });

/** What the History list shows for each date, read week by week. */
async function listEntriesFor(account: Account, dates: string[]) {
  const weeks: HistoryWeekDto[] = [];
  const out = new Map<string, CalendarEntryDto[]>();
  for (const date of dates) {
    let week = weeks.find((w) => w.weekStart <= date && date <= w.weekEnd);
    if (!week) {
      week = await getHistoryWeek(account, date);
      weeks.push(week);
    }
    const covers = week.weekStart <= date && date <= week.weekEnd;
    out.set(date, covers ? (weekEntriesByDate(week.view).get(date) ?? []) : []);
  }
  return out;
}

async function allMonths(account: Account) {
  const first = await getHistoryMonth(account);
  let m = first;
  while (m.prevMonth) m = await getHistoryMonth(account, m.prevMonth);
  const months = [m];
  while (m.nextMonth) {
    m = await getHistoryMonth(account, m.nextMonth);
    months.push(m);
  }
  return months;
}

describe.each(["UTC", "Pacific/Kiritimati", "Pacific/Pago_Pago"])(
  "History Calendar in %s",
  (timeZone) => {
    let s: Seeded;
    beforeEach(async () => {
      s = await seed(timeZone);
    });

    it("every date of every month holds exactly the list's entries (ids, names, states, order)", async () => {
      const months = await allMonths(s.account);
      expect(months[0].month).toBe(monthOf(s.oldStart));
      expect(months[months.length - 1].month).toBe(monthOf(s.activeLastDay));
      for (const m of months) {
        const list = await listEntriesFor(
          s.account,
          m.days.map((d) => d.dateIso),
        );
        for (const d of m.days) {
          expect({ date: d.dateIso, entries: bare(d.entries) }).toEqual({
            date: d.dateIso,
            entries: list.get(d.dateIso),
          });
        }
      }
    });

    it("every logged workout the list shows is on its date and opens the same detail", async () => {
      const months = await allMonths(s.account);
      const shown = new Map<string, string>();
      for (const m of months)
        for (const d of m.days)
          for (const e of d.entries)
            if (e.type === "workout" && e.loggedSessionId)
              shown.set(e.loggedSessionId, d.dateIso);
      for (const id of Object.values(s.ids)) {
        const detail = await getLoggedWorkoutDetail(s.account, id);
        expect(detail).not.toBeNull();
        expect(shown.get(id)).toBe(detail!.dateIso);
      }
    });

    it("keeps planned and Wing-It workouts apart on one date, with context", async () => {
      const w2 = addDays(s.activeStart, 7);
      const m = await getHistoryMonth(s.account, monthOf(w2));
      const day = m.days.find((d) => d.dateIso === w2)!;
      expect(day.entries).toEqual([
        {
          type: "workout",
          loggedSessionId: s.ids.w2UpperA,
          sessionName: "Upper A",
          kind: "planned",
          state: "complete",
          blockName: "Hypertrophy Block 3",
          gymName: "Downtown Gym",
          exerciseCount: 1,
          // Overload 2.0 B (RD-B-11): one working set of one planned.
          workingSetCount: 1,
          plannedSetCount: 1,
        },
        expect.objectContaining({
          loggedSessionId: s.ids.wingItA,
          kind: "wing_it",
          state: "complete",
          sessionName: "Wing-It workout",
          blockName: null,
          gymName: "Home Garage",
          exerciseCount: 1,
        }),
        expect.objectContaining({
          loggedSessionId: s.ids.wingItB,
          kind: "wing_it",
        }),
      ]);
    });

    it("reads skips, shifts, unfinished, upcoming, moved, and cardio as the list does", async () => {
      const entryOn = async (date: string) =>
        (await getHistoryMonth(s.account, monthOf(date))).days.find(
          (d) => d.dateIso === date,
        )!.entries;
      const w1 = s.activeStart;
      expect(await entryOn(addDays(w1, 4))).toEqual([
        expect.objectContaining({
          sessionName: "Upper B",
          state: "skipped",
          loggedSessionId: null,
        }),
      ]);
      expect(await entryOn(addDays(w1, 1))).toEqual([
        {
          type: "cardio",
          cardioLogId: expect.any(String),
          activity: "Incline Walk",
          durationMin: 25,
          state: "complete",
        },
      ]);
      // The shifted Lower A is in week 2, worded "Shifted" (wherever the
      // schedule places it), and never "done".
      const week2: CalendarEntryDto[] = [];
      for (let i = 7; i < 14; i++)
        week2.push(...(await entryOn(addDays(w1, i))));
      expect(week2).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ sessionName: "Lower A", state: "shifted" }),
        ]),
      );
      expect(await entryOn(addDays(w1, 14))).toEqual([
        expect.objectContaining({
          sessionName: "Upper A",
          state: "in_progress",
          loggedSessionId: s.ids.w3UpperA,
        }),
      ]);
      // The moved Upper B sits on its new day, still upcoming.
      const w4 = addDays(w1, 21);
      expect(
        (await entryOn(addDays(w4, 4))).some(
          (e) => e.type === "workout" && e.sessionName === "Upper B",
        ),
      ).toBe(false);
      expect(await entryOn(addDays(w4, 5))).toEqual([
        expect.objectContaining({ sessionName: "Upper B", state: "upcoming" }),
      ]);
      // A future planned day of the block is upcoming, never "done".
      expect(await entryOn(addDays(w1, 28))).toEqual([
        expect.objectContaining({
          sessionName: "Upper A",
          state: "upcoming",
          loggedSessionId: null,
        }),
      ]);
      // The old block's logged cardio, and the gap's Wing-It.
      expect(await entryOn(addDays(s.oldStart, 2))).toEqual([
        expect.objectContaining({ type: "cardio", activity: "Cycling" }),
      ]);
      expect(await entryOn(addDays(s.today, -40))).toEqual([
        expect.objectContaining({
          loggedSessionId: s.ids.gapWingIt,
          kind: "wing_it",
        }),
      ]);
      // A rest day holds nothing.
      expect(await entryOn(addDays(w1, 3))).toEqual([]);
    });

    it("the old block's workouts carry its name; the list still opens them", async () => {
      const m = await getHistoryMonth(s.account, monthOf(s.oldStart));
      const day = m.days.find((d) => d.dateIso === s.oldStart)!;
      expect(day.entries).toEqual([
        expect.objectContaining({
          loggedSessionId: s.ids.old1,
          sessionName: "Leg Day",
          kind: "planned",
          blockName: "Strength Block",
          state: "complete",
        }),
      ]);
    });

    it("bounds, clamps, defaults, and today follow the account's day", async () => {
      const thisMonth = monthOf(s.today);
      const current = await getHistoryMonth(s.account);
      expect(current.month).toBe(thisMonth);
      expect(current.todayIso).toBe(s.today);
      expect(current.isThisMonth).toBe(true);
      expect(current.hasAnyHistory).toBe(true);
      expect(current.days.map((d) => d.dateIso)).toEqual(monthDays(thisMonth));

      for (const junk of ["", "2026", "2026-13", "2026-1", "nope", null]) {
        expect((await getHistoryMonth(s.account, junk)).month).toBe(thisMonth);
      }
      const earliest = monthOf(s.oldStart);
      const latest = monthOf(s.activeLastDay);
      expect((await getHistoryMonth(s.account, "1999-01")).month).toBe(
        earliest,
      );
      expect((await getHistoryMonth(s.account, "2999-12")).month).toBe(latest);
      const first = await getHistoryMonth(s.account, earliest);
      expect(first.prevMonth).toBeNull();
      expect(first.nextMonth).toBe(addMonths(earliest, 1));
      const last = await getHistoryMonth(s.account, latest);
      expect(last.nextMonth).toBeNull();
    });

    it("reading every month writes nothing", async () => {
      const before = await snapshotAccount(s.account.userId);
      await allMonths(s.account);
      expect(await snapshotAccount(s.account.userId)).toEqual(before);
    });
  },
);

describe("History Calendar edges", () => {
  it("an account with nothing has this month, empty, and no history", async () => {
    const a = await createTestAccount();
    const m = await getHistoryMonth(a);
    expect(m.hasAnyHistory).toBe(false);
    expect(m.prevMonth).toBeNull();
    expect(m.nextMonth).toBeNull();
    expect(m.days.every((d) => d.entries.length === 0)).toBe(true);
  });

  it("a Wing-It-only account shows its workouts and nothing planned", async () => {
    const a = await createTestAccount();
    const g = await createGym(a, { name: "Home Garage" });
    const ex = await createTestExercise({ userId: a.userId, name: "Push-up" });
    const day = addDays(todayIso("UTC"), -3);
    const id = await rawWingIt(a, g.id, ex.id, day);
    const m = await getHistoryMonth(a, monthOf(day));
    const entries = m.days.flatMap((d) => d.entries);
    expect(entries).toEqual([
      expect.objectContaining({ loggedSessionId: id, kind: "wing_it" }),
    ]);
  });

  it("the week list and schedule answers are unchanged by the shared loaders", async () => {
    // getWeekSchedule now delegates to getActiveWeeks; one week must still be
    // exactly the plan's week, and History's active week must match it.
    const s = await seed("UTC");
    for (let week = 1; week <= 8; week++) {
      const schedule = await getWeekSchedule(s.account, week);
      const weekStart = addDays(s.activeStart, (week - 1) * 7);
      const history = await getHistoryWeek(s.account, weekStart);
      expect(history.view.kind).toBe("active");
      if (history.view.kind !== "active") continue;
      expect(history.view.days).toEqual(schedule!.days);
      expect(history.view.cardio).toEqual(schedule!.cardio);
    }
  });

  it("the month's query count does not grow with history", async () => {
    const count = (account: Account) => {
      let n = 0;
      const wrap = (target: object): object =>
        new Proxy(target, {
          get(t, key, r) {
            const v = Reflect.get(t, key, r);
            if (typeof key !== "string" || key.startsWith("$")) return v;
            if (v && typeof v === "object")
              return new Proxy(v, {
                get(mt, op, mr) {
                  const f = Reflect.get(mt, op, mr);
                  return typeof f === "function"
                    ? (...args: unknown[]) => {
                        n++;
                        return f.apply(mt, args);
                      }
                    : f;
                },
              });
            return v;
          },
        });
      return {
        account: { ...account, db: wrap(account.db) } as Account,
        n: () => n,
      };
    };
    const short = await createTestAccount();
    const long = await createTestAccount();
    const g1 = await createGym(short, { name: "G" });
    const g2 = await createGym(long, { name: "G" });
    const e1 = await createTestExercise({ userId: short.userId, name: "A" });
    const e2 = await createTestExercise({ userId: long.userId, name: "A" });
    const today = todayIso("UTC");
    await rawWingIt(short, g1.id, e1.id, addDays(today, -1));
    // Both accounts' latest workout is yesterday, so they read the same
    // months whatever today's date (in the first week of a month, -7 days
    // left the long account with nothing this month: one query fewer).
    for (let i = 0; i < 40; i++)
      await rawWingIt(long, g2.id, e2.id, addDays(today, -1 - i * 7));
    const a = count(short);
    await getHistoryMonth(a.account);
    const b = count(long);
    await getHistoryMonth(b.account);
    expect(b.n()).toBe(a.n());
    expect(a.n()).toBeLessThanOrEqual(16);
  });

  it("handles February in a leap year and the December → January rollover", () => {
    expect(monthDays("2028-02")).toHaveLength(29);
    expect(monthDays("2027-02")).toHaveLength(28);
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
  });
});
