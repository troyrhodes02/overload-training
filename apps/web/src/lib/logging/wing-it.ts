import "server-only";
import { requiresExternalWeight } from "@overload/shared/exercises/loading-mode";
import { DomainError, isUniqueViolation, isUuid } from "@/lib/actions/result";
import { accountToday, type Account } from "@/lib/data/account";
import type { AccountDb, AccountTx } from "@/lib/data/account-db";
import { lockWorkoutForUpdate } from "@/lib/data/locks";
import { favoriteExerciseIds } from "@/lib/exercises/queries";
import {
  addDays,
  parseIsoDate,
  toIsoDate,
} from "@overload/shared/plan/calendar";
import {
  SHARE_MAX_SETS,
  SHARED_WORKOUT_DAYS_BACK,
} from "@overload/shared/sharing/limits";
import {
  isMuscleGroup,
  muscleGroupLabel,
} from "@overload/shared/exercises/taxonomy";
import {
  WING_IT_COPY,
  WING_IT_MAX_EXERCISES,
  WING_IT_NAME,
} from "@overload/shared/logging/wing-it";
import type {
  AddExerciseContextDto,
  AddWingItExerciseResponseDto,
  StartWingItResponseDto,
} from "@overload/shared/contracts/logging";
import type {
  WingItSummaryDto,
  WingItTodayDto,
} from "@overload/shared/contracts/views";

/**
 * Wing-It workouts (Pitch 25): a LoggedSession of kind `wing_it`, with no
 * mesocycle and no session, a workout gym on the session row, and exercises
 * the lifter adds while training (no plan snapshot). These functions write
 * LOGGED state only — never a Mesocycle, Session, SessionExercise,
 * MissedDayResolution, or ScheduleMove (RD-4) — and never a LoggedSet: sets
 * go through src/lib/logging/logged-sets.ts exclusively (RD-7).
 *
 * Every function takes the acting Account and runs on its scoped client;
 * another account's workout, gym, or exercise is "not found" (or "isn't
 * available"), exactly like a missing one. Every write takes the workout
 * lock first (OVE-220; tests/unit/workout-lock-guard.test.ts).
 *
 * Nothing here deletes a row. "Remove from workout" is the existing "not
 * done" mark (setExerciseSkipped) on an exercise with no sets; Wing-It reads
 * hide an open-ended exercise that is marked and has no sets (spec RD-23).
 */

type Db = AccountTx;

const NOT_FOUND = "That workout doesn't exist.";
const FINISHED = "This workout is already finished.";

/**
 * Start a Wing-It workout at a gym, or resume the open one (an account has at
 * most one: partial unique index, migration 9t). Resuming an open workout
 * that has no set yet moves it to the chosen gym (as the planned start does).
 * Refused with `conflict` while another workout is in progress with saved
 * sets (RD-5, RD-20); `details` names it so the client can offer Resume.
 * Never reads or writes the plan.
 */
