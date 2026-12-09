/**
 * Overload 2.0 A4 test fixtures (History → Exercises and the row facts): an
 * active block with one session, lifts, and finished (or open) workouts
 * logged through the production write paths. UTC accounts.
 */
import type { Account } from "@/lib/data/account";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout, startOrResumeWorkout } from "@/lib/logging/sessions";
import { addDays } from "@overload/shared/plan/calendar";
import { getTestPrisma } from "./db";
import {
  createActiveTestMesocycle,
  createTestExercise,
  createTestSession,
  createTestSessionExercise,
} from "./plan-factories";
import { today, todayWeekday } from "../isolation/fixtures";

const db = () => getTestPrisma();

export type { Fixture, Lift };

type Lift = { id: string; name: string };
type Fixture = {
  account: Account;
  gymId: string;
  sessionId: string;
  lifts: Lift[];
};

/** ISO weekday (1 = Monday) `daysAgo` days before today (UTC accounts). */
const weekdayAgo = (daysAgo: number) =>
  ((todayWeekday() - 1 - (daysAgo % 7) + 7) % 7) + 1;

/**
 * An active block whose one session ("Push", every lift 3 × 6–8) falls
 * `restOffset` days before today's weekday; `weeks` past occurrences fit
 * before today; deload every 5 weeks; one gym ("Northside").
 */
export async function block(
  account: Account,
  lifts: Lift[],
  opts: { restOffset?: number; weeks?: number } = {},
): Promise<Fixture> {
  const offset = opts.restOffset ?? 0;
  const weeks = opts.weeks ?? 2;
  const userId = account.userId;
  const meso = await createActiveTestMesocycle({
    userId,
    startDate: new Date(`${addDays(today(), -7 * weeks - offset)}T00:00:00Z`),
    lengthWeeks: 8,
    deloadEveryWeeks: 5,
  });
  const session = await createTestSession(meso.id, {
    userId,
    name: "Push",
    dayOfWeek: weekdayAgo(offset),
  });
  for (const [position, e] of lifts.entries()) {
    await createTestSessionExercise(session.id, e.id, {
      userId,
      position,
      plannedSets: 3,
      targetRepMin: 6,
      targetRepMax: 8,
    });
  }
  const gym = await db().gym.create({ data: { userId, name: "Northside" } });
  return { account, gymId: gym.id, sessionId: session.id, lifts };
}

export async function lift(
  account: Account,
  name: string,
  equipmentType: "barbell" | "machine" | "bodyweight" = "barbell",
): Promise<Lift> {
  const e = await createTestExercise({
    userId: account.userId,
    name,
    equipmentType,
    ...(equipmentType === "bodyweight" ? { primaryMuscle: "back" } : {}),
  });
  return { id: e.id, name: e.name };
}

/** Three sets of `weight × reps` per lift id on `date`, finished unless told. */
export async function logDay(
  f: Fixture,
  date: string,
  sets: Record<string, [number | null, number]>,
  opts: { gymId?: string; finish?: boolean } = {},
) {
  const { loggedSessionId } = await startOrResumeWorkout(f.account, {
    sessionId: f.sessionId,
    scheduledFor: date,
    gymId: opts.gymId ?? f.gymId,
  });
  const les = await db().loggedExercise.findMany({
    where: { loggedSessionId },
  });
  for (const le of les) {
    const s = sets[le.exerciseId];
    if (!s) continue;
    for (let n = 1; n <= 3; n++) {
      await logSet(f.account, {
        loggedExerciseId: le.id,
        setNumber: n,
        weightLbs: s[0],
        reps: s[1],
      });
    }
  }
  if (opts.finish !== false) {
    await completeWorkout(f.account, { loggedSessionId });
  }
  return loggedSessionId;
}
