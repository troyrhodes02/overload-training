import type { ExerciseCardDto } from "../contracts/logging";
import { formatRepTarget } from "../plan/rep-target";
import { formatWeight, type Offer } from "./set-entry";
import { openEndedSchemeLine } from "./wing-it";

/**
 * The workout screen's navigation words (Overload 2.0 A3 workout, design
 * §9): the card's set ring, each exercise's state in All exercises, Up next,
 * and the Log set button. Pure, and read only from the server's card fields,
 * so both clients say the same thing and nothing here is a training rule.
 */

type Card = Pick<
  ExerciseCardDto,
  | "sets"
  | "plannedSets"
  | "plannedRepRange"
  | "skipped"
  | "performedArchived"
  | "openEnded"
  | "requiresExternalWeight"
  | "isGymVariable"
  | "weightContext"
  | "suggestedWeightLbs"
  | "performedExerciseName"
>;

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/** Saved working (not extra) sets. */
export function workingSetsDone(card: Pick<Card, "sets">): number {
  return card.sets.filter((s) => s.saved && !s.extra).length;
}

export type ExerciseState =
  "done" | "in_progress" | "todo" | "not_done" | "unavailable";

/**
 * Where an exercise stands. A Wing-It exercise always has an open row, so it
 * is never "done": it is in progress once a set is saved.
 */
export function exerciseState(card: Card): ExerciseState {
  if (card.skipped) return "not_done";
  const done = workingSetsDone(card);
  if (card.performedArchived && !card.sets.some((s) => s.saved))
    return "unavailable";
  if (card.openEnded === true) return done > 0 ? "in_progress" : "todo";
  if (done >= card.plannedSets) return "done";
  return done > 0 ? "in_progress" : "todo";
}

/** The status column of All exercises: "2 of 3 sets", "Done", "Not done". */
export function exerciseStatusLabel(card: Card): string {
  const state = exerciseState(card);
  if (state === "not_done") return "Not done";
  if (state === "unavailable") return "Needs a substitute";
  if (card.openEnded === true)
    return openEndedSchemeLine(workingSetsDone(card));
  if (state === "done") return "Done";
  return `${workingSetsDone(card)} of ${plural(card.plannedSets, "set", "sets")}`;
}

/**
 * The card's ring: saved working sets over planned ("1 of 3"). None for a
 * Wing-It exercise (no plan) or one marked not done.
 */
export function exerciseRing(card: Card): {
  done: number;
  planned: number;
  value: string;
  of: string;
  ariaLabel: string;
} | null {
  if (card.openEnded === true || card.skipped || card.plannedSets < 1)
    return null;
  const done = Math.min(workingSetsDone(card), card.plannedSets);
  return {
    done,
    planned: card.plannedSets,
    value: String(done),
    of: `of ${card.plannedSets}`,
    ariaLabel: `${done} of ${card.plannedSets} sets logged`,
  };
}

/** "3 × 6–8", or the Wing-It line ("2 sets logged"). */
export function targetLine(card: Card): string {
  if (card.openEnded === true)
    return openEndedSchemeLine(card.sets.filter((s) => s.saved).length);
  return `${card.plannedSets} × ${formatRepTarget(
    card.plannedRepRange.min,
    card.plannedRepRange.max,
  )}`;
}

/** "Exercise 2 of 4". */
export function exercisePositionLabel(index: number, total: number): string {
  return `Exercise ${index + 1} of ${total}`;
}

function waiting(card: Card): boolean {
  const s = exerciseState(card);
  return s === "todo" || s === "in_progress";
}

/**
 * Up next: the first exercise after this one that still has sets to log, or
 * none. It never wraps back to the start (OVE-340): at the end of the
 * workout the last card says so instead (`endOfWorkout`), and earlier
 * exercises stay one tap away in All exercises and Previous. A Wing-It
 * workout has no plan to follow, so it has no Up next.
 */
export function upNextIndex(
  exercises: readonly Card[],
  index: number,
): number | null {
  for (let i = index + 1; i < exercises.length; i++)
    if (waiting(exercises[i])) return i;
  return null;
}

