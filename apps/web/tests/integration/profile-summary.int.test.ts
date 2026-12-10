/**
 * Overload 2.0 B — the profile summary's server reads (spec §6.2, §8.1, §8.3,
 * §15 server integration; RD-B-4, RD-B-9, RD-B-11, RD-B-41, RD-B-43). Every
 * value is computed on read from the acting account's own rows: §6.2's
 * definitions one by one, each write that changes one is seen by the next
 * read while the read itself changes no table, and the History calendar's
 * two new set counts equal the History row facts.
 */
import { randomUUID } from "node:crypto";
import type { Account } from "@/lib/data/account";
import { getProfileSummary } from "@/lib/profile/summary";
import { listLoggedExercises } from "@/lib/progression/logged-exercise-list";
import { getHistoryMonth } from "@/lib/logging/history-month";
import { historyRowFacts } from "@/lib/logging/history-week";
import { createGym } from "@/lib/gyms/gyms";
import { createCustomExercise } from "@/lib/exercises/exercises";
import { createGoal } from "@/lib/goals/goals";
import { logSet } from "@/lib/logging/logged-sets";
import { startOrResumeWorkout } from "@/lib/logging/sessions";
import { addWingItExercise, startWingItWorkout } from "@/lib/logging/wing-it";
import { correctLoggedExercise } from "@/lib/logging/corrections";
import {
  completeWorkoutAndReconcile,
  logSetAndReconcile,
} from "@/lib/logging/workflows";
import {
  acceptFriendRequest,
  endRelationship,
  sendFriendRequest,
} from "@/lib/social/friends";
import { selectHighlights } from "@overload/shared/profile/highlights";
import { monthOf } from "@overload/shared/history/month";
import { addDays } from "@overload/shared/plan/calendar";
import type { CalendarEntryDto } from "@overload/shared/contracts/history";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import {
  createActiveTestMesocycle,
  createTestSession,
  createTestSessionExercise,
} from "./support/plan-factories";
import { snapshotAccount } from "./isolation/support";
import { library, today, todayWeekday, type Lib } from "./isolation/fixtures";

const p = () => getTestPrisma();
const dateOf = (iso: string) => new Date(`${iso}T00:00:00Z`);

let lib: Lib;
beforeEach(async () => {
  lib = await library();
});

/** An active block starting `weeksAgo` weeks back, one session on today's weekday. */
async function activeBlock(
  a: Account,
  opts: {
    weeksAgo: number;
    lengthWeeks: number;
    name?: string;
    exercises?: string[];
    plannedSets?: number;
  },
) {
  const start = addDays(today(), -7 * opts.weeksAgo);
  const meso = await createActiveTestMesocycle({
    userId: a.userId,
    name: opts.name ?? "Block",
    startDate: dateOf(start),
    lengthWeeks: opts.lengthWeeks,
    deloadEveryWeeks: opts.lengthWeeks,
  });
  const session = await createTestSession(meso.id, {
    userId: a.userId,
    name: "Day",
    dayOfWeek: todayWeekday(),
  });
  for (const [position, id] of (opts.exercises ?? [lib.bench.id]).entries())
    await createTestSessionExercise(session.id, id, {
      userId: a.userId,
      position,
      plannedSets: opts.plannedSets ?? 2,
      targetRepMin: 5,
      targetRepMax: 8,
    });
  const gym = await createGym(a, { name: `Gym ${randomUUID().slice(0, 4)}` });
  return { meso, session, gym, start };
}

async function workout(
  a: Account,
  b: Awaited<ReturnType<typeof activeBlock>>,
  date: string,
  opts: { finish?: boolean; weight?: number; extra?: boolean } = {},
) {
  const { loggedSessionId } = await startOrResumeWorkout(a, {
    sessionId: b.session.id,
    scheduledFor: date,
    gymId: b.gym.id,
  });
  const les = await p().loggedExercise.findMany({ where: { loggedSessionId } });
  for (const le of les) {
    const n = (le.plannedSets ?? 2) + (opts.extra ? 1 : 0);
    for (let s = 1; s <= n; s++)
      await logSetAndReconcile(a, {
        loggedExerciseId: le.id,
        setNumber: s,
        weightLbs: opts.weight ?? 135,
        reps: 6,
      });
  }
  if (opts.finish !== false)
    await completeWorkoutAndReconcile(a, { loggedSessionId });
  return loggedSessionId;
}

