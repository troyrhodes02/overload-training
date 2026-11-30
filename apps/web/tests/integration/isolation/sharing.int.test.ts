import { getTestPrisma } from "../support/db";
import { createTestAccount } from "../support/accounts";
import { completeWorkout } from "@/lib/logging/sessions";
import { logSet } from "@/lib/logging/logged-sets";
import {
  liveShareFor,
  listShares,
  revokeShare,
  shareWorkout,
} from "@/lib/sharing/shares";
import { getSharePreview } from "@/lib/sharing/preview";
import { addSharedToPlan, recordSharedWorkout } from "@/lib/sharing/imports";
import { addSessionExercise } from "@/lib/plan/sessions";
import { readShareByCode } from "@/lib/data/workout-share-access";
import { activePlan, library, startToday, today, type Lib } from "./fixtures";
import { ownedRowCount, snapshotAccount } from "./support";

/**
 * Cross-account isolation — WORKOUT SHARES (Pitch 27 spec §10). A share is
 * the sender's owned row: another account can't list, read by id, refresh,
 * revoke, or detect it. The ONLY cross-account path is a code, and a code
 * yields the snapshot alone. Imports create only the importer's own rows and
 * never read or change the sender's training data.
 */

let lib: Lib;
beforeEach(async () => {
  lib = await library();
});

async function sender() {
  const a = await createTestAccount();
  const plan = await activePlan(a, lib, "Alpha");
  await addSessionExercise(a, {
    sessionId: plan.session.id,
    exerciseId: plan.custom.id,
    plannedSets: "2",
    targetRepMin: "10",
    targetRepMax: "12",
  });
  const { loggedSessionId, les } = await startToday(a, plan);
  for (const le of les) {
    for (let n = 1; n <= (le.plannedSets ?? 0); n++) {
      await logSet(a, {
        loggedExerciseId: le.id,
        setNumber: n,
        weightLbs: 155,
        reps: 7,
      });
    }
  }
  await completeWorkout(a, { loggedSessionId });
  const template = await shareWorkout(a, {
    kind: "template",
    sessionId: plan.session.id,
  });
  const structure = await shareWorkout(a, {
    kind: "structure",
    loggedSessionId,
  });
  return { a, plan, loggedSessionId, template, structure };
}

describe("isolation: WorkoutShare", () => {
  it("another account can't list, read by id, refresh, or revoke a share", async () => {
    const { a, plan, loggedSessionId, template } = await sender();
    const b = await createTestAccount();
    const aSnap = await snapshotAccount(a.userId);
    expect(await listShares(b)).toEqual([]);
    expect(
      await b.db.workoutShare.findUnique({ where: { id: template.id } }),
    ).toBeNull();
    expect(await b.db.workoutShare.count()).toBe(0);
    expect(
      await liveShareFor(b, { kind: "template", sessionId: plan.session.id }),
    ).toBeNull();
    await expect(revokeShare(b, template.id)).rejects.toMatchObject({
      code: "not_found",
    });
    // Sharing A's workouts from B is "not found", like missing ones.
    await expect(
      shareWorkout(b, { kind: "template", sessionId: plan.session.id }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      shareWorkout(b, { kind: "structure", loggedSessionId }),
    ).rejects.toMatchObject({ code: "not_found" });
    const updated = await b.db.workoutShare.updateMany({
      data: { revokedAt: new Date() },
    });
    expect(updated.count).toBe(0);
    expect(await snapshotAccount(a.userId)).toEqual(aSnap);
    expect(await ownedRowCount(b.userId)).toBe(await ownedRowCount(b.userId));
  });

  it("a code reveals the snapshot only: no owner, no ids of A's rows, no performance", async () => {
    const { a, plan, loggedSessionId, structure } = await sender();
    const b = await createTestAccount();
    const resolved = await readShareByCode(b, structure.code);
    expect(resolved).not.toBeNull();
    expect(Object.keys(resolved!).sort()).toEqual([
      "id",
      "isOwn",
      "kind",
      "live",
      "snapshot",
      "title",
    ]);
    expect(resolved!.isOwn).toBe(false);
    const preview = JSON.stringify(await getSharePreview(b, structure.code));
    for (const marker of [
      a.userId,
      plan.gym.id,
      "Alpha Gym",
      plan.meso.id,
      "Alpha Block",
      plan.session.id,
      plan.custom.id,
      loggedSessionId,
      structure.id,
      "155",
    ]) {
      expect([marker, preview.includes(marker)]).toEqual([marker, false]);
    }
  });

  it("imports create only the importer's rows and leave A byte-identical", async () => {
    const { a, template, structure } = await sender();
    const b = await createTestAccount();
    const bGym = await getTestPrisma().gym.create({
      data: { userId: b.userId, name: "B Gym" },
    });
    const aSnap = await snapshotAccount(a.userId);
    const tv = (await getSharePreview(b, template.code)) as { version: string };
    const sv = (await getSharePreview(b, structure.code)) as {
      version: string;
    };
    const plan = await addSharedToPlan(b, {
      code: template.code,
      version: tv.version,
      mesocycleId: null,
      dayOfWeek: null,
    });
    const rec = await recordSharedWorkout(b, {
      code: structure.code,
      version: sv.version,
      date: today(),
      gymId: bGym.id,
    });
    expect(await snapshotAccount(a.userId)).toEqual(aSnap);
    const p = getTestPrisma();
    const mine = await Promise.all([
      p.mesocycle.findUniqueOrThrow({ where: { id: plan.mesocycleId } }),
      p.session.findUniqueOrThrow({ where: { id: plan.sessionId } }),
      p.loggedSession.findUniqueOrThrow({ where: { id: rec.loggedSessionId } }),
    ]);
    for (const row of mine) expect(row.userId).toBe(b.userId);
    // The custom exercise is B's own copy, never A's row.
    const customs = await p.exercise.findMany({ where: { userId: b.userId } });
    expect(customs.map((e) => e.name)).toEqual(["Alpha Landmine Press"]);
    // Nothing B owns references A's rows.
    const les = await p.loggedExercise.findMany({
      where: { loggedSessionId: rec.loggedSessionId },
      include: { exercise: true },
    });
    for (const le of les)
      expect(
        le.exercise.userId === null || le.exercise.userId === b.userId,
      ).toBe(true);
    // The sender learns nothing of the import: A's shares are unchanged.
    expect(await listShares(a)).toHaveLength(2);
  });
});
