"use server";

import { refresh } from "next/cache";
import { requireAccount } from "@/lib/data/account";
import { toActionResult, type ActionResult } from "@/lib/actions/result";
import {
  changeGym,
  setExerciseSkipped,
  startOrResumeWorkout,
  swapExercise,
} from "@/lib/logging/sessions";
import { type LogSetInput } from "@/lib/logging/logged-sets";
import { resolveMissedDay } from "@/lib/logging/missed-days";
import {
  rescheduleWorkout,
  skipUpcomingWorkout,
  type OccurrenceRef,
} from "@/lib/logging/schedule-adjustments";
import {
  completeWorkoutAndReconcile,
  correctExerciseAndReconcile,
  logSetAndReconcile,
} from "@/lib/logging/workflows";
import { logCardio } from "@/lib/cardio/cardio-logs";
import { addWingItExercise, startWingItWorkout } from "@/lib/logging/wing-it";

/*
 * Guided Workout Logging server actions. Each re-checks the auth session FIRST,
 * then calls a write module. LoggedSet writes flow only through
 * src/lib/logging/logged-sets.ts; no action writes the plan template.
 *
 * Goals (Pitch 6, spec §11b): after a set or a workout has COMMITTED, goal
 * completion is reconciled best-effort — outside the logging transaction, so a
 * goal problem can never fail or roll back a logged set (R30).
 */

export async function startWorkoutAction(input: {
  sessionId: string;
  scheduledFor: string;
  gymId: string;
}): Promise<ActionResult<{ loggedSessionId: string }>> {
  const account = await requireAccount();
  const result = await toActionResult(
    () => startOrResumeWorkout(account, input),
    "Couldn't start the workout. Nothing was changed.",
  );
  if (result.ok) refresh();
  return result;
}

/**
 * Pitch 25: start a Wing-It workout at a gym, or resume the open one. Never
 * touches the plan. Refused with `conflict` (details name the workout) while
 * another workout is in progress with saved sets.
 */
export async function startWingItAction(input: {
  gymId: string;
}): Promise<ActionResult<{ loggedSessionId: string; resumed: boolean }>> {
  const account = await requireAccount();
  const result = await toActionResult(
    () => startWingItWorkout(account, input),
    "Couldn't start the workout. Nothing was changed.",
  );
  if (result.ok) refresh();
  return result;
}

/** Pitch 25: add an exercise to a Wing-It workout (one card per exercise). */
export async function addWingItExerciseAction(input: {
  loggedSessionId: string;
  exerciseId: string;
}): Promise<ActionResult<{ loggedExerciseId: string; added: boolean }>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    const out = await addWingItExercise(account, input);
    return { loggedExerciseId: out.loggedExerciseId, added: out.added };
  }, "Couldn't add the exercise. Nothing was changed.");
  if (result.ok) refresh();
  return result;
}

export async function changeGymAction(input: {
  loggedSessionId: string;
  gymId: string;
}): Promise<ActionResult<{ ok: true }>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    await changeGym(account, input);
    return { ok: true as const };
  }, "Couldn't change the gym.");
  if (result.ok) refresh();
  return result;
}

export async function logSetAction(
  input: LogSetInput,
): Promise<ActionResult<{ setId: string }>> {
  const account = await requireAccount();
  const result = await toActionResult(
    async () => ({ setId: (await logSetAndReconcile(account, input)).id }),
    "Couldn't save. Your numbers are still here.",
  );
  if (result.ok) refresh();
  return result;
}

export async function swapExerciseAction(input: {
  loggedExerciseId: string;
  newExerciseId: string;
}): Promise<ActionResult<{ ok: true }>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    await swapExercise(account, input);
    return { ok: true as const };
  }, "Couldn't swap the exercise.");
  if (result.ok) refresh();
  return result;
}

/**
 * Change exercise on a card with logged sets (OVE-319), after the lifter
 * confirmed it: the sets move unchanged. Workouts in progress only; a
 * finished one is changed through Edit workout.
 */
export async function correctExerciseAction(input: {
  loggedExerciseId: string;
  exerciseId: string;
}): Promise<ActionResult<{ movedSets: number; changed: boolean }>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    const r = await correctExerciseAndReconcile(account, input);
    return { movedSets: r.movedSets, changed: r.changed };
  }, "Couldn't change the exercise.");
  if (result.ok) refresh();
  return result;
}

/** Mark a planned exercise "Didn't do" (no sets yet), or undo that. */
export async function setExerciseSkippedAction(input: {
  loggedExerciseId: string;
  skipped: boolean;
}): Promise<ActionResult<{ ok: true }>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    await setExerciseSkipped(account, input);
    return { ok: true as const };
  }, "Couldn't update the exercise.");
  if (result.ok) refresh();
  return result;
}

export async function completeWorkoutAction(input: {
  loggedSessionId: string;
}): Promise<ActionResult<{ ok: true }>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    await completeWorkoutAndReconcile(account, input);
    return { ok: true as const };
  }, "Couldn't finish the workout.");
  if (result.ok) refresh();
  return result;
}

/**
 * Resolve a missed planned day as shifted or skipped (Resolved Decisions 31–39).
 * "Log it late" is not routed here — it starts the LoggedSession for the missed
 * occurrence (via startWorkoutAction with scheduledFor = missedOn), which is the
 * real training record and resolves the missed-day detection on its own.
 */
export async function resolveMissedDayAction(input: {
  mesocycleId: string;
  missedOn: string;
  outcome: "shifted" | "skipped";
}): Promise<ActionResult<{ ok: true }>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    await resolveMissedDay(account, input);
    return { ok: true as const };
  }, "Couldn't resolve the missed day.");
  if (result.ok) refresh();
  return result;
}

/**
 * Skip a workout before (or on) its day this week (OVE-240). Recorded as the
 * existing skipped resolution; a retry changes nothing.
 */
export async function skipUpcomingWorkoutAction(input: {
  mesocycleId: string;
  sessionId: string;
  scheduledFor: string;
}): Promise<ActionResult<{ ok: true }>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    await skipUpcomingWorkout(account, input);
    return { ok: true as const };
  }, "Couldn't skip the workout. Nothing was changed.");
  if (result.ok) refresh();
  return result;
}

/**
 * Move a workout to another day of this week, or swap it with that day's
 * workout ("Train today", "Swap days"; OVE-240). States what the lifter saw,
 * so a retry changes nothing and a stale week is a conflict.
 */
export async function rescheduleWorkoutAction(input: {
  mesocycleId: string;
  sessionId: string;
  scheduledFor: string;
  from: string;
  to: string;
  occupant: OccurrenceRef | null;
}): Promise<ActionResult<{ status: "moved" | "unchanged" }>> {
  const account = await requireAccount();
  const result = await toActionResult(
    () => rescheduleWorkout(account, input),
    "Couldn't change your week. Nothing was changed.",
  );
  if (result.ok) refresh();
  return result;
}

/**
 * Record the cardio actually done for one planned occurrence (Cardio
 * Logging). Idempotent: a retry returns the existing record with
 * `alreadyLogged`. Cardio is a record only — no goal reconciliation, no
 * progression, no baseline (R34, R71).
 */
export async function logCardioAction(input: {
  mesocycleId: string;
  scheduledFor: string;
  type: string;
  durationMin: string;
}): Promise<ActionResult<{ cardioLogId: string; alreadyLogged: boolean }>> {
  const account = await requireAccount();
  const result = await toActionResult(
    () => logCardio(account, input),
    "Couldn't save. Your entries are still here.",
  );
  if (result.ok) refresh();
  return result;
}
