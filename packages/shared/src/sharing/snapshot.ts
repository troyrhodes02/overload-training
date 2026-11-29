/**
 * The workout-share snapshot (Pitch 27 spec §4, RD-2): the ONLY thing a share
 * carries. A frozen, minimal description of one workout — its title, its
 * exercises in order, and per exercise the set count (and, for a template,
 * the planned rep range). Never a weight, reps, RIR, date, gym, record, tag,
 * e1RM, or any id of the sender's rows: a library exercise is named by its
 * shared library id; a custom exercise travels as its definition only.
 *
 * `parseShareSnapshot` is strict: unknown keys anywhere are refused, so a
 * future writer cannot widen what a share exposes without changing this file.
 *
 * Pure: no database, framework, or server dependency.
 */
import { isEquipment, isMuscleGroup } from "../exercises/taxonomy";
import type { EquipmentValue, MuscleGroupValue } from "../exercises/taxonomy";
import { EXERCISE_NAME_MAX } from "../exercises/validation";
import { CARDIO_MINUTES_MAX, CARDIO_TYPE_MAX } from "../cardio/validation";
import { SPLIT_TYPES, type SplitTypeValue } from "../plan/presets";
import { LENGTH_WEEKS_MAX, PLAN_NAME_MAX, REPS_MAX } from "../plan/validation";
import {
  SHARE_BLOCK_MAX_CARDIO,
  SHARE_BLOCK_MAX_ENTRIES,
  SHARE_BLOCK_MAX_SESSIONS,
  SHARE_MAX_EXERCISES,
  SHARE_MAX_SETS,
} from "./limits";

export const SHARE_SNAPSHOT_VERSION = 1;

export type ShareExerciseRef =
  | { library: string }
  | {
      custom: {
        name: string;
        primaryMuscle: MuscleGroupValue;
        equipmentType: EquipmentValue;
      };
    };

export type ShareSnapshotExercise = {
  ref: ShareExerciseRef;
  /** The name shown in the preview (the library name, or the custom name). */
  name: string;
  primaryMuscle: MuscleGroupValue;
  equipmentType: EquipmentValue;
  /** Planned sets (template) or saved sets (structure), 1..SHARE_MAX_SETS. */
  sets: number;
  /** Template only: the planned rep range. Absent on a structure. */
  repMin?: number;
  repMax?: number;
};

/** One workout's kinds (27A). A block (27B) has its own shape below. */
export type WorkoutSnapshotKind = "template" | "structure";

