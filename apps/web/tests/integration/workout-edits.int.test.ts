/**
 * Workout Corrections & Recovery (OVE-320): Edit workout's Save changes on a
 * real database through the real modules. A finished workout's draft is
 * applied as ONE change: it stays finished with its dates and completedAt,
 * existing sets keep their times, no baseline is written, nothing is deleted,
 * a refused edit rolls back every other edit, a replay changes nothing,
 * another account's (or another workout's) rows read as missing, and goals
 * follow only the committed state.
 */
import { addDays, isoWeekday, todayIso } from "@overload/shared/plan/calendar";
import type { WorkoutEdit } from "@overload/shared/contracts/requests";
import type { Account } from "@/lib/data/account";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout, startOrResumeWorkout } from "@/lib/logging/sessions";
import {
  addWingItExercise,
  getAddExerciseContext,
  startWingItWorkout,
} from "@/lib/logging/wing-it";
import { saveWorkoutEdits } from "@/lib/logging/workout-edits";
import { saveWorkoutEditsAndReconcile } from "@/lib/logging/workflows";
import { createGoal, reconcileGoalCompletions } from "@/lib/goals/goals";
import { getQualifyingSessionE1rms } from "@/lib/progression/queries";
import { createTestAccount, unknownId } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import {
  createActiveTestMesocycle,
  createTestExercise,
  createTestSession,
  createTestSessionExercise,
} from "./support/plan-factories";

const db = () => getTestPrisma();
const TODAY = todayIso("UTC");

async function gym(account: Account, name = "Downtown Gym") {
  return db().gym.create({ data: { userId: account.userId, name } });
}

async function exercise(
  account: Account,
  name: string,
  equipmentType: "barbell" | "machine" | "bodyweight" = "barbell",
) {
  return createTestExercise({
    userId: account.userId,
    name,
    equipmentType,
    primaryMuscle: equipmentType === "bodyweight" ? "core" : "chest",
  });
}

/** A FINISHED Wing-It workout with one exercise and its sets. */
async function finishedWingIt(
  a: Account,
  ex: { id: string },
  sets: { weightLbs: number | null; reps: number }[],
) {
  const g = await gym(a);
  const { loggedSessionId } = await startWingItWorkout(a, { gymId: g.id });
  const le = await addWingItExercise(a, {
    loggedSessionId,
    exerciseId: ex.id,
  });
  for (const [i, s] of sets.entries()) {
    await logSet(a, {
      loggedExerciseId: le.loggedExerciseId,
      setNumber: i + 1,
      ...s,
    });
  }
  await completeWorkout(a, { loggedSessionId });
  return { gym: g, loggedSessionId, loggedExerciseId: le.loggedExerciseId };
}

/** A FINISHED planned workout: bench 3×6–8 (2 sets logged) and row (not done). */
async function finishedPlanned(a: Account) {
  const g = await gym(a);
  const bench = await exercise(a, "Barbell Bench Press");
  const row = await exercise(a, "Seated Cable Row", "machine");
  const meso = await createActiveTestMesocycle({
    userId: a.userId,
    name: "Block",
    startDate: new Date(`${addDays(TODAY, -1)}T00:00:00Z`),
    lengthWeeks: 4,
    deloadEveryWeeks: 4,
  });
  const s = await createTestSession(meso.id, {
    userId: a.userId,
    name: "Upper A",
    dayOfWeek: isoWeekday(TODAY),
  });
  for (const [i, ex] of [bench, row].entries()) {
    await createTestSessionExercise(s.id, ex.id, {
      userId: a.userId,
      plannedSets: 3,
      targetRepMin: 6,
      targetRepMax: 8,
      position: i,
    });
  }
  const { loggedSessionId } = await startOrResumeWorkout(a, {
    sessionId: s.id,
    scheduledFor: TODAY,
    gymId: g.id,
  });
  const les = await db().loggedExercise.findMany({
    where: { loggedSessionId },
    orderBy: { position: "asc" },
  });
  const benchLe = les.find((l) => l.exerciseId === bench.id)!;
  const rowLe = les.find((l) => l.exerciseId === row.id)!;
  for (const n of [1, 2]) {
    await logSet(a, {
      loggedExerciseId: benchLe.id,
      setNumber: n,
      weightLbs: 185,
      reps: 8,
    });
  }
  await completeWorkout(a, { loggedSessionId });
  return { gym: g, loggedSessionId, bench, row, benchLe, rowLe };
}

