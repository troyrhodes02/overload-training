import "server-only";
import { DomainError, isUuid } from "@/lib/actions/result";
import type { AccountDb } from "@/lib/data/account-db";
import { WING_IT_NAME } from "@overload/shared/logging/wing-it";
import { PLAN_NAME_MAX } from "@overload/shared/plan/validation";
import {
  SHARE_MAX_EXERCISES,
  SHARE_MAX_SETS,
} from "@overload/shared/sharing/limits";
import {
  SHARE_SNAPSHOT_VERSION,
  shareRefKey,
  type ShareExerciseRef,
  type ShareSnapshot,
  type ShareSnapshotExercise,
} from "@overload/shared/sharing/snapshot";
import { SHARE_COPY } from "@overload/shared/sharing/copy";

/**
 * Snapshot builders (Pitch 27 spec §7.3, RD-2). Each reads ONE of the acting
 * account's workouts through the scoped client and keeps only what a share
 * may carry: the title, exercise identity (a library id, or a custom
 * exercise's definition), order, and the set count — plus, for a template,
 * the planned rep range.
 *
 * The selects below deliberately never name a weight, reps, RIR, date, gym,
 * goal, record, or any id of the account's own rows: what isn't read can't
 * leak. tests/unit/sharing-snapshot-guard.test.ts keeps it that way.
 */

type ExerciseFacts = {
  id: string;
  name: string;
  isCustom: boolean;
  primaryMuscle: ShareSnapshotExercise["primaryMuscle"];
  equipmentType: ShareSnapshotExercise["equipmentType"];
};

const exerciseSelect = {
  id: true,
  name: true,
  isCustom: true,
  primaryMuscle: true,
  equipmentType: true,
} as const;

function refOf(e: ExerciseFacts): ShareExerciseRef {
  return e.isCustom
    ? {
        custom: {
          name: e.name,
          primaryMuscle: e.primaryMuscle,
          equipmentType: e.equipmentType,
        },
      }
    : { library: e.id };
}

function title(name: string): string {
  return name.trim().slice(0, PLAN_NAME_MAX);
}

function capped(
  rows: ShareSnapshotExercise[],
  emptyMessage: string,
): ShareSnapshotExercise[] {
  if (rows.length === 0) {
    throw new DomainError("validation_error", emptyMessage);
  }
  if (rows.length > SHARE_MAX_EXERCISES) {
    throw new DomainError(
      "validation_error",
      `A shared workout holds up to ${SHARE_MAX_EXERCISES} exercises.`,
    );
  }
  return rows;
}

/** A planned session of the account → a template snapshot. */
export async function templateSnapshot(
  db: AccountDb,
  sessionId: string,
): Promise<{ snapshot: ShareSnapshot; sourceSessionId: string }> {
  const session = isUuid(sessionId)
    ? await db.session.findUnique({
        where: { id: sessionId },
        select: {
          id: true,
          name: true,
          sessionExercises: {
            orderBy: [{ position: "asc" }, { createdAt: "asc" }],
            select: {
              plannedSets: true,
              targetRepMin: true,
              targetRepMax: true,
              exercise: { select: exerciseSelect },
            },
          },
        },
      })
    : null;
  if (!session) {
    throw new DomainError("not_found", "That session doesn't exist.");
  }
  const exercises = capped(
    session.sessionExercises.map((se) => ({
      ref: refOf(se.exercise),
      name: se.exercise.name,
      primaryMuscle: se.exercise.primaryMuscle,
      equipmentType: se.exercise.equipmentType,
      sets: Math.min(SHARE_MAX_SETS, se.plannedSets),
      repMin: se.targetRepMin,
      repMax: se.targetRepMax,
    })),
    SHARE_COPY.emptySession,
  );
  return {
    snapshot: {
      v: SHARE_SNAPSHOT_VERSION,
      kind: "template",
      title: title(session.name),
      exercises,
    },
    sourceSessionId: session.id,
  };
}

/**
 * A FINISHED workout of the account → a structure snapshot: each performed
 * exercise that has at least one saved set, in workout order, with its count
 * of saved sets (extras included). The same exercise twice (a swap onto an
 * exercise already in the workout) is merged at its first position with the
 * sets summed (RD-25), because a recipient's workout holds one card per
 * exercise. Only `sets: { select: { id } }` is read — never a value.
 */
export async function structureSnapshot(
  db: AccountDb,
  loggedSessionId: string,
): Promise<{ snapshot: ShareSnapshot; sourceLoggedSessionId: string }> {
  const ls = isUuid(loggedSessionId)
    ? await db.loggedSession.findUnique({
        where: { id: loggedSessionId },
        select: {
          id: true,
          kind: true,
          status: true,
          session: { select: { name: true } },
          loggedExercises: {
            orderBy: [{ position: "asc" }, { createdAt: "asc" }],
            select: {
              exercise: { select: exerciseSelect },
              sets: { select: { id: true } },
            },
          },
        },
      })
    : null;
  if (!ls) throw new DomainError("not_found", "That workout doesn't exist.");
  if (ls.status !== "complete") {
    throw new DomainError(
      "invalid_state_transition",
      "Finish this workout before sharing its structure.",
    );
  }
  const merged = new Map<string, ShareSnapshotExercise>();
  for (const le of ls.loggedExercises) {
    if (le.sets.length === 0) continue;
    const ref = refOf(le.exercise);
    const key = shareRefKey(ref);
    const prior = merged.get(key);
    if (prior) {
      prior.sets = Math.min(SHARE_MAX_SETS, prior.sets + le.sets.length);
      continue;
    }
    merged.set(key, {
      ref,
      name: le.exercise.name,
      primaryMuscle: le.exercise.primaryMuscle,
      equipmentType: le.exercise.equipmentType,
      sets: Math.min(SHARE_MAX_SETS, le.sets.length),
    });
  }
  const exercises = capped(
    [...merged.values()],
    "This workout has no saved sets to share.",
  );
  const name =
    ls.kind === "wing_it" ? WING_IT_NAME : (ls.session?.name ?? "Workout");
  return {
    snapshot: {
      v: SHARE_SNAPSHOT_VERSION,
      kind: "structure",
      title: title(name),
      exercises,
    },
    sourceLoggedSessionId: ls.id,
  };
}
