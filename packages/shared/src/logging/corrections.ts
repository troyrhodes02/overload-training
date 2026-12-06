/**
 * Workout Corrections & Recovery: the words and rules both clients use for
 * finishing a workout, changing an exercise that has logged sets, and editing
 * a finished workout. One module, so the web and the iPhone say the same thing.
 */

import type { WorkoutEdit } from "../contracts/requests";

/** An exercise short of its plan, as the finish confirmation lists it. */
export type UnfinishedExercise = {
  name: string;
  done: number;
  planned: number;
};

export const FINISH_COPY = {
  title: "Finish workout?",
  titleUnfinished: "Finish with unfinished exercises?",
  unfinishedNote:
    "Exercises with no sets are recorded as not done. Partly logged ones keep what you logged.",
  laterNote: "You can still correct it later from History.",
  keepLogging: "Keep logging",
  finish: "Finish workout",
  finishing: "Finishing…",
} as const;

/** One unfinished exercise's line: "Seated Cable Row — 1 of 3 sets". */
export function unfinishedLine(e: UnfinishedExercise): string {
  return `${e.name} — ${e.done === 0 ? "not done" : `${e.done} of ${e.planned} sets`}`;
}

/**
 * OVE-318 (RD-10): every Finish asks first, on both clients. With unfinished
 * exercises it lists them; either way it says the workout can be corrected
 * later from History (Edit workout).
 */
export function finishConfirmation(unfinished: UnfinishedExercise[]): {
  title: string;
  /** The unfinished lines, in order (empty when nothing is unfinished). */
  lines: string[];
  /** The sentences under the list. */
  note: string;
  /** The whole body as one string (the iPhone's system alert). */
  message: string;
  cancel: string;
  confirm: string;
} {
  const lines = unfinished.map(unfinishedLine);
  const note =
    lines.length > 0
      ? `${FINISH_COPY.unfinishedNote} ${FINISH_COPY.laterNote}`
      : FINISH_COPY.laterNote;
  return {
    title: lines.length > 0 ? FINISH_COPY.titleUnfinished : FINISH_COPY.title,
    lines,
    note,
    message: lines.length > 0 ? `${lines.join("\n")}\n\n${note}` : note,
    cancel: FINISH_COPY.keepLogging,
    confirm: FINISH_COPY.finish,
  };
}

export const CORRECTION_COPY = {
  change: "Change exercise",
  cancel: "Cancel",
  pickerTitle: "Change exercise",
  instead: (current: string) => `Instead of ${current}`,
  moves: (sets: number) =>
    `${sets} logged ${sets === 1 ? "set moves" : "sets move"} with it`,
  /** The action sheet's message on a card with saved sets (iPhone). */
  sheetMessage:
    "Sets are logged. Change exercise moves them to the right exercise.",
  noMatches: "No exercises match. Try another muscle group.",
  sameLoading:
    "Choose an exercise logged the same way (with weight, or bodyweight).",
  alreadyIn: (name: string) => `${name} is already in this workout.`,
  finishedHint:
    "This workout is finished. Change it from History with Edit workout.",
} as const;

/**
 * RD-8 (owner): the confirmation before logged sets move to another exercise.
 * It names both exercises and the set count, and says the sets are kept as
 * logged.
 */
export function changeExerciseConfirmation(args: {
  from: string;
  to: string;
  sets: number;
}): { title: string; message: string; cancel: string; confirm: string } {
  const { from, to, sets } = args;
  const what = `Your ${sets} logged ${sets === 1 ? "set moves" : "sets move"} to ${to}.`;
  return {
    title: `Change ${from} to ${to}?`,
    message: `${what} Weights, reps, RIR, and times stay exactly as logged.`,
    cancel: CORRECTION_COPY.cancel,
    confirm: CORRECTION_COPY.change,
  };
}

/** At most this many edits in one Save changes (spec RD-19, input sanity). */
export const WORKOUT_EDIT_MAX_EDITS = 100;

export const EDIT_COPY = {
  editWorkout: "Edit workout",
  editing: (session: string, date: string) => `Editing ${session} · ${date}`,
  nothingUntilSave: "Nothing changes until you save.",
  save: "Save changes",
  saving: "Saving…",
  cancel: "Cancel",
  addSet: "Add set",
  addExercise: "Add exercise",
  changedFrom: (name: string) => `Changed from ${name}`,
  notDone: "not done",
  notDoneHint: "Logging sets here marks it as done.",
  edited: "edited",
  newSet: "new",
  removeDraftSet: "Remove",
  discardTitle: "Discard your changes?",
  discardMessage: "Nothing you changed here will be saved.",
  keepEditing: "Keep editing",
  discard: "Discard changes",
  nothingSaved: "Nothing was saved.",
  conflict:
    "This workout changed somewhere else. Nothing was saved. Reload to see the latest, then make your changes again.",
  reload: "Reload",
  saved: "Changes saved.",
  unreadable: "Those changes couldn't be read. Nothing was saved.",
  addNeedsSet: "Log at least one set for each exercise you add.",
  footerNote:
    "Edit workout corrects exercises and adds sets. Nothing is deleted.",
} as const;

