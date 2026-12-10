import { randomUUID } from "node:crypto";
import type { Account } from "@/lib/data/account";
import {
  activateMesocycle,
  createMesocycle,
  updateMesocycleDetails,
} from "@/lib/plan/mesocycles";
import { addSession, addSessionExercise } from "@/lib/plan/sessions";
import { addPlannedCardio } from "@/lib/plan/cardio";
import { createGym } from "@/lib/gyms/gyms";
import {
  createCustomExercise,
  setExerciseFavorite,
} from "@/lib/exercises/exercises";
import { createGoal } from "@/lib/goals/goals";
import { logCardio } from "@/lib/cardio/cardio-logs";
import { startOrResumeWorkout } from "@/lib/logging/sessions";
import { addWingItExercise, startWingItWorkout } from "@/lib/logging/wing-it";
import { resolveMissedDay } from "@/lib/logging/missed-days";
import { rescheduleWorkout } from "@/lib/logging/schedule-adjustments";
import { shareWorkout } from "@/lib/sharing/shares";
import {
  completeWorkoutAndReconcile,
  logSetAndReconcile,
} from "@/lib/logging/workflows";
import {
  acceptFriendRequest,
  block,
  sendFriendRequest,
} from "@/lib/social/friends";
import { sendInvitation } from "@/lib/social/invitations";
import { addDays } from "@overload/shared/plan/calendar";
import { createTestAccount } from "../support/accounts";
import { getTestPrisma } from "../support/db";
import { activePlan, library, today, todayWeekday, type Lib } from "./fixtures";

/**
 * Overload 2.0 B (spec §14.2): the friend canary world. Owner A holds a
 * distinctive value in every training table, built ONLY through the
 * application's write modules; around A stand a friend (B), a requester (C),
 * someone A asked (D), a stranger (E), someone A blocked (F) and someone who
 * blocked A (G). The relationships are made while A is discoverable, then A's
 * discoverability is set as the run asks.
 */

/** The weight and reps of every set and goal A logs. */
export const CANARY_WEIGHT = 7731.25;
export const CANARY_REPS = 13;
/** Valid (under CARDIO_MINUTES_MAX 600) and used by no other fixture. */
export const CANARY_MINUTES = 587;
/**
 * A's active goal on the library bench, which A logs at CANARY_WEIGHT ×
 * CANARY_REPS: a target whose progress percent (59) and target e1RM
 * (≈18,560) no other fixture produces, so a leaked percent is detectable.
 */
export const CANARY_GOAL_WEIGHT = 9437.5;
export const CANARY_GOAL_REPS = 29;
export const TEMPLATE_TITLE = "Between Us Template";
export const BLOCK_TITLE = "Between Us Block";

export type CanaryWorld = Awaited<ReturnType<typeof canaryWorld>>;
export type Identity = "b" | "c" | "d" | "e" | "f" | "g";
export const IDENTITIES: readonly Identity[] = ["b", "c", "d", "e", "f", "g"];

async function logAll(
  account: Account,
  loggedSessionId: string,
  setsPerExercise = 3,
) {
  const les = await getTestPrisma().loggedExercise.findMany({
    where: { loggedSessionId },
    orderBy: { position: "asc" },
  });
  for (const le of les) {
    for (let n = 1; n <= (le.plannedSets ?? setsPerExercise); n++) {
      await logSetAndReconcile(account, {
        loggedExerciseId: le.id,
        setNumber: n,
        weightLbs: CANARY_WEIGHT,
        reps: CANARY_REPS,
      });
    }
  }
}

