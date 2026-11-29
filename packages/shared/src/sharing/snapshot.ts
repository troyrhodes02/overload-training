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
import { PLAN_NAME_MAX, REPS_MAX } from "../plan/validation";
import type { WorkoutShareKindValue } from "../enums";
import { SHARE_MAX_EXERCISES, SHARE_MAX_SETS } from "./limits";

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

export type ShareSnapshot = {
  v: typeof SHARE_SNAPSHOT_VERSION;
  kind: WorkoutShareKindValue;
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
  kind: WorkoutShareKindValue,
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
export function canonicalSnapshot(snapshot: ShareSnapshot): string {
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
