import { ActionSheetIOS } from "react-native";
import type {
  ExerciseCardDto,
  WorkoutDto,
} from "@overload/shared/contracts/logging";
import { WING_IT_COPY } from "@overload/shared/logging/wing-it";
import { CORRECTION_COPY } from "@overload/shared/logging/corrections";
import { isOpenEnded, savedWorkingSets } from "./card-model";

/**
 * What the card's More button offers (Pitch 21f design §6, RD-14). The rows
 * come only from the server's facts about this card: whether the workout is
 * in progress and whether a set is saved. The server still decides every
 * write; this only keeps a row the server would refuse off the sheet, and
 * says why.
 */
export type ExerciseAction =
  "details" | "swap" | "change" | "skip" | "fewer_sets" | "remove";

const LABELS: Record<ExerciseAction, string> = {
  details: "About this exercise",
  swap: "Swap exercise",
  // OVE-319: sets are logged, so the exercise is corrected (they move with it).
  change: CORRECTION_COPY.change,
  skip: "Didn't do this exercise",
  fewer_sets: "I meant to do fewer sets",
  // Pitch 25: the "not done" mark on a Wing-It exercise with no sets, which
  // hides it from the workout (RD-23). Nothing is lost.
  remove: WING_IT_COPY.remove,
};

/** On a card with saved sets (OVE-319): what Change exercise does. */
export const SETS_LOGGED_MESSAGE = CORRECTION_COPY.sheetMessage;

export function exerciseActions(
  card: ExerciseCardDto,
  workout: Pick<WorkoutDto, "status">,
): { actions: ExerciseAction[]; message: string | null } {
  // Pitch 21h (RD-13): reading about the exercise is always offered, first.
  // It opens the performed exercise over the workout and writes nothing.
  const changes = workoutChanges(card, workout);
  return { actions: ["details", ...changes.actions], message: changes.message };
}

function workoutChanges(
  card: ExerciseCardDto,
  workout: Pick<WorkoutDto, "status">,
): { actions: ExerciseAction[]; message: string | null } {
  if (workout.status !== "in_progress") return { actions: [], message: null };
  const anySaved = card.sets.some((s) => s.saved);
  // A Wing-It exercise (Pitch 25) was chosen, not planned: no swap, no plan
  // to shorten. With nothing saved it can be removed; once sets are logged
  // it stays, and can be changed to the right exercise (OVE-319).
  if (isOpenEnded(card)) {
    return anySaved
      ? { actions: ["change"], message: SETS_LOGGED_MESSAGE }
      : { actions: ["remove"], message: null };
  }
  if (anySaved) {
    // Short of the plan with something logged: it can be counted as planned.
    const short = fewerSetsConfirmation({
      name: card.performedExerciseName,
      plannedSets: card.plannedSets,
      savedWorkingSets: savedWorkingSets(card),
    });
    return {
      actions: short ? ["change", "fewer_sets"] : ["change"],
      message: SETS_LOGGED_MESSAGE,
    };
  }
  // Marked not done: Undo is on the card; a swap also clears the mark.
  if (card.skipped) return { actions: ["swap"], message: null };
  return { actions: ["swap", "skip"], message: null };
}

/**
 * The native action sheet for one exercise. Resolves with the chosen action,
 * or null for Cancel. An action sheet is the iOS pattern for a short list of
 * things to do to the item just tapped.
 */
export function showExerciseActions(
  card: ExerciseCardDto,
  workout: Pick<WorkoutDto, "status">,
): Promise<ExerciseAction | null> {
  const { actions, message } = exerciseActions(card, workout);
  return new Promise((resolve) => {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: card.performedExerciseName,
        message: message ?? undefined,
        options: [...actions.map((a) => LABELS[a]), "Cancel"],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: actions.includes("remove")
          ? actions.indexOf("remove")
          : undefined,
      },
      (index) => resolve(actions[index] ?? null),
    );
  });
}

/**
 * The More sheet since Overload 2.0 A3 (design §9.5, RD-A3-15): Swap,
 * Correct and Didn't do are the visible actions row, so More keeps only the
 * rarer rows: About this exercise and "I meant to do fewer sets".
 */
export function moreActions(
  card: ExerciseCardDto,
  workout: Pick<WorkoutDto, "status">,
): ExerciseAction[] {
  return exerciseActions(card, workout).actions.filter(
    (a) => a === "details" || a === "fewer_sets",
  );
}

/** The More sheet: About this exercise, and fewer sets when it applies. */
export function showMoreActions(
  card: ExerciseCardDto,
  workout: Pick<WorkoutDto, "status">,
): Promise<ExerciseAction | null> {
  const actions = moreActions(card, workout);
  return new Promise((resolve) => {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: card.performedExerciseName,
        options: [...actions.map((a) => LABELS[a]), "Cancel"],
        cancelButtonIndex: actions.length,
      },
      (index) => resolve(actions[index] ?? null),
    );
  });
}

/**
 * The one change here that can't be undone, so it asks first (design P1,
 * RD-12): count the working sets already logged as this workout's plan. The
 * number is always what was logged, so it can never drop below a saved set.
 * Null when it doesn't apply: nothing logged yet, or nothing short.
 */
export function fewerSetsConfirmation(e: {
  name: string;
  plannedSets: number;
  savedWorkingSets: number;
}): {
  title: string;
  message: string;
  confirm: string;
  plannedSets: number;
} | null {
  const n = e.savedWorkingSets;
  if (n < 1 || n >= e.plannedSets) return null;
  const sets = (count: number) => `${count} ${count === 1 ? "set" : "sets"}`;
  return {
    title: `Count ${sets(n)} as the plan for this workout?`,
    message: `${e.name} was planned for ${sets(e.plannedSets)}. This changes this workout only — your plan stays the same, and no logged set is removed. You can't raise it again.`,
    confirm: `Count ${sets(n)}`,
    plannedSets: n,
  };
}