/** A's training: a canary in every table. */
async function ownerTraining(a: Account, lib: Lib) {
  const gym = await createGym(a, { name: "Canary Gym" });
  const press = await createCustomExercise(a, {
    name: "Canary Press",
    primaryMuscle: "chest",
    equipmentType: "other",
  });
  const meso = await createMesocycle(a, {
    name: "Canary Block",
    startDate: addDays(today(), -14),
    lengthWeeks: "5",
    deloadEveryWeeks: "5",
    splitType: "custom",
  });
  const session = await addSession(a, {
    mesocycleId: meso.id,
    name: "Canary Session",
    dayOfWeek: todayWeekday(),
  });
  // The machine makes A's gym baseline (gym-variable), so its row id is swept.
  for (const exerciseId of [press.id, lib.bench.id, lib.chestPress.id]) {
    await addSessionExercise(a, {
      sessionId: session.id,
      exerciseId,
      plannedSets: "3",
      targetRepMin: "10",
      targetRepMax: "13",
    });
  }
  // Built only from library exercises: the one A-owned thing B may see.
  const template = await addSession(a, {
    mesocycleId: meso.id,
    name: TEMPLATE_TITLE,
    dayOfWeek: (todayWeekday() % 7) + 1,
  });
  await addSessionExercise(a, {
    sessionId: template.id,
    exerciseId: lib.incline.id,
    plannedSets: "3",
    targetRepMin: "6",
    targetRepMax: "8",
  });
  await addPlannedCardio(a, {
    mesocycleId: meso.id,
    dayOfWeek: todayWeekday(),
    type: "Canary Rowing",
    durationMin: String(CANARY_MINUTES),
  });
  await activateMesocycle(a, { mesocycleId: meso.id, expectedActiveId: null });

  // A goal the canary sets reach: completed (stored) when the first workout finishes.
  await createGoal(a, {
    exerciseId: press.id,
    gymId: null,
    targetWeightLbs: String(CANARY_WEIGHT),
    targetReps: String(CANARY_REPS),
  });

  // An active goal on the library bench, below 100 %: its percent is derived
  // from the canary sets on every read.
  await createGoal(a, {
    exerciseId: lib.bench.id,
    gymId: null,
    targetWeightLbs: String(CANARY_GOAL_WEIGHT),
    targetReps: String(CANARY_GOAL_REPS),
  });
  // A favorite on a LIBRARY exercise: the row is A's, the exercise is shared.
  await setExerciseFavorite(a, { exerciseId: lib.bench.id, isFavorite: true });

  for (const weeksAgo of [2, 1]) {
    const { loggedSessionId } = await startOrResumeWorkout(a, {
      sessionId: session.id,
      scheduledFor: addDays(today(), -7 * weeksAgo),
      gymId: gym.id,
    });
    await logAll(a, loggedSessionId);
    await completeWorkoutAndReconcile(a, { loggedSessionId });
  }

  // A Wing-It workout, named by the shipped rule.
  const wing = await startWingItWorkout(a, { gymId: gym.id });
  await addWingItExercise(a, {
    loggedSessionId: wing.loggedSessionId,
    exerciseId: press.id,
  });
  await logAll(a, wing.loggedSessionId, 2);
  await completeWorkoutAndReconcile(a, {
    loggedSessionId: wing.loggedSessionId,
  });

  await logCardio(a, {
    mesocycleId: meso.id,
    scheduledFor: today(),
    type: "Canary Rowing",
    durationMin: CANARY_MINUTES,
  });

  // Missed-day resolutions (the template's two past occurrences, never
  // logged) and a schedule move (its next one, moved a day later this week).
  for (const daysAgo of [13, 6]) {
    await resolveMissedDay(a, {
      mesocycleId: meso.id,
      missedOn: addDays(today(), -daysAgo),
      outcome: "skipped",
    });
  }
  await rescheduleWorkout(a, {
    mesocycleId: meso.id,
    sessionId: template.id,
    scheduledFor: addDays(today(), 1),
    from: addDays(today(), 1),
    to: addDays(today(), 2),
    occupant: null,
  });
  // A share link of A's planned session: its code opens it for anyone, by
  // design (Pitch 27), so the code is swept as a value no answer may carry.
  const share = await shareWorkout(a, {
    kind: "template",
    sessionId: session.id,
  });

  return { gym, press, meso, session, template, share };
}

