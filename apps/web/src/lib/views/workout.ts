import "server-only";
import type { Account } from "@/lib/data/account";
import { getWorkout } from "@/lib/logging/queries";
import { getOccurrenceProgression } from "@/lib/progression/queries";
import {
  resolveRequestEntitlement,
  type RequestEntitlement,
} from "@/lib/entitlements/resolve";
import type { WorkoutViewDto } from "@overload/shared/contracts/views";

/**
 * The workout view (Pitch 21c spec §9.3): the workout and each card's call,
 * read by the web's workout page now and by `GET /workouts/{id}` in 21e.
 *
 * Null when the workout doesn't exist or belongs to another account (the
 * scoped read cannot tell them apart). The entitlement is resolved once and
 * every card's call goes through the GATED occurrence reader, so a Free
 * account gets `locked` and null Pro fields. Read-only.
 */
export async function getWorkoutView(
  account: Account,
  loggedSessionId: string,
  opts: {
    /**
     * Skip the cards' calls for a finished workout (the web page redirects it
     * to history, so computing them would be wasted; review audit #7).
     */
    skipProgressionWhenComplete?: boolean;
    /**
     * Skip every card's call: the mobile app's `?fields=core` (Pitch 21e
     * RD-28), which renders none yet. The web runner never sets it.
     */
    skipProgression?: boolean;
    /**
     * The request's entitlement, when the page already checked the plan
     * (Overload 2.0 A6, `checkPlan`), so it is resolved once. Used only when
     * it belongs to this very account object; otherwise resolved here.
     */
    entitlement?: RequestEntitlement;
  } = {},
): Promise<WorkoutViewDto | null> {
  const workout = await getWorkout(account, loggedSessionId);
  if (!workout) return null;
  if (
    opts.skipProgression ||
    // Pitch 25: a Wing-It workout has no plan, so no card has a call (and
    // nothing is locked on Free).
    workout.kind === "wing_it" ||
    (opts.skipProgressionWhenComplete && workout.status === "complete")
  ) {
    return { workout, progression: [] };
  }
  // Only when the cards' calls are computed (release review #8).
  const entitlement =
    opts.entitlement && opts.entitlement.account === account
      ? opts.entitlement
      : await resolveRequestEntitlement(account);
  const entries = await Promise.all(
    workout.exercises.map(async (e) => ({
      loggedExerciseId: e.loggedExerciseId,
      progression: await getOccurrenceProgression(account, e.loggedExerciseId, {
        entitlement,
      }),
    })),
  );
  return {
    workout,
    progression: entries.flatMap((e) =>
      e.progression
        ? [{ loggedExerciseId: e.loggedExerciseId, progression: e.progression }]
        : [],
    ),
  };
}
