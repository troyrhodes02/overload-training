/**
 * Overload 2.0 B — profile summary isolation (spec §14.1; RD-B-1, RD-B-4,
 * RD-B-5, RD-B-6, RD-B-43, CLAUDE.md testing priority 1). The summary and the
 * friend count read only the acting account's own rows (and, for the count,
 * the relationship rows that include it), are computed on every read, and
 * never reveal another account's rows. Route-level cases are also in
 * mobile-api.int.test.ts.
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

import { randomUUID } from "node:crypto";
import type { Account } from "@/lib/data/account";
import { countFriends, listRelationships } from "@/lib/data/social-access";
import { getProfileSummary } from "@/lib/profile/summary";
import { GET as profileSummaryRoute } from "@/app/api/mobile/v1/me/profile-summary/route";
import { createGym } from "@/lib/gyms/gyms";
import { createCustomExercise } from "@/lib/exercises/exercises";
import { archiveGoal, createGoal } from "@/lib/goals/goals";
import { logCardio } from "@/lib/cardio/cardio-logs";
import { addPlannedCardio } from "@/lib/plan/cardio";
import { startOrResumeWorkout } from "@/lib/logging/sessions";
import { addWingItExercise, startWingItWorkout } from "@/lib/logging/wing-it";
import {
  completeWorkoutAndReconcile,
  logSetAndReconcile,
} from "@/lib/logging/workflows";
import {
  acceptFriendRequest,
  block,
  sendFriendRequest,
} from "@/lib/social/friends";
import { addDays } from "@overload/shared/plan/calendar";
import type { ProfileSummaryDto } from "@overload/shared/contracts/profile";
import { createTestAccount, grantTestPro } from "../support/accounts";
import { getTestPrisma } from "../support/db";
import { pinDateTo } from "../support/clock";
import {
  createActiveTestMesocycle,
  createTestSession,
  createTestSessionExercise,
} from "../support/plan-factories";
import {
  activePlan,
  library,
  startToday,
  today,
  todayWeekday,
  type Lib,
} from "./fixtures";
import { snapshotAccount } from "./support";

const dateOf = (iso: string) => new Date(`${iso}T00:00:00Z`);
const p = () => getTestPrisma();

async function named(account: Account, username: string) {
  await p().profile.update({
    where: { userId: account.userId },
    data: { username, discoverable: true, incomingShares: "friends" },
  });
}

/** Log every planned set (or `sets` for an open-ended one) of a workout. */
async function logAll(
  account: Account,
  loggedSessionId: string,
  weightLbs = 135,
  reps = 6,
  sets = 2,
) {
  const les = await p().loggedExercise.findMany({
    where: { loggedSessionId },
    orderBy: { position: "asc" },
  });
  for (const le of les) {
    for (let n = 1; n <= (le.plannedSets ?? sets); n++) {
      await logSetAndReconcile(account, {
        loggedExerciseId: le.id,
        setNumber: n,
        weightLbs,
        reps,
      });
    }
  }
}

async function plannedWorkout(
  account: Account,
  sessionId: string,
  date: string,
  gymId: string,
  finish = true,
) {
  const { loggedSessionId } = await startOrResumeWorkout(account, {
    sessionId,
    scheduledFor: date,
    gymId,
  });
  await logAll(account, loggedSessionId);
  if (finish) await completeWorkoutAndReconcile(account, { loggedSessionId });
  return loggedSessionId;
}

async function wingIt(
  account: Account,
  gymId: string,
  exerciseId: string,
  finish = true,
) {
  const { loggedSessionId } = await startWingItWorkout(account, { gymId });
  await addWingItExercise(account, { loggedSessionId, exerciseId });
  await logAll(account, loggedSessionId);
  if (finish) await completeWorkoutAndReconcile(account, { loggedSessionId });
  return loggedSessionId;
}

/**
 * A (spec §14.1): 11 finished workouts (planned and Wing-It), 2 in progress,
 * cardio, 3 completed goals and 1 manually archived, a finished and an
 * unfinished block, 2 accepted friends, 1 pending request each way, and 1
 * blocked account. B has its own, different shape.
 */