/** Everything a save could touch, exactly as stored. */
async function workoutState(loggedSessionId: string) {
  const ls = await db().loggedSession.findUniqueOrThrow({
    where: { id: loggedSessionId },
    include: {
      loggedExercises: {
        orderBy: { id: "asc" },
        include: { sets: { orderBy: { id: "asc" } } },
      },
    },
  });
  return JSON.stringify(ls);
}

async function baselines(userId: string) {
  return JSON.stringify(
    await db().gymExerciseBaseline.findMany({
      where: { userId },
      orderBy: { id: "asc" },
    }),
  );
}

describe("Edit workout: one atomic change that keeps the workout finished", () => {
  it("a mixed draft commits together; status, completedAt, dates, and existing set times are unchanged", async () => {
    const a = await createTestAccount();
    const p = await finishedPlanned(a);
    const incline = await exercise(a, "Incline Dumbbell Press");
    const sessionBefore = await db().loggedSession.findUniqueOrThrow({
      where: { id: p.loggedSessionId },
    });
    const setsBefore = await db().loggedSet.findMany({
      where: { loggedExerciseId: p.benchLe.id },
      orderBy: { setNumber: "asc" },
    });
    const baselineBefore = await baselines(a.userId);

    const r = await saveWorkoutEdits(a, {
      loggedSessionId: p.loggedSessionId,
      edits: [
        // Arrives out of order on purpose: the server applies its own order.
        {
          kind: "add_set",
          loggedExerciseId: p.benchLe.id,
          setNumber: 3,
          weightLbs: 60,
          reps: 7,
        },
        {
          kind: "edit_set",
          loggedSetId: setsBefore[1]!.id,
          weightLbs: 60,
          reps: 6,
          rir: 2,
        },
        {
          kind: "change_exercise",
          loggedExerciseId: p.benchLe.id,
          exerciseId: incline.id,
        },
        {
          kind: "add_set",
          loggedExerciseId: p.rowLe.id,
          setNumber: 1,
          weightLbs: 140,
          reps: 10,
        },
      ],
    });
    expect(r).toEqual({ loggedSessionId: p.loggedSessionId, changed: true });

    // The workout row is untouched: still finished, same times and dates.
    expect(
      await db().loggedSession.findUniqueOrThrow({
        where: { id: p.loggedSessionId },
      }),
    ).toEqual(sessionBefore);
    const bench = await db().loggedExercise.findUniqueOrThrow({
      where: { id: p.benchLe.id },
      include: { sets: { orderBy: { setNumber: "asc" } } },
    });
    expect(bench.exerciseId).toBe(incline.id);
    expect(bench.plannedExerciseId).toBe(p.bench.id); // the plan stays
    expect(
      bench.sets.map((s) => [s.setNumber, Number(s.weightLbs), s.reps]),
    ).toEqual([
      [1, 185, 8],
      [2, 60, 6],
      [3, 60, 7],
    ]);
    // Existing sets keep their ids and creation times.
    expect(bench.sets[0]).toEqual(setsBefore[0]);
    expect(bench.sets[1]!.createdAt).toEqual(setsBefore[1]!.createdAt);
    expect(bench.sets[1]!.id).toBe(setsBefore[1]!.id);
    // The row marked not done at Finish is done now.
    const row = await db().loggedExercise.findUniqueOrThrow({
      where: { id: p.rowLe.id },
      include: { sets: true },
    });
    expect(row.skippedAt).toBeNull();
    expect(row.sets).toHaveLength(1);
    // A machine's set added after the fact never writes a baseline (RD-4).
    expect(await baselines(a.userId)).toBe(baselineBefore);
  });

  it("a refused edit rolls back every other edit in the draft", async () => {
    const a = await createTestAccount();
    const p = await finishedPlanned(a);
    const incline = await exercise(a, "Incline Dumbbell Press");
    const plank = await exercise(a, "Plank", "bodyweight");
    const before = await workoutState(p.loggedSessionId);
    const baselineBefore = await baselines(a.userId);
    const sets = await db().loggedSet.findMany({
      where: { loggedExerciseId: p.benchLe.id },
    });
    const drafts: WorkoutEdit[][] = [
      // An invalid value after valid edits.
      [
        {
          kind: "change_exercise",
          loggedExerciseId: p.benchLe.id,
          exerciseId: incline.id,
        },
        {
          kind: "add_set",
          loggedExerciseId: p.rowLe.id,
          setNumber: 1,
          weightLbs: 140,
          reps: 10,
        },
        { kind: "edit_set", loggedSetId: sets[0]!.id, weightLbs: -5, reps: 8 },
      ],
      // A set number out of sequence.
      [
        {
          kind: "add_set",
          loggedExerciseId: p.rowLe.id,
          setNumber: 1,
          weightLbs: 140,
          reps: 10,
        },
        {
          kind: "add_set",
          loggedExerciseId: p.benchLe.id,
          setNumber: 5,
          weightLbs: 185,
          reps: 8,
        },
      ],
      // A conflicting set (number 1 already logged with other values).
      [
        {
          kind: "add_set",
          loggedExerciseId: p.rowLe.id,
          setNumber: 1,
          weightLbs: 140,
          reps: 10,
        },
        {
          kind: "add_set",
          loggedExerciseId: p.benchLe.id,
          setNumber: 1,
          weightLbs: 999,
          reps: 1,
        },
      ],
      // A loading-mode change with sets.
      [
        {
          kind: "add_set",
          loggedExerciseId: p.rowLe.id,
          setNumber: 1,
          weightLbs: 140,
          reps: 10,
        },
        {
          kind: "change_exercise",
          loggedExerciseId: p.benchLe.id,
          exerciseId: plank.id,
        },
      ],
      // Adding an exercise to a planned workout.
      [
        {
          kind: "add_set",
          loggedExerciseId: p.rowLe.id,
          setNumber: 1,
          weightLbs: 140,
          reps: 10,
        },
        { kind: "add_exercise", exerciseId: incline.id },
        {
          kind: "add_set",
          exerciseId: incline.id,
          setNumber: 1,
          weightLbs: 50,
          reps: 10,
        },
      ],
    ];
    for (const edits of drafts) {
      await expect(
        saveWorkoutEdits(a, { loggedSessionId: p.loggedSessionId, edits }),
      ).rejects.toMatchObject({
        code: expect.stringMatching(
          /validation_error|conflict|invalid_state_transition/,
        ),
      });
      expect(await workoutState(p.loggedSessionId)).toBe(before);
    }
    expect(await baselines(a.userId)).toBe(baselineBefore);
  });

  it("saving the same draft again changes nothing", async () => {
    const a = await createTestAccount();
    const p = await finishedPlanned(a);
    const edits: WorkoutEdit[] = [
      {
        kind: "add_set",
        loggedExerciseId: p.benchLe.id,
        setNumber: 3,
        weightLbs: 185,
        reps: 7,
      },
    ];
    await saveWorkoutEdits(a, { loggedSessionId: p.loggedSessionId, edits });
    const after = await workoutState(p.loggedSessionId);
    expect(
      await saveWorkoutEdits(a, { loggedSessionId: p.loggedSessionId, edits }),
    ).toEqual({ loggedSessionId: p.loggedSessionId, changed: false });
    expect(await workoutState(p.loggedSessionId)).toBe(after);
  });

  it("two identical saves at once give one set", async () => {
    const a = await createTestAccount();
    const p = await finishedPlanned(a);
    const edits: WorkoutEdit[] = [
      {
        kind: "add_set",
        loggedExerciseId: p.rowLe.id,
        setNumber: 1,
        weightLbs: 140,
        reps: 10,
      },
    ];
    const results = await Promise.all([
      saveWorkoutEdits(a, { loggedSessionId: p.loggedSessionId, edits }),
      saveWorkoutEdits(a, { loggedSessionId: p.loggedSessionId, edits }),
    ]);
    expect(results.map((r) => r.changed).sort()).toEqual([false, true]);
    expect(
      await db().loggedSet.count({ where: { loggedExerciseId: p.rowLe.id } }),
    ).toBe(1);
  });

  it("a workout in progress is refused (it is changed in the workout)", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const g = await gym(a);
    const { loggedSessionId } = await startWingItWorkout(a, { gymId: g.id });
    const le = await addWingItExercise(a, {
      loggedSessionId,
      exerciseId: bench.id,
    });
    await expect(
      saveWorkoutEdits(a, {
        loggedSessionId,
        edits: [
          {
            kind: "add_set",
            loggedExerciseId: le.loggedExerciseId,
            setNumber: 1,
            weightLbs: 100,
            reps: 5,
          },
        ],
      }),
    ).rejects.toMatchObject({ code: "invalid_state_transition" });
    expect(
      await db().loggedSet.count({
        where: { loggedExerciseId: le.loggedExerciseId },
      }),
    ).toBe(0);
  });

  it("an unreadable draft is refused before anything is read", async () => {
    const a = await createTestAccount();
    const p = await finishedPlanned(a);
    for (const edits of [
      [],
      "nope",
      [{ kind: "delete_set", loggedSetId: p.benchLe.id }],
      [{ kind: "add_exercise", exerciseId: p.row.id }], // added with no set
      Array.from({ length: 101 }, () => ({
        kind: "add_exercise",
        exerciseId: unknownId(),
      })),
    ]) {
      await expect(
        saveWorkoutEdits(a, { loggedSessionId: p.loggedSessionId, edits }),
      ).rejects.toMatchObject({ code: "validation_error" });
    }
  });
});

