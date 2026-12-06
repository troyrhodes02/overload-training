/**
 * Workout Corrections & Recovery (OVE-319): Change exercise on a real
 * database through the real write modules. The sets move with the exercise
 * untouched (ids, values, numbers, times), no gym baseline is written, the
 * loading-mode and duplicate rules refuse, another account's rows read as
 * missing, a retry is a no-op, the runner path refuses a finished workout,
 * and goals follow the committed sets without reopening a completed one.
 */
import { addDays, isoWeekday, todayIso } from "@overload/shared/plan/calendar";
import type { Account } from "@/lib/data/account";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout, startOrResumeWorkout } from "@/lib/logging/sessions";
import { addWingItExercise, startWingItWorkout } from "@/lib/logging/wing-it";
import {
  correctLoggedExercise,
  getCorrectionContext,
} from "@/lib/logging/corrections";
import { correctExerciseAndReconcile } from "@/lib/logging/workflows";
import { getLoggedWorkoutDetail } from "@/lib/logging/queries";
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
  equipmentType: "barbell" | "machine" | "cable" | "bodyweight" = "barbell",
  primaryMuscle: "chest" | "back" | "core" = "chest",
) {
  return createTestExercise({
    userId: account.userId,
    name,
    equipmentType,
    primaryMuscle: equipmentType === "bodyweight" ? "core" : primaryMuscle,
  });
}

/** A Wing-It workout at a gym with one exercise and `sets` logged sets. */
async function wingItWith(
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
  return { gym: g, loggedSessionId, loggedExerciseId: le.loggedExerciseId };
}

/** Every set of a logged exercise, exactly as stored. */
async function setsOf(loggedExerciseId: string) {
  return db().loggedSet.findMany({
    where: { loggedExerciseId },
    orderBy: { setNumber: "asc" },
  });
}

async function baselines(userId: string) {
  return JSON.stringify(
    await db().gymExerciseBaseline.findMany({
      where: { userId },
      orderBy: { id: "asc" },
    }),
  );
}

describe("Change exercise: the sets move untouched (OVE-319)", () => {
  it("a Wing-It correction repoints the exercise and its chosen exercise; sets, gym, and baselines stay", async () => {
    const a = await createTestAccount();
    const wrong = await exercise(a, "Chest Press Machine", "machine");
    const right = await exercise(a, "Pec Deck", "machine");
    const w = await wingItWith(a, wrong, [
      { weightLbs: 150, reps: 10 },
      { weightLbs: 150, reps: 9 },
      { weightLbs: 145, reps: 8 },
    ]);
    const before = await setsOf(w.loggedExerciseId);
    const baselineBefore = await baselines(a.userId);
    expect(JSON.parse(baselineBefore)).toHaveLength(1); // established by logSet

    const r = await correctLoggedExercise(a, {
      loggedExerciseId: w.loggedExerciseId,
      exerciseId: right.id,
    });
    expect(r).toEqual({
      loggedExerciseId: w.loggedExerciseId,
      exerciseId: right.id,
      changed: true,
      movedSets: 3,
    });

    const le = await db().loggedExercise.findUniqueOrThrow({
      where: { id: w.loggedExerciseId },
    });
    expect(le.exerciseId).toBe(right.id);
    expect(le.plannedExerciseId).toBe(right.id); // RD-7
    expect(le.gymId).toBe(w.gym.id);
    expect(le.plannedSets).toBeNull();
    // Byte-for-byte the same sets: ids, numbers, values, createdAt, updatedAt.
    expect(await setsOf(w.loggedExerciseId)).toEqual(before);
    // No baseline written or moved (RD-4): the wrong exercise's stays.
    expect(await baselines(a.userId)).toBe(baselineBefore);

    // A retry is a no-op.
    expect(
      await correctLoggedExercise(a, {
        loggedExerciseId: w.loggedExerciseId,
        exerciseId: right.id,
      }),
    ).toMatchObject({ changed: false, movedSets: 3 });
    expect(await setsOf(w.loggedExerciseId)).toEqual(before);
  });

  it("a planned correction keeps the plan: History reads 'swapped from' the planned exercise", async () => {
    const a = await createTestAccount();
    const g = await gym(a);
    const bench = await exercise(a, "Barbell Bench Press");
    const incline = await exercise(a, "Incline Dumbbell Press");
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
    await createTestSessionExercise(s.id, bench.id, {
      userId: a.userId,
      plannedSets: 3,
      targetRepMin: 6,
      targetRepMax: 8,
    });
    const { loggedSessionId } = await startOrResumeWorkout(a, {
      sessionId: s.id,
      scheduledFor: TODAY,
      gymId: g.id,
    });
    const le = await db().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId },
    });
    await logSet(a, {
      loggedExerciseId: le.id,
      setNumber: 1,
      weightLbs: 60,
      reps: 8,
    });
    await correctExerciseAndReconcile(a, {
      loggedExerciseId: le.id,
      exerciseId: incline.id,
    });
    const after = await db().loggedExercise.findUniqueOrThrow({
      where: { id: le.id },
    });
    expect(after.exerciseId).toBe(incline.id);
    expect(after.plannedExerciseId).toBe(bench.id); // RD-14
    expect(after.plannedSets).toBe(3);
    const detail = await getLoggedWorkoutDetail(a, loggedSessionId);
    expect(detail?.exercises[0]).toMatchObject({
      performedName: "Incline Dumbbell Press",
      plannedName: "Barbell Bench Press",
      swapped: true,
    });
  });
});