const listNames = (names: string[]): string =>
  names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/**
 * The finish confirmation's list (OVE-318), shared by both clients and the
 * end-of-workout note so they always agree (OVE-340 review): every exercise
 * not marked not done with fewer saved working sets than planned. An
 * open-ended exercise is short of nothing; one with no sets is listed so the
 * lifter knows it will be recorded as not done.
 */
export function unfinishedExercises(
  exercises: readonly Pick<
    Card,
    "sets" | "plannedSets" | "skipped" | "openEnded" | "performedExerciseName"
  >[],
): { index: number; name: string; done: number; planned: number }[] {
  return exercises
    .map((e, index) => ({ e, index }))
    .filter(({ e }) => !e.skipped)
    .map(({ e, index }) => {
      const done = workingSetsDone(e);
      const planned = e.openEnded === true ? Math.max(done, 1) : e.plannedSets;
      return { index, name: e.performedExerciseName, done, planned };
    })
    .filter((e) => e.done < e.planned);
}

/**
 * The end-of-workout note (OVE-340), in place of Up next once nothing ahead
 * is left to log: on the last card, or on an earlier one whose later
 * exercises are all done (the forward action is then Finish, and the note
 * says why). It names only the other exercises still to log, in the finish
 * confirmation's words, and never finishes the workout: Finish keeps its
 * confirmation. None on a Wing-It workout (its next step is Add exercise or
 * Finish).
 */
export function endOfWorkout(
  exercises: readonly Card[],
  index: number,
  wingIt: boolean,
): { title: string; message: string; unfinished: number } | null {
  if (wingIt || exercises.length === 0) return null;
  if (upNextIndex(exercises, index) !== null) return null;
  const unfinished = unfinishedExercises(exercises);
  const others = unfinished.filter((e) => e.index !== index).map((e) => e.name);
  const title = "End of workout";
  if (others.length > 0) {
    const n = others.length;
    return {
      title,
      message: `${plural(n, "other exercise still has", "other exercises still have")} sets to log: ${listNames(others)}. Go back from All exercises, or finish when you're ready.`,
      unfinished: n,
    };
  }
  return {
    title,
    message:
      unfinished.length > 0
        ? "This is the last one to log. Finish when you're done."
        : "Everything is logged. Finish when you're ready.",
    unfinished: 0,
  };
}

/**
 * Up next's detail: the target, and the weight the server trusts for it
 * ("130 lb here" at this gym for a machine or cable; "185 lb last time"
 * otherwise). Never a weight the server didn't send as trusted.
 */
export function upNextDetail(card: Card): string {
  const parts = [targetLine(card)];
  if (
    card.requiresExternalWeight &&
    card.weightContext === "trusted" &&
    card.suggestedWeightLbs !== null
  ) {
    parts.push(
      `${formatWeight(card.suggestedWeightLbs)} lb ${card.isGymVariable ? "here" : "last time"}`,
    );
  }
  return parts.join(" · ");
}

/**
 * The editor's hint beside "SET 2 · NOW": where the weight came from, while
 * the box still holds the offer. Nothing once the lifter types.
 */
export function prefillHint(
  offer: Offer | null,
  typed: boolean,
): string | null {
  if (typed || !offer) return null;
  return offer.source.kind === "previous_set"
    ? `Pre-filled from set ${offer.source.setNumber}`
    : "Pre-filled from last time";
}

/**
 * The Log set button's value ("185 × 8", "12 reps"), once the editor holds a
 * readable weight and reps; null while it doesn't, and the button then reads
 * "Log set 2" alone.
 */
export function logSetValue(
  weight: number | null,
  reps: string,
  needsWeight: boolean,
): string | null {
  const r = /^\d+$/.test(reps.trim()) ? Number(reps.trim()) : null;
  if (r === null || r < 1) return null;
  if (!needsWeight) return plural(r, "rep", "reps");
  if (weight === null || weight <= 0) return null;
  return `${formatWeight(weight)} × ${r}`;
}

/** "Log set 2, 185 pounds for 8 reps": the button's spoken name. */
export function logSetSpoken(
  setNumber: number,
  weight: number | null,
  reps: string,
  needsWeight: boolean,
): string {
  const value = logSetValue(weight, reps, needsWeight);
  if (!value) return `Log set ${setNumber}`;
  const r = Number(reps.trim());
  return needsWeight && weight !== null
    ? `Log set ${setNumber}, ${formatWeight(weight)} pounds for ${plural(r, "rep", "reps")}`
    : `Log set ${setNumber}, ${plural(r, "rep", "reps")}`;
}