/** The read changes nothing: every owned row is byte-identical around it. */
async function readUnchanged(a: Account) {
  const before = await snapshotAccount(a.userId);
  const summary = await getProfileSummary(a);
  expect(await snapshotAccount(a.userId)).toEqual(before);
  return summary;
}

describe("§6.2 definitions", () => {
  it("Workouts counts finished workouts, planned and Wing-It, and never an in-progress one", async () => {
    const a = await createTestAccount();
    const b = await activeBlock(a, { weeksAgo: 2, lengthWeeks: 6 });
    await workout(a, b, addDays(today(), -14));
    const w = await startWingItWorkout(a, { gymId: b.gym.id });
    await addWingItExercise(a, {
      loggedSessionId: w.loggedSessionId,
      exerciseId: lib.incline.id,
    });
    const le = await p().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId: w.loggedSessionId },
    });
    await logSetAndReconcile(a, {
      loggedExerciseId: le.id,
      setNumber: 1,
      weightLbs: 95,
      reps: 8,
    });
    expect((await readUnchanged(a)).counts.workouts).toBe(1);
    await completeWorkoutAndReconcile(a, {
      loggedSessionId: w.loggedSessionId,
    });
    expect((await readUnchanged(a)).counts.workouts).toBe(2);
    // A planned workout in progress, with sets saved, doesn't count either.
    await workout(a, b, addDays(today(), -7), { finish: false });
    const s = await readUnchanged(a);
    expect(s.counts.workouts).toBe(2);
    // Wing-It belongs to no block.
    expect(s.blockWorkouts).toEqual({ [b.meso.id]: 1 });
  });

  it("the first workout and each milestone follow training order, so a late-logged earlier workout moves them", async () => {
    const a = await createTestAccount();
    const b = await activeBlock(a, { weeksAgo: 10, lengthWeeks: 12 });
    // Weeks 2..10 first (9 workouts): no milestone yet.
    for (let k = 1; k <= 9; k++) await workout(a, b, addDays(b.start, 7 * k));
    let s = await readUnchanged(a);
    expect(s.achievements.filter((x) => x.kind === "workouts")).toEqual([]);
    expect(
      s.achievements.find((x) => x.kind === "first_workout"),
    ).toMatchObject({ dateIso: addDays(b.start, 7) });
    // Week 1, logged late: the 10th workout, but first in training order.
    const late = await workout(a, b, b.start);
    s = await readUnchanged(a);
    expect(s.counts.workouts).toBe(10);
    expect(s.achievements.find((x) => x.kind === "first_workout")).toEqual({
      kind: "first_workout",
      dateIso: b.start,
      loggedSessionId: late,
    });
    // The 10th in training order is week 10, not the late one.
    expect(s.achievements.find((x) => x.kind === "workouts")).toEqual({
      kind: "workouts",
      count: 10,
      dateIso: addDays(b.start, 63),
    });
  });

  it("Goals reached counts completed goals only, dated in the account's time zone across midnight", async () => {
    const a = await createTestAccount("Pacific/Kiritimati"); // UTC+14
    const press = await createCustomExercise(a, {
      name: "Zone Press",
      primaryMuscle: "chest",
      equipmentType: "other",
    });
    const base = {
      userId: a.userId,
      exerciseId: press.id,
      targetWeightLbs: 100,
      targetReps: 5,
      status: "archived" as const,
    };
    // 11:00 UTC on Nov 20 is 01:00 on Nov 21 in Kiritimati.
    await p().goal.create({
      data: {
        ...base,
        archiveReason: "completed",
        archivedAt: new Date("2026-11-20T11:00:00Z"),
      },
    });
    await p().goal.create({
      data: {
        ...base,
        archiveReason: "manual",
        archivedAt: new Date("2026-11-22T11:00:00Z"),
      },
    });
    const s = await readUnchanged(a);
    expect(s.counts.goalsReached).toBe(1);
    expect(s.achievements).toEqual([
      expect.objectContaining({
        kind: "goal_reached",
        exerciseName: "Zone Press",
        gymName: null,
        targetWeightLbs: 100,
        targetReps: 5,
        dateIso: "2026-11-21",
      }),
    ]);
  });

  it("Goals reached and the goal achievements are one set, and an undated completed goal cannot exist (RD-B-65)", async () => {
    const a = await createTestAccount();
    const press = await createCustomExercise(a, {
      name: "Undated Press",
      primaryMuscle: "chest",
      equipmentType: "other",
    });
    const base = {
      userId: a.userId,
      exerciseId: press.id,
      targetWeightLbs: 100,
      targetReps: 5,
      status: "archived" as const,
      archiveReason: "completed" as const,
    };
    for (const day of ["2026-11-20", "2026-11-21"])
      await p().goal.create({
        data: { ...base, archivedAt: new Date(`${day}T11:00:00Z`) },
      });
    // The database refuses an archived goal without archivedAt
    // (goals_lifecycle_consistent, migration 5_goals), so every goal the
    // count reads has the date its achievement needs.
    await expect(
      p().goal.create({ data: { ...base, archivedAt: null } }),
    ).rejects.toThrow(/goals_lifecycle_consistent/);
    const s = await readUnchanged(a);
    const goalAchievements = s.achievements.filter(
      (x) => x.kind === "goal_reached",
    );
    expect(goalAchievements).toHaveLength(2);
    expect(s.counts.goalsReached).toBe(goalAchievements.length);
  });

  it("a block is finished only when over and trained in its final week, dated by the latest such workout", async () => {
    const a = await createTestAccount();
    // Over and trained in its final week (two workouts there: the later wins).
    const done = await activeBlock(a, {
      weeksAgo: 10,
      lengthWeeks: 3,
      name: "Done",
    });
    await workout(a, done, done.start);
    await workout(a, done, addDays(done.start, 14));
    // Over but not trained in its final week: archived when the next starts.
    const skipped = await activeBlock(a, {
      weeksAgo: 6,
      lengthWeeks: 3,
      name: "Skipped",
    });
    await workout(a, skipped, skipped.start);
    // Active and over (its final day is behind today), trained in the final week.
    const lapsed = await activeBlock(a, {
      weeksAgo: 4,
      lengthWeeks: 3,
      name: "Lapsed",
    });
    await workout(a, lapsed, addDays(lapsed.start, 14));
    const s = await readUnchanged(a);
    expect(
      s.achievements
        .filter((x) => x.kind === "block_finished")
        .map((x) =>
          x.kind === "block_finished" ? [x.blockName, x.dateIso] : [],
        ),
    ).toEqual([
      ["Lapsed", addDays(lapsed.start, 14)],
      ["Done", addDays(done.start, 14)],
    ]);
    expect(s.blockWorkouts).toEqual({
      [done.meso.id]: 2,
      [skipped.meso.id]: 1,
      [lapsed.meso.id]: 1,
    });
  });

  it("Highlights are selectHighlights over the list read without calls", async () => {
    const a = await createTestAccount();
    const b = await activeBlock(a, {
      weeksAgo: 1,
      lengthWeeks: 4,
      exercises: [lib.bench.id, lib.incline.id, lib.chestPress.id],
    });
    await workout(a, b, addDays(today(), -7));
    await workout(a, b, today(), { weight: 155 });
    const s = await readUnchanged(a);
    const list = await listLoggedExercises(a, { calls: false });
    expect(s.highlights).toEqual(selectHighlights(list.exercises));
    expect(s.highlights.map((h) => h.newBest)).toEqual([true, true, true]);
  });
});