describe("Edit workout: changing exercises within one save (review finding 1)", () => {
  it("two exercises trade places in one save, in either order", async () => {
    const a = await createTestAccount();
    const p = await finishedPlanned(a);
    // Row has no sets yet: give it one so both moves carry sets.
    await saveWorkoutEdits(a, {
      loggedSessionId: p.loggedSessionId,
      edits: [
        {
          kind: "add_set",
          loggedExerciseId: p.rowLe.id,
          setNumber: 1,
          weightLbs: 140,
          reps: 10,
        },
      ],
    });
    await saveWorkoutEdits(a, {
      loggedSessionId: p.loggedSessionId,
      edits: [
        {
          kind: "change_exercise",
          loggedExerciseId: p.benchLe.id,
          exerciseId: p.row.id,
        },
        {
          kind: "change_exercise",
          loggedExerciseId: p.rowLe.id,
          exerciseId: p.bench.id,
        },
      ],
    });
    const rows = await db().loggedExercise.findMany({
      where: { loggedSessionId: p.loggedSessionId },
    });
    expect(rows.find((r) => r.id === p.benchLe.id)!.exerciseId).toBe(p.row.id);
    expect(rows.find((r) => r.id === p.rowLe.id)!.exerciseId).toBe(p.bench.id);
  });

  it("a change that leaves one exercise shown twice is refused, and nothing changes", async () => {
    const a = await createTestAccount();
    const p = await finishedPlanned(a);
    const incline = await exercise(a, "Incline Dumbbell Press");
    const before = await workoutState(p.loggedSessionId);
    await expect(
      saveWorkoutEdits(a, {
        loggedSessionId: p.loggedSessionId,
        edits: [
          {
            kind: "change_exercise",
            loggedExerciseId: p.rowLe.id,
            exerciseId: incline.id,
          },
          {
            kind: "change_exercise",
            loggedExerciseId: p.benchLe.id,
            exerciseId: incline.id,
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: "conflict",
      message: "Incline Dumbbell Press is already in this workout.",
    });
    expect(await workoutState(p.loggedSessionId)).toBe(before);
  });
});

describe("Edit workout: Wing-It", () => {
  it("adds an exercise with its sets to a finished Wing-It workout; it stays finished", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const fly = await exercise(a, "Cable Fly");
    const w = await finishedWingIt(a, bench, [{ weightLbs: 100, reps: 5 }]);
    expect(await getAddExerciseContext(a, w.loggedSessionId)).toBeNull();
    expect(
      await getAddExerciseContext(a, w.loggedSessionId, null, "edit"),
    ).not.toBeNull();
    const before = await db().loggedSession.findUniqueOrThrow({
      where: { id: w.loggedSessionId },
    });
    await saveWorkoutEdits(a, {
      loggedSessionId: w.loggedSessionId,
      edits: [
        { kind: "add_exercise", exerciseId: fly.id },
        {
          kind: "add_set",
          exerciseId: fly.id,
          setNumber: 1,
          weightLbs: 30,
          reps: 12,
        },
        {
          kind: "add_set",
          exerciseId: fly.id,
          setNumber: 2,
          weightLbs: 30,
          reps: 10,
        },
        {
          kind: "add_set",
          loggedExerciseId: w.loggedExerciseId,
          setNumber: 2,
          weightLbs: 100,
          reps: 5,
        },
      ],
    });
    const flyLe = await db().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId: w.loggedSessionId, exerciseId: fly.id },
      include: { sets: true },
    });
    expect(flyLe.plannedExerciseId).toBe(fly.id);
    expect(flyLe.plannedSets).toBeNull();
    expect(flyLe.gymId).toBe(w.gym.id);
    expect(flyLe.sets).toHaveLength(2);
    expect(
      await db().loggedSession.findUniqueOrThrow({
        where: { id: w.loggedSessionId },
      }),
    ).toEqual(before);
    // A Wing-It correction moves the chosen exercise too (RD-7).
    const incline = await exercise(a, "Incline");
    await saveWorkoutEdits(a, {
      loggedSessionId: w.loggedSessionId,
      edits: [
        {
          kind: "change_exercise",
          loggedExerciseId: w.loggedExerciseId,
          exerciseId: incline.id,
        },
      ],
    });
    expect(
      await db().loggedExercise.findUniqueOrThrow({
        where: { id: w.loggedExerciseId },
      }),
    ).toMatchObject({ exerciseId: incline.id, plannedExerciseId: incline.id });
  });
});

