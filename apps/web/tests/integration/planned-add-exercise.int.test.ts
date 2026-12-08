/**
 * Overload 2.0 A3b (OVE-343): adding an exercise to a planned workout.
 *
 * An added exercise is open-ended (no plan snapshot, no progression call),
 * belongs to its logged workout only, never writes the plan, and is marked by
 * an immutable `added_at` (migration 9x). Every planned exercise that is not
 * added keeps its plan snapshot exactly as under 9t.
 */
import { addDays, isoWeekday, todayIso } from "@overload/shared/plan/calendar";
import type { Account } from "@/lib/data/account";
import { logSet } from "@/lib/logging/logged-sets";
import {
  changeGym,
  completeWorkout,
  setExerciseSkipped,
  startOrResumeWorkout,
  swapExercise,
} from "@/lib/logging/sessions";
import { correctLoggedExercise } from "@/lib/logging/corrections";
import {
  addExerciseToWorkout,
  getAddExerciseContext,
  startWingItWorkout,
} from "@/lib/logging/wing-it";
import { saveWorkoutEdits } from "@/lib/logging/workout-edits";
import { getLoggedWorkoutDetail, getWorkout } from "@/lib/logging/queries";
import {
  getOccurrenceProgression,
  getQualifyingSessionE1rms,
  getSessionProgressionSummary,
} from "@/lib/progression/queries";
import { getExerciseHistory } from "@/lib/progression/history-queries";
import { WING_IT_MAX_EXERCISES } from "@overload/shared/logging/wing-it";
import { createTestAccount, grantTestPro } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import {
  createActiveTestMesocycle,
  createTestExercise,
  createTestSession,
  createTestSessionExercise,
} from "./support/plan-factories";

const db = () => getTestPrisma();
const TODAY = todayIso("UTC");

async function exercise(
  a: Account,
  name: string,
  equipmentType: "barbell" | "machine" = "barbell",
) {
  return createTestExercise({
    userId: a.userId,
    name,
    equipmentType,
    primaryMuscle: "chest",
  });
}

/**
 * An active block with Upper Body (bench 3 x 6-8) today, started at a gym.
 * `deloadToday` starts the block three weeks ago, so today is week 4 of a
 * deload-every-4 block. `empty` gives the session no exercises.
 */
async function plannedWorkout(
  a: Account,
  opts: { deloadToday?: boolean; empty?: boolean } = {},
) {
  const meso = await createActiveTestMesocycle({
    userId: a.userId,
    name: "Block",
    startDate: new Date(
      `${addDays(TODAY, opts.deloadToday ? -21 : -2)}T00:00:00Z`,
    ),
    lengthWeeks: 4,
    deloadEveryWeeks: 4,
  });
  const bench = await exercise(a, "Planned Bench");
  const upper = await createTestSession(meso.id, {
    userId: a.userId,
    name: "Upper Body",
    dayOfWeek: isoWeekday(TODAY),
  });
  if (!opts.empty) {
    await createTestSessionExercise(upper.id, bench.id, {
      userId: a.userId,
      plannedSets: 3,
      targetRepMin: 6,
      targetRepMax: 8,
    });
  }
  const gym = await db().gym.create({
    data: { userId: a.userId, name: "Harbor Barbell" },
  });
  const { loggedSessionId } = await startOrResumeWorkout(a, {
    sessionId: upper.id,
    scheduledFor: TODAY,
    gymId: gym.id,
  });
  const plannedLe = opts.empty
    ? null!
    : await db().loggedExercise.findFirstOrThrow({
        where: { loggedSessionId },
      });
  return { meso, upper, bench, gym, loggedSessionId, plannedLe };
}

/** The plan as stored: nothing in it may change. */
async function planState(userId: string) {
  const where = { where: { userId }, orderBy: { id: "asc" as const } };
  return JSON.stringify({
    mesocycles: await db().mesocycle.findMany(where),
    sessions: await db().session.findMany(where),
    sessionExercises: await db().sessionExercise.findMany(where),
  });
}

