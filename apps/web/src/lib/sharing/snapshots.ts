import "server-only";
import { DomainError, isUuid } from "@/lib/actions/result";
import type { AccountDb } from "@/lib/data/account-db";
import { WING_IT_NAME } from "@overload/shared/logging/wing-it";
import { PLAN_NAME_MAX } from "@overload/shared/plan/validation";
import {
  SHARE_BLOCK_MAX_CARDIO,
  SHARE_BLOCK_MAX_ENTRIES,
  SHARE_BLOCK_MAX_SESSIONS,
  SHARE_MAX_EXERCISES,
  SHARE_MAX_SETS,
} from "@overload/shared/sharing/limits";
import {
  SHARE_SNAPSHOT_VERSION,
  shareRefKey,
  type AnySnapshot,
  type BlockSnapshot,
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

/**
 * Pitch 27B — one of the account's BLOCKS → a block snapshot (spec §5,
 * RD-32): its name, length, deload cadence, and split label; every session
 * (scheduled days first, Monday → Sunday, then the unscheduled ones in plan
 * order) with its exercises as template entries; and its planned cardio.
 * Plan content only: never the start date, status, a gym, or any logged row.
 */
export async function blockSnapshot(
  db: AccountDb,
  mesocycleId: string,
): Promise<{ snapshot: BlockSnapshot; sourceMesocycleId: string }> {
  const m = isUuid(mesocycleId)
    ? await db.mesocycle.findUnique({
        where: { id: mesocycleId },
        select: {
          id: true,
          name: true,
          lengthWeeks: true,
          deloadEveryWeeks: true,
          splitType: true,
          sessions: {
            orderBy: [{ position: "asc" }, { createdAt: "asc" }],
            select: {
              name: true,
              dayOfWeek: true,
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
          },
          plannedCardio: {
            orderBy: [{ dayOfWeek: "asc" }, { createdAt: "asc" }],
            select: { dayOfWeek: true, type: true, durationMin: true },
          },
        },
      })
    : null;
  if (!m) throw new DomainError("not_found", "That block doesn't exist.");
  const sessions = [...m.sessions]
    .sort((a, b) => (a.dayOfWeek ?? 8) - (b.dayOfWeek ?? 8))
    .map((sn) => ({
      name: title(sn.name),
      dayOfWeek: sn.dayOfWeek,
      exercises: sn.sessionExercises.map((se) => ({
        ref: refOf(se.exercise),
        name: se.exercise.name,
        primaryMuscle: se.exercise.primaryMuscle,
        equipmentType: se.exercise.equipmentType,
        sets: Math.min(SHARE_MAX_SETS, se.plannedSets),
        repMin: se.targetRepMin,
        repMax: se.targetRepMax,
      })),
    }));
  const entries = sessions.reduce((n, sn) => n + sn.exercises.length, 0);
  if (entries === 0) {
    throw new DomainError("validation_error", SHARE_COPY.emptyBlock);
  }
  if (
    sessions.length > SHARE_BLOCK_MAX_SESSIONS ||
    entries > SHARE_BLOCK_MAX_ENTRIES ||
    m.plannedCardio.length > SHARE_BLOCK_MAX_CARDIO ||
    sessions.some((sn) => sn.exercises.length > SHARE_MAX_EXERCISES)
  ) {
    throw new DomainError(
      "validation_error",
      `A shared block holds up to ${SHARE_BLOCK_MAX_SESSIONS} workouts of up to ${SHARE_MAX_EXERCISES} exercises each.`,
    );
  }
  return {
    snapshot: {
      v: SHARE_SNAPSHOT_VERSION,
      kind: "block",
      title: title(m.name),
      lengthWeeks: m.lengthWeeks,
      deloadEveryWeeks: m.deloadEveryWeeks,
      splitType: m.splitType,
      sessions,
      cardio: m.plannedCardio.map((c) => ({
        dayOfWeek: c.dayOfWeek,
        type: c.type,
        durationMin: c.durationMin,
      })),
    },
    sourceMesocycleId: m.id,
  };
}

/** What a share or an invitation is made from (27A + 27B). */
export type ShareSource =
  | { kind: "template"; sessionId: string }
  | { kind: "structure"; loggedSessionId: string }
  | { kind: "block"; mesocycleId: string };

/** Parse untrusted input (a form or a request body) into a share source. */
export function parseShareSource(raw: unknown): ShareSource {
  const o = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  if (o.kind === "template" && typeof o.sessionId === "string") {
    return { kind: "template", sessionId: o.sessionId };
  }
  if (o.kind === "structure" && typeof o.loggedSessionId === "string") {
    return { kind: "structure", loggedSessionId: o.loggedSessionId };
  }
  if (o.kind === "block" && typeof o.mesocycleId === "string") {
    return { kind: "block", mesocycleId: o.mesocycleId };
  }
  throw new DomainError("validation_error", "Choose a workout to share.", {
    kind: "Send template with sessionId, structure with loggedSessionId, or block with mesocycleId.",
  });
}

/** Build the snapshot for any source, with the source row's id. */
export async function buildSnapshot(
  db: AccountDb,
  source: ShareSource,
): Promise<{ snapshot: AnySnapshot; sourceId: string }> {
  if (source.kind === "template") {
    const b = await templateSnapshot(db, source.sessionId);
    return { snapshot: b.snapshot, sourceId: b.sourceSessionId };
  }
  if (source.kind === "structure") {
    const b = await structureSnapshot(db, source.loggedSessionId);
    return { snapshot: b.snapshot, sourceId: b.sourceLoggedSessionId };
  }
  const b = await blockSnapshot(db, source.mesocycleId);
  return { snapshot: b.snapshot, sourceId: b.sourceMesocycleId };
}
