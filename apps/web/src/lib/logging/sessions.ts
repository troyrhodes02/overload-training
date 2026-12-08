import "server-only";
import { DomainError, isUniqueViolation, isUuid } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import type { AccountTx } from "@/lib/data/account-db";
import { lockMesocycleForStart, lockWorkoutForUpdate } from "@/lib/data/locks";
import {
  mesocycleWeekForDate,
  parseIsoDate,
  todayIso,
  toIsoDate,
} from "@overload/shared/plan/calendar";
import {
  authoredDate,
  effectiveWeekSchedule,
} from "@overload/shared/logging/schedule";
import { loadScheduleContext } from "./schedule-context";

/**
 * LoggedSession lifecycle for Guided Workout Logging. These functions create and
 * mutate LOGGED state only — they never write a Session or SessionExercise
 * (Resolved Decisions 1, 6, 26). LoggedSet writes go through
 * src/lib/logging/logged-sets.ts exclusively.
 *
 * Multi-User Foundation: every function takes the acting Account and runs on
 * its scoped client; another account's session, workout, gym, or exercise is
 * "not found" (or "isn't available"), exactly like a missing one.
 */

type Db = AccountTx;

/**
 * Start a workout for a planned occurrence, or resume the existing one
 * (idempotent on (sessionId, scheduledFor); Decision 2). On first start it
 * snapshots each SessionExercise into a LoggedExercise (plan context preserved;
 * performed exercise starts equal to the planned one). Resuming never duplicates;
 * if no set has been logged yet it may still (re)attach the chosen gym.
 */