async function world(lib: Lib) {
  const tag = randomUUID().replace(/-/g, "").slice(0, 8);
  const [a, b, f2, rq, rd, bl] = await Promise.all(
    Array.from({ length: 6 }, () => createTestAccount()),
  );
  const names = {
    a: `pa_${tag}`,
    b: `pb_${tag}`,
    f2: `pf_${tag}`,
    rq: `pq_${tag}`,
    rd: `pd_${tag}`,
    bl: `pl_${tag}`,
  };
  for (const [acc, n] of [
    [a, names.a],
    [b, names.b],
    [f2, names.f2],
    [rq, names.rq],
    [rd, names.rd],
    [bl, names.bl],
  ] as const)
    await named(acc, n);

  const userId = a.userId;
  const gym = await createGym(a, { name: "A Gym" });
  const custom = await createCustomExercise(a, {
    name: "A Landmine Press",
    primaryMuscle: "chest",
    equipmentType: "other",
  });
  const t = todayWeekday();

  // The finished block: 12 weeks ago, 4 weeks, trained every week.
  const b1Start = addDays(today(), -84);
  const b1 = await createActiveTestMesocycle({
    userId,
    name: "A First Block",
    startDate: dateOf(b1Start),
    lengthWeeks: 4,
    deloadEveryWeeks: 4,
  });
  const s1 = await createTestSession(b1.id, {
    userId,
    name: "Push",
    dayOfWeek: t,
  });
  await createTestSessionExercise(s1.id, lib.bench.id, {
    userId,
    plannedSets: 2,
    targetRepMin: 5,
    targetRepMax: 8,
  });
  for (let k = 0; k < 4; k++)
    await plannedWorkout(a, s1.id, addDays(b1Start, 7 * k), gym.id);

  // The unfinished block (archives the first): 5 weeks ago, 8 weeks.
  const b2Start = addDays(today(), -35);
  const b2 = await createActiveTestMesocycle({
    userId,
    name: "A Second Block",
    startDate: dateOf(b2Start),
    lengthWeeks: 8,
    deloadEveryWeeks: 5,
  });
  const s2 = await createTestSession(b2.id, {
    userId,
    name: "Upper",
    dayOfWeek: t,
  });
  for (const [position, exerciseId] of [
    lib.bench.id,
    lib.incline.id,
    lib.chestPress.id,
    custom.id,
  ].entries()) {
    await createTestSessionExercise(s2.id, exerciseId, {
      userId,
      position,
      plannedSets: 2,
      targetRepMin: 5,
      targetRepMax: 8,
    });
  }
  await addPlannedCardio(a, {
    mesocycleId: b2.id,
    dayOfWeek: t,
    type: "Bike",
    durationMin: "20",
  });
  // Three goals the first workout of the block reaches, and one retired.
  for (const [exerciseId, gymId, w] of [
    [lib.bench.id, null, "100"],
    [lib.incline.id, null, "100"],
    [lib.chestPress.id, gym.id, "50"],
  ] as const) {
    await createGoal(a, {
      exerciseId,
      gymId,
      targetWeightLbs: w,
      targetReps: "5",
    });
  }
  const retired = await createGoal(a, {
    exerciseId: custom.id,
    gymId: null,
    targetWeightLbs: "999",
    targetReps: "1",
  });
  await archiveGoal(a, { goalId: retired.id });
  for (let k = 0; k < 5; k++)
    await plannedWorkout(a, s2.id, addDays(b2Start, 7 * k), gym.id);
  await wingIt(a, gym.id, custom.id);
  await wingIt(a, gym.id, custom.id);
  // In progress: a third Wing-It workout (opened, nothing saved yet, so it
  // blocks no other start) and today's planned workout, with sets saved.
  const open = await startWingItWorkout(a, { gymId: gym.id });
  await addWingItExercise(a, {
    loggedSessionId: open.loggedSessionId,
    exerciseId: custom.id,
  });
  await plannedWorkout(a, s2.id, today(), gym.id, false);
  await logCardio(a, {
    mesocycleId: b2.id,
    scheduledFor: today(),
    type: "Bike",
    durationMin: 25,
  });

  // Relationships.
  await sendFriendRequest(a, names.b);
  await acceptFriendRequest(b, names.a);
  await sendFriendRequest(f2, names.a);
  await acceptFriendRequest(a, names.f2);
  await sendFriendRequest(rq, names.a);
  await sendFriendRequest(a, names.rd);
  await block(a, names.bl);

  // B: its own, different shape (one finished workout, nothing else).
  const bPlan = await activePlan(b, lib, "Bravo");
  const bToday = await startToday(b, bPlan);
  await logAll(b, bToday.loggedSessionId);
  await completeWorkoutAndReconcile(b, {
    loggedSessionId: bToday.loggedSessionId,
  });

  return { a, b, f2, rq, rd, bl, names, gym, custom, b1, b2, b1Start, bPlan };
}