export type WorkoutActionKey = "swap" | "correct" | "didntDo" | "addExercise";

export type WorkoutAction = {
  key: WorkoutActionKey;
  /** The visible caption under the icon. */
  label: string;
  /** The full name a screen reader speaks ("Didn't do this exercise"). */
  spoken: string;
  enabled: boolean;
  /** Why it is disabled, spoken as its hint (RD-A3-15). Null when enabled. */
  reason: string | null;
};

/**
 * The four soft actions under the card (OD-2, RD-A3-10, RD-A3-15), in their
 * fixed order, from the server's facts about the card only. The server still
 * decides every write; this keeps an action it would refuse disabled, with its
 * reason, so the row never jumps. Add exercise is listed on every workout
 * since A3b (on a planned one, for that workout only). `wingIt` is kept in
 * the signature for callers; no action depends on it now.
 */
export function workoutActions(
  card: Pick<Card, "sets" | "skipped" | "openEnded">,
  workout: { wingIt: boolean; inProgress: boolean },
): WorkoutAction[] {
  const anySaved = card.sets.some((s) => s.saved);
  const openEnded = card.openEnded === true;
  const closed = !workout.inProgress
    ? "This workout is finished. Change it from History."
    : null;
  const act = (
    key: WorkoutActionKey,
    label: string,
    reason: string | null,
    spoken = label,
  ): WorkoutAction => {
    const why = closed ?? reason;
    return { key, label, spoken, enabled: why === null, reason: why };
  };
  const actions: WorkoutAction[] = [
    act(
      "swap",
      "Swap",
      openEnded
        ? "Remove it and add the one you're doing instead."
        : anySaved
          ? "Swap is for an exercise with no logged sets. Use Correct."
          : null,
      "Swap exercise",
    ),
    act(
      "correct",
      "Correct",
      anySaved
        ? null
        : "Correct is for an exercise with logged sets. Use Swap before the first set.",
      "Correct exercise",
    ),
    act(
      "didntDo",
      openEnded ? "Remove" : "Didn't do",
      anySaved
        ? "This exercise has logged sets, so it counts as done."
        : card.skipped
          ? "Already marked not done. Undo is on the card."
          : null,
      openEnded ? "Remove from workout" : "Didn't do this exercise",
    ),
  ];
  // Every workout (Overload 2.0 A3b): on a planned one the exercise is added
  // to this workout only, never to the plan. Always fourth, so the row never
  // jumps (RD-A3-15).
  actions.push(act("addExercise", "Add exercise", null));
  return actions;
}

type DetailForSummary = {
  sessionName: string;
  dateLabel: string;
  gymName: string | null;
  exercises: {
    plannedSets: number;
    openEnded?: boolean;
    skipped: boolean;
    sets: { extra: boolean }[];
  }[];
};

/**
 * The summary's header (design §9.8): "Upper B complete", "Northside ·
 * Thu, Dec 10 · 12 sets", and the ring of working sets over the planned sets
 * of the exercises that were done (one marked not done isn't counted short).
 * A Wing-It exercise's plan is what was logged. Read from the record only.
 */
export function summaryHeader(detail: DetailForSummary): {
  title: string;
  meta: string;
  ring: {
    done: number;
    planned: number;
    value: string;
    of: string;
    ariaLabel: string;
  };
} {
  let done = 0;
  let planned = 0;
  let all = 0;
  for (const e of detail.exercises) {
    const working = e.sets.filter((s) => !s.extra).length;
    all += e.sets.length;
    done += working;
    if (e.skipped && e.sets.length === 0) continue;
    planned +=
      e.openEnded === true ? working : Math.max(e.plannedSets, working);
  }
  return {
    title: `${detail.sessionName} complete`,
    meta: [detail.gymName, detail.dateLabel, plural(all, "set", "sets")]
      .filter(Boolean)
      .join(" · "),
    ring: {
      done,
      planned,
      value: String(done),
      of: `of ${planned}`,
      ariaLabel: `${done} of ${planned} sets logged`,
    },
  };
}
