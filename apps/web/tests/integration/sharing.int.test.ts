/**
 * Pitch 27: Friends & Workout Sharing on a real database through the real
 * modules. Covers migration 9u's constraints, share create / refresh / one
 * live per source / revoke / expiry / cap, the structure snapshot's privacy,
 * Add to my plan (blocks, days, custom exercises, conflicts, no replace),
 * Record my workout (no LoggedSet, empty prepared rows, dates, gyms, draft
 * reuse, conflicts, retries), logging and finishing the prepared workout
 * into History and the History Calendar, version checks, revoke races, and
 * account deletion on both sides.
 */
import { randomUUID } from "node:crypto";
import { addDays, isoWeekday, todayIso } from "@overload/shared/plan/calendar";
import { SHARE_MAX_LIVE_PER_ACCOUNT } from "@overload/shared/sharing/limits";
import type { Account } from "@/lib/data/account";
import { deleteAccount } from "@/lib/accounts/deletion";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout } from "@/lib/logging/sessions";
import { getWorkout } from "@/lib/logging/queries";
import { getHistoryMonth } from "@/lib/logging/history-month";
import { getHistoryWeek } from "@/lib/logging/history-week";
import { startWingItWorkout, addWingItExercise } from "@/lib/logging/wing-it";
import { renameSession, updateSessionExercise } from "@/lib/plan/sessions";
import { listShares, revokeShare, shareWorkout } from "@/lib/sharing/shares";
import { getSharePreview } from "@/lib/sharing/preview";
import { addSharedToPlan, recordSharedWorkout } from "@/lib/sharing/imports";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import {
  createActiveTestMesocycle,
  createTestExercise,
  createTestMesocycle,
  createTestSession,
  createTestSessionExercise,
} from "./support/plan-factories";

const db = () => getTestPrisma();
const TODAY = todayIso("UTC");

type Fixture = Awaited<ReturnType<typeof senderWithWorkouts>>;

async function gym(account: Account, name = "Downtown Gym") {
  return db().gym.create({ data: { userId: account.userId, name } });
}

/** Sender: an active block with Push Day 1 (bench, custom fly) and a finished Wing-It workout. */
async function senderWithWorkouts() {
  const a = await createTestAccount();
  const bench = await createTestExercise({
    isCustom: false,
    sourceId: randomUUID(),
    name: "Barbell Bench Press",
    equipmentType: "barbell",
    primaryMuscle: "chest",
  });
  const press = await createTestExercise({
    isCustom: false,
    sourceId: randomUUID(),
    name: "Chest Press Machine",
    equipmentType: "machine",
    primaryMuscle: "chest",
  });
  const fly = await createTestExercise({
    userId: a.userId,
    name: "Cable Fly (low to high)",
    equipmentType: "cable",
    primaryMuscle: "chest",
  });
  const meso = await createActiveTestMesocycle({
    userId: a.userId,
    name: "Hypertrophy Block 3",
    startDate: new Date(`${addDays(TODAY, -14)}T00:00:00Z`),
    lengthWeeks: 5,
    deloadEveryWeeks: 5,
  });
  const push = await createTestSession(meso.id, {
    userId: a.userId,
    name: "Push Day 1",
    dayOfWeek: isoWeekday(TODAY),
  });
  await createTestSessionExercise(push.id, bench.id, {
    userId: a.userId,
    plannedSets: 3,
    targetRepMin: 6,
    targetRepMax: 8,
    position: 0,
  });
  await createTestSessionExercise(push.id, fly.id, {
    userId: a.userId,
    plannedSets: 2,
    targetRepMin: 12,
    targetRepMax: 15,
    position: 1,
  });
  const g = await gym(a, "Sender Gym");
  const { loggedSessionId: wingIt } = await startWingItWorkout(a, {
    gymId: g.id,
  });
  const b1 = await addWingItExercise(a, {
    loggedSessionId: wingIt,
    exerciseId: bench.id,
  });
  const p1 = await addWingItExercise(a, {
    loggedSessionId: wingIt,
    exerciseId: press.id,
  });
  const f1 = await addWingItExercise(a, {
    loggedSessionId: wingIt,
    exerciseId: fly.id,
  });
  for (const [n, w] of [
    [1, 185],
    [2, 185],
    [3, 180],
  ] as const) {
    await logSet(a, {
      loggedExerciseId: b1.loggedExerciseId,
      setNumber: n,
      weightLbs: w,
      reps: 8,
      rir: 2,
    });
  }
  for (const n of [1, 2]) {
    await logSet(a, {
      loggedExerciseId: p1.loggedExerciseId,
      setNumber: n,
      weightLbs: 140,
      reps: 10,
    });
  }
  // The fly is added but never logged: it is not part of the structure.
  void f1;
  await completeWorkout(a, { loggedSessionId: wingIt });
  return { a, bench, press, fly, meso, push, gym: g, wingIt };
}

