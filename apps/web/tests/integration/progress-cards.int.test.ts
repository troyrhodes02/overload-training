/**
 * Pitch 28 — Shareable Progress Cards: card sources (spec §14.2–§14.3).
 *
 * Accuracy: a goal card shows the target, the completion date on the
 * account's calendar, and the earliest set that reached it; a set card shows
 * the set exactly as History does (planned, Wing-It, swap, bodyweight, an
 * edit). Integrity: building any card source changes no row, and never runs
 * goal completion (RD-5). Cross-account cases live in the isolation suite.
 */
import { randomUUID } from "node:crypto";
import type { Account } from "@/lib/data/account";
import {
  getGoalCardSource,
  getSetCardSource,
  getWorkoutCardSets,
} from "@/lib/cards/sources";
import { createGoal } from "@/lib/goals/goals";
import { getLoggedWorkoutDetail } from "@/lib/logging/queries";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout, startOrResumeWorkout } from "@/lib/logging/sessions";
import { addDays, todayIso } from "@overload/shared/plan/calendar";
import {
  CARD_DEFAULT_SELECTION,
  cardLines,
  sameCardContent,
} from "@overload/shared/cards/content";
import type { CardSourceDto } from "@overload/shared/contracts/cards";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import { activePlan, library } from "./isolation/fixtures";
import { snapshotAccount } from "./isolation/support";

const db = () => getTestPrisma();

async function barbell(name: string) {
  return db().exercise.create({
    data: {
      name,
      primaryMuscle: "chest",
      equipmentType: "barbell",
      isCustom: false,
      sourceId: randomUUID(),
    },
  });
}

/** A finished Wing-It workout on `date` with the given sets (raw: a past Wing-It date). */
async function wingIt(
  account: Account,
  exerciseId: string,
  date: string,
  sets: { weightLbs: number | null; reps: number }[],
  status: "complete" | "in_progress" = "complete",
) {
  const gym = await db().gym.create({
    data: { userId: account.userId, name: `Gym ${randomUUID().slice(0, 6)}` },
  });
  const ls = await db().loggedSession.create({
    data: {
      userId: account.userId,
      kind: "wing_it",
      gymId: gym.id,
      status,
      scheduledFor: new Date(`${date}T00:00:00.000Z`),
      performedOn: new Date(`${date}T18:00:00.000Z`),
    },
  });
  const le = await db().loggedExercise.create({
    data: {
      userId: account.userId,
      loggedSessionId: ls.id,
      exerciseId,
      plannedExerciseId: exerciseId,
      gymId: gym.id,
    },
  });
  const setIds: string[] = [];
  for (const [i, s] of sets.entries()) {
    const row = await db().loggedSet.create({
      data: {
        userId: account.userId,
        loggedExerciseId: le.id,
        setNumber: i + 1,
        weightLbs: s.weightLbs,
        reps: s.reps,
      },
    });
    setIds.push(row.id);
  }
  return { loggedSessionId: ls.id, loggedExerciseId: le.id, setIds };
}

function ok<T>(r: { kind: string; source?: T }): T {
  expect(r.kind).toBe("ok");
  return (r as { source: T }).source;
}

