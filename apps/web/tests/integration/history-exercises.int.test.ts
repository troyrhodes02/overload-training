/**
 * Overload 2.0 A4 — History → Exercises (spec §6.1, §6.2, §13), against a
 * real database through the production write paths.
 *
 * - Every logged lift is listed: planned, Wing-It and added exercises, an
 *   archived exercise (marked), and a lift only in an unfinished workout
 *   ("Last", no best).
 * - Best set: the records' rule; a scheduled-deload week holds no record and
 *   never sets a new best; a machine is judged at the gym it was last trained
 *   at, with that gym's stored working weight, another gym's untouched.
 * - New best: strictly better than every earlier finished performance in
 *   scope; never on a first performance; bodyweight by most reps.
 * - Editing a past set changes the list on the next read (nothing stored).
 * - Gating (RD-A4-4): Pro gets the call of each lift's latest finished
 *   planned workout; Free gets no `calls` field at all, through the lib and
 *   the raw API body, and its one Pro note only when some lift has enough
 *   finished planned performances for a call; a scheduled-deload week
 *   suppresses the reactive tag exactly as the engine does; lifts that could
 *   not have a call are never read for one.
 */
jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  connection: async () => {},
}));
jest.mock("@/lib/data/access-token", () => ({
  verifyAccessToken: async (token: string) => {
    const userId = token.split(".")[1];
    return { kind: "user", userId, email: `${userId}@example.test` };
  },
}));

import type { Account } from "@/lib/data/account";
import { GET as listRoute } from "@/app/api/mobile/v1/history/exercises/route";
import { listLoggedExercises } from "@/lib/progression/logged-exercise-list";
import * as progressionQueries from "@/lib/progression/queries";
import { getOccurrenceProgression } from "@/lib/progression/queries";
import { getExerciseHistory } from "@/lib/progression/history-queries";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout, startOrResumeWorkout } from "@/lib/logging/sessions";
import { editLoggedSetAndReconcile } from "@/lib/logging/workflows";
import {
  addExerciseToWorkout,
  startWingItWorkout,
} from "@/lib/logging/wing-it";
import { addDays } from "@overload/shared/plan/calendar";
import type {
  LoggedExerciseListDto,
  LoggedExerciseListItemDto,
} from "@overload/shared/contracts/exercise-history";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import { block, lift, logDay } from "./support/history-fixtures";
import { today } from "./isolation/fixtures";

const db = () => getTestPrisma();

const item = (list: LoggedExerciseListDto, id: string) =>
  list.exercises.find((e) => e.exerciseId === id) as LoggedExerciseListItemDto;

async function apiList(account: Account) {
  const res = await (
    listRoute as unknown as (
      r: Request,
      c: { params: Promise<never> },
    ) => Promise<Response>
  )(
    new Request("http://localhost/api/mobile/v1/history/exercises", {
      headers: {
        "x-overload-app-version": "9.9.9",
        authorization: `Bearer t.${account.userId}.s`,
      },
    }),
    { params: Promise.resolve({}) as Promise<never> },
  );
  expect(res.status).toBe(200);
  const text = await res.clone().text();
  return { text, body: (await res.json()) as LoggedExerciseListDto };
}