describe("migration 9x: the added marker", () => {
  it("a planned workout takes an added open-ended row, and nothing else changes shape", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a);
    const curl = await exercise(a, "Curl");
    const base = {
      userId: a.userId,
      loggedSessionId: p.loggedSessionId,
      exerciseId: curl.id,
      plannedExerciseId: curl.id,
      gymId: p.gym.id,
      position: 5,
    };
    // Added, open-ended: accepted.
    const added = await db().loggedExercise.create({
      data: { ...base, addedAt: new Date() },
    });
    expect(added.plannedSets).toBeNull();
    // Added with a plan snapshot: the CHECK refuses it.
    await expect(
      db().loggedExercise.create({
        data: {
          ...base,
          addedAt: new Date(),
          plannedSets: 3,
          targetRepMin: 8,
          targetRepMax: 12,
        },
      }),
    ).rejects.toThrow();
    // Not added and no snapshot in a planned workout: still refused (9t).
    await expect(db().loggedExercise.create({ data: base })).rejects.toThrow(
      /keeps its plan snapshot/,
    );
    // A planned row can't drop its snapshot, and can't become "added".
    await expect(
      db().loggedExercise.update({
        where: { id: p.plannedLe.id },
        data: { plannedSets: null, targetRepMin: null, targetRepMax: null },
      }),
    ).rejects.toThrow();
    await expect(
      db().loggedExercise.update({
        where: { id: p.plannedLe.id },
        data: { addedAt: new Date() },
      }),
    ).rejects.toThrow(/added_at is immutable/);
    // An added row can't stop being added.
    await expect(
      db().loggedExercise.update({
        where: { id: added.id },
        data: { addedAt: null },
      }),
    ).rejects.toThrow(/added_at is immutable/);
  });

  it("a Wing-It workout's exercise is never marked added", async () => {
    const a = await createTestAccount();
    const gym = await db().gym.create({
      data: { userId: a.userId, name: "Gym" },
    });
    const { loggedSessionId } = await startWingItWorkout(a, { gymId: gym.id });
    const curl = await exercise(a, "Curl");
    await expect(
      db().loggedExercise.create({
        data: {
          userId: a.userId,
          loggedSessionId,
          exerciseId: curl.id,
          plannedExerciseId: curl.id,
          gymId: gym.id,
          addedAt: new Date(),
        },
      }),
    ).rejects.toThrow(/never marked added/);
  });
});