async function senderRows(a: Account) {
  const [sessions, slots, logged, sets, exercises, gyms, baselines] =
    await Promise.all([
      db().session.findMany({
        where: { userId: a.userId },
        orderBy: { id: "asc" },
      }),
      db().sessionExercise.findMany({
        where: { userId: a.userId },
        orderBy: { id: "asc" },
      }),
      db().loggedSession.findMany({
        where: { userId: a.userId },
        orderBy: { id: "asc" },
      }),
      db().loggedSet.findMany({
        where: { userId: a.userId },
        orderBy: { id: "asc" },
      }),
      db().exercise.findMany({
        where: { userId: a.userId },
        orderBy: { id: "asc" },
      }),
      db().gym.findMany({
        where: { userId: a.userId },
        orderBy: { id: "asc" },
      }),
      db().gymExerciseBaseline.findMany({
        where: { userId: a.userId },
        orderBy: { id: "asc" },
      }),
    ]);
  return JSON.stringify({
    sessions,
    slots,
    logged,
    sets,
    exercises,
    gyms,
    baselines,
  });
}

function walkKeys(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((v) => walkKeys(v, out));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      out.push(k);
      walkKeys(v, out);
    }
  }
  return out;
}

async function livePreview(account: Account, code: string) {
  const p = await getSharePreview(account, code);
  if (!p || p.status !== "live") throw new Error("expected a live preview");
  return p;
}

describe("migration 9u", () => {
  it("enables row-level security on workout_shares", async () => {
    const rows = await db().$queryRaw<{ relrowsecurity: boolean }[]>`
      SELECT relrowsecurity FROM pg_class WHERE relname = 'workout_shares'`;
    expect(rows[0]?.relrowsecurity).toBe(true);
  });

  it("refuses a malformed code, a kind/source mismatch, and a cross-account source", async () => {
    const f = await senderWithWorkouts();
    const b = await createTestAccount();
    const base = {
      userId: f.a.userId,
      title: "x",
      snapshot: {},
      expiresAt: new Date(Date.now() + 86_400_000),
    };
    await expect(
      db().workoutShare.create({
        data: { ...base, kind: "template", code: "lowercase-is-invalid" },
      }),
    ).rejects.toThrow();
    await expect(
      db().workoutShare.create({
        data: {
          ...base,
          kind: "template",
          code: "AAAAAAAAAAAAAAAAAAAA",
          sourceLoggedSessionId: f.wingIt,
        },
      }),
    ).rejects.toThrow();
    await expect(
      db().workoutShare.create({
        data: {
          ...base,
          userId: b.userId,
          kind: "template",
          code: "BBBBBBBBBBBBBBBBBBBB",
          sourceSessionId: f.push.id,
        },
      }),
    ).rejects.toThrow(/cross-account/);
  });

  it("allows prepared_sets only on open-ended exercises", async () => {
    const f = await senderWithWorkouts();
    const planned = await db().loggedExercise.findFirst({
      where: { userId: f.a.userId, plannedSets: { not: null } },
    });
    const anyOpen = await db().loggedExercise.findFirst({
      where: { userId: f.a.userId, plannedSets: null },
    });
    expect(anyOpen).not.toBeNull();
    await expect(
      db().loggedExercise.update({
        where: { id: anyOpen!.id },
        data: { preparedSets: 21 },
      }),
    ).rejects.toThrow();
    if (planned) {
      await expect(
        db().loggedExercise.update({
          where: { id: planned.id },
          data: { preparedSets: 3 },
        }),
      ).rejects.toThrow();
    }
  });
});