export type ShareSnapshot = {
  v: typeof SHARE_SNAPSHOT_VERSION;
  kind: WorkoutSnapshotKind;
  title: string;
  exercises: ShareSnapshotExercise[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function onlyKeys(o: Record<string, unknown>, allowed: string[]): boolean {
  return Object.keys(o).every((k) => allowed.includes(k));
}

function text(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length >= 1 && t.length <= max ? t : null;
}

function whole(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max
    ? v
    : null;
}

function parseRef(raw: unknown): ShareExerciseRef | null {
  if (!isObject(raw)) return null;
  if ("library" in raw) {
    if (!onlyKeys(raw, ["library"])) return null;
    return typeof raw.library === "string" && UUID.test(raw.library)
      ? { library: raw.library.toLowerCase() }
      : null;
  }
  if ("custom" in raw) {
    if (!onlyKeys(raw, ["custom"]) || !isObject(raw.custom)) return null;
    const c = raw.custom;
    if (!onlyKeys(c, ["name", "primaryMuscle", "equipmentType"])) return null;
    const name = text(c.name, EXERCISE_NAME_MAX);
    if (
      !name ||
      !isMuscleGroup(c.primaryMuscle) ||
      !isEquipment(c.equipmentType)
    )
      return null;
    return {
      custom: {
        name,
        primaryMuscle: c.primaryMuscle,
        equipmentType: c.equipmentType,
      },
    };
  }
  return null;
}

function parseExercise(
  raw: unknown,
  kind: WorkoutSnapshotKind,
): ShareSnapshotExercise | null {
  if (!isObject(raw)) return null;
  const keys = ["ref", "name", "primaryMuscle", "equipmentType", "sets"];
  if (
    !onlyKeys(raw, kind === "template" ? [...keys, "repMin", "repMax"] : keys)
  )
    return null;
  const ref = parseRef(raw.ref);
  const name = text(raw.name, EXERCISE_NAME_MAX);
  const sets = whole(raw.sets, 1, SHARE_MAX_SETS);
  if (
    !ref ||
    !name ||
    sets === null ||
    !isMuscleGroup(raw.primaryMuscle) ||
    !isEquipment(raw.equipmentType)
  )
    return null;
  const base = {
    ref,
    name,
    primaryMuscle: raw.primaryMuscle,
    equipmentType: raw.equipmentType,
    sets,
  };
  if (kind === "structure") return base;
  const repMin = whole(raw.repMin, 1, REPS_MAX);
  const repMax = whole(raw.repMax, 1, REPS_MAX);
  if (repMin === null || repMax === null || repMax < repMin) return null;
  return { ...base, repMin, repMax };
}

/** The stored JSON → a snapshot, or null when anything is off. */
export function parseShareSnapshot(raw: unknown): ShareSnapshot | null {
  if (!isObject(raw) || !onlyKeys(raw, ["v", "kind", "title", "exercises"]))
    return null;
  if (raw.v !== SHARE_SNAPSHOT_VERSION) return null;
  if (raw.kind !== "template" && raw.kind !== "structure") return null;
  const kind = raw.kind;
  const title = text(raw.title, PLAN_NAME_MAX);
  if (!title || !Array.isArray(raw.exercises)) return null;
  if (raw.exercises.length < 1 || raw.exercises.length > SHARE_MAX_EXERCISES)
    return null;
  const exercises: ShareSnapshotExercise[] = [];
  for (const e of raw.exercises) {
    const parsed = parseExercise(e, kind);
    if (!parsed) return null;
    exercises.push(parsed);
  }
  return { v: SHARE_SNAPSHOT_VERSION, kind, title, exercises };
}

/** Stable JSON of a snapshot (keys sorted), the input of its version hash. */
/**
 * Pitch 27B: a whole training block's structure (spec §3, RD-32). Plan
 * content only: the block's name, length, deload cadence, and split label;
 * each session with its weekday (null = not on the schedule) and its
 * exercises as template entries; and planned cardio. Never a start date,
 * status, gym, logged value, or any id of the sender's.
 */
export type BlockSnapshotSession = {
  name: string;
  /** Monday (1) … Sunday (7); null = not on the schedule. */
  dayOfWeek: number | null;
  exercises: ShareSnapshotExercise[];
};

export type BlockSnapshotCardio = {
  dayOfWeek: number;
  type: string;
  durationMin: number;
};

export type BlockSnapshot = {
  v: typeof SHARE_SNAPSHOT_VERSION;
  kind: "block";
  title: string;
  lengthWeeks: number;
  deloadEveryWeeks: number;
  splitType: SplitTypeValue;
  sessions: BlockSnapshotSession[];
  cardio: BlockSnapshotCardio[];
};

export type AnySnapshot = ShareSnapshot | BlockSnapshot;

/** Monday (1) … Sunday (7), as Session.dayOfWeek and PlannedCardio store it. */
function day(v: unknown): number | null {
  return whole(v, 1, 7);
}

function parseBlockSession(raw: unknown): BlockSnapshotSession | null {
  if (!isObject(raw) || !onlyKeys(raw, ["name", "dayOfWeek", "exercises"]))
    return null;
  const name = text(raw.name, PLAN_NAME_MAX);
  const dayOfWeek = raw.dayOfWeek === null ? null : day(raw.dayOfWeek);
  if (!name || (raw.dayOfWeek !== null && dayOfWeek === null)) return null;
  if (!Array.isArray(raw.exercises)) return null;
  if (raw.exercises.length > SHARE_MAX_EXERCISES) return null;
  const exercises: ShareSnapshotExercise[] = [];
  for (const e of raw.exercises) {
    const parsed = parseExercise(e, "template");
    if (!parsed) return null;
    exercises.push(parsed);
  }
  return { name, dayOfWeek, exercises };
}

function parseBlockCardio(raw: unknown): BlockSnapshotCardio | null {
  if (!isObject(raw) || !onlyKeys(raw, ["dayOfWeek", "type", "durationMin"]))
    return null;
  const dayOfWeek = day(raw.dayOfWeek);
  const type = text(raw.type, CARDIO_TYPE_MAX);
  const durationMin = whole(raw.durationMin, 1, CARDIO_MINUTES_MAX);
  if (dayOfWeek === null || !type || durationMin === null) return null;
  return { dayOfWeek, type, durationMin };
}

/** Strict, like parseShareSnapshot: any unknown key or bad value refuses it. */
export function parseBlockSnapshot(raw: unknown): BlockSnapshot | null {
  if (
    !isObject(raw) ||
    !onlyKeys(raw, [
      "v",
      "kind",
      "title",
      "lengthWeeks",
      "deloadEveryWeeks",
      "splitType",
      "sessions",
      "cardio",
    ])
  )
    return null;
  if (raw.v !== SHARE_SNAPSHOT_VERSION || raw.kind !== "block") return null;
  const title = text(raw.title, PLAN_NAME_MAX);
  const lengthWeeks = whole(raw.lengthWeeks, 1, LENGTH_WEEKS_MAX);
  const deloadEveryWeeks = whole(raw.deloadEveryWeeks, 1, LENGTH_WEEKS_MAX);
  const splitType = (SPLIT_TYPES as readonly unknown[]).includes(raw.splitType)
    ? (raw.splitType as SplitTypeValue)
    : null;
  if (!title || lengthWeeks === null || deloadEveryWeeks === null || !splitType)
    return null;
  if (!Array.isArray(raw.sessions) || !Array.isArray(raw.cardio)) return null;
  if (raw.sessions.length < 1 || raw.sessions.length > SHARE_BLOCK_MAX_SESSIONS)
    return null;
  if (raw.cardio.length > SHARE_BLOCK_MAX_CARDIO) return null;
  const sessions: BlockSnapshotSession[] = [];
  const days = new Set<number>();
  let entries = 0;
  for (const r of raw.sessions) {
    const parsed = parseBlockSession(r);
    if (!parsed) return null;
    // One session per weekday, as in every plan (Pitch 3).
    if (parsed.dayOfWeek !== null) {
      if (days.has(parsed.dayOfWeek)) return null;
      days.add(parsed.dayOfWeek);
    }
    entries += parsed.exercises.length;
    sessions.push(parsed);
  }
  if (entries < 1 || entries > SHARE_BLOCK_MAX_ENTRIES) return null;
  const cardio: BlockSnapshotCardio[] = [];
  for (const r of raw.cardio) {
    const parsed = parseBlockCardio(r);
    if (!parsed) return null;
    cardio.push(parsed);
  }
  return {
    v: SHARE_SNAPSHOT_VERSION,
    kind: "block",
    title,
    lengthWeeks,
    deloadEveryWeeks,
    splitType,
    sessions,
    cardio,
  };
}

/** Any share's snapshot: a workout (27A) or a block (27B). */
export function parseAnySnapshot(raw: unknown): AnySnapshot | null {
  if (isObject(raw) && raw.kind === "block") return parseBlockSnapshot(raw);
  return parseShareSnapshot(raw);
}

/** Every exercise entry of a snapshot, in order (a block's across sessions). */
export function snapshotExercises(
  snapshot: AnySnapshot,
): ShareSnapshotExercise[] {
  return snapshot.kind === "block"
    ? snapshot.sessions.flatMap((s) => s.exercises)
    : snapshot.exercises;
}

export function canonicalSnapshot(snapshot: AnySnapshot): string {
  const sort = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sort);
    if (isObject(v))
      return Object.fromEntries(
        Object.keys(v)
          .sort()
          .filter((k) => v[k] !== undefined)
          .map((k) => [k, sort(v[k])]),
      );
    return v;
  };
  return JSON.stringify(sort(snapshot));
}

/** The key identifying the same exercise across refs (custom: by definition). */
export function shareRefKey(ref: ShareExerciseRef): string {
  if ("library" in ref) return `library:${ref.library}`;
  return `custom:${ref.custom.name.trim().toLowerCase()}|${ref.custom.primaryMuscle}|${ref.custom.equipmentType}`;
}