export async function startOrResumeWorkout(
  account: Account,
  input: { sessionId: string; scheduledFor: string; gymId: string },
  tx?: Db,
): Promise<{ loggedSessionId: string }> {
  if (!tx) {
    const run = () =>
      account.db.$transaction((t) => startOrResumeWorkout(account, input, t));
    try {
      return await run();
    } catch (error) {
      // A concurrent start of the same occurrence won the unique key
      // (sessionId, scheduledFor) (OVE-134 / audit F-T9). Postgres aborted this
      // transaction, so re-run it: it now finds and resumes the winner's
      // workout, exactly like a replay — never an internal_error.
      if (isUniqueViolation(error)) return run();
      throw error;
    }
  }

  const date = parseIsoDate(input.scheduledFor);
  if (!date) throw new DomainError("validation_error", "Invalid date.");
  await requireActiveGym(input.gymId, tx);

  const session = isUuid(input.sessionId)
    ? await tx.session.findUnique({
        where: { id: input.sessionId },
        include: {
          sessionExercises: { orderBy: { position: "asc" } },
          mesocycle: {
            select: {
              id: true,
              status: true,
              startDate: true,
              lengthWeeks: true,
              createdAt: true,
            },
          },
        },
      })
    : null;
  if (!session)
    throw new DomainError("not_found", "That session doesn't exist.");

  const existing = await tx.loggedSession.findUnique({
    where: {
      sessionId_scheduledFor: {
        sessionId: input.sessionId,
        scheduledFor: date,
      },
    },
    select: { id: true },
  });
  if (existing) {
    // Serialize with a set being saved (OVE-220): the gym moves only while
    // the workout truly has no set.
    await lockWorkoutForUpdate(account, tx, { loggedSessionId: existing.id });
    const setCount = await tx.loggedSet.count({
      where: { loggedExercise: { loggedSessionId: existing.id } },
    });
    if (setCount === 0) {
      // Gym is still correctable before any set exists (Decision 5). The
      // workout keeps it too (A3b, 9x), so an exercise added later takes it.
      await tx.loggedSession.update({
        where: { id: existing.id },
        data: { gymId: input.gymId },
      });
      await tx.loggedExercise.updateMany({
        where: { loggedSessionId: existing.id },
        data: { gymId: input.gymId },
      });
    }
    return { loggedSessionId: existing.id };
  }

  // A NEW workout must be a real, due occurrence (OVE-131 / audit F-T3):
  // a session of the active block, on a date that block schedules it, today
  // or earlier in the account's own timezone ("log it late" is a past
  // occurrence). Resuming an existing workout (above) is never re-validated.
  assertStartableOccurrence(session, input.scheduledFor);

  // OVE-240: the week may have been adjusted on Today. Take the block's lock
  // so a start and a skip, move, missed-day answer, archive, or edit of the
  // block run one after the other. A read issued after the lock says whether
  // this occurrence was moved or resolved, and what the block is now; the
  // occurrence is checked again against that block, since the read above may
  // predate a write the lock waited for. Only a moved occurrence needs the
  // whole week, to know its day.
  const held = await lockMesocycleForStart(account, tx, {
    mesocycleId: session.mesocycleId,
    sessionId: session.id,
    authoredOn: date,
  });
  const block = held ?? {
    status: "archived" as const,
    startDate: null,
    lengthWeeks: session.mesocycle.lengthWeeks,
  };
  assertStartableOccurrence(
    { dayOfWeek: session.dayOfWeek, mesocycle: block },
    input.scheduledFor,
  );
  if (held?.resolution === "skipped") {
    throw new DomainError(
      "invalid_state_transition",
      "You skipped this workout this week.",
    );
  }
  const movedDay = held?.movedTo
    ? await movedOccurrenceDay(
        account,
        tx,
        { ...session.mesocycle, ...block },
        session.id,
        input.scheduledFor,
      )
    : null;
  // A new workout's day must have come (OVE-131): for a moved occurrence,
  // its NEW day ("Train today" starts tomorrow's workout today; a workout
  // moved later waits for its day).
  if ((movedDay ?? input.scheduledFor) > todayIso(account.timeZone)) {
    throw new DomainError(
      "validation_error",
      "That workout's day hasn't come yet.",
    );
  }

  const ls = await tx.loggedSession.create({
    data: {
      userId: account.userId,
      mesocycleId: session.mesocycleId,
      sessionId: session.id,
      // The day it is trained: a moved occurrence's new day (OVE-240), else
      // its authored day, exactly as before.
      performedOn: movedDay ? (parseIsoDate(movedDay) ?? date) : date,
      // Identity stays the authored date, so the occurrence counts once.
      scheduledFor: date,
      status: "in_progress",
      // The workout's own gym (A3b, 9x): equal to its exercises' gym, and
      // the one an added exercise takes, even in a session with none.
      gymId: input.gymId,
    },
    select: { id: true },
  });
  // Written explicitly (not as a nested create) so each row is stamped with
  // its owner by the scoped client (Multi-User Foundation R6).
  if (session.sessionExercises.length > 0) {
    await tx.loggedExercise.createMany({
      data: session.sessionExercises.map((se) => ({
        userId: account.userId,
        loggedSessionId: ls.id,
        exerciseId: se.exerciseId, // performed starts equal to planned
        plannedExerciseId: se.exerciseId,
        sessionExerciseId: se.id,
        gymId: input.gymId,
        position: se.position,
        plannedSets: se.plannedSets,
        targetRepMin: se.targetRepMin,
        targetRepMax: se.targetRepMax,
      })),
    });
  }
  return { loggedSessionId: ls.id };
}

/** Change the workout gym — only while no set exists (Decision 5). */
export async function changeGym(
  account: Account,
  input: { loggedSessionId: string; gymId: string },
  tx?: Db,
): Promise<void> {
  if (!tx)
    return void (await account.db.$transaction((t) =>
      changeGym(account, input, t),
    ));
  // Serialize with a set being saved in this workout (OVE-220).
  await lockWorkoutForUpdate(account, tx, {
    loggedSessionId: input.loggedSessionId,
  });
  const workout = isUuid(input.loggedSessionId)
    ? await tx.loggedSession.findUnique({
        where: { id: input.loggedSessionId },
        select: { id: true, kind: true },
      })
    : null;
  if (!workout)
    throw new DomainError("not_found", "That workout doesn't exist.");
  const setCount = await tx.loggedSet.count({
    where: { loggedExercise: { loggedSessionId: input.loggedSessionId } },
  });
  if (setCount > 0) {
    throw new DomainError(
      "invalid_state_transition",
      "The gym is locked once sets are logged.",
    );
  }
  await requireActiveGym(input.gymId, tx);
  // The workout holds its gym on its own row too: a Wing-It workout
  // (Pitch 25) exists before any exercise, and since A3b (9x) a planned
  // workout keeps it as well. Exercises added later take it.
  await tx.loggedSession.update({
    where: { id: workout.id },
    data: { gymId: input.gymId },
  });
  await tx.loggedExercise.updateMany({
    where: { loggedSessionId: input.loggedSessionId },
    data: { gymId: input.gymId },
  });
}