describe("goal card source", () => {
  it("shows the target, today's completion date, and the EARLIEST set that reached it", async () => {
    const account = await createTestAccount();
    const bench = await barbell("Barbell Bench Press");
    const t = todayIso("UTC");
    await wingIt(account, bench.id, addDays(t, -10), [
      { weightLbs: 185, reps: 5 },
    ]);
    await wingIt(account, bench.id, addDays(t, -6), [
      { weightLbs: 225, reps: 5 },
      { weightLbs: 205, reps: 5 },
    ]);
    await wingIt(account, bench.id, addDays(t, -2), [
      { weightLbs: 245, reps: 5 },
    ]);
    const created = await createGoal(account, {
      exerciseId: bench.id,
      gymId: null,
      targetWeightLbs: "225",
      targetReps: "5",
    });
    expect(created.outcome).toBe("completed");

    const source = ok(await getGoalCardSource(account, created.id));
    expect(source).toEqual({
      kind: "goal",
      goalId: created.id,
      exerciseName: "Barbell Bench Press",
      targetWeightLbs: 225,
      targetReps: 5,
      achieved: { weightLbs: 225, reps: 5 },
      reachedOnIso: t,
      identity: { displayName: null, username: null },
    });
    expect(cardLines(source, CARD_DEFAULT_SELECTION)).toEqual({
      eyebrow: "GOAL REACHED",
      name: "Barbell Bench Press",
      result: "225 lb × 5",
      stats: [
        { label: "WEIGHT", value: "225", unit: "lb" },
        { label: "REPS", value: "5", unit: null },
      ],
      second: "Reached with 225 lb × 5",
      meta: expect.stringMatching(/^Reached [A-Z][a-z]{2} \d{1,2}, \d{4}$/),
    });
  });

  it("dates completion on the account's calendar, not the server's", async () => {
    const account = await createTestAccount("America/Los_Angeles");
    const bench = await barbell("Barbell Bench Press");
    await wingIt(account, bench.id, "2026-11-20", [
      { weightLbs: 315, reps: 1 },
    ]);
    const g = await db().goal.create({
      data: {
        userId: account.userId,
        exerciseId: bench.id,
        targetWeightLbs: 315,
        targetReps: 1,
        status: "archived",
        archiveReason: "completed",
        // 03:00 UTC on Nov 30 is still Nov 29 in Los Angeles.
        archivedAt: new Date("2026-11-30T03:00:00.000Z"),
      },
    });
    const source = ok(await getGoalCardSource(account, g.id));
    expect(source.reachedOnIso).toBe("2026-11-29");
    expect(source.achieved).toEqual({ weightLbs: 315, reps: 1 });
  });

  it("drops the 'Reached with' line when no set on or before completion meets the target any more", async () => {
    const account = await createTestAccount();
    const bench = await barbell("Barbell Bench Press");
    const t = todayIso("UTC");
    const w = await wingIt(account, bench.id, addDays(t, -3), [
      { weightLbs: 225, reps: 5 },
    ]);
    const created = await createGoal(account, {
      exerciseId: bench.id,
      gymId: null,
      targetWeightLbs: "225",
      targetReps: "5",
    });
    expect(created.outcome).toBe("completed");
    // The lifter corrects a mistyped set below the target afterwards: the
    // goal stays completed (Goals never un-complete), the line goes.
    await db().loggedSet.update({
      where: { id: w.setIds[0] },
      data: { weightLbs: 205 },
    });
    const source = ok(await getGoalCardSource(account, created.id));
    expect(source.achieved).toBeNull();
    expect(cardLines(source, CARD_DEFAULT_SELECTION).second).toBeNull();

    // A later set that meets it, after the completion date, isn't claimed either.
    await db().goal.update({
      where: { id: created.id },
      data: { archivedAt: new Date(`${addDays(t, -2)}T12:00:00.000Z`) },
    });
    await wingIt(account, bench.id, t, [{ weightLbs: 230, reps: 5 }]);
    expect(
      ok(await getGoalCardSource(account, created.id)).achieved,
    ).toBeNull();
  });

  it("an active or manually archived goal is not a card", async () => {
    const account = await createTestAccount();
    const bench = await barbell("Barbell Bench Press");
    const active = await db().goal.create({
      data: {
        userId: account.userId,
        exerciseId: bench.id,
        targetWeightLbs: 405,
        targetReps: 1,
      },
    });
    expect(await getGoalCardSource(account, active.id)).toEqual({
      kind: "not_eligible",
      reason: "goal_not_reached",
    });
    const manual = await db().goal.update({
      where: { id: active.id },
      data: {
        status: "archived",
        archiveReason: "manual",
        archivedAt: new Date(),
      },
    });
    expect(await getGoalCardSource(account, manual.id)).toEqual({
      kind: "not_eligible",
      reason: "goal_not_reached",
    });
    for (const id of [randomUUID(), "nope"]) {
      expect(await getGoalCardSource(account, id)).toEqual({
        kind: "not_found",
      });
    }
  });

  it("carries the acting account's own display name and username, nothing else", async () => {
    const account = await createTestAccount();
    await db().profile.update({
      where: { userId: account.userId },
      data: {
        firstName: "Secret",
        lastName: "Surname",
        displayName: "Troy R.",
        username: `lifter_${randomUUID().slice(0, 8)}`,
      },
    });
    const bench = await barbell("Barbell Bench Press");
    await wingIt(account, bench.id, addDays(todayIso("UTC"), -1), [
      { weightLbs: 135, reps: 5 },
    ]);
    const g = await createGoal(account, {
      exerciseId: bench.id,
      gymId: null,
      targetWeightLbs: "135",
      targetReps: "5",
    });
    const source = ok(await getGoalCardSource(account, g.id));
    expect(Object.keys(source.identity).sort()).toEqual([
      "displayName",
      "username",
    ]);
    expect(source.identity.displayName).toBe("Troy R.");
    expect(JSON.stringify(source)).not.toMatch(/Secret|Surname/);
  });
});