/** Every id of A's a summary could carry. */
async function aIds(a: Account): Promise<string[]> {
  const where = { where: { userId: a.userId }, select: { id: true } };
  return [
    a.userId,
    ...(await p().loggedSession.findMany(where)).map((r) => r.id),
    ...(await p().goal.findMany(where)).map((r) => r.id),
    ...(await p().mesocycle.findMany(where)).map((r) => r.id),
    ...(await p().exercise.findMany(where)).map((r) => r.id),
    ...(await p().gym.findMany(where)).map((r) => r.id),
  ];
}

const token = (acc: Account) => `t.${acc.userId}.s`;
async function viaRoute(
  acc: Account,
): Promise<{ status: number; text: string }> {
  const res = await profileSummaryRoute(
    new Request("http://localhost/api/mobile/v1/me/profile-summary", {
      headers: {
        authorization: `Bearer ${token(acc)}`,
        "x-overload-app-version": "9.9.9",
      },
    }),
    { params: Promise.resolve({}) },
  );
  return { status: res.status, text: await res.text() };
}

let lib: Lib;
beforeEach(async () => {
  lib = await library();
});

it("A's world reads as §6.2 defines it", async () => {
  const w = await world(lib);
  const s = await getProfileSummary(w.a);
  expect(s.counts).toEqual({ workouts: 11, friends: 2, goalsReached: 3 });
  expect(s.blockWorkouts).toEqual({ [w.b1.id]: 4, [w.b2.id]: 5 });
  const kinds = s.achievements.map((x) => x.kind).sort();
  expect(kinds).toEqual([
    "block_finished",
    "first_workout",
    "goal_reached",
    "goal_reached",
    "goal_reached",
    "workouts",
  ]);
  expect(s.achievements.find((x) => x.kind === "block_finished")).toEqual({
    kind: "block_finished",
    mesocycleId: w.b1.id,
    blockName: "A First Block",
    dateIso: addDays(w.b1Start, 21),
  });
  expect(s.achievements.find((x) => x.kind === "first_workout")).toMatchObject({
    dateIso: w.b1Start,
  });
  expect(s.achievements.find((x) => x.kind === "workouts")).toEqual({
    kind: "workouts",
    count: 10,
    dateIso: today(),
  });
  // The machine goal names its gym (owner-only, RD-B-46).
  expect(
    s.achievements
      .filter((x) => x.kind === "goal_reached")
      .map((x) => (x.kind === "goal_reached" ? x.gymName : "")),
  ).toEqual(expect.arrayContaining(["A Gym", null, null]));
});

it("B's summary, by function and by route, holds B's numbers only and none of A's ids", async () => {
  const w = await world(lib);
  const ids = await aIds(w.a);
  const bSummary = await getProfileSummary(w.b);
  expect(bSummary.counts).toEqual({ workouts: 1, friends: 1, goalsReached: 0 });
  const route = await viaRoute(w.b);
  expect(route.status).toBe(200);
  expect(JSON.parse(route.text)).toEqual(JSON.parse(JSON.stringify(bSummary)));
  for (const text of [JSON.stringify(bSummary), route.text]) {
    for (const id of ids) expect(text).not.toContain(id);
    expect(text).not.toContain("A Landmine Press");
    expect(text).not.toContain("A First Block");
  }
  // A's answer is unchanged by every one of B's rows: B trains, reaches a
  // goal and gains a block, and A reads the same.
  const aBefore = JSON.stringify(await getProfileSummary(w.a));
  await createGoal(w.b, {
    exerciseId: lib.bench.id,
    gymId: null,
    targetWeightLbs: "50",
    targetReps: "1",
  });
  await wingIt(w.b, w.bPlan.gym.id, lib.incline.id);
  expect(JSON.stringify(await getProfileSummary(w.a))).toBe(aBefore);
  expect((await getProfileSummary(w.b)).counts).toEqual({
    workouts: 2,
    friends: 1,
    goalsReached: 1,
  });
});

it("each friend counts the friendship; a third friend of one never moves the other's count", async () => {
  const w = await world(lib);
  expect(await countFriends(w.a)).toBe(2);
  expect(await countFriends(w.b)).toBe(1);
  const x = await createTestAccount();
  await named(x, `px_${w.names.a.slice(3)}`);
  await sendFriendRequest(x, w.names.b);
  await acceptFriendRequest(w.b, `px_${w.names.a.slice(3)}`);
  expect(await countFriends(w.b)).toBe(2);
  expect(await countFriends(w.a)).toBe(2);
});