describe("what is listed", () => {
  it("every logged lift, most recent first, archived listed and marked, never another's", async () => {
    const a = await createTestAccount();
    const bench = await lift(a, "Bench Press");
    const squat = await lift(a, "Back Squat");
    const f = await block(a, [bench, squat], { restOffset: 1 });
    await logDay(f, addDays(today(), -8), { [squat.id]: [200, 5] });
    await logDay(f, addDays(today(), -1), { [bench.id]: [135, 8] });
    // Archived after it was logged: history never hides it.
    await db().exercise.update({
      where: { id: squat.id },
      data: { deletedAt: new Date() },
    });

    const list = await listLoggedExercises(a);
    expect(list.exercises.map((e) => e.name)).toEqual([
      "Bench Press",
      "Back Squat",
    ]);
    expect(item(list, squat.id)).toMatchObject({
      isArchived: true,
      kind: "loaded",
      lastIso: addDays(today(), -8),
      bestSet: { weightLbs: 200, reps: 5, dateIso: addDays(today(), -8) },
      machine: null,
      historyHref: `/history/exercises/${squat.id}`,
    });
    expect(item(list, bench.id).isArchived).toBe(false);

    // A second account logs nothing of A's and sees none of it.
    const b = await createTestAccount();
    const other = await listLoggedExercises(b);
    expect(other.exercises).toEqual([]);
    expect(JSON.stringify(other)).not.toContain(bench.id);
  });

  it("a lift with sets only in an unfinished workout shows Last with no best", async () => {
    const a = await createTestAccount();
    const fresh = await lift(a, "Fresh Lift");
    const f = await block(a, [fresh]);
    await logDay(f, today(), { [fresh.id]: [95, 8] }, { finish: false });
    const list = await listLoggedExercises(a);
    expect(item(list, fresh.id)).toMatchObject({
      lastIso: today(),
      bestSet: null,
      newBest: false,
    });
  });

  it("Wing-It and added exercises are listed; an untouched planned lift is not", async () => {
    const a = await createTestAccount();
    const planned = await lift(a, "Planned Lift");
    const untouched = await lift(a, "Untouched Lift");
    const added = await lift(a, "Added Lift");
    const wild = await lift(a, "Wing-It Lift");
    const f = await block(a, [planned, untouched], { restOffset: 1 });
    const { loggedSessionId } = await startOrResumeWorkout(a, {
      sessionId: f.sessionId,
      scheduledFor: addDays(today(), -1),
      gymId: f.gymId,
    });
    const le = await db().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId, exerciseId: planned.id },
    });
    await logSet(a, {
      loggedExerciseId: le.id,
      setNumber: 1,
      weightLbs: 100,
      reps: 8,
    });
    const extra = await addExerciseToWorkout(a, {
      loggedSessionId,
      exerciseId: added.id,
    });
    await logSet(a, {
      loggedExerciseId: extra.loggedExerciseId,
      setNumber: 1,
      weightLbs: 50,
      reps: 10,
    });
    await completeWorkout(a, { loggedSessionId });

    const wingIt = await startWingItWorkout(a, { gymId: f.gymId });
    const w = await addExerciseToWorkout(a, {
      loggedSessionId: wingIt.loggedSessionId,
      exerciseId: wild.id,
    });
    await logSet(a, {
      loggedExerciseId: w.loggedExerciseId,
      setNumber: 1,
      weightLbs: 60,
      reps: 12,
    });
    await completeWorkout(a, { loggedSessionId: wingIt.loggedSessionId });

    const list = await listLoggedExercises(a);
    const ids = list.exercises.map((e) => e.exerciseId);
    expect(ids).toEqual(
      expect.arrayContaining([planned.id, added.id, wild.id]),
    );
    expect(ids).not.toContain(untouched.id);
    expect(item(list, wild.id).bestSet).toMatchObject({
      weightLbs: 60,
      reps: 12,
    });
    expect(item(list, added.id).bestSet).toMatchObject({
      weightLbs: 50,
      reps: 10,
    });
  });
});