describe("Change exercise: what it refuses", () => {
  it("a different loading mode, an exercise already shown, an archived or another account's exercise", async () => {
    const a = await createTestAccount();
    const b = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const fly = await exercise(a, "Cable Fly", "cable");
    const plank = await exercise(a, "Plank", "bodyweight");
    const archived = await exercise(a, "Old Press");
    await db().exercise.update({
      where: { id: archived.id },
      data: { deletedAt: new Date() },
    });
    const theirs = await exercise(b, "Their Press");
    const w = await wingItWith(a, bench, [{ weightLbs: 100, reps: 5 }]);
    await addWingItExercise(a, {
      loggedSessionId: w.loggedSessionId,
      exerciseId: fly.id,
    });
    const correct = (exerciseId: string) =>
      correctLoggedExercise(a, {
        loggedExerciseId: w.loggedExerciseId,
        exerciseId,
      });

    await expect(correct(plank.id)).rejects.toMatchObject({
      code: "validation_error",
      message:
        "Choose an exercise logged the same way (with weight, or bodyweight).",
    });
    await expect(correct(fly.id)).rejects.toMatchObject({
      code: "conflict",
      message: "Cable Fly is already in this workout.",
    });
    for (const id of [archived.id, theirs.id, unknownId(), "not-a-uuid"]) {
      await expect(correct(id)).rejects.toMatchObject({
        code: "validation_error",
        message: "That exercise isn't available.",
      });
    }
    // Nothing changed.
    expect(
      (
        await db().loggedExercise.findUniqueOrThrow({
          where: { id: w.loggedExerciseId },
        })
      ).exerciseId,
    ).toBe(bench.id);
  });

  it("another account's logged exercise is not found, and its rows are untouched", async () => {
    const a = await createTestAccount();
    const b = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const w = await wingItWith(a, bench, [{ weightLbs: 100, reps: 5 }]);
    // An exercise B can see (its own), so only the logged exercise is foreign.
    const library = await exercise(b, "B's Press");
    const before = await db().loggedExercise.findUniqueOrThrow({
      where: { id: w.loggedExerciseId },
    });
    await expect(
      correctLoggedExercise(b, {
        loggedExerciseId: w.loggedExerciseId,
        exerciseId: library.id,
      }),
    ).rejects.toMatchObject({
      code: "not_found",
      message: "That exercise isn't part of this workout.",
    });
    await expect(
      correctExerciseAndReconcile(b, {
        loggedExerciseId: w.loggedExerciseId,
        exerciseId: library.id,
      }),
    ).rejects.toMatchObject({ code: "not_found" });
    expect(await getCorrectionContext(b, w.loggedExerciseId)).toBeNull();
    expect(
      await db().loggedExercise.findUniqueOrThrow({
        where: { id: w.loggedExerciseId },
      }),
    ).toEqual(before);
  });

  it("the runner's path refuses a finished workout (Edit workout changes it); the service itself serves Edit workout", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const incline = await exercise(a, "Incline");
    const w = await wingItWith(a, bench, [{ weightLbs: 100, reps: 5 }]);
    await completeWorkout(a, { loggedSessionId: w.loggedSessionId });
    await expect(
      correctExerciseAndReconcile(a, {
        loggedExerciseId: w.loggedExerciseId,
        exerciseId: incline.id,
      }),
    ).rejects.toMatchObject({
      code: "invalid_state_transition",
      message:
        "This workout is finished. Change it from History with Edit workout.",
    });
    const session = await db().loggedSession.findUniqueOrThrow({
      where: { id: w.loggedSessionId },
    });
    await correctLoggedExercise(a, {
      loggedExerciseId: w.loggedExerciseId,
      exerciseId: incline.id,
    });
    // Still finished, same completion time.
    expect(
      await db().loggedSession.findUniqueOrThrow({
        where: { id: w.loggedSessionId },
      }),
    ).toEqual(session);
  });
});