const isStr = (v: unknown): v is string => typeof v === "string" && v !== "";
const isNum = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const optNum = (v: unknown) => v === undefined || v === null || isNum(v);

/**
 * The shape of a Save changes request (OVE-320, spec §8): a non-empty list
 * of at most WORKOUT_EDIT_MAX_EDITS known edits with typed fields, naming no
 * exercise or set twice, where every added exercise also gets a set. Values
 * (weight, reps, RIR, set numbers) and ownership are the server's to check;
 * this only refuses what can't be read.
 */
export function parseWorkoutEdits(
  raw: unknown,
): { ok: true; edits: WorkoutEdit[] } | { ok: false; message: string } {
  const bad = { ok: false as const, message: EDIT_COPY.unreadable };
  if (!Array.isArray(raw) || raw.length === 0) return bad;
  if (raw.length > WORKOUT_EDIT_MAX_EDITS) return bad;
  const edits: WorkoutEdit[] = [];
  const seen = new Set<string>();
  const once = (key: string) => {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
  for (const e of raw as unknown[]) {
    if (typeof e !== "object" || e === null) return bad;
    const r = e as Record<string, unknown>;
    switch (r.kind) {
      case "change_exercise":
        if (!isStr(r.loggedExerciseId) || !isStr(r.exerciseId)) return bad;
        if (!once(`change:${r.loggedExerciseId}`)) return bad;
        edits.push({
          kind: "change_exercise",
          loggedExerciseId: r.loggedExerciseId,
          exerciseId: r.exerciseId,
        });
        break;
      case "add_exercise":
        if (!isStr(r.exerciseId)) return bad;
        if (!once(`add:${r.exerciseId}`)) return bad;
        edits.push({ kind: "add_exercise", exerciseId: r.exerciseId });
        break;
      case "edit_set":
        if (!isStr(r.loggedSetId) || !isNum(r.reps)) return bad;
        if (!optNum(r.weightLbs) || !optNum(r.rir)) return bad;
        if (!once(`edit:${r.loggedSetId}`)) return bad;
        edits.push({
          kind: "edit_set",
          loggedSetId: r.loggedSetId,
          weightLbs: (r.weightLbs as number | null | undefined) ?? null,
          reps: r.reps,
          rir: r.rir as number | null | undefined,
        });
        break;
      case "add_set": {
        const byRow = isStr(r.loggedExerciseId);
        const byExercise = isStr(r.exerciseId);
        if (byRow === byExercise) return bad; // exactly one target
        if (!isNum(r.setNumber) || !isNum(r.reps)) return bad;
        if (!optNum(r.weightLbs) || !optNum(r.rir)) return bad;
        const target = byRow
          ? `row:${r.loggedExerciseId}`
          : `ex:${r.exerciseId}`;
        if (!once(`set:${target}:${r.setNumber}`)) return bad;
        edits.push({
          kind: "add_set",
          ...(byRow
            ? { loggedExerciseId: r.loggedExerciseId as string }
            : { exerciseId: r.exerciseId as string }),
          setNumber: r.setNumber,
          weightLbs: (r.weightLbs as number | null | undefined) ?? null,
          reps: r.reps,
          rir: (r.rir as number | null | undefined) ?? null,
        });
        break;
      }
      default:
        return bad;
    }
  }
  // An added exercise always arrives with a set: a finished workout never
  // gains an empty card (spec RD-16).
  for (const e of edits) {
    if (
      e.kind === "add_exercise" &&
      !edits.some((s) => s.kind === "add_set" && s.exerciseId === e.exerciseId)
    ) {
      return { ok: false, message: EDIT_COPY.addNeedsSet };
    }
  }
  return { ok: true, edits };
}

/**
 * At most this many sets beyond the plan in one planned exercise (input
 * sanity; the server's set-number rule in logged-sets.ts uses this same
 * value). An open-ended (Wing-It) exercise has no plan and no such cap.
 */
export const MAX_EXTRA_SETS = 10;

/** Whether Add set can offer another row (review finding 3). */
export function canAddDraftSet(
  plannedSets: number | null,
  taken: readonly number[],
): boolean {
  return (
    plannedSets === null ||
    nextDraftSetNumber(plannedSets, taken) <= plannedSets + MAX_EXTRA_SETS
  );
}

/**
 * The next set number Edit workout's Add set gives a section (OVE-320): a
 * planned exercise fills its missing planned sets first, then extras in
 * sequence; an open-ended (Wing-It) one counts on from its last set. The same
 * rule the server's set-number check applies, so a draft never sends a gap.
 */
export function nextDraftSetNumber(
  plannedSets: number | null,
  taken: readonly number[],
): number {
  const used = new Set(taken);
  if (plannedSets !== null) {
    for (let n = 1; n <= plannedSets; n++) if (!used.has(n)) return n;
  }
  return Math.max(plannedSets ?? 0, 0, ...taken) + 1;
}