/** Every id A owns that would identify A's training, by kind. */
async function ownerIds(a: Account) {
  const p = getTestPrisma();
  const where = { where: { userId: a.userId }, select: { id: true } };
  const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
  return {
    loggedSessionId: ids(await p.loggedSession.findMany(where)),
    loggedExerciseId: ids(await p.loggedExercise.findMany(where)),
    loggedSetId: ids(await p.loggedSet.findMany(where)),
    goalId: ids(await p.goal.findMany(where)),
    mesocycleId: ids(await p.mesocycle.findMany(where)),
    sessionId: ids(await p.session.findMany(where)),
    sessionExerciseId: ids(await p.sessionExercise.findMany(where)),
    gymId: ids(await p.gym.findMany(where)),
    exerciseId: ids(await p.exercise.findMany(where)),
    cardioLogId: ids(await p.cardioLog.findMany(where)),
    plannedCardioId: ids(await p.plannedCardio.findMany(where)),
    scheduleMoveId: ids(await p.scheduleMove.findMany(where)),
    missedDayResolutionId: ids(await p.missedDayResolution.findMany(where)),
    workoutShareId: ids(await p.workoutShare.findMany(where)),
    gymExerciseBaselineId: ids(await p.gymExerciseBaseline.findMany(where)),
  };
}

export async function canaryWorld(opts: { aDiscoverable: boolean }) {
  const lib = await library();
  // Letters only, so no username or name can hold a canary's digits.
  const tag = randomUUID()
    .replace(/-/g, "")
    .slice(0, 8)
    .replace(/[0-9]/g, (d) => "ghijklmnop"[Number(d)]);
  const ids = ["a", "b", "c", "d", "e", "f", "g"] as const;
  const accounts = {} as Record<(typeof ids)[number], Account>;
  const names = {} as Record<(typeof ids)[number], string>;
  for (const k of ids) {
    accounts[k] = await createTestAccount();
    names[k] = `${k}${k}_${tag}`;
    await getTestPrisma().profile.update({
      where: { userId: accounts[k].userId },
      data: {
        username: names[k],
        displayName: `Person ${k.toUpperCase()} ${tag}`,
        // Everyone opted into search while the world is made; A is set
        // below as the run asks.
        discoverable: true,
        incomingShares: "friends",
      },
    });
  }
  const { a, b, c, g } = accounts;

  const training = await ownerTraining(a, lib);
  // B's own training has a different shape (and no canary).
  const bPlan = await activePlan(b, lib, "Bravo");

  await sendFriendRequest(a, names.b);
  await acceptFriendRequest(b, names.a);
  await sendInvitation(a, {
    username: names.b,
    kind: "template",
    sourceId: training.template.id,
  });
  // B's block invitation to A: the snapshot is frozen at send, so renaming
  // B's block afterwards leaves "Between Us Block" only in the invitation.
  const bBlock = await createMesocycle(b, {
    name: BLOCK_TITLE,
    startDate: "",
    lengthWeeks: "4",
    deloadEveryWeeks: "4",
    splitType: "custom",
  });
  const bDay = await addSession(b, {
    mesocycleId: bBlock.id,
    name: "Bravo Day",
    dayOfWeek: 1,
  });
  await addSessionExercise(b, {
    sessionId: bDay.id,
    exerciseId: lib.bench.id,
    plannedSets: "3",
    targetRepMin: "5",
    targetRepMax: "5",
  });
  await sendInvitation(b, {
    username: names.a,
    kind: "block",
    sourceId: bBlock.id,
  });
  await updateMesocycleDetails(b, {
    mesocycleId: bBlock.id,
    name: "Bravo Draft",
    startDate: "",
    lengthWeeks: "4",
    deloadEveryWeeks: "4",
  });

  await sendFriendRequest(c, names.a);
  await sendFriendRequest(a, names.d);
  await block(a, names.f);
  await block(g, names.a);

  await getTestPrisma().profile.update({
    where: { userId: a.userId },
    data: { discoverable: opts.aDiscoverable },
  });

  // The two invitations between A and B (A's to B, and B's to A). B is a
  // party to both, so only B may meet their ids, where it meets the titles.
  const inviteIds = (
    await getTestPrisma().shareInvitation.findMany({
      where: { userId: { in: [a.userId, accounts.b.userId] } },
      select: { id: true },
    })
  ).map((r) => r.id);

  return {
    lib,
    accounts,
    names,
    training,
    bPlan,
    bBlockId: bBlock.id,
    aIds: await ownerIds(a),
    inviteIds,
    aShareCode: training.share.code,
  };
}
