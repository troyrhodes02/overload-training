/**
 * Edit workout's draft (Workout Corrections & Recovery, OVE-320): the rules
 * both clients use to hold a finished workout's draft and turn it into the
 * edits Save changes sends. Pure; no React, no I/O.
 */
import type { LoggedWorkoutDetailDto } from "../contracts/logging";
import type { WorkoutEdit } from "../contracts/requests";
import type { MuscleGroupValue } from "../exercises/taxonomy";
import { checkLoggedReps } from "./reps";
import { checkWeightLbs } from "./weight";
import { nextDraftSetNumber } from "./corrections";

export type DraftValues = { weight: string; reps: string; rir: number | null };
export type DraftSet = DraftValues & {
  key: string;
  loggedSetId: string | null;
  setNumber: number;
  original: DraftValues | null;
};
export type DraftExercise = {
  key: string;
  /** Null for an exercise added in this draft. */
  loggedExerciseId: string | null;
  exerciseId: string;
  /** What it was when the page loaded; null for an added one. */
  original: {
    exerciseId: string;
    name: string;
    requiresExternalWeight: boolean;
  } | null;
  name: string;
  primaryMuscle: MuscleGroupValue | null;
  requiresExternalWeight: boolean;
  /** Null for an open-ended (Wing-It) exercise. */
  plannedSets: number | null;
  notDone: boolean;
  archived: boolean;
  /**
   * Overload 2.0 A3b: added to a planned workout (this workout only), either
   * earlier or in this draft. Never on a Wing-It workout's exercise.
   */
  added?: boolean;
  sets: DraftSet[];
};

export type RowErrors = { weight?: string; reps?: string; row?: string };

const asNumber = (v: string) => (v.trim() === "" ? Number.NaN : Number(v));
const blank = (s: DraftValues) =>
  s.weight.trim() === "" && s.reps.trim() === "";
const sameWeight = (a: string, b: string) =>
  a.trim() === "" && b.trim() === "" ? true : asNumber(a) === asNumber(b);
const sameValues = (a: DraftValues, b: DraftValues) =>
  sameWeight(a.weight, b.weight) &&
  asNumber(a.reps) === asNumber(b.reps) &&
  a.rir === b.rir;

/** The draft as the page loaded it. */
export function initialDraft(detail: LoggedWorkoutDetailDto): DraftExercise[] {
  return detail.exercises.map((ex) => ({
    key: ex.loggedExerciseId,
    loggedExerciseId: ex.loggedExerciseId,
    exerciseId: ex.exerciseId,
    original: {
      exerciseId: ex.exerciseId,
      name: ex.performedName,
      requiresExternalWeight: ex.requiresExternalWeight,
    },
    name: ex.performedName,
    primaryMuscle: ex.primaryMuscle ?? null,
    requiresExternalWeight: ex.requiresExternalWeight,
    plannedSets: ex.openEnded ? null : ex.plannedSets,
    notDone: ex.skipped,
    archived: ex.archived,
    added: ex.added === true,
    sets: ex.sets.map((s) => {
      const values = {
        weight: s.weightLbs === null ? "" : String(s.weightLbs),
        reps: String(s.reps),
        rir: s.rir,
      };
      return {
        key: s.loggedSetId,
        loggedSetId: s.loggedSetId,
        setNumber: s.setNumber,
        ...values,
        original: values,
      };
    }),
  }));
}

export function isEdited(s: DraftSet): boolean {
  return s.original !== null && !sameValues(s, s.original);
}

/** A new row left empty after the last filled one is simply not saved. */
export function ignoredBlank(ex: DraftExercise, i: number): boolean {
  const s = ex.sets[i]!;
  if (s.loggedSetId || !blank(s)) return false;
  return ex.sets.slice(i + 1).every((t) => !t.loggedSetId && blank(t));
}

/** The shared field rules, for a new or changed row (design §6.6). */
export function rowErrors(ex: DraftExercise, i: number): RowErrors | null {
  const s = ex.sets[i]!;
  if (s.loggedSetId && !isEdited(s)) return null;
  if (ignoredBlank(ex, i)) return null;
  const errors: RowErrors = {};
  if (ex.requiresExternalWeight) {
    const w = checkWeightLbs(asNumber(s.weight));
    if (!w.ok) errors.weight = w.message;
  }
  const r = checkLoggedReps(asNumber(s.reps));
  if (!r.ok) errors.reps = r.message;
  return Object.keys(errors).length > 0 ? errors : null;
}

/** The draft as the edits Save changes sends (spec §8). */
export function buildEdits(draft: DraftExercise[]): WorkoutEdit[] {
  const edits: WorkoutEdit[] = [];
  const values = (ex: DraftExercise, s: DraftSet) => ({
    weightLbs: ex.requiresExternalWeight ? asNumber(s.weight) : null,
    reps: asNumber(s.reps),
    rir: s.rir,
  });
  for (const ex of draft) {
    const filled = ex.sets.filter(
      (s, i) => !s.loggedSetId && !ignoredBlank(ex, i),
    );
    if (ex.loggedExerciseId === null) {
      if (filled.length === 0) continue; // an added exercise left empty
      edits.push({ kind: "add_exercise", exerciseId: ex.exerciseId });
      for (const s of filled) {
        edits.push({
          kind: "add_set",
          exerciseId: ex.exerciseId,
          setNumber: s.setNumber,
          ...values(ex, s),
        });
      }
      continue;
    }
    if (ex.original && ex.exerciseId !== ex.original.exerciseId) {
      edits.push({
        kind: "change_exercise",
        loggedExerciseId: ex.loggedExerciseId,
        exerciseId: ex.exerciseId,
      });
    }
    for (const s of ex.sets) {
      if (s.loggedSetId && isEdited(s)) {
        edits.push({
          kind: "edit_set",
          loggedSetId: s.loggedSetId,
          ...values(ex, s),
        });
      }
    }
    for (const s of filled) {
      edits.push({
        kind: "add_set",
        loggedExerciseId: ex.loggedExerciseId,
        setNumber: s.setNumber,
        ...values(ex, s),
      });
    }
  }
  return edits;
}

/** New rows numbered in order after a removal, so the draft never has a gap. */
export function renumberNew(ex: DraftExercise): DraftSet[] {
  const taken = ex.sets.filter((s) => s.loggedSetId).map((s) => s.setNumber);
  return ex.sets.map((s) => {
    if (s.loggedSetId) return s;
    const n = nextDraftSetNumber(ex.plannedSets, taken);
    taken.push(n);
    return { ...s, setNumber: n };
  });
}
