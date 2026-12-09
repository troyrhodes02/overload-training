import type { PlanSessionDto } from "@overload/shared/contracts/plan";
import { dayName } from "@overload/shared/plan/calendar";
import { exerciseCountLabel } from "./plan-model";

/**
 * P2 Session's words (Pitch 21h design §6 P2). Pure. A slot's words moved to
 * `builder-model.ts` with the A4b builder (`slotDetail`,
 * `slotAccessibilityLabel`; the prescription is the shared
 * `formatPrescription`).
 */

/**
 * "Monday · 5 exercises" (A4b design S1: the block's name is the back
 * button's, so it is not repeated).
 */
export function sessionContextLine(
  s: Pick<PlanSessionDto, "dayOfWeek">,
  exerciseCount: number,
): string {
  const day =
    s.dayOfWeek === null ? "Not on the schedule" : dayName(s.dayOfWeek);
  return `${day} · ${exerciseCountLabel(exerciseCount)}`;
}

export const PLAN_FOOTNOTE =
  "This is the plan. A swap, a skipped exercise, or an extra set in a workout changes that workout only.";