export async function startWingItWorkout(
  account: Account,
  input: { gymId: string },
  tx?: Db,
): Promise<StartWingItResponseDto> {
  if (!tx) {
    const run = () =>
      account.db.$transaction((t) => startWingItWorkout(account, input, t));
    try {
      return await run();
    } catch (error) {
      // A concurrent start (a double tap, two tabs, the web and the phone)
      // won the one-open index. Postgres aborted this transaction, so re-run
      // it: it now finds and resumes the winner's workout, like a replay.
      if (isUniqueViolation(error)) return run();
      throw error;
    }
  }

  const open = await tx.loggedSession.findFirst({
    where: { kind: "wing_it", status: "in_progress" },
    select: { id: true },
  });
  if (open) {
    // Serialize with a set being saved (OVE-220): the gym moves only while
    // the workout truly has no set.
    await lockWorkoutForUpdate(account, tx, { loggedSessionId: open.id });
    const setCount = await tx.loggedSet.count({
      where: { loggedExercise: { loggedSessionId: open.id } },
    });
    // With sets saved the gym stays, so the chosen one isn't even read: a
    // start sent from stale data (its gym archived since) still resumes
    // (review #9).
    if (setCount === 0) {
      await requireActiveGym(input.gymId, tx);
      // The workout's gym, on the session and every exercise (no set exists).
      await tx.loggedSession.update({
        where: { id: open.id },
        data: { gymId: input.gymId },
      });
      await tx.loggedExercise.updateMany({
        where: { loggedSessionId: open.id },
        data: { gymId: input.gymId },
      });
    }
    return { loggedSessionId: open.id, resumed: true };
  }

  await requireActiveGym(input.gymId, tx);
  const active = await activeWorkout(tx);
  if (active) {
    throw new DomainError(
      "conflict",
      `Finish ${active.sessionName} first. It's still in progress with sets saved.`,
      {
        loggedSessionId: active.loggedSessionId,
        sessionName: active.sessionName,
      },
    );
  }

  const today = accountToday(account);
  const date = parseIsoDate(today);
  if (!date) throw new DomainError("validation_error", "Invalid date.");
  const created = await tx.loggedSession.create({
    data: {
      userId: account.userId,
      kind: "wing_it",
      gymId: input.gymId,
      // The day it is trained, as a planned workout records its day.
      performedOn: date,
      scheduledFor: date,
      status: "in_progress",
    },
    select: { id: true },
  });
  return { loggedSessionId: created.id, resumed: false };
}

/**
 * Record my workout (Friends & Workout Sharing, Pitch 27 spec §7.5, RD-20 to
 * RD-22): a Wing-It workout PREPARED from a shared workout's structure, in the
 * acting account, on the date and at the gym the lifter chose. Each shared
 * exercise becomes an open-ended exercise with `preparedSets` empty rows.
 *
 * It writes NO LoggedSet (RD-3, RD-10): every weight, rep, and RIR starts
 * empty, and the workout is complete only when the lifter logs their own sets
 * through logged-sets.ts and finishes it. It reads nothing of another account.
 *
 *  - The account's open Wing-It workout with a saved set, or another workout
 *    in progress with saved sets → `conflict` naming it (the start rule).
 *  - An open Wing-It draft with no saved set is reused (RD-22): moved to the
 *    chosen date and gym, its other exercises removed (the not-done mark;
 *    none has a set), the shared ones added or kept. So a retry with the same
 *    choices answers with the same workout, unchanged.
 *  - A past date (up to SHARED_WORKOUT_DAYS_BACK) dates the workout that day,
 *    as logging a missed day late does (RD-21).
 * Runs inside the caller's transaction (the import's).
 */