describe("Change exercise: the workout around it", () => {
  it("a removed Wing-It card of the target stays removed; adding the target again opens the corrected card", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const incline = await exercise(a, "Incline");
    const w = await wingItWith(a, bench, [{ weightLbs: 100, reps: 5 }]);
    // Incline added, then removed (marked not done with nothing logged).
    const removed = await addWingItExercise(a, {
      loggedSessionId: w.loggedSessionId,
      exerciseId: incline.id,
    });
    await db().loggedExercise.update({
      where: { id: removed.loggedExerciseId },
      data: { skippedAt: new Date() },
    });
    await correctLoggedExercise(a, {
      loggedExerciseId: w.loggedExerciseId,
      exerciseId: incline.id,
    });
    const again = await addWingItExercise(a, {
      loggedSessionId: w.loggedSessionId,
      exerciseId: incline.id,
    });
    expect(again).toEqual({
      loggedExerciseId: w.loggedExerciseId,
      exerciseId: incline.id,
      added: false,
    });
    expect(
      (
        await db().loggedExercise.findUniqueOrThrow({
          where: { id: removed.loggedExerciseId },
        })
      ).skippedAt,
    ).not.toBeNull();
  });

  it("the picker leaves out the current exercise, ones already shown, and ones that load differently", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const incline = await exercise(a, "Incline");
    const fly = await exercise(a, "Fly", "cable");
    const pushup = await createTestExercise({
      userId: a.userId,
      name: "Push-Up",
      equipmentType: "bodyweight",
      primaryMuscle: "chest",
    });
    const w = await wingItWith(a, bench, [{ weightLbs: 100, reps: 5 }]);
    await addWingItExercise(a, {
      loggedSessionId: w.loggedSessionId,
      exerciseId: fly.id,
    });
    const ctx = await getCorrectionContext(a, w.loggedExerciseId);
    const ids = ctx?.candidates.map((c) => c.id) ?? [];
    expect(ctx).toMatchObject({
      currentExerciseName: "Bench",
      currentMuscle: "chest",
      loggedSetCount: 1,
      finished: false,
      loggedSessionId: w.loggedSessionId,
    });
    expect(ids).toContain(incline.id);
    expect(ids).not.toContain(bench.id);
    expect(ids).not.toContain(fly.id);
    expect(ids).not.toContain(pushup.id);
  });

  it("a correction and a concurrent set on the same exercise both land, one after the other (OVE-220 lock)", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const incline = await exercise(a, "Incline");
    const w = await wingItWith(a, bench, [{ weightLbs: 100, reps: 5 }]);
    await Promise.all([
      correctLoggedExercise(a, {
        loggedExerciseId: w.loggedExerciseId,
        exerciseId: incline.id,
      }),
      logSet(a, {
        loggedExerciseId: w.loggedExerciseId,
        setNumber: 2,
        weightLbs: 100,
        reps: 5,
      }),
    ]);
    const le = await db().loggedExercise.findUniqueOrThrow({
      where: { id: w.loggedExerciseId },
      include: { sets: true },
    });
    expect(le.exerciseId).toBe(incline.id);
    expect(le.sets.map((s) => s.setNumber).sort()).toEqual([1, 2]);
  });
});

describe("Change exercise: goals and derived reads follow the committed sets", () => {
  it("the old exercise loses the performance and the new one gains it; a goal reached completes on finish, once", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const incline = await exercise(a, "Incline");
    const goal = await createGoal(a, {
      exerciseId: incline.id,
      targetWeightLbs: "100",
      targetReps: "5",
    });
    const w = await wingItWith(a, bench, [{ weightLbs: 100, reps: 5 }]);
    await correctExerciseAndReconcile(a, {
      loggedExerciseId: w.loggedExerciseId,
      exerciseId: incline.id,
    });
    // In progress: no goal completes from an unfinished workout.
    expect(
      (await db().goal.findUniqueOrThrow({ where: { id: goal.id } })).status,
    ).toBe("active");
    await completeWorkout(a, { loggedSessionId: w.loggedSessionId });
    await reconcileGoalCompletions(a);
    await reconcileGoalCompletions(a);
    const g = await db().goal.findUniqueOrThrow({ where: { id: goal.id } });
    expect(g.status).toBe("archived");
    expect(g.archiveReason).toBe("completed");
    expect(await getQualifyingSessionE1rms(a, bench.id, null)).toEqual([]);
    expect(await getQualifyingSessionE1rms(a, incline.id, null)).toHaveLength(
      1,
    );
  });

  it("a goal already completed by the wrong exercise stays completed after its sets move away (RD-5)", async () => {
    const a = await createTestAccount();
    const bench = await exercise(a, "Bench");
    const incline = await exercise(a, "Incline");
    const goal = await createGoal(a, {
      exerciseId: bench.id,
      targetWeightLbs: "100",
      targetReps: "5",
    });
    const w = await wingItWith(a, bench, [{ weightLbs: 100, reps: 5 }]);
    await completeWorkout(a, { loggedSessionId: w.loggedSessionId });
    await reconcileGoalCompletions(a);
    const completed = await db().goal.findUniqueOrThrow({
      where: { id: goal.id },
    });
    expect(completed.archiveReason).toBe("completed");
    await correctLoggedExercise(a, {
      loggedExerciseId: w.loggedExerciseId,
      exerciseId: incline.id,
    });
    await reconcileGoalCompletions(a);
    expect(
      await db().goal.findUniqueOrThrow({ where: { id: goal.id } }),
    ).toEqual(completed);
  });
});
