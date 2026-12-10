"use server";

import { refresh } from "next/cache";
import { requireAccount } from "@/lib/data/account";
import { toActionResult, type ActionResult } from "@/lib/actions/result";
import {
  editLoggedSetAndReconcile,
  editPlannedSetsAndReconcile,
  saveWorkoutEditsAndReconcile,
} from "@/lib/logging/workflows";
import type { WorkoutEdit } from "@overload/shared/contracts/requests";
import { editCardioLog } from "@/lib/cardio/cardio-logs";
import { getHistoryWeek } from "@/lib/logging/history-week";
import type { HistoryWeekDto } from "@overload/shared/contracts/history";
import { listLoggedExercises } from "@/lib/progression/logged-exercise-list";
import { checkPlan } from "@/lib/entitlements/plan-check";
import type { LoggedExerciseListDto } from "@overload/shared/contracts/exercise-history";

/**
 * Overload 2.0 A4 (RD-A4-6): History's continuous scroll reads each earlier
 * week through the existing one-week read, one week per call. Read-only and
 * Free; the week comes from the acting account's own scoped read, and the
 * requested start is only a date (an unusable one answers this week, as the
 * page does).
 */
export async function loadHistoryWeekAction(input: {
  weekStart: string;
}): Promise<ActionResult<HistoryWeekDto>> {
  const account = await requireAccount();
  return toActionResult(
    () =>
      getHistoryWeek(
        account,
        typeof input?.weekStart === "string" ? input.weekStart : null,
      ),
    "Couldn't load the earlier week.",
  );
}

/**
 * Overload 2.0 A4 (RD-A4-25): the exercise page's desktop list pane, read
 * only once the viewport is at least 1024 px wide, so a phone view of an
 * exercise never pays for the whole list and its Pro calls. Read-only; the
 * acting account comes from the auth session and the action takes no input.
 * The calls stay gated inside `listLoggedExercises` (a Free account gets no
 * `calls` field). Overload 2.0 A6 (RD-A6-45): when the plan can't be
 * checked the list is read without calls (no tag, no note) instead of
 * failing; the page beside it already shows the plan-check line.
 */
export async function loadLoggedExercisesAction(): Promise<
  ActionResult<LoggedExerciseListDto>
> {
  const account = await requireAccount();
  return toActionResult(async () => {
    const plan = await checkPlan(account, { route: "exercise-list-pane" });
    return plan.status === "resolved"
      ? listLoggedExercises(account, { entitlement: plan.entitlement })
      : listLoggedExercises(account, { calls: false });
  }, "Couldn't load your exercises.");
}

/*
 * History server actions. Past-log correction edits weight, reps, and RIR only
 * (Resolved Decision 51; RIR Logging R8). No deletion exists. Editing never replays gym baselines
 * (Decisions 53/54); the write module enforces that. After the edit commits,
 * goal completion is reconciled best-effort (Goals spec §11b): a corrected set
 * may complete an active goal; it never reopens a completed one.
 */
export async function editLoggedSetAction(input: {
  loggedSetId: string;
  /** Omit / null for a bodyweight exercise (reps only). */
  weightLbs?: number | null;
  reps: number;
  /** Omit to keep the stored RIR; null clears it (RIR Logging R9). */
  rir?: number | null;
}): Promise<ActionResult<{ ok: true }>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    await editLoggedSetAndReconcile(account, input);
    return { ok: true as const };
  }, "Couldn't update the set.");
  if (result.ok) refresh();
  return result;
}

/**
 * Correct the planned-set target on one past logged exercise when the lifter
 * cut a set on purpose (the shorter count was the real plan that day). Lowering
 * it lets a complete-but-short session count toward progression again. Scoped to
 * the one LoggedExercise; the Session template is never touched. The tag is
 * computed on read, so the corrected session re-qualifies on refresh; goal
 * completion is reconciled best-effort, exactly as for a set correction.
 */
export async function editPlannedSetsAction(input: {
  loggedExerciseId: string;
  plannedSets: number;
}): Promise<ActionResult<{ ok: true }>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    await editPlannedSetsAndReconcile(account, input);
    return { ok: true as const };
  }, "Couldn't update the planned sets.");
  if (result.ok) refresh();
  return result;
}

/**
 * Edit workout's Save changes (Workout Corrections & Recovery, OVE-320): a
 * finished workout's whole draft, applied as one change or not at all. The
 * workout stays finished; goals are reconciled once after the commit.
 */
export async function saveWorkoutEditsAction(input: {
  loggedSessionId: string;
  edits: WorkoutEdit[];
}): Promise<ActionResult<{ changed: boolean }>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    const r = await saveWorkoutEditsAndReconcile(account, input);
    return { changed: r.changed };
  }, "Couldn't save your changes. Nothing was saved.");
  if (result.ok) refresh();
  return result;
}

/**
 * Correct a cardio entry's activity and minutes (Cardio Logging R32). No
 * delete exists. Nothing downstream reads cardio, so there is nothing to
 * reconcile (R34).
 */
export async function editCardioLogAction(input: {
  cardioLogId: string;
  type: string;
  durationMin: string;
}): Promise<ActionResult<{ id: string }>> {
  const account = await requireAccount();
  const result = await toActionResult(
    () => editCardioLog(account, input),
    "Couldn't save. Your entries are still here.",
  );
  if (result.ok) refresh();
  return result;
}
