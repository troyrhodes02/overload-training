/**
 * Overload 2.0 A4b (design X1): "Add “sissy squat” as a custom exercise"
 * opens the existing New exercise modal; when it saves, the new exercise is
 * left here, and the plan's exercise picker takes it on focus and continues
 * as if it had been chosen. One slot, taken once. Holds no account data
 * beyond an id and the names already on screen.
 */
export type PlanPick = { id: string; name: string; detail: string };

let pending: PlanPick | null = null;

export function setPlanPick(pick: PlanPick): void {
  pending = pick;
}

/** The waiting pick, cleared as it is taken. */
export function takePlanPick(): PlanPick | null {
  const pick = pending;
  pending = null;
  return pick;
}