describe("best set and new best", () => {
  it("strictly better than every earlier finished performance; never a first", async () => {
    const a = await createTestAccount();
    const up = await lift(a, "Up Lift");
    const same = await lift(a, "Same Lift");
    const once = await lift(a, "Once Lift");
    const f = await block(a, [up, same, once], { restOffset: 1 });
    await logDay(f, addDays(today(), -8), {
      [up.id]: [100, 6],
      [same.id]: [100, 6],
    });
    await logDay(f, addDays(today(), -1), {
      [up.id]: [110, 6],
      [same.id]: [100, 6],
      [once.id]: [80, 8],
    });
    const list = await listLoggedExercises(a);
    expect(item(list, up.id)).toMatchObject({
      newBest: true,
      bestSet: { weightLbs: 110, reps: 6, dateIso: addDays(today(), -1) },
    });
    expect(item(list, same.id).newBest).toBe(false);
    expect(item(list, once.id).newBest).toBe(false);
  });

  it("a scheduled-deload week holds no record and never sets a new best", async () => {
    const a = await createTestAccount();
    const l = await lift(a, "Deload Week Lift");
    // Today is week 6; a week ago was week 5, a deload week (every 5).
    const f = await block(a, [l], { weeks: 5 });
    await logDay(f, addDays(today(), -14), { [l.id]: [100, 7] });
    await logDay(f, addDays(today(), -7), { [l.id]: [150, 7] });
    const list = await listLoggedExercises(a);
    expect(item(list, l.id)).toMatchObject({
      newBest: false,
      lastIso: addDays(today(), -7),
      bestSet: { weightLbs: 100, reps: 7, dateIso: addDays(today(), -14) },
    });
    // The exercise page's records agree.
    const page = await getExerciseHistory(a, l.id);
    expect(page?.records).toMatchObject({
      kind: "loaded",
      bestSet: { weightLbs: 100, reps: 7 },
    });
  });

  it("a bodyweight lift: most reps, and a new best is strictly more reps", async () => {
    const a = await createTestAccount();
    const pull = await lift(a, "Pull Up", "bodyweight");
    const f = await block(a, [pull], { restOffset: 1 });
    await logDay(f, addDays(today(), -8), { [pull.id]: [null, 6] });
    await logDay(f, addDays(today(), -1), { [pull.id]: [null, 9] });
    const list = await listLoggedExercises(a);
    expect(item(list, pull.id)).toMatchObject({
      kind: "bodyweight",
      newBest: true,
      bestSet: { weightLbs: null, reps: 9 },
    });
  });

  it("a machine is judged at the gym it was last trained at, with that gym's working weight", async () => {
    const a = await createTestAccount();
    const press = await lift(a, "Chest Press Machine", "machine");
    const f = await block(a, [press], { weeks: 3, restOffset: 1 });
    const eastside = await db().gym.create({
      data: { userId: a.userId, name: "Eastside" },
    });
    // Eastside: much heavier, a different scope (R5).
    await logDay(
      f,
      addDays(today(), -22),
      { [press.id]: [200, 7] },
      { gymId: eastside.id },
    );
    await logDay(f, addDays(today(), -15), { [press.id]: [100, 7] });
    await logDay(f, addDays(today(), -8), { [press.id]: [110, 7] });
    const eastBefore = await db().gymExerciseBaseline.findFirstOrThrow({
      where: { gymId: eastside.id, exerciseId: press.id },
    });
    const north = await db().gymExerciseBaseline.findFirstOrThrow({
      where: { gymId: f.gymId, exerciseId: press.id },
    });

    const list = await listLoggedExercises(a);
    expect(item(list, press.id)).toMatchObject({
      kind: "machine",
      newBest: true,
      bestSet: { weightLbs: 110, reps: 7 },
      machine: {
        gymId: f.gymId,
        gymName: "Northside",
        workingWeightLbs: Number(north.weightLbs),
      },
      historyHref: `/history/exercises/${press.id}?gym=${f.gymId}`,
    });
    // Reading never writes a baseline.
    const eastAfter = await db().gymExerciseBaseline.findFirstOrThrow({
      where: { gymId: eastside.id, exerciseId: press.id },
    });
    expect(eastAfter).toEqual(eastBefore);
  });

  it("editing a past set changes the list on the next read", async () => {
    const a = await createTestAccount();
    const l = await lift(a, "Edited Lift");
    const f = await block(a, [l], { restOffset: 1 });
    const id = await logDay(f, addDays(today(), -1), { [l.id]: [100, 6] });
    expect(item(await listLoggedExercises(a), l.id).bestSet).toMatchObject({
      weightLbs: 100,
    });
    const set = await db().loggedSet.findFirstOrThrow({
      where: { loggedExercise: { loggedSessionId: id }, setNumber: 2 },
    });
    await editLoggedSetAndReconcile(a, {
      loggedSetId: set.id,
      weightLbs: 120,
      reps: 6,
    });
    expect(item(await listLoggedExercises(a), l.id).bestSet).toMatchObject({
      weightLbs: 120,
      reps: 6,
    });
  });
});