/**
 * Swap the performed exercise for one LoggedExercise occurrence (Decisions
 * 25–27, amended by Workout Logging Refinements RD-6). Allowed only before the
 * first set; the candidate must be an active exercise this account can see, in
 * any muscle group. Updates exerciseId (performed) only — never
 * plannedExerciseId, Session, or SessionExercise.
 */
export async function swapExercise(
  account: Account,
  input: { loggedExerciseId: string; newExerciseId: string },
  tx?: Db,
): Promise<void> {
  if (!tx)
    return void (await account.db.$transaction((t) =>
      swapExercise(account, input, t),
    ));

  // Serialize with a first set being saved (OVE-220): the "no sets yet"
  // check below and the swap are then one step.
  await lockWorkoutForUpdate(account, tx, {
    loggedExerciseId: input.loggedExerciseId,
  });

  const le = isUuid(input.loggedExerciseId)
    ? await tx.loggedExercise.findUnique({
        where: { id: input.loggedExerciseId },
        include: {
          loggedSession: { select: { status: true } },
          sets: { select: { id: true }, take: 1 },
        },
      })
    : null;
  if (!le)
    throw new DomainError(
      "not_found",
      "That exercise isn't part of this workout.",
    );
  // A finished workout is a historical record: no swaps (OVE-130 / F-T2).
  if (le.loggedSession.status !== "in_progress") {
    throw new DomainError(
      "invalid_state_transition",
      "This workout is already finished.",
    );
  }
  if (le.sets.length > 0) {
    throw new DomainError(
      "invalid_state_transition",
      "Sets are logged — this exercise is locked.",
    );
  }
  // A Wing-It exercise (Pitch 25 RD-19) was chosen, not planned: there is
  // nothing to swap from. Remove it and add the one being done instead.
  if (le.plannedSets === null) {
    throw new DomainError(
      "invalid_state_transition",
      "Remove it and add the exercise you're doing instead.",
    );
  }
  if (!isUuid(input.newExerciseId)) {
    throw new DomainError("validation_error", "That exercise isn't available.");
  }
  // Any active exercise this account can see — the library or its own
  // custom ones — in any muscle group (Workout Logging Refinements RD-6
  // superseded the same-muscle rule). Another account's custom exercise is
  // invisible here, so it reads as unavailable, never as forbidden.
  const candidate = await tx.exercise.findFirst({
    where: { id: input.newExerciseId, deletedAt: null },
    select: { id: true },
  });
  if (!candidate) {
    throw new DomainError("validation_error", "That exercise isn't available.");
  }
  await tx.loggedExercise.update({
    where: { id: le.id },
    // Swapping in a substitute means the lifter is doing it: clear "not done".
    data: { exerciseId: candidate.id, skippedAt: null },
  });
}

/**
 * Mark a planned exercise as not done ("Didn't do"), or undo that, while the
 * workout is in progress. Only an exercise with NO sets logged can be marked —
 * a logged set is never hidden or discarded. Records a fact; touches no set,
 * plan, baseline, or goal.
 */
