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
  if (card.openEnded === true) return openEndedSchemeLine(workingSetsDone(card));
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
 * Up next: the first exercise after this one that still has sets to log,
 * else the first such one before it, else none (everything is logged or
 * marked). A Wing-It workout has no plan to follow, so it has no Up next.
 */
export function upNextIndex(
  exercises: readonly Card[],
  index: number,
): number | null {
  for (let i = index + 1; i < exercises.length; i++)
    if (waiting(exercises[i])) return i;
  for (let i = 0; i < index; i++) if (waiting(exercises[i])) return i;
  return null;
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
export function prefillHint(offer: Offer | null, typed: boolean): string | null {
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
