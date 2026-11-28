import { createTestAccount } from "../support/accounts";
import { getTestPrisma } from "../support/db";
import {
  createActiveTestMesocycle,
  createTestExercise,
  createTestSession,
  createTestSessionExercise,
} from "../support/plan-factories";
import { createGym } from "@/lib/gyms/gyms";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout, startOrResumeWorkout } from "@/lib/logging/sessions";
import { resolveMissedDay } from "@/lib/logging/missed-days";
import { getHistoryMonth } from "@/lib/logging/history-month";
import { addMonths, monthOf } from "@overload/shared/history/month";
import { addDays, isoWeekday, todayIso } from "@overload/shared/plan/calendar";

/**
 * Pitch 26 isolation: B's calendar never shows, or lets B detect, A's
 * planned days, workouts, skips, Wing-It workouts, cardio, or gyms — on A's
 * own months, and with every month B can navigate to.
 */
const db = () => getTestPrisma();

it("B's months are exactly a fresh account's, whatever A logged", async () => {
  const a = await createTestAccount();
  const b = await createTestAccount();
  const fresh = await createTestAccount();
  const today = todayIso("UTC");
  const start = addDays(today, -14);
  const meso = await createActiveTestMesocycle({
    userId: a.userId,
    name: "Alpha Secret Block",
    startDate: new Date(`${start}T00:00:00.000Z`),
    lengthWeeks: 6,
  });
  const push = await createTestSession(meso.id, {
    userId: a.userId,
    name: "Alpha Secret Push",
    dayOfWeek: isoWeekday(start),
  });
  const pull = await createTestSession(meso.id, {
    userId: a.userId,
    name: "Alpha Secret Pull",
    dayOfWeek: isoWeekday(addDays(start, 2)),
  });
  const ex = await createTestExercise({
    userId: a.userId,
    name: "Alpha Secret Press",
  });
  for (const s of [push, pull])
    await createTestSessionExercise(s.id, ex.id, {
      userId: a.userId,
      plannedSets: 1,
    });
  const gym = await createGym(a, { name: "Alpha Secret Gym" });
  const { loggedSessionId } = await startOrResumeWorkout(a, {
    sessionId: push.id,
    scheduledFor: start,
    gymId: gym.id,
  });
  const le = await db().loggedExercise.findFirstOrThrow({
    where: { loggedSessionId },
  });
  await logSet(a, {
    loggedExerciseId: le.id,
    setNumber: 1,
    weightLbs: 185,
    reps: 8,
  });
  await completeWorkout(a, { loggedSessionId });
  await resolveMissedDay(a, {
    mesocycleId: meso.id,
    missedOn: addDays(start, 2),
    outcome: "skipped",
  });
  const wi = await db().loggedSession.create({
    data: {
      userId: a.userId,
      kind: "wing_it",
      gymId: gym.id,
      status: "complete",
      scheduledFor: new Date(`${addDays(start, 1)}T00:00:00.000Z`),
      performedOn: new Date(`${addDays(start, 1)}T18:00:00.000Z`),
    },
  });
  const wle = await db().loggedExercise.create({
    data: {
      userId: a.userId,
      loggedSessionId: wi.id,
      exerciseId: ex.id,
      plannedExerciseId: ex.id,
    },
  });
  await db().loggedSet.create({
    data: {
      userId: a.userId,
      loggedExerciseId: wle.id,
      setNumber: 1,
      weightLbs: 95,
      reps: 12,
    },
  });
  await db().cardioLog.create({
    data: {
      userId: a.userId,
      mesocycleId: meso.id,
      scheduledFor: new Date(`${addDays(start, 3)}T00:00:00.000Z`),
      plannedType: "Alpha Secret Row",
      plannedDurationMin: 17,
      type: "Alpha Secret Row",
      durationMin: 17,
      performedOn: new Date(`${addDays(start, 3)}T12:00:00.000Z`),
    },
  });

  const markers = [
    a.userId,
    meso.id,
    push.id,
    pull.id,
    gym.id,
    loggedSessionId,
    wi.id,
    "Alpha Secret",
  ];
  const months = [
    null,
    monthOf(start),
    monthOf(today),
    addMonths(monthOf(today), 1),
    addMonths(monthOf(today), -1),
  ];
  for (const month of months) {
    const seenByB = await getHistoryMonth(b, month);
    const text = JSON.stringify(seenByB);
    for (const m of markers) expect(text).not.toContain(m);
    expect(seenByB).toEqual(await getHistoryMonth(fresh, month));
  }
  // A, meanwhile, sees all of it.
  const own = JSON.stringify(await getHistoryMonth(a, monthOf(start)));
  for (const m of [
    loggedSessionId,
    wi.id,
    "Alpha Secret Gym",
    "Alpha Secret Row",
  ])
    expect(own).toContain(m);
});