export async function setExerciseSkipped(
  account: Account,
  input: { loggedExerciseId: string; skipped: boolean },
  tx?: Db,
): Promise<void> {
  if (!tx)
    return void (await account.db.$transaction((t) =>
      setExerciseSkipped(account, input, t),
    ));

  // Serialize with a set being saved (OVE-220).
  await lockWorkoutForUpdate(account, tx, {
    loggedExerciseId: input.loggedExerciseId,
  });

  const le = isUuid(input.loggedExerciseId)
    ? await tx.loggedExercise.findUnique({
        where: { id: input.loggedExerciseId },
        include: {
          loggedSession: { select: { status: true } },
          sets: { select: { id: true }, take: 1 },
        },
      })
    : null;
  if (!le) {
    throw new DomainError(
      "not_found",
      "That exercise isn't part of this workout.",
    );
  }
  if (le.loggedSession.status !== "in_progress") {
    throw new DomainError(
      "invalid_state_transition",
      "This workout is already finished.",
    );
  }
  if (input.skipped && le.sets.length > 0) {
    throw new DomainError(
      "invalid_state_transition",
      "Sets are logged for this exercise, so it can't be marked as not done.",
    );
  }
  // Already not done: a repeated request (a retry on a weak connection) keeps
  // the moment it was first marked, so the same request twice writes nothing
  // more (Pitch 21f RD-3; mobile audit).
  if (input.skipped && le.skippedAt !== null) return;
  await tx.loggedExercise.update({
    where: { id: le.id },
    data: { skippedAt: input.skipped ? new Date() : null },
  });
}

/**
 * Correct the planned-set target snapshot on ONE logged exercise. The case: the
 * lifter cut a set on purpose, so fewer sets were logged than the plan called
 * for, and that reduced count was the real plan for that day. Lowering the
 * snapshot to what they did lets the complete-but-short session count toward the
 * progress/hold/deload tag again (its gate is `workingSets.length >=
 * plannedSets`), and clears the "fell short of the plan" note.
 *
 * Scoped to this LoggedExercise only: it never touches the Session template
 * (Decisions 1, 6), another session, another gym's baseline, or any LoggedSet.
 * The tag and e1RM trend are computed on read, so re-pointing this snapshot
 * re-qualifies the session on the next read with no stored value to maintain.
 *
 * The target can only be reduced to (or kept at) the original snapshot: this is
 * a correction of a short day, not a re-plan, and raising it would re-interpret
 * the day upward and silently reclassify extra sets as working ones. It must
 * stay >= 1.
 */
export async function editPlannedSets(
  account: Account,
  input: { loggedExerciseId: string; plannedSets: number },
  tx?: Db,
): Promise<void> {
  if (!tx)
    return void (await account.db.$transaction((t) =>
      editPlannedSets(account, input, t),
    ));

  if (!isUuid(input.loggedExerciseId)) {
    throw new DomainError(
      "not_found",
      "That exercise isn't part of this workout.",
    );
  }
  if (!Number.isInteger(input.plannedSets) || input.plannedSets < 1) {
    throw new DomainError(
      "validation_error",
      "Planned sets must be a whole number above 0.",
    );
  }
  // Serialize with a set being saved (OVE-220): logSet's set-number range
  // and baseline step read plannedSets.
  await lockWorkoutForUpdate(account, tx, {
    loggedExerciseId: input.loggedExerciseId,
  });
  const le = await tx.loggedExercise.findUnique({
    where: { id: input.loggedExerciseId },
    select: { id: true, plannedSets: true },
  });
  if (!le) {
    throw new DomainError(
      "not_found",
      "That exercise isn't part of this workout.",
    );
  }
  // An open-ended Wing-It exercise (Pitch 25) has no planned sets to lower.
  if (le.plannedSets === null) {
    throw new DomainError(
      "invalid_state_transition",
      "This exercise has no planned sets.",
    );
  }
  if (input.plannedSets > le.plannedSets) {
    throw new DomainError(
      "validation_error",
      "You can only lower the planned sets for a past workout.",
    );
  }
  if (input.plannedSets === le.plannedSets) return; // no-op
  await tx.loggedExercise.update({
    where: { id: le.id },
    data: { plannedSets: input.plannedSets },
  });
}

/**
 * Mark a workout complete (Decisions 16–18, amended). Atomic and explicit;
 * never inferred. The lifter may finish without doing every planned set: the
 * workout needs at least one logged set, any exercise left with no sets is
 * recorded as not done (skippedAt), and a partly logged exercise stays as
 * logged. Incomplete exercises never count toward progression, goals, or gym
 * baselines — those read only exercises with every planned working set — so
 * finishing early can't distort a call.
 */