describe("computed on read", () => {
  it("finishing, correcting, reaching a goal, archiving a block and ending a friendship each change the next read", async () => {
    const a = await createTestAccount();
    const tag = randomUUID().replace(/-/g, "").slice(0, 8);
    const b = await activeBlock(a, {
      weeksAgo: 2,
      lengthWeeks: 3,
      name: "Live",
    });
    await createGoal(a, {
      exerciseId: lib.incline.id,
      gymId: null,
      targetWeightLbs: "100",
      targetReps: "5",
    });
    let s = await readUnchanged(a);
    expect(s.counts).toEqual({ workouts: 0, friends: 0, goalsReached: 0 });

    // Finish a workout.
    const first = await workout(a, b, b.start);
    s = await readUnchanged(a);
    expect(s.counts.workouts).toBe(1);
    expect(s.highlights.map((h) => h.exerciseId)).toEqual([lib.bench.id]);

    // Correct it: its sets move to the incline press, and the goal on it is
    // reached when goals are reconciled with the next finished workout.
    const le = await p().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId: first },
    });
    await correctLoggedExercise(a, {
      loggedExerciseId: le.id,
      exerciseId: lib.incline.id,
    });
    s = await readUnchanged(a);
    expect(s.highlights.map((h) => h.exerciseId)).toEqual([lib.incline.id]);

    // Reach a goal.
    await workout(a, b, addDays(b.start, 7));
    s = await readUnchanged(a);
    expect(s.counts.goalsReached).toBe(1);
    expect(s.achievements.some((x) => x.kind === "goal_reached")).toBe(true);

    // Archive the block, trained in its final week (today): it is finished.
    await workout(a, b, today());
    s = await readUnchanged(a);
    expect(s.achievements.some((x) => x.kind === "block_finished")).toBe(false);
    await createActiveTestMesocycle({
      userId: a.userId,
      name: "Next",
      startDate: dateOf(today()),
      lengthWeeks: 4,
      deloadEveryWeeks: 4,
    });
    s = await readUnchanged(a);
    expect(s.achievements.find((x) => x.kind === "block_finished")).toEqual({
      kind: "block_finished",
      mesocycleId: b.meso.id,
      blockName: "Live",
      dateIso: today(),
    });

    // Make and end a friendship.
    const f = await createTestAccount();
    for (const [acc, username] of [
      [a, `ca_${tag}`],
      [f, `cf_${tag}`],
    ] as const)
      await p().profile.update({
        where: { userId: acc.userId },
        data: { username, discoverable: true },
      });
    await sendFriendRequest(a, `cf_${tag}`);
    await acceptFriendRequest(f, `ca_${tag}`);
    expect((await readUnchanged(a)).counts.friends).toBe(1);
    await endRelationship(f, `ca_${tag}`);
    expect((await readUnchanged(a)).counts.friends).toBe(0);
  });
});

