import type { EquipmentValue } from "../exercises/taxonomy";
import { EQUIPMENT_LABELS } from "../exercises/taxonomy";
import { LOGGED_REPS_MAX } from "./reps";
import { WEIGHT_LBS_MAX } from "./weight";

/**
 * Stepper increments for the inline set editor (Overload 2.0 OD-13, A3
 * workout spec RD-A3-12). A step only changes what one tap on − or + does:
 * typing any valid weight always works, nothing here is a training rule, and
 * the engine's recommendation step (progression/config.ts) is unchanged.
 *
 * Pure: no I/O. Both clients use it, so a step is the same on web and iPhone.
 */

export type WeightSteps = {
  /** The steps the step chip offers, smallest first. */
  options: readonly number[];
  /** The step a card starts with. */
  suggested: number;
};

const FREE_BAR: WeightSteps = { options: [2.5, 5, 10], suggested: 5 };
const SMALL_LOAD: WeightSteps = { options: [1, 2.5, 5, 10], suggested: 5 };

/**
 * Steps by equipment. Pin-loaded machines move a plate at a time (usually
 * 10 lb); plate-loaded machines a pair of plates; barbells, EZ bars and cables
 * the smallest common change (2.5 lb a side, or one stack pin); dumbbells and
 * kettlebells the next size up.
 */
const BY_EQUIPMENT: Record<EquipmentValue, WeightSteps> = {
  barbell: FREE_BAR,
  ez_bar: FREE_BAR,
  dumbbell: { options: [2.5, 5, 10], suggested: 5 },
  kettlebell: { options: [5, 10], suggested: 5 },
  cable: FREE_BAR,
  machine: { options: [5, 10, 15, 20], suggested: 10 },
  plate_loaded: { options: [5, 10, 25], suggested: 10 },
  bodyweight: FREE_BAR,
  band: SMALL_LOAD,
  medicine_ball: SMALL_LOAD,
  exercise_ball: SMALL_LOAD,
  foam_roller: SMALL_LOAD,
  other: SMALL_LOAD,
};

/** The steps for an exercise's equipment; an older server sends none. */
export function weightSteps(
  equipment: EquipmentValue | null | undefined,
): WeightSteps {
  return (equipment && BY_EQUIPMENT[equipment]) || FREE_BAR;
}

/** The step chip's sheet title: "Barbell: 5 lb suggested". */
export function stepSuggestionLine(
  equipment: EquipmentValue | null | undefined,
): string {
  const { suggested } = weightSteps(equipment);
  const name = equipment ? EQUIPMENT_LABELS[equipment] : "This exercise";
  return `${name}: ${formatStep(suggested)} lb suggested`;
}

/** "2.5", "5", "10": a step as written on the chip. */
export function formatStep(step: number): string {
  return String(step);
}

/**
 * "± 5" on the chip (OVE-340): the field beside it already names the unit,
 * so the chip shows the number only. Its spoken name keeps the unit
 * (`stepSpoken`: "Weight step, 5 pounds").
 */
export function stepChipLabel(step: number): string {
  return `± ${formatStep(step)}`;
}

/** The reps stepper's middle label: always one rep, unit in the field. */
export const REPS_STEP_LABEL = "± 1";

/** Spoken by the chip and the steppers: "5 pounds". */
export function stepSpoken(step: number): string {
  return `${formatStep(step)} ${step === 1 ? "pound" : "pounds"}`;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Typed weight text → a number, or null for empty or unreadable text. */
export function readWeight(text: string | null | undefined): number | null {
  const t = (text ?? "").trim().replace(",", ".");
  if (t === "" || t === "." || !/^\d*\.?\d*$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/**
 * One tap of − (−1) or + (+1) on the weight, or null when the tap does
 * nothing: below the step, above the largest storable weight, or − on an
 * empty box. + on an empty box starts at one step. The result keeps at most
 * two decimals, the stored precision.
 */
export function stepWeight(
  text: string | null | undefined,
  step: number,
  direction: 1 | -1,
): number | null {
  const current = readWeight(text);
  if (current === null) return direction === 1 ? step : null;
  const next = round2(current + direction * step);
  if (next <= 0 || next > WEIGHT_LBS_MAX) return null;
  return next;
}

/**
 * One tap of − or + on the reps, or null when it does nothing. Reps are never
 * offered on their own (Faster Logging UX R7): an empty box stays empty until
 * the lifter acts, and + on it starts at `start` (the bottom of the planned
 * range, or 1 with no plan) because the lifter asked for a number.
 */
export function stepReps(
  text: string | null | undefined,
  direction: 1 | -1,
  start = 1,
): number | null {
  const t = (text ?? "").trim();
  if (t === "") return direction === 1 ? Math.max(1, start) : null;
  if (!/^\d+$/.test(t)) return null;
  const next = Number(t) + direction;
  if (next < 1 || next > LOGGED_REPS_MAX) return null;
  return next;
}
