/**
 * Workout Corrections & Recovery: the words and rules both clients use for
 * finishing a workout, changing an exercise that has logged sets, and editing
 * a finished workout. One module, so the web and the iPhone say the same thing.
 */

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