describe("History calendar set counts (§8.3)", () => {
  const workoutEntries = async (a: Account, date: string) =>
    (await getHistoryMonth(a, monthOf(date))).days
      .find((d) => d.dateIso === date)!
      .entries.filter(
        (e): e is Extract<CalendarEntryDto, { type: "workout" }> =>
          e.type === "workout",
      );

  it("working sets equal the History row facts, extras never count, and planned sets sum the plan", async () => {
    const a = await createTestAccount();
    const b = await activeBlock(a, {
      weeksAgo: 1,
      lengthWeeks: 4,
      exercises: [lib.bench.id, lib.incline.id],
      plannedSets: 3,
    });
    const id = await workout(a, b, addDays(today(), -7), { extra: true });
    const [entry] = await workoutEntries(a, addDays(today(), -7));
    const facts = await historyRowFacts(a, [id]);
    expect(entry.loggedSessionId).toBe(id);
    expect(entry.workingSetCount).toBe(facts[id].workingSetCount);
    expect(entry.workingSetCount).toBe(6);
    expect(entry.plannedSetCount).toBe(6);
    expect(entry.exerciseCount).toBe(2);
  });

  it("a Wing-It workout has no planned sets, and a planned day with nothing logged carries neither field", async () => {
    const a = await createTestAccount();
    const b = await activeBlock(a, { weeksAgo: 1, lengthWeeks: 4 });
    const w = await startWingItWorkout(a, { gymId: b.gym.id });
    await addWingItExercise(a, {
      loggedSessionId: w.loggedSessionId,
      exerciseId: lib.incline.id,
    });
    const le = await p().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId: w.loggedSessionId },
    });
    for (const n of [1, 2, 3, 4])
      await logSet(a, {
        loggedExerciseId: le.id,
        setNumber: n,
        weightLbs: 95,
        reps: 8,
      });
    const entries = await workoutEntries(a, today());
    const wing = entries.find((e) => e.loggedSessionId === w.loggedSessionId)!;
    expect(wing.kind).toBe("wing_it");
    expect(wing.workingSetCount).toBe(4);
    expect(wing.plannedSetCount).toBeNull();
    expect(
      (await historyRowFacts(a, [w.loggedSessionId]))[w.loggedSessionId]
        .workingSetCount,
    ).toBe(4);
    // Last week's planned day was never started: no logged workout, no counts.
    const [planned] = await workoutEntries(a, addDays(today(), -7));
    expect(planned.loggedSessionId).toBeNull();
    expect("workingSetCount" in planned).toBe(false);
    expect("plannedSetCount" in planned).toBe(false);
  });
});