describe("gating: the Pro call tags (RD-A4-4)", () => {
  async function calls(account: Account) {
    const progress = await lift(account, "Progress Lift");
    const deload = await lift(account, "Deload Lift");
    const hold = await lift(account, "Hold Lift");
    const f = await block(account, [progress, deload, hold], { restOffset: 1 });
    // Progress Lift at the top of its range twice (a third flat session
    // would turn the call into Hold — trend flat, the e1RM stall override).
    for (const d of [-15, -8, -1]) {
      await logDay(f, addDays(today(), d), {
        ...(d === -15 ? {} : { [progress.id]: [105, 8] }),
        [deload.id]: [100, 4],
        [hold.id]: [100, 7],
      });
    }
    const wild = await lift(account, "Wing-It Only");
    const w = await startWingItWorkout(account, { gymId: f.gymId });
    const le = await addExerciseToWorkout(account, {
      loggedSessionId: w.loggedSessionId,
      exerciseId: wild.id,
    });
    await logSet(account, {
      loggedExerciseId: le.loggedExerciseId,
      setNumber: 1,
      weightLbs: 40,
      reps: 10,
    });
    await completeWorkout(account, { loggedSessionId: w.loggedSessionId });
    return { progress, deload, hold, wild };
  }

  it("Pro: each lift's call; Wing-It-only lifts have none", async () => {
    const a = await createTestAccount();
    const l = await calls(a);
    const list = await listLoggedExercises(a);
    expect(list.locked).toBeUndefined();
    expect(list.calls).toEqual({
      [l.progress.id]: "progress",
      [l.deload.id]: "deload",
      [l.hold.id]: "hold",
    });
    const { body } = await apiList(a);
    expect(body.calls).toEqual(list.calls);
  });

  it("Free: no calls field at all, through the lib and the raw API body", async () => {
    const free = await createTestAccount("UTC", undefined, {
      entitlement: "none",
    });
    const l = await calls(free);
    const list = await listLoggedExercises(free);
    expect("calls" in list).toBe(false);
    expect(list.locked).toBe("progression_insights");
    // The Free list is the Pro list's Free values, nothing more.
    expect(list.exercises.map((e) => e.exerciseId)).toEqual(
      expect.arrayContaining([
        l.progress.id,
        l.deload.id,
        l.hold.id,
        l.wild.id,
      ]),
    );
    const { text, body } = await apiList(free);
    expect(text).not.toContain('"calls"');
    expect(text).not.toMatch(/"(progress|deload|hold|hold_flat)"/);
    expect(body).toEqual(list);
  });

  it("Free with no lift having enough history: no note, no calls", async () => {
    const free = await createTestAccount("UTC", undefined, {
      entitlement: "none",
    });
    const one = await lift(free, "One Session Lift");
    const f = await block(free, [one], { restOffset: 1 });
    await logDay(f, addDays(today(), -1), { [one.id]: [100, 8] });
    const wild = await lift(free, "Wing-It Only");
    const w = await startWingItWorkout(free, { gymId: f.gymId });
    const le = await addExerciseToWorkout(free, {
      loggedSessionId: w.loggedSessionId,
      exerciseId: wild.id,
    });
    for (let n = 1; n <= 3; n++) {
      await logSet(free, {
        loggedExerciseId: le.loggedExerciseId,
        setNumber: n,
        weightLbs: 40,
        reps: 10,
      });
    }
    await completeWorkout(free, { loggedSessionId: w.loggedSessionId });

    const list = await listLoggedExercises(free);
    expect(list.exercises).toHaveLength(2);
    expect("calls" in list).toBe(false);
    expect("locked" in list).toBe(false);
    const { text } = await apiList(free);
    expect(text).not.toContain('"calls"');
    expect(text).not.toContain('"locked"');
  });

  it("Free with enough history: the note, and never any calls", async () => {
    const free = await createTestAccount("UTC", undefined, {
      entitlement: "none",
    });
    const two = await lift(free, "Two Session Lift");
    const f = await block(free, [two], { restOffset: 1 });
    for (const d of [-8, -1]) {
      await logDay(f, addDays(today(), d), { [two.id]: [100, 8] });
    }
    const list = await listLoggedExercises(free);
    expect(list.locked).toBe("progression_insights");
    expect("calls" in list).toBe(false);
    const { text } = await apiList(free);
    expect(text).not.toContain('"calls"');
  });

  it("only lifts that could have a call are read for one", async () => {
    const a = await createTestAccount();
    const two = await lift(a, "Two Session Lift");
    const one = await lift(a, "One Session Lift");
    const f = await block(a, [two, one], { restOffset: 1 });
    await logDay(f, addDays(today(), -8), { [two.id]: [100, 8] });
    await logDay(f, addDays(today(), -1), {
      [two.id]: [100, 8],
      [one.id]: [100, 8],
    });
    const spy = jest.spyOn(progressionQueries, "getOccurrenceProgression");
    try {
      const list = await listLoggedExercises(a);
      expect(spy).toHaveBeenCalledTimes(1);
      const target = await db().loggedExercise.findFirstOrThrow({
        where: {
          exerciseId: two.id,
          loggedSession: {
            scheduledFor: new Date(`${addDays(today(), -1)}T00:00:00Z`),
          },
        },
      });
      expect(spy.mock.calls[0][1]).toBe(target.id);
      // The one-session lift has no call either way (too little history).
      expect(list.calls?.[one.id]).toBeUndefined();
      expect(list.calls?.[two.id]).toBe("progress");
    } finally {
      spy.mockRestore();
    }
  });

  it("a scheduled-deload week suppresses the reactive tag, exactly as the engine does", async () => {
    const a = await createTestAccount();
    const l = await lift(a, "Short Lift");
    // Occurrences in weeks 3, 4 and 5 (a deload week, every 5).
    const f = await block(a, [l], { weeks: 5 });
    let lastId = "";
    for (const d of [-21, -14, -7]) {
      lastId = await logDay(f, addDays(today(), d), { [l.id]: [100, 4] });
    }
    const le = await db().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId: lastId, exerciseId: l.id },
    });
    const engine = await getOccurrenceProgression(a, le.id);
    expect(engine).toMatchObject({ scheduledDeloadWeek: true, tag: null });
    const list = await listLoggedExercises(a);
    expect(list.calls).toEqual({});

    // The week before (week 4) was judged: two short sessions, a deload.
    const prior = await db().loggedExercise.findFirstOrThrow({
      where: {
        exerciseId: l.id,
        loggedSession: {
          scheduledFor: new Date(`${addDays(today(), -14)}T00:00:00Z`),
        },
      },
    });
    expect((await getOccurrenceProgression(a, prior.id))?.tag).toBe("deload");
  });
});