describe("Edit workout: isolation", () => {
  it("another account's workout, exercise, or set reads as missing, and nothing of either account changes", async () => {
    const a = await createTestAccount();
    const b = await createTestAccount();
    const pa = await finishedPlanned(a);
    const pb = await finishedPlanned(b);
    const aSet = await db().loggedSet.findFirstOrThrow({
      where: { loggedExerciseId: pa.benchLe.id },
    });
    const aBefore = await workoutState(pa.loggedSessionId);
    const bBefore = await workoutState(pb.loggedSessionId);
    const attempts: { loggedSessionId: string; edits: WorkoutEdit[] }[] = [
      // B names A's workout.
      {
        loggedSessionId: pa.loggedSessionId,
        edits: [
          {
            kind: "add_set",
            loggedExerciseId: pa.rowLe.id,
            setNumber: 1,
            weightLbs: 1,
            reps: 1,
          },
        ],
      },
      // B's workout, A's exercise row.
      {
        loggedSessionId: pb.loggedSessionId,
        edits: [
          {
            kind: "add_set",
            loggedExerciseId: pa.rowLe.id,
            setNumber: 1,
            weightLbs: 1,
            reps: 1,
          },
        ],
      },
      // B's workout, A's set.
      {
        loggedSessionId: pb.loggedSessionId,
        edits: [
          { kind: "edit_set", loggedSetId: aSet.id, weightLbs: 1, reps: 1 },
        ],
      },
      // B's workout, A's exercise row to change.
      {
        loggedSessionId: pb.loggedSessionId,
        edits: [
          {
            kind: "change_exercise",
            loggedExerciseId: pa.benchLe.id,
            exerciseId: pb.row.id,
          },
        ],
      },
    ];
    for (const input of attempts) {
      await expect(saveWorkoutEdits(b, input)).rejects.toMatchObject({
        code: "not_found",
      });
    }
    // A missing id answers the same as A's.
    await expect(
      saveWorkoutEdits(b, {
        loggedSessionId: unknownId(),
        edits: attempts[0]!.edits,
      }),
    ).rejects.toMatchObject({
      code: "not_found",
      message: "That workout doesn't exist.",
    });
    // A's custom exercise is unavailable to B.
    await expect(
      saveWorkoutEdits(b, {
        loggedSessionId: pb.loggedSessionId,
        edits: [
          {
            kind: "change_exercise",
            loggedExerciseId: pb.benchLe.id,
            exerciseId: pa.bench.id,
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: "validation_error",
      message: "That exercise isn't available.",
    });
    expect(await workoutState(pa.loggedSessionId)).toBe(aBefore);
    expect(await workoutState(pb.loggedSessionId)).toBe(bBefore);
  });

  it("another workout of the SAME account is not this workout's: its rows read as missing", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const w1 = await finishedWingIt(a, bench, [{ weightLbs: 100, reps: 5 }]);
    const w2 = await finishedWingIt(a, bench, [{ weightLbs: 100, reps: 5 }]);
    await expect(
      saveWorkoutEdits(a, {
        loggedSessionId: w1.loggedSessionId,
        edits: [
          {
            kind: "add_set",
            loggedExerciseId: w2.loggedExerciseId,
            setNumber: 2,
            weightLbs: 100,
            reps: 5,
          },
        ],
      }),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("Edit workout: goals follow only what was saved", () => {
  it("a saved edit that reaches a goal completes it once, after the commit", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const incline = await exercise(a, "Incline");
    const goal = await createGoal(a, {
      exerciseId: incline.id,
      targetWeightLbs: "100",
      targetReps: "5",
    });
    const w = await finishedWingIt(a, bench, [{ weightLbs: 100, reps: 5 }]);
    const edits: WorkoutEdit[] = [
      {
        kind: "change_exercise",
        loggedExerciseId: w.loggedExerciseId,
        exerciseId: incline.id,
      },
    ];
    await saveWorkoutEditsAndReconcile(a, {
      loggedSessionId: w.loggedSessionId,
      edits,
    });
    const done = await db().goal.findUniqueOrThrow({ where: { id: goal.id } });
    expect(done.archiveReason).toBe("completed");
    // A replay completes nothing again.
    await saveWorkoutEditsAndReconcile(a, {
      loggedSessionId: w.loggedSessionId,
      edits,
    });
    expect(
      await db().goal.findUniqueOrThrow({ where: { id: goal.id } }),
    ).toEqual(done);
    expect(await getQualifyingSessionE1rms(a, incline.id, null)).toHaveLength(
      1,
    );
    expect(await getQualifyingSessionE1rms(a, bench.id, null)).toEqual([]);
  });

  it("a draft that would reach a goal only half-saved completes nothing when it is refused", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const incline = await exercise(a, "Incline");
    const goal = await createGoal(a, {
      exerciseId: incline.id,
      targetWeightLbs: "100",
      targetReps: "5",
    });
    const w = await finishedWingIt(a, bench, [{ weightLbs: 100, reps: 5 }]);
    await expect(
      saveWorkoutEditsAndReconcile(a, {
        loggedSessionId: w.loggedSessionId,
        edits: [
          {
            kind: "change_exercise",
            loggedExerciseId: w.loggedExerciseId,
            exerciseId: incline.id,
          },
          {
            kind: "add_set",
            loggedExerciseId: w.loggedExerciseId,
            setNumber: 3, // out of sequence: refused
            weightLbs: 100,
            reps: 5,
          },
        ],
      }),
    ).rejects.toMatchObject({ code: "validation_error" });
    await reconcileGoalCompletions(a);
    expect(
      (await db().goal.findUniqueOrThrow({ where: { id: goal.id } })).status,
    ).toBe("active");
  });

  it("a goal completed before the edit stays completed when the edit lowers the numbers (RD-5)", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const goal = await createGoal(a, {
      exerciseId: bench.id,
      targetWeightLbs: "100",
      targetReps: "5",
    });
    const w = await finishedWingIt(a, bench, [{ weightLbs: 100, reps: 5 }]);
    await reconcileGoalCompletions(a);
    const completed = await db().goal.findUniqueOrThrow({
      where: { id: goal.id },
    });
    expect(completed.archiveReason).toBe("completed");
    const set = await db().loggedSet.findFirstOrThrow({
      where: { loggedExerciseId: w.loggedExerciseId },
    });
    await saveWorkoutEditsAndReconcile(a, {
      loggedSessionId: w.loggedSessionId,
      edits: [
        { kind: "edit_set", loggedSetId: set.id, weightLbs: 50, reps: 5 },
      ],
    });
    expect(
      await db().goal.findUniqueOrThrow({ where: { id: goal.id } }),
    ).toEqual(completed);
  });
});