describe("adding an exercise to a planned workout", () => {
  it("adds an open-ended card at the end, at the workout's gym, marked added; the plan is untouched", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a);
    const curl = await exercise(a, "Hammer Curl");
    const before = await planState(a.userId);

    const r = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: curl.id,
    });
    expect(r.added).toBe(true);
    const row = await db().loggedExercise.findUniqueOrThrow({
      where: { id: r.loggedExerciseId },
    });
    expect(row).toMatchObject({
      exerciseId: curl.id,
      plannedExerciseId: curl.id,
      gymId: p.gym.id,
      plannedSets: null,
      targetRepMin: null,
      targetRepMax: null,
      sessionExerciseId: null,
      skippedAt: null,
    });
    expect(row.addedAt).not.toBeNull();
    expect(row.position).toBeGreaterThan(p.plannedLe.position);

    // A retry answers with the same card; the planned exercise answers with
    // its own card, even marked "Didn't do", and nothing is restored.
    expect(
      await addExerciseToWorkout(a, {
        loggedSessionId: p.loggedSessionId,
        exerciseId: curl.id,
      }),
    ).toEqual({ ...r, added: false });
    await setExerciseSkipped(a, {
      loggedExerciseId: p.plannedLe.id,
      skipped: true,
    });
    expect(
      await addExerciseToWorkout(a, {
        loggedSessionId: p.loggedSessionId,
        exerciseId: p.bench.id,
      }),
    ).toEqual({
      loggedExerciseId: p.plannedLe.id,
      exerciseId: p.bench.id,
      added: false,
    });
    expect(
      (
        await db().loggedExercise.findUniqueOrThrow({
          where: { id: p.plannedLe.id },
        })
      ).skippedAt,
    ).not.toBeNull();

    expect(await planState(a.userId)).toBe(before);

    // The workout shows it as an added, open-ended card.
    const w = await getWorkout(a, p.loggedSessionId);
    const card = w!.exercises.find((e) => e.loggedExerciseId === row.id)!;
    expect(card).toMatchObject({ openEnded: true, added: true });
    expect(
      w!.exercises.find((e) => e.loggedExerciseId === p.plannedLe.id),
    ).toMatchObject({ added: false });
  });

  it("the picker lists a planned workout's exercises as in the workout, and is closed once it's finished (except for Edit workout)", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a);
    const ctx = await getAddExerciseContext(a, p.loggedSessionId);
    expect(ctx?.planned).toBe(true);
    expect(ctx?.candidates.find((c) => c.id === p.bench.id)?.inWorkout).toBe(
      true,
    );
    await logSet(a, {
      loggedExerciseId: p.plannedLe.id,
      setNumber: 1,
      weightLbs: 135,
      reps: 8,
    });
    await completeWorkout(a, { loggedSessionId: p.loggedSessionId });
    expect(await getAddExerciseContext(a, p.loggedSessionId)).toBeNull();
    expect(
      (await getAddExerciseContext(a, p.loggedSessionId, null, "edit"))
        ?.planned,
    ).toBe(true);
    const curl = await exercise(a, "Curl");
    await expect(
      addExerciseToWorkout(a, {
        loggedSessionId: p.loggedSessionId,
        exerciseId: curl.id,
      }),
    ).rejects.toMatchObject({ code: "invalid_state_transition" });
  });

  it("an added card logs sets 1, 2, 3 with no gaps; swap is refused; a correction moves its sets and its chosen exercise", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a);
    const curl = await exercise(a, "Curl");
    const press = await exercise(a, "Press");
    const { loggedExerciseId } = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: curl.id,
    });
    await expect(
      swapExercise(a, { loggedExerciseId, newExerciseId: press.id }),
    ).rejects.toMatchObject({ code: "invalid_state_transition" });
    for (const n of [1, 2, 3]) {
      await logSet(a, {
        loggedExerciseId,
        setNumber: n,
        weightLbs: 30,
        reps: 12,
      });
    }
    await expect(
      logSet(a, { loggedExerciseId, setNumber: 5, weightLbs: 30, reps: 12 }),
    ).rejects.toMatchObject({ code: "validation_error" });
    await correctLoggedExercise(a, { loggedExerciseId, exerciseId: press.id });
    const row = await db().loggedExercise.findUniqueOrThrow({
      where: { id: loggedExerciseId },
      include: { sets: true },
    });
    expect(row).toMatchObject({
      exerciseId: press.id,
      plannedExerciseId: press.id,
    });
    expect(row.sets).toHaveLength(3);
    expect(row.addedAt).not.toBeNull();
  });

  it("a machine's added sets establish that gym's baseline in the set's own write", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a);
    const fly = await exercise(a, "Machine Fly", "machine");
    const { loggedExerciseId } = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: fly.id,
    });
    await logSet(a, {
      loggedExerciseId,
      setNumber: 1,
      weightLbs: 90,
      reps: 12,
    });
    const baseline = await db().gymExerciseBaseline.findUnique({
      where: { gymId_exerciseId: { gymId: p.gym.id, exerciseId: fly.id } },
    });
    expect(Number(baseline?.weightLbs)).toBe(90);
  });

  it("no progression call for an added exercise; its sets count for strength reads; finishing hides an unlogged one", async () => {
    const a = await createTestAccount();
    await grantTestPro(a.userId);
    const p = await plannedWorkout(a);
    const curl = await exercise(a, "Curl");
    const row = await exercise(a, "Row");
    const added = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: curl.id,
    });
    const untouched = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: row.id,
    });
    for (const n of [1, 2, 3]) {
      await logSet(a, {
        loggedExerciseId: p.plannedLe.id,
        setNumber: n,
        weightLbs: 135,
        reps: 8,
      });
    }
    await logSet(a, {
      loggedExerciseId: added.loggedExerciseId,
      setNumber: 1,
      weightLbs: 30,
      reps: 12,
    });
    await completeWorkout(a, { loggedSessionId: p.loggedSessionId });

    expect(
      await getOccurrenceProgression(a, added.loggedExerciseId),
    ).toBeNull();
    const summary = await getSessionProgressionSummary(a, p.loggedSessionId);
    // Every exercise with sets keeps its place (clients pair in order); the
    // added one is marked open-ended and carries no call.
    expect(
      summary?.exercises.map((e) => [
        e.performedExerciseName,
        e.openEnded === true,
        e.tag,
        e.recommendation,
        e.plannedSets,
        e.loggedWorkingSets,
      ]),
    ).toEqual([
      [
        "Planned Bench",
        false,
        summary!.exercises[0].tag,
        summary!.exercises[0].recommendation,
        3,
        3,
      ],
      ["Curl", true, null, null, 1, 1],
    ]);
    expect(await getQualifyingSessionE1rms(a, curl.id, null)).toHaveLength(1);

    expect(
      (
        await db().loggedExercise.findUniqueOrThrow({
          where: { id: untouched.loggedExerciseId },
        })
      ).skippedAt,
    ).not.toBeNull();
    const detail = await getLoggedWorkoutDetail(a, p.loggedSessionId);
    const curlRow = detail!.exercises.find(
      (e) => e.loggedExerciseId === added.loggedExerciseId,
    );
    expect(curlRow).toMatchObject({ added: true, openEnded: true });
  });

  it("Edit workout adds to a finished planned workout, without changing its status or completion", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a);
    await logSet(a, {
      loggedExerciseId: p.plannedLe.id,
      setNumber: 1,
      weightLbs: 135,
      reps: 8,
    });
    await completeWorkout(a, { loggedSessionId: p.loggedSessionId });
    const before = await db().loggedSession.findUniqueOrThrow({
      where: { id: p.loggedSessionId },
    });
    const planBefore = await planState(a.userId);
    const curl = await exercise(a, "Curl");

    await saveWorkoutEdits(a, {
      loggedSessionId: p.loggedSessionId,
      edits: [
        { kind: "add_exercise", exerciseId: curl.id },
        {
          kind: "add_set",
          exerciseId: curl.id,
          setNumber: 1,
          weightLbs: 25,
          reps: 15,
        },
      ],
    });
    const after = await db().loggedSession.findUniqueOrThrow({
      where: { id: p.loggedSessionId },
    });
    expect(after.status).toBe("complete");
    expect(after.completedAt).toEqual(before.completedAt);
    expect(after.scheduledFor).toEqual(before.scheduledFor);
    const le = await db().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId: p.loggedSessionId, exerciseId: curl.id },
      include: { sets: true },
    });
    expect(le.addedAt).not.toBeNull();
    expect(le.sets.map((s) => s.reps)).toEqual([15]);
    expect(await planState(a.userId)).toBe(planBefore);
  });

  it("a planned workout keeps its gym on its own row, so an empty session can take an exercise (review #5)", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a, { empty: true });
    const ls = await db().loggedSession.findUniqueOrThrow({
      where: { id: p.loggedSessionId },
    });
    expect(ls.gymId).toBe(p.gym.id);
    const other = await db().gym.create({
      data: { userId: a.userId, name: "Second Gym" },
    });
    await changeGym(a, { loggedSessionId: p.loggedSessionId, gymId: other.id });
    const curl = await exercise(a, "Curl");
    const r = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: curl.id,
    });
    expect(
      (
        await db().loggedExercise.findUniqueOrThrow({
          where: { id: r.loggedExerciseId },
        })
      ).gymId,
    ).toBe(other.id);
    expect((await getWorkout(a, p.loggedSessionId))!.gymName).toBe(
      "Second Gym",
    );
  });

  it("a planned workout started before 9x with no exercises asks for a gym first", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a, { empty: true });
    await db().loggedSession.update({
      where: { id: p.loggedSessionId },
      data: { gymId: null },
    });
    const curl = await exercise(a, "Curl");
    await expect(
      addExerciseToWorkout(a, {
        loggedSessionId: p.loggedSessionId,
        exerciseId: curl.id,
      }),
    ).rejects.toMatchObject({ code: "invalid_state_transition" });
    await changeGym(a, { loggedSessionId: p.loggedSessionId, gymId: p.gym.id });
    await expect(
      addExerciseToWorkout(a, {
        loggedSessionId: p.loggedSessionId,
        exerciseId: curl.id,
      }),
    ).resolves.toMatchObject({ added: true });
  });

  it("a removed added exercise is not a card, and not on the record (review #4)", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a);
    const curl = await exercise(a, "Curl");
    const r = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: curl.id,
    });
    await setExerciseSkipped(a, {
      loggedExerciseId: r.loggedExerciseId,
      skipped: true,
    });
    await setExerciseSkipped(a, {
      loggedExerciseId: p.plannedLe.id,
      skipped: true,
    });
    const ids = (await getWorkout(a, p.loggedSessionId))!.exercises.map(
      (e) => e.loggedExerciseId,
    );
    // The planned card stays, marked; the added one is gone.
    expect(ids).toEqual([p.plannedLe.id]);
    expect(
      (await getLoggedWorkoutDetail(a, p.loggedSessionId))!.exercises.map(
        (e) => e.loggedExerciseId,
      ),
    ).toEqual([p.plannedLe.id]);
  });

  it("History never judges an added exercise (review #1)", async () => {
    const a = await createTestAccount();
    await grantTestPro(a.userId);
    const p = await plannedWorkout(a);
    const curl = await exercise(a, "Curl");
    const r = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: curl.id,
    });
    await logSet(a, {
      loggedExerciseId: r.loggedExerciseId,
      setNumber: 1,
      weightLbs: 30,
      reps: 12,
    });
    await completeWorkout(a, { loggedSessionId: p.loggedSessionId });
    const h = (await getExerciseHistory(a, curl.id))!;
    expect(h.nextByWorkout).toEqual([]);
    expect(h.next).toBeNull();
    expect(h.sessions.rows.map((row) => row.call)).toEqual(["none"]);
  });

  it("an added exercise in a scheduled deload week doesn't count toward goals (review #2)", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a, { deloadToday: true });
    const curl = await exercise(a, "Curl");
    const r = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: curl.id,
    });
    await logSet(a, {
      loggedExerciseId: r.loggedExerciseId,
      setNumber: 1,
      weightLbs: 30,
      reps: 12,
    });
    await completeWorkout(a, { loggedSessionId: p.loggedSessionId });
    expect(await getQualifyingSessionE1rms(a, curl.id, null)).toEqual([]);
  });

  it("with two cards of one exercise (a swap), adding it answers the first shown card (RD-A3b-9)", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a);
    const curl = await exercise(a, "Curl");
    const added = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: curl.id,
    });
    await swapExercise(a, {
      loggedExerciseId: p.plannedLe.id,
      newExerciseId: curl.id,
    });
    for (let i = 0; i < 3; i++) {
      expect(
        await addExerciseToWorkout(a, {
          loggedSessionId: p.loggedSessionId,
          exerciseId: curl.id,
        }),
      ).toEqual({
        loggedExerciseId: p.plannedLe.id,
        exerciseId: curl.id,
        added: false,
      });
    }
    expect(added.loggedExerciseId).not.toBe(p.plannedLe.id);
  });

  it("the cap counts added exercises only, and names them on a planned workout", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a);
    for (let i = 0; i < WING_IT_MAX_EXERCISES; i++) {
      const e = await exercise(a, `Extra ${i}`);
      await expect(
        addExerciseToWorkout(a, {
          loggedSessionId: p.loggedSessionId,
          exerciseId: e.id,
        }),
      ).resolves.toMatchObject({ added: true });
    }
    const over = await exercise(a, "One Too Many");
    await expect(
      addExerciseToWorkout(a, {
        loggedSessionId: p.loggedSessionId,
        exerciseId: over.id,
      }),
    ).rejects.toMatchObject({
      code: "validation_error",
      message: `A workout takes up to ${WING_IT_MAX_EXERCISES} added exercises.`,
    });
  });

  it("resuming before any set moves an added card's gym with the rest", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a);
    const curl = await exercise(a, "Curl");
    const r = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: curl.id,
    });
    const other = await db().gym.create({
      data: { userId: a.userId, name: "Other Gym" },
    });
    await startOrResumeWorkout(a, {
      sessionId: p.upper.id,
      scheduledFor: TODAY,
      gymId: other.id,
    });
    const rows = await db().loggedExercise.findMany({
      where: { loggedSessionId: p.loggedSessionId },
    });
    expect(rows.map((x) => x.gymId)).toEqual([other.id, other.id]);
    expect(
      rows.find((x) => x.id === r.loggedExerciseId)?.addedAt,
    ).not.toBeNull();
    expect(
      (
        await db().loggedSession.findUniqueOrThrow({
          where: { id: p.loggedSessionId },
        })
      ).gymId,
    ).toBe(other.id);
  });

  it("another account's custom exercise is not available to add (isolation)", async () => {
    const a = await createTestAccount();
    const b = await createTestAccount();
    const p = await plannedWorkout(a);
    const theirs = await exercise(b, "Their Secret Lift");
    await expect(
      addExerciseToWorkout(a, {
        loggedSessionId: p.loggedSessionId,
        exerciseId: theirs.id,
      }),
    ).rejects.toMatchObject({ code: "validation_error" });
    await logSet(a, {
      loggedExerciseId: p.plannedLe.id,
      setNumber: 1,
      weightLbs: 135,
      reps: 8,
    });
    await completeWorkout(a, { loggedSessionId: p.loggedSessionId });
    await expect(
      saveWorkoutEdits(a, {
        loggedSessionId: p.loggedSessionId,
        edits: [{ kind: "add_exercise", exerciseId: theirs.id }],
      }),
    ).rejects.toMatchObject({ code: "validation_error" });
    expect(
      await db().loggedExercise.count({ where: { exerciseId: theirs.id } }),
    ).toBe(0);
  });

  it("Edit workout's set by exercise lands on the card the add answered (RD-A3b-9)", async () => {
    const a = await createTestAccount();
    const p = await plannedWorkout(a);
    const curl = await exercise(a, "Curl");
    const added = await addExerciseToWorkout(a, {
      loggedSessionId: p.loggedSessionId,
      exerciseId: curl.id,
    });
    await swapExercise(a, {
      loggedExerciseId: p.plannedLe.id,
      newExerciseId: curl.id,
    });
    await logSet(a, {
      loggedExerciseId: p.plannedLe.id,
      setNumber: 1,
      weightLbs: 30,
      reps: 10,
    });
    await completeWorkout(a, { loggedSessionId: p.loggedSessionId });
    await saveWorkoutEdits(a, {
      loggedSessionId: p.loggedSessionId,
      edits: [
        { kind: "add_exercise", exerciseId: curl.id },
        {
          kind: "add_set",
          exerciseId: curl.id,
          setNumber: 2,
          weightLbs: 30,
          reps: 9,
        },
      ],
    });
    const sets = await db().loggedSet.findMany({
      where: {
        loggedExerciseId: { in: [p.plannedLe.id, added.loggedExerciseId] },
      },
      select: { loggedExerciseId: true, setNumber: true },
      orderBy: { setNumber: "asc" },
    });
    expect(sets).toEqual([
      { loggedExerciseId: p.plannedLe.id, setNumber: 1 },
      { loggedExerciseId: p.plannedLe.id, setNumber: 2 },
    ]);
  });
});