it("B blocking A drops A's friend count by one and changes nothing else of A's", async () => {
  const w = await world(lib);
  const before = await getProfileSummary(w.a);
  await block(w.b, w.names.a);
  const after = await getProfileSummary(w.a);
  expect(after.counts.friends).toBe(before.counts.friends - 1);
  expect({ ...after, counts: { ...after.counts, friends: 0 } }).toEqual({
    ...before,
    counts: { ...before.counts, friends: 0 },
  });
});

it("a suspended friend leaves the count, and countFriends equals the Friends list for every account", async () => {
  const w = await world(lib);
  await p().profile.update({
    where: { userId: w.f2.userId },
    data: { status: "suspended" },
  });
  expect(await countFriends(w.a)).toBe(1);
  for (const acc of [w.a, w.b, w.f2, w.rq, w.rd, w.bl]) {
    expect(await countFriends(acc)).toBe(
      (await listRelationships(acc)).friends.length,
    );
  }
});

/** The same account, whose entitlement and billing-mirror reads throw. */
function withFailingPlanReads(account: Account): Account {
  const failing = new Proxy(
    {},
    {
      get: () => async () => {
        const e = new Error("plan read failed");
        e.name = "PlanReadError";
        throw e;
      },
    },
  );
  const db = new Proxy(account.db, {
    get(target, prop) {
      if (prop === "entitlement" || prop === "billingAccount") return failing;
      const v = Reflect.get(target, prop, target);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
  return { ...account, db } as Account;
}

it("Highlights are the caller's own lifts, with no Pro value, identical on Free, Pro and an unknown plan", async () => {
  const w = await world(lib);
  const own = await getProfileSummary(w.a);
  expect(own.highlights.length).toBeGreaterThan(0);
  expect(own.highlights.length).toBeLessThanOrEqual(4);
  expect(own.highlights.map((h) => h.exerciseId)).toContain(w.custom.id);
  const bSummary = await getProfileSummary(w.b);
  expect(bSummary.highlights.map((h) => h.exerciseId)).not.toContain(
    w.custom.id,
  );

  // A is Pro (comp) in the suite; the same read on Free, and with the plan
  // read failing, is byte-identical.
  const pro = JSON.stringify(own);
  await p().entitlement.deleteMany({ where: { userId: w.a.userId } });
  const free = JSON.stringify(await getProfileSummary(w.a));
  const unknown = JSON.stringify(
    await getProfileSummary(withFailingPlanReads(w.a)),
  );
  await grantTestPro(w.a.userId);
  expect(free).toBe(pro);
  expect(unknown).toBe(pro);
  expect(pro).not.toMatch(/"calls"|"locked"|"call"/);
  const itemKeys = [
    "bestSet",
    "exerciseId",
    "historyHref",
    "isArchived",
    "kind",
    "lastIso",
    "machine",
    "name",
    "newBest",
  ];
  for (const h of own.highlights)
    expect(Object.keys(h).sort()).toEqual(itemKeys);
});

it("an active block in its final week is finished only once its final day has passed", async () => {
  const a = await createTestAccount();
  const userId = a.userId;
  const gym = await createGym(a, { name: "Gym" });
  const t = todayWeekday();
  // A 3-week block whose third (final) week starts today.
  const start = addDays(today(), -14);
  const meso = await createActiveTestMesocycle({
    userId,
    name: "Short Block",
    startDate: dateOf(start),
    lengthWeeks: 3,
    deloadEveryWeeks: 3,
  });
  const session = await createTestSession(meso.id, {
    userId,
    name: "Full",
    dayOfWeek: t,
  });
  await createTestSessionExercise(session.id, lib.bench.id, {
    userId,
    plannedSets: 2,
  });
  await plannedWorkout(a, session.id, today(), gym.id);
  const blockFinished = (s: ProfileSummaryDto) =>
    s.achievements.filter((x) => x.kind === "block_finished");
  const tables = await snapshotAccount(userId);
  expect(blockFinished(await getProfileSummary(a))).toEqual([]);
  try {
    // Seven days later the final day (today + 6) is behind A.
    pinDateTo(new Date(`${addDays(today(), 7)}T12:00:00Z`));
    expect(blockFinished(await getProfileSummary(a))).toEqual([
      {
        kind: "block_finished",
        mesocycleId: meso.id,
        blockName: "Short Block",
        dateIso: addDays(start, 14),
      },
    ]);
  } finally {
    jest.useRealTimers();
  }
  // Computed on read: no table changed.
  expect(await snapshotAccount(userId)).toEqual(tables);
});