export async function prepareSharedWorkout(
  account: Account,
  input: {
    gymId: string;
    date: string;
    exercises: { exerciseId: string; sets: number }[];
  },
  tx: Db,
): Promise<{ loggedSessionId: string }> {
  const today = accountToday(account);
  const earliest = addDays(today, -SHARED_WORKOUT_DAYS_BACK);
  const date = parseIsoDate(input.date);
  if (!date || input.date > today || input.date < earliest) {
    throw new DomainError(
      "validation_error",
      `Choose a date from the last ${SHARED_WORKOUT_DAYS_BACK} days.`,
      { date: "Choose today or a recent day." },
    );
  }
  if (
    input.exercises.length === 0 ||
    input.exercises.length > WING_IT_MAX_EXERCISES
  ) {
    throw new DomainError("validation_error", "This workout has no exercises.");
  }
  await requireActiveGym(input.gymId, tx);

  const open = await tx.loggedSession.findFirst({
    where: { kind: "wing_it", status: "in_progress" },
    select: { id: true },
  });
  let loggedSessionId: string;
  if (open) {
    await lockWorkoutForUpdate(account, tx, { loggedSessionId: open.id });
    const sets = await tx.loggedSet.count({
      where: { loggedExercise: { loggedSessionId: open.id } },
    });
    if (sets > 0) {
      throw new DomainError(
        "conflict",
        `Finish your ${WING_IT_NAME} first. It's still in progress with sets saved.`,
        { loggedSessionId: open.id, sessionName: WING_IT_NAME },
      );
    }
    // Another workout in progress with saved sets blocks it, as it blocks a
    // new one (spec §7.5): the lifter finishes or resumes that one first.
    const active = await activeWorkout(tx);
    if (active) {
      throw new DomainError(
        "conflict",
        `Finish ${active.sessionName} first. It's still in progress with sets saved.`,
        {
          loggedSessionId: active.loggedSessionId,
          sessionName: active.sessionName,
        },
      );
    }
    loggedSessionId = open.id;
    await tx.loggedSession.update({
      where: { id: open.id },
      data: { gymId: input.gymId, performedOn: date, scheduledFor: date },
    });
  } else {
    const active = await activeWorkout(tx);
    if (active) {
      throw new DomainError(
        "conflict",
        `Finish ${active.sessionName} first. It's still in progress with sets saved.`,
        {
          loggedSessionId: active.loggedSessionId,
          sessionName: active.sessionName,
        },
      );
    }
    const created = await tx.loggedSession.create({
      data: {
        userId: account.userId,
        kind: "wing_it",
        gymId: input.gymId,
        performedOn: date,
        scheduledFor: date,
        status: "in_progress",
      },
      select: { id: true },
    });
    loggedSessionId = created.id;
  }

  const existing = await tx.loggedExercise.findMany({
    where: { loggedSessionId },
    select: { id: true, exerciseId: true },
  });
  const wanted = new Map(input.exercises.map((e, i) => [e.exerciseId, i]));
  // The draft's other exercises (no sets: checked above) leave the workout.
  const others = existing.filter((e) => !wanted.has(e.exerciseId));
  if (others.length > 0) {
    await tx.loggedExercise.updateMany({
      where: { id: { in: others.map((e) => e.id) } },
      data: { skippedAt: new Date() },
    });
  }
  const byExercise = new Map(existing.map((e) => [e.exerciseId, e.id]));
  for (const [i, e] of input.exercises.entries()) {
    const preparedSets = Math.max(1, Math.min(SHARE_MAX_SETS, e.sets));
    const id = byExercise.get(e.exerciseId);
    if (id) {
      await tx.loggedExercise.update({
        where: { id },
        data: {
          gymId: input.gymId,
          position: i,
          preparedSets,
          skippedAt: null,
        },
      });
    } else {
      await tx.loggedExercise.create({
        data: {
          userId: account.userId,
          loggedSessionId,
          exerciseId: e.exerciseId,
          plannedExerciseId: e.exerciseId,
          gymId: input.gymId,
          position: i,
          plannedSets: null,
          targetRepMin: null,
          targetRepMax: null,
          preparedSets,
        },
        select: { id: true },
      });
    }
  }
  // Positions of removed exercises follow the shared ones, in their order.
  for (const [j, e] of others.entries()) {
    await tx.loggedExercise.update({
      where: { id: e.id },
      data: { position: input.exercises.length + j },
    });
  }
  return { loggedSessionId };
}

/**
 * Add an exercise to an open workout: a Wing-It workout (Pitch 25), or a
 * planned one (Overload 2.0 A3b), where it is an ADDED, open-ended exercise
 * of that logged workout only. The plan (Session, SessionExercise) is never
 * written. Any active exercise the account can see (the shared library or its
 * own custom ones). One card per exercise per workout (RD-22): adding one
 * that is already there answers with it, and an open-ended one removed earlier
 * comes back. So a retry or a second tap never creates a second card.
 */
