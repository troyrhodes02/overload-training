/**
 * Overload 2.0 A4 (spec §6.4, §13): the History week's optional `rowFacts`
 * and the workout record's optional `newBestSet`, computed on read.
 *
 * - The gym is the record's (a planned workout's first exercise's, so a
 *   workout started before 9x with no gym of its own still names it).
 * - The working-set count excludes extra sets, as the summary counts.
 * - `newBest` is per workout, finished workouts only; `newBestSet` names the
 *   best set of that exercise in that workout and the best it beat.
 * - Another account's week and record never mention the first's sets.
 */
import { getHistoryWeek } from "@/lib/logging/history-week";
import { getLoggedWorkoutDetail } from "@/lib/logging/queries";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout, startOrResumeWorkout } from "@/lib/logging/sessions";
import { addDays } from "@overload/shared/plan/calendar";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import { block, lift, logDay } from "./support/history-fixtures";
import { today } from "./isolation/fixtures";

const db = () => getTestPrisma();

describe("rowFacts on the History week", () => {
  it("names the gym, counts working sets without extras, and flags a new best", async () => {
    const a = await createTestAccount();
    const bench = await lift(a, "Bench Press");
    const row = await lift(a, "Barbell Row");
    const f = await block(a, [bench, row], { restOffset: 1 });
    const first = await logDay(f, addDays(today(), -8), {
      [bench.id]: [100, 6],
      [row.id]: [80, 8],
    });
    // A week later: a heavier bench (a new best), the row the same.
    const { loggedSessionId: second } = await startOrResumeWorkout(a, {
      sessionId: f.sessionId,
      scheduledFor: addDays(today(), -1),
      gymId: f.gymId,
    });
    const les = await db().loggedExercise.findMany({
      where: { loggedSessionId: second },
    });
    for (const le of les) {
      const w = le.exerciseId === bench.id ? 110 : 80;
      for (let n = 1; n <= 3; n++) {
        await logSet(a, {
          loggedExerciseId: le.id,
          setNumber: n,
          weightLbs: w,
          reps: le.exerciseId === bench.id ? 6 : 8,
        });
      }
    }
    // An extra fourth set of the row: shown, never counted.
    const rowLe = les.find((le) => le.exerciseId === row.id);
    await logSet(a, {
      loggedExerciseId: rowLe?.id as string,
      setNumber: 4,
      weightLbs: 80,
      reps: 8,
    });
    await completeWorkout(a, { loggedSessionId: second });

    // Pre-9x: the workout itself names no gym; its exercises do.
    await db().loggedSession.update({
      where: { id: first },
      data: { gymId: null },
    });

    const thisWeek = await getHistoryWeek(a, null);
    const lastWeek = await getHistoryWeek(a, thisWeek.prevWeekStart);
    const facts = { ...thisWeek.rowFacts, ...lastWeek.rowFacts };
    expect(facts[second]).toEqual({
      gymName: "Northside",
      workingSetCount: 6,
      newBest: true,
    });
    expect(facts[first]).toEqual({
      gymName: "Northside",
      workingSetCount: 6,
      newBest: false,
    });
  });

  it("an unfinished workout never sets a new best", async () => {
    const a = await createTestAccount();
    const l = await lift(a, "Open Lift");
    const f = await block(a, [l]);
    await logDay(f, addDays(today(), -7), { [l.id]: [100, 6] });
    const open = await logDay(
      f,
      today(),
      { [l.id]: [150, 6] },
      { finish: false },
    );
    const week = await getHistoryWeek(a, null);
    expect(week.rowFacts?.[open]).toMatchObject({
      workingSetCount: 3,
      newBest: false,
    });
    const detail = await getLoggedWorkoutDetail(a, open);
    expect(detail?.exercises[0].newBestSet).toBeUndefined();
  });

  it("another account's week never mentions the first's workouts", async () => {
    const a = await createTestAccount();
    const l = await lift(a, "Private Lift");
    const f = await block(a, [l], { restOffset: 1 });
    const id = await logDay(f, addDays(today(), -1), { [l.id]: [100, 6] });
    const b = await createTestAccount();
    const week = await getHistoryWeek(b, null);
    expect(week.rowFacts ?? {}).toEqual({});
    expect(JSON.stringify(week)).not.toContain(id);
    expect(await getLoggedWorkoutDetail(b, id)).toBeNull();
  });
});

describe("newBestSet on the workout record", () => {
  it("names the workout's best set of that lift and the best it beat", async () => {
    const a = await createTestAccount();
    const bench = await lift(a, "Bench Press");
    const same = await lift(a, "Same Lift");
    const f = await block(a, [bench, same], { restOffset: 1 });
    await logDay(f, addDays(today(), -8), {
      [bench.id]: [100, 6],
      [same.id]: [60, 8],
    });
    const { loggedSessionId } = await startOrResumeWorkout(a, {
      sessionId: f.sessionId,
      scheduledFor: addDays(today(), -1),
      gymId: f.gymId,
    });
    const les = await db().loggedExercise.findMany({
      where: { loggedSessionId },
    });
    const benchLe = les.find((le) => le.exerciseId === bench.id);
    const sameLe = les.find((le) => le.exerciseId === same.id);
    // Set 2 is the best (highest e1RM): 115 × 6.
    for (const [n, w] of [
      [1, 110],
      [2, 115],
      [3, 105],
    ] as const) {
      await logSet(a, {
        loggedExerciseId: benchLe?.id as string,
        setNumber: n,
        weightLbs: w,
        reps: 6,
      });
      await logSet(a, {
        loggedExerciseId: sameLe?.id as string,
        setNumber: n,
        weightLbs: 60,
        reps: 8,
      });
    }
    await completeWorkout(a, { loggedSessionId });

    const detail = await getLoggedWorkoutDetail(a, loggedSessionId);
    const b = detail?.exercises.find((e) => e.exerciseId === bench.id);
    const s = detail?.exercises.find((e) => e.exerciseId === same.id);
    const best = await db().loggedSet.findFirstOrThrow({
      where: { loggedExerciseId: benchLe?.id, setNumber: 2 },
    });
    expect(b?.newBestSet).toEqual({
      loggedSetId: best.id,
      weightLbs: 115,
      reps: 6,
      previousBest: {
        weightLbs: 100,
        reps: 6,
        dateIso: addDays(today(), -8),
      },
    });
    expect(s?.newBestSet).toBeUndefined();
    expect("newBestSet" in (s ?? {})).toBe(false);
  });

  it("a first performance is never a new best", async () => {
    const a = await createTestAccount();
    const l = await lift(a, "First Lift");
    const f = await block(a, [l], { restOffset: 1 });
    const id = await logDay(f, addDays(today(), -1), { [l.id]: [100, 6] });
    const detail = await getLoggedWorkoutDetail(a, id);
    expect(detail?.exercises[0].newBestSet).toBeUndefined();
  });
});