describe("sharing a workout (sender)", () => {
  let f: Fixture;
  beforeEach(async () => {
    f = await senderWithWorkouts();
  });

  it("shares a template: code, link, snapshot of exercises, sets, and rep ranges", async () => {
    const share = await shareWorkout(f.a, {
      kind: "template",
      sessionId: f.push.id,
    });
    expect(share.code).toMatch(/^[0-9A-HJKMNP-TV-Z]{20}$/);
    expect(share.url.endsWith(`/share/${share.code}`)).toBe(true);
    expect(share).toMatchObject({
      kind: "template",
      title: "Push Day 1",
      exerciseCount: 2,
    });
    const row = await db().workoutShare.findUniqueOrThrow({
      where: { id: share.id },
    });
    expect(row.snapshot).toEqual({
      v: 1,
      kind: "template",
      title: "Push Day 1",
      exercises: [
        {
          ref: { library: f.bench.id },
          name: "Barbell Bench Press",
          primaryMuscle: "chest",
          equipmentType: "barbell",
          sets: 3,
          repMin: 6,
          repMax: 8,
        },
        {
          ref: {
            custom: {
              name: "Cable Fly (low to high)",
              primaryMuscle: "chest",
              equipmentType: "cable",
            },
          },
          name: "Cable Fly (low to high)",
          primaryMuscle: "chest",
          equipmentType: "cable",
          sets: 2,
          repMin: 12,
          repMax: 15,
        },
      ],
    });
  });

  it("shares a finished workout's structure with set counts only — no performance, date, gym, or ids of the sender's rows", async () => {
    const share = await shareWorkout(f.a, {
      kind: "structure",
      loggedSessionId: f.wingIt,
    });
    const row = await db().workoutShare.findUniqueOrThrow({
      where: { id: share.id },
    });
    expect(row.snapshot).toEqual({
      v: 1,
      kind: "structure",
      title: "Wing-It workout",
      exercises: [
        {
          ref: { library: f.bench.id },
          name: "Barbell Bench Press",
          primaryMuscle: "chest",
          equipmentType: "barbell",
          sets: 3,
        },
        {
          ref: { library: f.press.id },
          name: "Chest Press Machine",
          primaryMuscle: "chest",
          equipmentType: "machine",
          sets: 2,
        },
      ],
    });
    const keys = new Set(walkKeys(row.snapshot));
    for (const banned of [
      "weightLbs",
      "reps",
      "rir",
      "gymId",
      "performedOn",
      "scheduledFor",
      "userId",
      "id",
      "loggedSetId",
    ]) {
      expect([banned, keys.has(banned)]).toEqual([banned, false]);
    }
    const text = JSON.stringify(row.snapshot);
    for (const leaked of [
      f.gym.id,
      f.wingIt,
      f.a.userId,
      f.fly.id,
      "185",
      "Sender Gym",
    ]) {
      expect([leaked, text.includes(leaked)]).toEqual([leaked, false]);
    }
  });

  it("refuses an unfinished workout and one with no saved set", async () => {
    const g = await gym(f.a, "Second");
    const open = await startWingItWorkout(f.a, { gymId: g.id });
    await expect(
      shareWorkout(f.a, {
        kind: "structure",
        loggedSessionId: open.loggedSessionId,
      }),
    ).rejects.toMatchObject({ code: "invalid_state_transition" });
    const empty = await createTestSession(f.meso.id, {
      userId: f.a.userId,
      name: "Empty",
      dayOfWeek: null,
    });
    await expect(
      shareWorkout(f.a, { kind: "template", sessionId: empty.id }),
    ).rejects.toMatchObject({ code: "validation_error" });
  });

  it("keeps one live share per source: repeating returns the same code, refreshed", async () => {
    const first = await shareWorkout(f.a, {
      kind: "template",
      sessionId: f.push.id,
    });
    await renameSession(f.a, { sessionId: f.push.id, name: "Push Day A" });
    const again = await shareWorkout(f.a, {
      kind: "template",
      sessionId: f.push.id,
    });
    expect(again.id).toBe(first.id);
    expect(again.code).toBe(first.code);
    expect(again.title).toBe("Push Day A");
    expect(new Date(again.expiresAt) >= new Date(first.expiresAt)).toBe(true);
    const concurrent = await Promise.all([
      shareWorkout(f.a, { kind: "structure", loggedSessionId: f.wingIt }),
      shareWorkout(f.a, { kind: "structure", loggedSessionId: f.wingIt }),
    ]);
    expect(concurrent[0].code).toBe(concurrent[1].code);
    expect(
      await db().workoutShare.count({ where: { userId: f.a.userId } }),
    ).toBe(2);
  });

  it("revokes idempotently; sharing again issues a new code; lists live only", async () => {
    const first = await shareWorkout(f.a, {
      kind: "template",
      sessionId: f.push.id,
    });
    expect(await revokeShare(f.a, first.id)).toEqual({
      id: first.id,
      revoked: true,
    });
    expect(await revokeShare(f.a, first.id)).toEqual({
      id: first.id,
      revoked: true,
    });
    expect(await listShares(f.a)).toEqual([]);
    const second = await shareWorkout(f.a, {
      kind: "template",
      sessionId: f.push.id,
    });
    expect(second.code).not.toBe(first.code);
    expect((await listShares(f.a)).map((s) => s.id)).toEqual([second.id]);
  });

  it("retires an expired share and issues a new code", async () => {
    const first = await shareWorkout(f.a, {
      kind: "template",
      sessionId: f.push.id,
    });
    await db().workoutShare.update({
      where: { id: first.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(await listShares(f.a)).toEqual([]);
    const second = await shareWorkout(f.a, {
      kind: "template",
      sessionId: f.push.id,
    });
    expect(second.code).not.toBe(first.code);
    const old = await db().workoutShare.findUniqueOrThrow({
      where: { id: first.id },
    });
    expect(old.revokedAt).not.toBeNull();
  });

  it(`caps live shares at ${SHARE_MAX_LIVE_PER_ACCOUNT}`, async () => {
    const rows = Array.from({ length: SHARE_MAX_LIVE_PER_ACCOUNT }, (_, i) => ({
      userId: f.a.userId,
      kind: "template" as const,
      code: `CAP${String(i).padStart(17, "0")}`,
      title: "x",
      snapshot: {},
      expiresAt: new Date(Date.now() + 86_400_000),
    }));
    await db().workoutShare.createMany({ data: rows });
    await expect(
      shareWorkout(f.a, { kind: "template", sessionId: f.push.id }),
    ).rejects.toMatchObject({ code: "validation_error" });
  });

  it("keeps the share working from its snapshot when the source session is removed", async () => {
    const b = await createTestAccount();
    const draft = await createTestMesocycle({
      userId: f.a.userId,
      name: "Draft",
    });
    const s = await createTestSession(draft.id, {
      userId: f.a.userId,
      name: "Leg Day",
      dayOfWeek: 2,
    });
    await createTestSessionExercise(s.id, f.bench.id, {
      userId: f.a.userId,
      plannedSets: 2,
      targetRepMin: 5,
      targetRepMax: 5,
    });
    const share = await shareWorkout(f.a, {
      kind: "template",
      sessionId: s.id,
    });
    await db().session.delete({ where: { id: s.id } });
    const row = await db().workoutShare.findUniqueOrThrow({
      where: { id: share.id },
    });
    expect(row.sourceSessionId).toBeNull();
    expect((await livePreview(b, share.code)).title).toBe("Leg Day");
  });
});

describe("preview (recipient)", () => {
  it("shows the snapshot and the recipient's own options, and writes nothing", async () => {
    const f = await senderWithWorkouts();
    const b = await createTestAccount("America/Chicago");
    const bMeso = await createTestMesocycle({
      userId: b.userId,
      name: "My Block",
    });
    await createTestSession(bMeso.id, {
      userId: b.userId,
      name: "Upper",
      dayOfWeek: 1,
    });
    await gym(b, "Home Garage");
    const share = await shareWorkout(f.a, {
      kind: "template",
      sessionId: f.push.id,
    });
    const before = await senderRows(f.a);
    const counts = async () => [
      await db().session.count({ where: { userId: b.userId } }),
      await db().exercise.count({ where: { userId: b.userId } }),
      await db().loggedSession.count({ where: { userId: b.userId } }),
    ];
    const bBefore = await counts();
    const p = await livePreview(b, share.code.toLowerCase());
    expect(p).toMatchObject({
      kind: "template",
      title: "Push Day 1",
      isOwn: false,
    });
    expect(
      p.exercises.map((e) => [
        e.name,
        e.sets,
        e.repRange,
        e.custom,
        e.available,
      ]),
    ).toEqual([
      ["Barbell Bench Press", 3, { min: 6, max: 8 }, false, true],
      ["Cable Fly (low to high)", 2, { min: 12, max: 15 }, true, true],
    ]);
    expect(p.options.blocks).toEqual([
      expect.objectContaining({
        id: bMeso.id,
        name: "My Block",
        days: expect.arrayContaining([
          { dayOfWeek: 1, occupiedBy: "Upper" },
          { dayOfWeek: 2, occupiedBy: null },
        ]),
      }),
    ]);
    // Nothing of the sender's: no ids, no names of their blocks or gyms.
    const text = JSON.stringify(p);
    for (const leaked of [
      f.a.userId,
      f.push.id,
      f.meso.id,
      f.fly.id,
      "Hypertrophy Block 3",
      "Sender Gym",
      share.id,
    ]) {
      expect([leaked, text.includes(leaked)]).toEqual([leaked, false]);
    }
    expect(await counts()).toEqual(bBefore);
    expect(await senderRows(f.a)).toBe(before);
  });

  it("says invalid for an unknown or malformed code and unavailable for revoked or expired", async () => {
    const f = await senderWithWorkouts();
    const b = await createTestAccount();
    expect(await getSharePreview(b, "ZZZZZZZZZZZZZZZZZZZZ")).toBeNull();
    expect(await getSharePreview(b, "nope")).toBeNull();
    const share = await shareWorkout(f.a, {
      kind: "template",
      sessionId: f.push.id,
    });
    await revokeShare(f.a, share.id);
    expect(await getSharePreview(b, share.code)).toEqual({
      status: "unavailable",
    });
    const s2 = await shareWorkout(f.a, {
      kind: "structure",
      loggedSessionId: f.wingIt,
    });
    await db().workoutShare.update({
      where: { id: s2.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    expect(await getSharePreview(b, s2.code)).toEqual({
      status: "unavailable",
    });
  });

  it("marks the sender's own share and a library exercise no longer available", async () => {
    const f = await senderWithWorkouts();
    const share = await shareWorkout(f.a, {
      kind: "structure",
      loggedSessionId: f.wingIt,
    });
    expect((await livePreview(f.a, share.code)).isOwn).toBe(true);
    await db().exercise.update({
      where: { id: f.press.id },
      data: { deletedAt: new Date() },
    });
    const b = await createTestAccount();
    const p = await livePreview(b, share.code);
    expect(p.exercises.map((e) => e.available)).toEqual([true, false]);
  });
});

describe("Add to my plan", () => {
  let f: Fixture;
  let b: Account;
  let code: string;
  let version: string;
  beforeEach(async () => {
    f = await senderWithWorkouts();
    b = await createTestAccount();
    const share = await shareWorkout(f.a, {
      kind: "template",
      sessionId: f.push.id,
    });
    code = share.code;
    version = (await livePreview(b, code)).version;
  });

  it("adds an independent copy to the recipient's active block, off the schedule, with custom exercises of their own", async () => {
    const bMeso = await createActiveTestMesocycle({
      userId: b.userId,
      name: "B Block",
      startDate: new Date(`${addDays(TODAY, -7)}T00:00:00Z`),
      lengthWeeks: 5,
      deloadEveryWeeks: 5,
    });
    const before = await senderRows(f.a);
    const out = await addSharedToPlan(b, {
      code,
      version,
      mesocycleId: bMeso.id,
      dayOfWeek: null,
    });
    expect(out).toMatchObject({
      mesocycleId: bMeso.id,
      createdMesocycle: false,
    });
    const session = await db().session.findUniqueOrThrow({
      where: { id: out.sessionId },
      include: {
        sessionExercises: {
          orderBy: { position: "asc" },
          include: { exercise: true },
        },
      },
    });
    expect(session).toMatchObject({
      userId: b.userId,
      name: "Push Day 1",
      dayOfWeek: null,
    });
    expect(
      session.sessionExercises.map((se) => [
        se.exercise.name,
        se.plannedSets,
        se.targetRepMin,
        se.targetRepMax,
        se.userId,
      ]),
    ).toEqual([
      ["Barbell Bench Press", 3, 6, 8, b.userId],
      ["Cable Fly (low to high)", 2, 12, 15, b.userId],
    ]);
    expect(session.sessionExercises[0].exerciseId).toBe(f.bench.id); // the shared library row
    const fly = session.sessionExercises[1].exercise;
    expect(fly.id).not.toBe(f.fly.id);
    expect(fly).toMatchObject({ userId: b.userId, isCustom: true });
    // Independent: editing the copy leaves the sender untouched.
    await updateSessionExercise(b, {
      sessionExerciseId: session.sessionExercises[0].id,
      plannedSets: "5",
      targetRepMin: "3",
      targetRepMax: "5",
    });
    expect(await senderRows(f.a)).toBe(before);
    // No logged history, goals, or baselines were written for the recipient.
    expect(
      await db().loggedSession.count({ where: { userId: b.userId } }),
    ).toBe(0);
  });

  it("reuses the recipient's own matching custom exercise instead of creating another", async () => {
    const mine = await createTestExercise({
      userId: b.userId,
      name: "cable fly (LOW TO HIGH)",
      equipmentType: "cable",
      primaryMuscle: "chest",
    });
    const draft = await createTestMesocycle({
      userId: b.userId,
      name: "Draft",
    });
    const out = await addSharedToPlan(b, {
      code,
      version,
      mesocycleId: draft.id,
      dayOfWeek: 3,
    });
    const slots = await db().sessionExercise.findMany({
      where: { sessionId: out.sessionId },
      orderBy: { position: "asc" },
    });
    expect(slots[1].exerciseId).toBe(mine.id);
    expect(await db().exercise.count({ where: { userId: b.userId } })).toBe(1);
    expect(
      (await db().session.findUniqueOrThrow({ where: { id: out.sessionId } }))
        .dayOfWeek,
    ).toBe(3);
  });

  it("imports a session with two same-named custom exercises as two distinct exercises (review #6)", async () => {
    const twin = await createTestExercise({
      userId: f.a.userId,
      name: "Cable Fly (low to high)",
      equipmentType: "cable",
      primaryMuscle: "chest",
    });
    await createTestSessionExercise(f.push.id, twin.id, {
      userId: f.a.userId,
      plannedSets: 1,
      targetRepMin: 15,
      targetRepMax: 20,
      position: 2,
    });
    const again = await shareWorkout(f.a, {
      kind: "template",
      sessionId: f.push.id,
    });
    const v = (await livePreview(b, again.code)).version;
    const out = await addSharedToPlan(b, {
      code: again.code,
      version: v,
      mesocycleId: null,
      dayOfWeek: null,
    });
    const slots = await db().sessionExercise.findMany({
      where: { sessionId: out.sessionId },
      orderBy: { position: "asc" },
    });
    expect(slots).toHaveLength(3);
    expect(new Set(slots.map((x) => x.exerciseId)).size).toBe(3);
    expect(await db().exercise.count({ where: { userId: b.userId } })).toBe(2);
  });

  it("creates a new draft block when the recipient has no plan", async () => {
    const out = await addSharedToPlan(b, {
      code,
      version,
      mesocycleId: null,
      dayOfWeek: null,
    });
    expect(out.createdMesocycle).toBe(true);
    const meso = await db().mesocycle.findUniqueOrThrow({
      where: { id: out.mesocycleId },
    });
    expect(meso).toMatchObject({
      userId: b.userId,
      status: "draft",
      name: "Push Day 1 block",
      startDate: null,
    });
  });

  it("never replaces a session on an occupied day, and changes nothing when refused", async () => {
    const draft = await createTestMesocycle({
      userId: b.userId,
      name: "Draft",
    });
    const mon = await createTestSession(draft.id, {
      userId: b.userId,
      name: "Upper",
      dayOfWeek: 1,
    });
    await expect(
      addSharedToPlan(b, {
        code,
        version,
        mesocycleId: draft.id,
        dayOfWeek: 1,
      }),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(
      await db().session.findMany({ where: { mesocycleId: draft.id } }),
    ).toEqual([
      expect.objectContaining({ id: mon.id, dayOfWeek: 1, name: "Upper" }),
    ]);
    expect(await db().exercise.count({ where: { userId: b.userId } })).toBe(0);
  });

  it("refuses an archived block, another account's block, a revoked share, and a changed share", async () => {
    const archived = await createTestMesocycle({
      userId: b.userId,
      name: "Old",
      status: "archived",
    });
    await expect(
      addSharedToPlan(b, {
        code,
        version,
        mesocycleId: archived.id,
        dayOfWeek: null,
      }),
    ).rejects.toMatchObject({ code: "invalid_state_transition" });
    await expect(
      addSharedToPlan(b, {
        code,
        version,
        mesocycleId: f.meso.id,
        dayOfWeek: null,
      }),
    ).rejects.toMatchObject({ code: "not_found" });
    // Changed since the preview: the sender shared again after an edit.
    await renameSession(f.a, { sessionId: f.push.id, name: "Push Day 2" });
    await shareWorkout(f.a, { kind: "template", sessionId: f.push.id });
    await expect(
      addSharedToPlan(b, { code, version, mesocycleId: null, dayOfWeek: null }),
    ).rejects.toMatchObject({ code: "conflict" });
    const share = (await listShares(f.a))[0];
    await revokeShare(f.a, share.id);
    const fresh = (await getSharePreview(b, code)) as { status: string };
    expect(fresh.status).toBe("unavailable");
    await expect(
      addSharedToPlan(b, { code, version, mesocycleId: null, dayOfWeek: null }),
    ).rejects.toMatchObject({ code: "not_found" });
    expect(await db().session.count({ where: { userId: b.userId } })).toBe(0);
  });

  it("refuses a structure share and a library exercise that is no longer available", async () => {
    const structure = await shareWorkout(f.a, {
      kind: "structure",
      loggedSessionId: f.wingIt,
    });
    const v = (await livePreview(b, structure.code)).version;
    await expect(
      addSharedToPlan(b, {
        code: structure.code,
        version: v,
        mesocycleId: null,
        dayOfWeek: null,
      }),
    ).rejects.toMatchObject({ code: "validation_error" });
    await db().exercise.update({
      where: { id: f.bench.id },
      data: { deletedAt: new Date() },
    });
    await expect(
      addSharedToPlan(b, { code, version, mesocycleId: null, dayOfWeek: null }),
    ).rejects.toMatchObject({ code: "validation_error" });
    expect(await db().mesocycle.count({ where: { userId: b.userId } })).toBe(0);
  });

  it("keeps the recipient's copy when the sender revokes, and when the sender's account is deleted", async () => {
    const out = await addSharedToPlan(b, {
      code,
      version,
      mesocycleId: null,
      dayOfWeek: null,
    });
    const share = (await listShares(f.a))[0];
    await revokeShare(f.a, share.id);
    expect(
      await db().session.findUnique({ where: { id: out.sessionId } }),
    ).not.toBeNull();
    await deleteAccount(f.a, { deleteAuthUser: async () => "deleted" });
    expect(await db().profile.count({ where: { userId: f.a.userId } })).toBe(0);
    expect(
      await db().workoutShare.count({ where: { userId: f.a.userId } }),
    ).toBe(0);
    // B's copy is intact: the session, its slots, and B's own custom fly.
    expect(
      await db().sessionExercise.count({ where: { sessionId: out.sessionId } }),
    ).toBe(2);
    expect(await getSharePreview(b, code)).toBeNull();
  });
});

describe("Record my workout", () => {
  let f: Fixture;
  let b: Account;
  let code: string;
  let version: string;
  let bGym: { id: string };
  beforeEach(async () => {
    f = await senderWithWorkouts();
    b = await createTestAccount();
    bGym = await gym(b, "Home Garage");
    const share = await shareWorkout(f.a, {
      kind: "structure",
      loggedSessionId: f.wingIt,
    });
    code = share.code;
    version = (await livePreview(b, code)).version;
  });

  it("prepares an in-progress workout with empty rows and NO logged set", async () => {
    const before = await senderRows(f.a);
    const { loggedSessionId } = await recordSharedWorkout(b, {
      code,
      version,
      date: TODAY,
      gymId: bGym.id,
    });
    expect(await db().loggedSet.count({ where: { userId: b.userId } })).toBe(0);
    const ls = await db().loggedSession.findUniqueOrThrow({
      where: { id: loggedSessionId },
    });
    expect(ls).toMatchObject({
      userId: b.userId,
      kind: "wing_it",
      status: "in_progress",
      gymId: bGym.id,
      completedAt: null,
    });
    const w = await getWorkout(b, loggedSessionId);
    expect(w).not.toBeNull();
    expect(w!.complete).toBe(false);
    expect(
      w!.exercises.map((e) => [
        e.performedExerciseName,
        e.preparedSets,
        e.sets.length,
        e.openEnded,
      ]),
    ).toEqual([
      ["Barbell Bench Press", 3, 3, true],
      ["Chest Press Machine", 2, 2, true],
    ]);
    for (const e of w!.exercises) {
      for (const s of e.sets) {
        expect(s).toMatchObject({
          saved: false,
          loggedSetId: null,
          weightLbs: null,
          reps: null,
          rir: null,
        });
      }
    }
    expect(await senderRows(f.a)).toBe(before);
  });

  it("is safe to repeat: the same choices answer with the same workout, unchanged", async () => {
    const one = await recordSharedWorkout(b, {
      code,
      version,
      date: TODAY,
      gymId: bGym.id,
    });
    const [two, three] = await Promise.all([
      recordSharedWorkout(b, { code, version, date: TODAY, gymId: bGym.id }),
      recordSharedWorkout(b, { code, version, date: TODAY, gymId: bGym.id }),
    ]);
    expect(two.loggedSessionId).toBe(one.loggedSessionId);
    expect(three.loggedSessionId).toBe(one.loggedSessionId);
    expect(
      await db().loggedSession.count({ where: { userId: b.userId } }),
    ).toBe(1);
    expect(
      await db().loggedExercise.count({ where: { userId: b.userId } }),
    ).toBe(2);
  });

  it("logs the recipient's own numbers, finishes, and appears in History and the History Calendar on the chosen past date", async () => {
    const date = addDays(TODAY, -3);
    const { loggedSessionId } = await recordSharedWorkout(b, {
      code,
      version,
      date,
      gymId: bGym.id,
    });
    const w = (await getWorkout(b, loggedSessionId))!;
    expect(w.isHistoricalDate).toBe(true);
    expect(w.scheduledFor).toBe(date);
    const bench = w.exercises[0];
    await logSet(b, {
      loggedExerciseId: bench.loggedExerciseId,
      setNumber: 1,
      weightLbs: 95,
      reps: 12,
    });
    // Rows 2 and 3 stay empty and unsaved; row 1 is the recipient's own value.
    const after = (await getWorkout(b, loggedSessionId))!;
    expect(
      after.exercises[0].sets.map((s) => [s.setNumber, s.saved, s.weightLbs]),
    ).toEqual([
      [1, true, 95],
      [2, false, null],
      [3, false, null],
    ]);
    await completeWorkout(b, { loggedSessionId });
    const done = await db().loggedSession.findUniqueOrThrow({
      where: { id: loggedSessionId },
    });
    expect(done.status).toBe("complete");
    // Untouched exercise recorded as not done; no invented sets.
    expect(await db().loggedSet.count({ where: { userId: b.userId } })).toBe(1);
    const press = await db().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId, exerciseId: f.press.id },
    });
    expect(press.skippedAt).not.toBeNull();
    const month = await getHistoryMonth(b, date.slice(0, 7));
    const day = month.days.find((d) => d.dateIso === date)!;
    expect(day.entries).toEqual([
      expect.objectContaining({
        type: "workout",
        loggedSessionId,
        kind: "wing_it",
        state: "complete",
      }),
    ]);
    const week = await getHistoryWeek(b, date);
    expect(JSON.stringify(week)).toContain(loggedSessionId);
    // The sender's original is unchanged by any of it.
    const aSets = await db().loggedSet.findMany({
      where: { userId: f.a.userId },
      select: { weightLbs: true },
    });
    expect(aSets.map((s) => Number(s.weightLbs)).sort()).toEqual([
      140, 140, 180, 185, 185,
    ]);
  });

  it("never marks the recipient's scheduled workout complete", async () => {
    const meso = await createActiveTestMesocycle({
      userId: b.userId,
      name: "B Block",
      startDate: new Date(`${addDays(TODAY, -7)}T00:00:00Z`),
      lengthWeeks: 5,
      deloadEveryWeeks: 5,
    });
    const today = await createTestSession(meso.id, {
      userId: b.userId,
      name: "Today Session",
      dayOfWeek: isoWeekday(TODAY),
    });
    const own = await createTestExercise({ userId: b.userId, name: "Squat" });
    await createTestSessionExercise(today.id, own.id, {
      userId: b.userId,
      plannedSets: 1,
      targetRepMin: 5,
      targetRepMax: 5,
    });
    const { loggedSessionId } = await recordSharedWorkout(b, {
      code,
      version,
      date: TODAY,
      gymId: bGym.id,
    });
    const w = (await getWorkout(b, loggedSessionId))!;
    await logSet(b, {
      loggedExerciseId: w.exercises[0].loggedExerciseId,
      setNumber: 1,
      weightLbs: 100,
      reps: 5,
    });
    await completeWorkout(b, { loggedSessionId });
    expect(
      await db().loggedSession.count({
        where: { userId: b.userId, sessionId: today.id },
      }),
    ).toBe(0);
    expect(
      await db().missedDayResolution.count({ where: { userId: b.userId } }),
    ).toBe(0);
  });

  it("bounds the date and requires the recipient's own active gym", async () => {
    for (const date of [
      addDays(TODAY, 1),
      addDays(TODAY, -15),
      "2026-02-30",
      "soon",
    ]) {
      await expect(
        recordSharedWorkout(b, { code, version, date, gymId: bGym.id }),
      ).rejects.toMatchObject({ code: "validation_error" });
    }
    await expect(
      recordSharedWorkout(b, { code, version, date: TODAY, gymId: f.gym.id }),
    ).rejects.toMatchObject({ code: "validation_error" });
    const archived = await gym(b, "Old");
    await db().gym.update({
      where: { id: archived.id },
      data: { deletedAt: new Date() },
    });
    await expect(
      recordSharedWorkout(b, {
        code,
        version,
        date: TODAY,
        gymId: archived.id,
      }),
    ).rejects.toMatchObject({ code: "validation_error" });
    expect(
      await db().loggedSession.count({ where: { userId: b.userId } }),
    ).toBe(0);
    expect(
      await recordSharedWorkout(b, {
        code,
        version,
        date: addDays(TODAY, -14),
        gymId: bGym.id,
      }),
    ).toBeDefined();
  });

  it("reuses an open Wing-It draft with no set, and refuses while a workout has saved sets", async () => {
    const draft = await startWingItWorkout(b, { gymId: bGym.id });
    const squat = await createTestExercise({ userId: b.userId, name: "Squat" });
    const sq = await addWingItExercise(b, {
      loggedSessionId: draft.loggedSessionId,
      exerciseId: squat.id,
    });
    const out = await recordSharedWorkout(b, {
      code,
      version,
      date: TODAY,
      gymId: bGym.id,
    });
    expect(out.loggedSessionId).toBe(draft.loggedSessionId);
    const shown = (await getWorkout(b, out.loggedSessionId))!.exercises.map(
      (e) => e.performedExerciseName,
    );
    expect(shown).toEqual(["Barbell Bench Press", "Chest Press Machine"]);
    expect(
      (
        await db().loggedExercise.findUniqueOrThrow({
          where: { id: sq.loggedExerciseId },
        })
      ).skippedAt,
    ).not.toBeNull();
    const w = (await getWorkout(b, out.loggedSessionId))!;
    await logSet(b, {
      loggedExerciseId: w.exercises[0].loggedExerciseId,
      setNumber: 1,
      weightLbs: 100,
      reps: 5,
    });
    await expect(
      recordSharedWorkout(b, { code, version, date: TODAY, gymId: bGym.id }),
    ).rejects.toMatchObject({
      code: "conflict",
      details: { loggedSessionId: out.loggedSessionId },
    });
  });

  it("refuses after a revoke, before or after the preview; a running import finishes first", async () => {
    const share = (await listShares(f.a))[0];
    // Serialized on the share row: the import holds FOR SHARE, the revoke waits.
    const [imported] = await Promise.all([
      recordSharedWorkout(b, { code, version, date: TODAY, gymId: bGym.id }),
      revokeShare(f.a, share.id),
    ]);
    expect(imported.loggedSessionId).toBeDefined();
    const c = await createTestAccount();
    const cGym = await gym(c);
    await expect(
      recordSharedWorkout(c, { code, version, date: TODAY, gymId: cGym.id }),
    ).rejects.toMatchObject({ code: "not_found" });
    expect(
      await db().loggedSession.count({ where: { userId: c.userId } }),
    ).toBe(0);
    // The copy already taken stays.
    expect(
      await db().loggedSession.findUnique({
        where: { id: imported.loggedSessionId },
      }),
    ).not.toBeNull();
  });

  it("a draft is not reused while another workout has saved sets (review #5)", async () => {
    const meso = await createActiveTestMesocycle({
      userId: b.userId,
      name: "B Block",
      startDate: new Date(`${addDays(TODAY, -7)}T00:00:00Z`),
      lengthWeeks: 5,
      deloadEveryWeeks: 5,
    });
    const today = await createTestSession(meso.id, {
      userId: b.userId,
      name: "Pull Day 1",
      dayOfWeek: isoWeekday(TODAY),
    });
    const own = await createTestExercise({ userId: b.userId, name: "Row" });
    await createTestSessionExercise(today.id, own.id, {
      userId: b.userId,
      plannedSets: 3,
      targetRepMin: 8,
      targetRepMax: 10,
    });
    const draft = await startWingItWorkout(b, { gymId: bGym.id });
    const { startOrResumeWorkout } = await import("@/lib/logging/sessions");
    const planned = await startOrResumeWorkout(b, {
      sessionId: today.id,
      scheduledFor: TODAY,
      gymId: bGym.id,
    });
    const le = await db().loggedExercise.findFirstOrThrow({
      where: { loggedSessionId: planned.loggedSessionId },
    });
    await logSet(b, {
      loggedExerciseId: le.id,
      setNumber: 1,
      weightLbs: 100,
      reps: 8,
    });
    await expect(
      recordSharedWorkout(b, { code, version, date: TODAY, gymId: bGym.id }),
    ).rejects.toMatchObject({
      code: "conflict",
      details: {
        loggedSessionId: planned.loggedSessionId,
        sessionName: "Pull Day 1",
      },
    });
    expect(
      await db().loggedExercise.count({
        where: { loggedSessionId: draft.loggedSessionId },
      }),
    ).toBe(0);
  });

  it("merges a repeated exercise into one card with the sets summed", async () => {
    const g2 = await gym(f.a, "Other");
    const ws = await startWingItWorkout(f.a, { gymId: g2.id });
    const le = await addWingItExercise(f.a, {
      loggedSessionId: ws.loggedSessionId,
      exerciseId: f.bench.id,
    });
    await logSet(f.a, {
      loggedExerciseId: le.loggedExerciseId,
      setNumber: 1,
      weightLbs: 135,
      reps: 5,
    });
    await completeWorkout(f.a, { loggedSessionId: ws.loggedSessionId });
    // A second card for the same exercise (e.g. a swap onto it), written directly.
    const second = await db().loggedExercise.create({
      data: {
        userId: f.a.userId,
        loggedSessionId: ws.loggedSessionId,
        exerciseId: f.bench.id,
        plannedExerciseId: f.bench.id,
        gymId: g2.id,
        position: 5,
      },
    });
    await db().loggedSet.create({
      data: {
        userId: f.a.userId,
        loggedExerciseId: second.id,
        setNumber: 1,
        weightLbs: 135,
        reps: 5,
      },
    });
    const share = await shareWorkout(f.a, {
      kind: "structure",
      loggedSessionId: ws.loggedSessionId,
    });
    const p = await livePreview(b, share.code);
    expect(p.exercises.map((e) => [e.name, e.sets])).toEqual([
      ["Barbell Bench Press", 2],
    ]);
  });
});

describe("account deletion", () => {
  it("deleting the recipient removes only the recipient's copy; the sender's share stays", async () => {
    const f = await senderWithWorkouts();
    const b = await createTestAccount();
    const bGym = await gym(b);
    const share = await shareWorkout(f.a, {
      kind: "structure",
      loggedSessionId: f.wingIt,
    });
    const v = (await livePreview(b, share.code)).version;
    await recordSharedWorkout(b, {
      code: share.code,
      version: v,
      date: TODAY,
      gymId: bGym.id,
    });
    const before = await senderRows(f.a);
    await deleteAccount(b, { deleteAuthUser: async () => "deleted" });
    expect(
      await db().loggedSession.count({ where: { userId: b.userId } }),
    ).toBe(0);
    expect(await senderRows(f.a)).toBe(before);
    expect(
      await db().workoutShare.count({ where: { userId: f.a.userId } }),
    ).toBe(1);
  });
});