export async function addExerciseToWorkout(
  account: Account,
  input: { loggedSessionId: string; exerciseId: string },
  tx?: Db,
): Promise<AddWingItExerciseResponseDto> {
  if (!tx)
    return account.db.$transaction((t) =>
      addExerciseToWorkout(account, input, t),
    );

  await lockWorkoutForUpdate(account, tx, {
    loggedSessionId: input.loggedSessionId,
  });
  const ls = isUuid(input.loggedSessionId)
    ? await tx.loggedSession.findUnique({
        where: { id: input.loggedSessionId },
        select: { id: true, kind: true, status: true, gymId: true },
      })
    : null;
  if (!ls) throw new DomainError("not_found", NOT_FOUND);
  if (ls.status !== "in_progress")
    throw new DomainError("invalid_state_transition", FINISHED);
  return addOpenEndedExerciseInTx(account, tx, ls, input.exerciseId);
}

/** The Pitch 25 name, kept for its callers: the same add. */
export const addWingItExercise = addExerciseToWorkout;

/**
 * The add itself, for a workout the caller has locked and checked: the live
 * add above (in progress), and Edit workout (finished; OVE-320, A3b). An
 * exercise already in the workout returns its card; a removed open-ended one
 * is restored; a new card takes the next position, at most
 * WING_IT_MAX_EXERCISES open-ended cards shown. In a planned workout the new
 * card is marked added (9x) and takes the gym its exercises share.
 */
export async function addOpenEndedExerciseInTx(
  account: Account,
  tx: Db,
  ls: { id: string; kind: "planned" | "wing_it"; gymId: string | null },
  exerciseId: string,
): Promise<AddWingItExerciseResponseDto> {
  // Held already by every caller; taken again here (free) so this write can
  // never run outside the workout lock (OVE-220).
  await lockWorkoutForUpdate(account, tx, { loggedSessionId: ls.id });
  const exercise = isUuid(exerciseId)
    ? await tx.exercise.findFirst({
        where: { id: exerciseId, deletedAt: null },
        select: { id: true },
      })
    : null;
  if (!exercise) {
    throw new DomainError(
      "validation_error",
      "That exercise isn't available.",
      {
        exerciseId: "That exercise isn't available.",
      },
    );
  }

  // Position order, so the answer is the same card every time even when a
  // swap left two cards of one exercise (RD-A3b-9).
  const existing = await tx.loggedExercise.findMany({
    where: { loggedSessionId: ls.id },
    orderBy: { position: "asc" },
    select: {
      id: true,
      exerciseId: true,
      gymId: true,
      position: true,
      plannedSets: true,
      skippedAt: true,
      sets: { select: { id: true }, take: 1 },
    },
  });
  // A shown card first: a correction (OVE-319) can leave a removed card of
  // the same exercise beside the shown one, and the shown one is the answer.
  // A planned card is always shown, even marked "Didn't do".
  const same =
    existing.find(
      (e) =>
        e.exerciseId === exercise.id &&
        (e.plannedSets !== null || isShownOpenEnded(e)),
    ) ?? existing.find((e) => e.exerciseId === exercise.id);
  if (same) {
    // Only an open-ended card comes back. A planned card the lifter marked
    // "Didn't do" is answered as it is: undoing that is the card's own action.
    const hidden =
      same.plannedSets === null &&
      same.skippedAt !== null &&
      same.sets.length === 0;
    if (hidden) {
      await tx.loggedExercise.update({
        where: { id: same.id },
        data: { skippedAt: null },
      });
    }
    return {
      loggedExerciseId: same.id,
      exerciseId: exercise.id,
      added: hidden,
    };
  }
  // Only the cards the workout shows count: a removed one (marked not done,
  // nothing saved) can come back but takes no place (review #3).
  // Planned cards never count: the cap is on open-ended ones (A3b).
  if (
    existing.filter((e) => e.plannedSets === null && isShownOpenEnded(e))
      .length >= WING_IT_MAX_EXERCISES
  ) {
    throw new DomainError(
      "validation_error",
      ls.kind === "planned"
        ? `A workout takes up to ${WING_IT_MAX_EXERCISES} added exercises.`
        : `A Wing-It workout holds up to ${WING_IT_MAX_EXERCISES} exercises.`,
    );
  }
  const planned = ls.kind === "planned";
  // A planned workout's exercises share its gym (changeGym moves them
  // together); since 9x the workout row holds it too, which is all an empty
  // planned session has (RD-A3b-10). A Wing-It workout holds it itself.
  const gymId = planned ? (existing[0]?.gymId ?? ls.gymId) : ls.gymId;
  if (planned && !gymId) {
    throw new DomainError(
      "invalid_state_transition",
      "Choose a gym for this workout first.",
    );
  }
  const planned = ls.kind === "planned";
  // A planned workout's exercises share its gym (changeGym moves them
  // together); since 9x the workout row holds it too, which is all an empty
  // planned session has (RD-A3b-10). A Wing-It workout holds it itself.
  const gymId = planned ? (existing[0]?.gymId ?? ls.gymId) : ls.gymId;
  if (planned && !gymId) {
    throw new DomainError(
      "invalid_state_transition",
      "Choose a gym for this workout first.",
    );
  }
  const position = existing.reduce((m, e) => Math.max(m, e.position), -1) + 1;
  const created = await tx.loggedExercise.create({
    data: {
      userId: account.userId,
      loggedSessionId: ls.id,
      exerciseId: exercise.id,
      // No plan: the chosen exercise is what was intended (RD-19).
      plannedExerciseId: exercise.id,
      gymId,
      position,
      plannedSets: null,
      targetRepMin: null,
      targetRepMax: null,
      // Added to a planned workout (A3b, 9x): this logged workout only.
      addedAt: planned ? new Date() : null,
    },
    select: { id: true },
  });
  return { loggedExerciseId: created.id, exerciseId: exercise.id, added: true };
}

