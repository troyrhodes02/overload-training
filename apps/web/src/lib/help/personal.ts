import "server-only";
import { cache } from "react";
import type { Account } from "@/lib/data/account";
import { getExercise } from "@/lib/exercises/queries";
import { listMesocyclesForHome } from "@/lib/plan/queries";

/**
 * Help's two personal facts on the signed-in web (Overload 2.0 A5, spec
 * §6.3, §8.7; RD-A5-21). Both read only the acting account's own data
 * through the scoped reads the app already has, and neither is ever used on
 * the public Help pages. A failed read shows the general words, never an
 * error.
 */

/** The active block's name and deload cadence, or null with no active block. */
export const getHelpBlockFact = cache(async function getHelpBlockFact(
  account: Account,
): Promise<{ everyWeeks: number; blockName: string } | null> {
  try {
    const { active } = await listMesocyclesForHome(account);
    return active
      ? { everyWeeks: active.deloadEveryWeeks, blockName: active.name }
      : null;
  } catch {
    return null;
  }
});

/**
 * The lift a help article was opened for (`?exercise=<uuid>`): the shared
 * library or the account's own custom exercise. Another account's custom
 * exercise, or any other id, resolves to nothing (the scoped read answers
 * not-found), and the article shows its general link.
 */
export async function getHelpExercise(
  account: Account,
  exerciseId: string | undefined,
): Promise<{ exerciseId: string; exerciseName: string } | null> {
  if (!exerciseId) return null;
  try {
    const exercise = await getExercise(account, exerciseId);
    return exercise
      ? { exerciseId: exercise.id, exerciseName: exercise.name }
      : null;
  } catch {
    return null;
  }
}