describe("set card source", () => {
  it("a planned workout's set matches History exactly (name, values, date)", async () => {
    const account = await createTestAccount();
    const lib = await library();
    const plan = await activePlan(account, lib, "P", { startWeeksAgo: 2 });
    const day = addDays(todayIso("UTC"), -7);
    const { loggedSessionId } = await startOrResumeWorkout(account, {
      sessionId: plan.session.id,
      scheduledFor: day,
      gymId: plan.gym.id,
    });
    const le = await db().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId },
      orderBy: { position: "asc" },
      include: { exercise: true },
    });
    const set = await logSet(account, {
      loggedExerciseId: le.id,
      setNumber: 1,
      weightLbs: 102.5,
      reps: 9,
      rir: 2,
    });

    // Unfinished: no card yet, and the sets aren't offered.
    expect(await getSetCardSource(account, set.id)).toEqual({
      kind: "not_eligible",
      reason: "workout_not_finished",
    });
    expect(await getWorkoutCardSets(account, loggedSessionId)).toEqual({
      kind: "not_eligible",
      reason: "workout_not_finished",
    });

    await completeWorkout(account, { loggedSessionId });
    const source = ok(await getSetCardSource(account, set.id));
    const detail = await getLoggedWorkoutDetail(account, loggedSessionId);
    expect(source).toEqual({
      kind: "set",
      loggedSetId: set.id,
      loggedSessionId,
      exerciseName: le.exercise.name,
      weightLbs: 102.5,
      reps: 9,
      performedOnIso: detail!.dateIso,
      identity: { displayName: null, username: null },
    });
    expect(source.performedOnIso).toBe(day);
    // RIR, the gym, and the plan never reach a card source.
    const text = JSON.stringify(source);
    for (const marker of [plan.gym.name, plan.gym.id, "P Push", "rir"]) {
      expect(text).not.toContain(marker);
    }

    // The picker offers exactly History's exercises with sets, in order.
    const picker = ok(await getWorkoutCardSets(account, loggedSessionId));
    expect(picker.exercises.map((e) => e.exerciseName)).toEqual(
      detail!.exercises
        .filter((e) => e.sets.length > 0)
        .map((e) => e.performedName),
    );
    expect(picker.exercises.every((e) => e.sets.length > 0)).toBe(true);
  });

  it("a Wing-It set, a bodyweight set, a swap, and an edit", async () => {
    const account = await createTestAccount();
    const bench = await barbell("Barbell Bench Press");
    const dips = await barbell("Weighted Dip");
    const date = addDays(todayIso("UTC"), -4);
    const w = await wingIt(account, bench.id, date, [
      { weightLbs: 1002.5, reps: 1 },
      { weightLbs: null, reps: 12 },
    ]);

    const loaded = ok(await getSetCardSource(account, w.setIds[0]));
    expect(cardLines(loaded, CARD_DEFAULT_SELECTION)).toMatchObject({
      eyebrow: "LOGGED SET",
      name: "Barbell Bench Press",
      result: "1002.5 lb × 1",
      second: null,
    });
    expect(loaded.performedOnIso).toBe(date);

    const bodyweight = ok(await getSetCardSource(account, w.setIds[1]));
    expect(bodyweight.weightLbs).toBeNull();
    expect(cardLines(bodyweight, CARD_DEFAULT_SELECTION)).toMatchObject({
      result: "12 reps",
      second: "Bodyweight",
    });

    // A swap: the card names what was performed.
    await db().loggedExercise.update({
      where: { id: w.loggedExerciseId },
      data: { exerciseId: dips.id },
    });
    const swapped = ok(await getSetCardSource(account, w.setIds[0]));
    expect(swapped.exerciseName).toBe("Weighted Dip");

    // An edit: a re-read shows the saved values, and the freshness check sees it.
    await db().loggedSet.update({
      where: { id: w.setIds[0] },
      data: { reps: 2 },
    });
    const edited = ok(await getSetCardSource(account, w.setIds[0]));
    expect(edited.reps).toBe(2);
    expect(sameCardContent(swapped as CardSourceDto, edited)).toBe(false);
    expect(sameCardContent(edited, edited)).toBe(true);

    for (const id of [randomUUID(), "not-a-uuid"]) {
      expect(await getSetCardSource(account, id)).toEqual({
        kind: "not_found",
      });
      expect(await getWorkoutCardSets(account, id)).toEqual({
        kind: "not_found",
      });
    }
  });
});

describe("integrity: making a card writes nothing", () => {
  it("reads no-op on every owned table, and never completes a goal (RD-5)", async () => {
    const account = await createTestAccount();
    const bench = await barbell("Barbell Bench Press");
    const t = todayIso("UTC");
    const w = await wingIt(account, bench.id, addDays(t, -3), [
      { weightLbs: 225, reps: 5 },
    ]);
    const reached = await createGoal(account, {
      exerciseId: bench.id,
      gymId: null,
      targetWeightLbs: "225",
      targetReps: "5",
    });
    // An ACTIVE goal that history already meets (written raw, so the engine
    // hasn't run): only logging and the goal pages complete it, never a card.
    const incline = await barbell("Incline Bench Press");
    await wingIt(account, incline.id, addDays(t, -2), [
      { weightLbs: 185, reps: 5 },
    ]);
    const pending = await db().goal.create({
      data: {
        userId: account.userId,
        exerciseId: incline.id,
        targetWeightLbs: 135,
        targetReps: 5,
      },
    });

    const before = await snapshotAccount(account.userId);
    for (let i = 0; i < 2; i++) {
      await getGoalCardSource(account, reached.id);
      await getGoalCardSource(account, pending.id);
      await getSetCardSource(account, w.setIds[0]);
      await getWorkoutCardSets(account, w.loggedSessionId);
    }
    expect(await snapshotAccount(account.userId)).toEqual(before);
    expect(
      (await db().goal.findUniqueOrThrow({ where: { id: pending.id } })).status,
    ).toBe("active");
  });
});