/**
 * The Add exercise picker's list: every active exercise the account can see,
 * one muscle group or all of them (the default), favorites first, each marked
 * when it is already in this workout. Read only. Null for a workout that is
 * not this account's, doesn't exist, or is finished (unless `purpose` is
 * "edit"). Planned and Wing-It workouts both (A3b).
 */
export async function getAddExerciseContext(
  account: Account,
  loggedSessionId: string,
  muscle?: string | null,
  /**
   * "edit" (OVE-320, A3b): Edit workout's Add exercise, for a FINISHED
   * workout. Without it only an open workout has a list.
   */
  purpose?: "edit" | null,
): Promise<AddExerciseContextDto | null> {
  if (!isUuid(loggedSessionId)) return null;
  const ls = await account.db.loggedSession.findUnique({
    where: { id: loggedSessionId },
    select: {
      id: true,
      kind: true,
      status: true,
      loggedExercises: {
        select: {
          exerciseId: true,
          plannedSets: true,
          skippedAt: true,
          sets: { select: { id: true }, take: 1 },
        },
      },
    },
  });
  // Only an open workout takes exercises in the workout (review #2); a
  // finished one takes them only through Edit workout (OVE-320). Planned
  // workouts too since A3b.
  const wanted = purpose === "edit" ? "complete" : "in_progress";
  if (!ls || ls.status !== wanted) return null;
  const selected = isMuscleGroup(muscle) ? muscle : "all";
  const [rows, favorites] = await Promise.all([
    account.db.exercise.findMany({
      where: {
        deletedAt: null,
        ...(selected === "all" ? {} : { primaryMuscle: selected }),
      },
      select: {
        id: true,
        name: true,
        primaryMuscle: true,
        equipmentType: true,
      },
      orderBy: { name: "asc" },
    }),
    favoriteExerciseIds(account),
  ]);
  // A planned card is in the workout even when marked "Didn't do"; an
  // open-ended one removed with no sets isn't.
  const inWorkout = new Set(
    ls.loggedExercises
      .filter((e) => e.plannedSets !== null || isShownOpenEnded(e))
      .map((e) => e.exerciseId),
  );
  return {
    loggedSessionId: ls.id,
    planned: ls.kind === "planned",
    selectedMuscle: selected,
    selectedMuscleLabel:
      selected === "all" ? WING_IT_COPY.allMuscles : muscleGroupLabel(selected),
    candidates: rows
      .map((r) => ({
        id: r.id,
        name: r.name,
        primaryMuscle: r.primaryMuscle,
        isFavorite: favorites.has(r.id),
        inWorkout: inWorkout.has(r.id),
        // Additive (Workout Corrections & Recovery): weighted or bodyweight.
        requiresExternalWeight: requiresExternalWeight(r),
      }))
      // Favorites first, name order within each group (the swap picker's).
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite)),
  };
}

