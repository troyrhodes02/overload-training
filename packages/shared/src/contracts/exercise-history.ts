/**
 * Pitch 21i (spec §6 E8): one exercise's history on the phone. `history` is
 * the web exercise page's own gated read (Exercise History & PR
 * Intelligence), serialized as-is: on a Free account the server has already
 * withheld the e1RM trend, the best e1RM, the rep records, the per-session
 * calls, and "Next time", and set `locked`. `goals` is the page's goals
 * section. Wire conventions: ./wire.ts.
 */
import type { ExerciseHistoryDto } from "../progression/history-types";
import type { ExerciseGoalsDto } from "./goals";
import type { Capability } from "../billing/plans";

export type {
  ExerciseHistoryDto,
  ExerciseRecordsDto,
  HistoryNextDto,
  HistoryScopeDto,
  HistoryWorkoutNextDto,
  RecordSetDto,
  SessionCallKind,
  SessionRowDto,
  TrendDto,
  TrendPointDto,
} from "../progression/history-types";

/** `GET /exercises/{exerciseId}/history?scope=&sessions=all`. */
export type ExerciseHistoryViewDto = {
  history: ExerciseHistoryDto;
  goals: ExerciseGoalsDto;
};

/** `?sessions=` value that lists every session instead of the recent ten. */
export const ALL_SESSIONS_QUERY = "sessions=all";

/**
 * Overload 2.0 A4 (spec §6.2): one lift in History → Exercises. Free values
 * only: the lifter's own logged sets and the stored machine working weight.
 * Built by `listLoggedExercises` (apps/web/src/lib/progression/
 * logged-exercise-list.ts) on read; nothing here is stored.
 */
export type LoggedExerciseListItemDto = {
  exerciseId: string;
  name: string;
  /** History never hides an archived exercise; it is listed and marked. */
  isArchived: boolean;
  /** Chooses the meta line (RD-A4-3). */
  kind: "loaded" | "machine" | "bodyweight";
  /** The latest workout date with a logged set of it (any status). */
  lastIso: string;
  /** The records' best set; for a machine, at `machine.gymId`. Null: none yet. */
  bestSet: { weightLbs: number | null; reps: number; dateIso: string } | null;
  /** Machines and cables only: the gym it was last trained at. */
  machine: {
    gymId: string | null;
    gymName: string | null;
    /** The stored GymExerciseBaseline value there; null when none. */
    workingWeightLbs: number | null;
  } | null;
  /** Its latest finished performance set a new best set (spec §4). */
  newBest: boolean;
  /** The exercise page in History, with `?gym=` for a machine. */
  historyHref: string;
};

/** A lift's call in History → Exercises (Pro). A plain hold renders no tag. */
export type LoggedExerciseCall = "progress" | "hold" | "hold_flat" | "deload";

/** `GET /history/exercises` (A4 spec §6.2). */
export type LoggedExerciseListDto = {
  /** Most recent first (by `lastIso`, then name). */
  exercises: LoggedExerciseListItemDto[];
  /**
   * Pro only (RD-A4-4): the call tag per exercise id, for the finished
   * workout each lift was most recently performed in with a plan. Absent
   * entirely on a Free account (no nulls, no per-row lock); absent for
   * Wing-It-only lifts, lifts with too little history, and a performance in
   * a scheduled-deload week (no reactive call is made that week).
   */
  calls?: Record<string, LoggedExerciseCall>;
  /** Set on a Free account when a call was withheld: one Pro note ends the list. */
  locked?: Capability | null;
};

/** The API path of History → Exercises (relative to `/api/mobile/v1`). */
export const LOGGED_EXERCISES_PATH = "/history/exercises";
