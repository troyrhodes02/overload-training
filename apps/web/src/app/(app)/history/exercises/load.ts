import "server-only";
import type { Account } from "@/lib/data/account";
import type { RequestEntitlement } from "@/lib/entitlements/resolve";
import { getExercise } from "@/lib/exercises/queries";
import { getExerciseGoals } from "@/lib/goals/queries";
import { getExerciseHistory } from "@/lib/progression/history-queries";

type Params = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

/**
 * The exercise page's reads (A4 RD-A4-11), shared by `/history/exercises`
 * (the desktop detail of the first row), `/history/exercises/[id]` and the
 * library's `/exercises/[id]` (Overload 2.0 A6, RD-A6-45): the exercise
 * (archived included, for history), its gated history for the requested
 * scope, and its goals. All account-scoped; another account's id is not
 * found.
 *
 * `planUnknown` (A6, spec §8.2): the page could not check the plan, so the
 * history is gated with no capabilities and `locked` is cleared; the page
 * then draws no Pro tile or segment. `entitlement` is the page's checked one,
 * so it is resolved once.
 */
export async function loadExercisePage(
  account: Account,
  id: string,
  sp: Params,
  opts: { planUnknown?: boolean; entitlement?: RequestEntitlement } = {},
) {
  const exercise = await getExercise(account, id);
  if (!exercise) return null;
  const [history, goals] = await Promise.all([
    getExerciseHistory(account, exercise.id, {
      scope: first(sp.gym) ?? null,
      allSessions: first(sp.sessions) === "all",
      ...(opts.planUnknown
        ? { planUnknown: true }
        : { entitlement: opts.entitlement }),
    }),
    getExerciseGoals(account, exercise.id),
  ]);
  if (!history) return null;
  return { exercise, history, goals };
}