/**
 * Today's Wing-It section (Pitch 25 design §6.5): the open Wing-It workout,
 * those finished today, and — with none open — the workout in progress with
 * saved sets that must be finished or resumed first. Read only.
 */
export async function getWingItToday(
  account: Account,
): Promise<WingItTodayDto> {
  const today = accountToday(account);
  const todayDate = new Date(`${today}T00:00:00.000Z`);
  const rows = await account.db.loggedSession.findMany({
    where: {
      kind: "wing_it",
      OR: [
        { status: "in_progress" },
        { status: "complete", scheduledFor: todayDate },
      ],
    },
    orderBy: [{ createdAt: "asc" }],
    select: {
      id: true,
      status: true,
      scheduledFor: true,
      gym: { select: { name: true } },
      loggedExercises: {
        select: { skippedAt: true, sets: { select: { id: true } } },
      },
    },
  });
  const summary = (r: (typeof rows)[number]): WingItSummaryDto => {
    const shown = r.loggedExercises.filter((e) => isShownOpenEnded(e));
    return {
      loggedSessionId: r.id,
      gymName: r.gym?.name ?? null,
      // Every visible card (after Finish, exactly those with sets).
      exerciseCount: shown.length,
      setsLogged: shown.reduce((n, e) => n + e.sets.length, 0),
      startedOn: toIsoDate(r.scheduledFor),
    };
  };
  const openRow = rows.find((r) => r.status === "in_progress") ?? null;
  const open = openRow ? summary(openRow) : null;
  // With a Wing-It workout open, a start resumes it: nothing blocks.
  const blockedBy = open ? null : await activeWorkout(account.db);
  return {
    open,
    finishedToday: rows.filter((r) => r.status === "complete").map(summary),
    blockedBy,
  };
}

/**
 * An open-ended exercise is shown unless it was removed (or left untouched at
 * Finish): marked not done with no sets (spec RD-23). One rule for every read.
 */
export function isShownOpenEnded(e: {
  skippedAt: Date | null;
  sets: readonly unknown[];
}): boolean {
  return e.sets.length > 0 || e.skippedAt === null;
}

/**
 * The newest workout in progress with at least one saved set — the "active"
 * workout (RD-20; the unfinished list's definition) — or null.
 */
async function activeWorkout(
  db: Db | AccountDb,
): Promise<{ loggedSessionId: string; sessionName: string } | null> {
  const row = await db.loggedSession.findFirst({
    where: {
      status: "in_progress",
      loggedExercises: { some: { sets: { some: {} } } },
    },
    orderBy: [{ scheduledFor: "desc" }, { createdAt: "desc" }],
    select: { id: true, kind: true, session: { select: { name: true } } },
  });
  if (!row) return null;
  return {
    loggedSessionId: row.id,
    sessionName:
      row.kind === "wing_it" ? WING_IT_NAME : (row.session?.name ?? "Workout"),
  };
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