export async function completeWorkout(
  account: Account,
  input: { loggedSessionId: string },
  tx?: Db,
): Promise<void> {
  if (!tx)
    return void (await account.db.$transaction((t) =>
      completeWorkout(account, input, t),
    ));

  // Serialize with a set being saved (OVE-220): no set lands after the
  // workout is finished, and none is missed by the "not done" stamp below.
  await lockWorkoutForUpdate(account, tx, {
    loggedSessionId: input.loggedSessionId,
  });

  const ls = isUuid(input.loggedSessionId)
    ? await tx.loggedSession.findUnique({
        where: { id: input.loggedSessionId },
        include: {
          loggedExercises: { include: { sets: { select: { id: true } } } },
        },
      })
    : null;
  if (!ls) throw new DomainError("not_found", "That workout doesn't exist.");
  // Idempotent (OVE-133 / audit F-T6): finishing an already finished workout
  // succeeds and changes nothing — completedAt keeps its first value.
  if (ls.status === "complete") return;

  const anySet = ls.loggedExercises.some((le) => le.sets.length > 0);
  if (!anySet) {
    throw new DomainError(
      "validation_error",
      "Log at least one set before finishing.",
    );
  }

  const now = new Date();
  const untouched = ls.loggedExercises
    .filter((le) => le.sets.length === 0 && le.skippedAt === null)
    .map((le) => le.id);
  if (untouched.length > 0) {
    await tx.loggedExercise.updateMany({
      where: { id: { in: untouched } },
      data: { skippedAt: now },
    });
  }

  await tx.loggedSession.update({
    where: { id: ls.id },
    data: { status: "complete", completedAt: now },
  });
}

/**
 * Throws validation_error unless `scheduledForIso` is a real occurrence of
 * `session` in its active block (OVE-131 / audit F-T3). Whether its day has
 * come is checked after the week's adjustments (OVE-240).
 */
function assertStartableOccurrence(
  session: {
    dayOfWeek: number | null;
    mesocycle: { status: string; startDate: Date | null; lengthWeeks: number };
  },
  scheduledForIso: string,
): void {
  if (session.mesocycle.status !== "active" || !session.mesocycle.startDate) {
    throw new DomainError(
      "validation_error",
      "That workout isn't part of your active plan.",
    );
  }
  const startIso = toIsoDate(session.mesocycle.startDate);
  const week = mesocycleWeekForDate(startIso, scheduledForIso);
  if (
    session.dayOfWeek === null ||
    week === null ||
    week < 1 ||
    week > session.mesocycle.lengthWeeks ||
    authoredDate(startIso, week, session.dayOfWeek) !== scheduledForIso
  ) {
    throw new DomainError(
      "validation_error",
      "That workout isn't scheduled on that day.",
    );
  }
}

/**
 * The day a moved occurrence (OVE-240) sits on this week, from the full
 * effective schedule (a missed-day shift after the move can carry it further).
 * Null if it isn't placed by a move after all.
 */
async function movedOccurrenceDay(
  account: Account,
  tx: Db,
  meso: {
    id: string;
    startDate: Date | null;
    lengthWeeks: number;
    createdAt: Date;
  },
  sessionId: string,
  scheduledForIso: string,
): Promise<string | null> {
  if (!meso.startDate) return null;
  const sessions = await tx.session.findMany({
    where: { mesocycleId: meso.id },
    select: { id: true, name: true, dayOfWeek: true, createdAt: true },
  });
  const ctx = await loadScheduleContext(
    tx,
    { ...meso, startDate: meso.startDate, sessions },
    account.timeZone,
  );
  const week = mesocycleWeekForDate(ctx.startDate, scheduledForIso);
  if (week === null || week < 1 || week > ctx.lengthWeeks) return null;
  const o = effectiveWeekSchedule(ctx, week).find(
    (x) => x.sessionId === sessionId && x.authoredIso === scheduledForIso,
  );
  return o?.moved && o.effectiveIso ? o.effectiveIso : null;
}

async function requireActiveGym(gymId: string, tx: Db): Promise<void> {
  if (!isUuid(gymId)) {
    throw new DomainError("validation_error", "Choose an active gym.", {
      gymId: "Choose a gym.",
    });
  }
  const gym = await tx.gym.findFirst({
    where: { id: gymId, deletedAt: null },
    select: { id: true },
  });
  if (!gym) {
    throw new DomainError("validation_error", "Choose an active gym.", {
      gymId: "That gym isn't available.",
    });
  }
}
