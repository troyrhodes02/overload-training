import "server-only";
import type { Account } from "@/lib/data/account";
import {
  can,
  entitlementFor,
  type RequestEntitlement,
} from "@/lib/entitlements/resolve";
import type {
  LoggedExerciseCall,
  LoggedExerciseListDto,
} from "@overload/shared/contracts/exercise-history";
import { getOccurrenceProgression } from "./queries";

/**
 * Overload 2.0 A4 — the Pro call tags of History → Exercises (RD-A4-4,
 * amended; spec §6.2). Gated: the capability is checked by name before any
 * call is read, and a Free account's answer carries no `calls` field at all
 * (not nulls, not a per-row lock), only `locked` when a call was withheld.
 *
 * Each tag is the call of the lift's most recent finished performance with
 * a full prescription (planned sets and target reps; a Wing-It or added
 * exercise has none), read through the GATED occurrence reader
 * (`getOccurrenceProgression`, the card and summary's own path), so it is the
 * call that workout led to and a scheduled-deload week suppresses it exactly
 * as the engine does. No ungated builder is used here
 * (progression-gate-guards.test.ts).
 *
 * `targets` holds only the lifts that could have a call, as decided by
 * `listLoggedExercises` from Free data alone (at least
 * MIN_QUALIFYING_SESSIONS finished planned performances). So a Free account
 * sees the note only when a call is really being withheld, and a Pro read
 * skips lifts the engine could not judge.
 *
 * Cost: one gated occurrence read per target, which is two scoped queries
 * (the occurrence's `findUnique` and the exercise's planned-performance
 * `findMany` in `gatherRows`), plus one entitlement resolution for the whole
 * list. Each exercise is a single target, so no exercise's rows are read
 * twice. Batching further would mean calling the ungated builders directly
 * from a mobile-reachable read, which the gating guard forbids, so it is
 * left at that (history-exercises.int.test.ts pins the read count).
 */

/** At most this many occurrence reads run at once (the data is small). */
const CONCURRENCY = 4;

export async function getExerciseListCalls(
  account: Account,
  targets: readonly { exerciseId: string; loggedExerciseId: string }[],
  opts: { entitlement?: RequestEntitlement } = {},
): Promise<Pick<LoggedExerciseListDto, "calls" | "locked">> {
  const resolved = await entitlementFor(account, opts.entitlement);
  if (!can(resolved, "progression_insights")) {
    // Something is withheld only when some lift has enough planned history
    // for a call (decided from Free data by the caller; the Entitlement
    // Audit: no note standing in for missing data). Nothing Pro is read.
    return targets.length > 0 ? { locked: "progression_insights" } : {};
  }
  // Pass the resolved entitlement on as this account's own, so each gated
  // read sees the same answer without resolving it again.
  const entitlement: RequestEntitlement = { account, resolved };
  const calls: Record<string, LoggedExerciseCall> = {};
  for (let i = 0; i < targets.length; i += CONCURRENCY) {
    const batch = targets.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map((t) =>
        getOccurrenceProgression(account, t.loggedExerciseId, { entitlement }),
      ),
    );
    batch.forEach((t, j) => {
      const p = results[j];
      // No call: not found, open-ended, locked, a scheduled-deload week
      // (reactive evaluation is suppressed), or too little history.
      if (!p || p.locked || p.scheduledDeloadWeek) return;
      if (p.tag === "progress") calls[t.exerciseId] = "progress";
      else if (p.tag === "deload") calls[t.exerciseId] = "deload";
      else if (p.tag === "stalled") calls[t.exerciseId] = "hold_flat";
      else if (!p.insufficientNote && p.recommendation !== null) {
        calls[t.exerciseId] = "hold";
      }
    });
  }
  return { calls };
}
