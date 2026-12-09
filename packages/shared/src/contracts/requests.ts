/**
 * Request bodies for the mobile API's writes (implemented in 21c onward). Ids
 * that name the target travel in the path; the acting account comes from the
 * verified token, never from a body. The server validates every field with
 * the shared parsers (one rule set for both clients) and refuses anything
 * else with `validation_error`.
 */
import type { Appearance } from "../appearance/appearance";
import type { EquipmentValue, MuscleGroupValue } from "../exercises/taxonomy";
import type { FeedbackCategoryValue } from "../feedback/validation";
import type {
  ResolvableMissedDayOutcome,
  SplitTypeValue,
  TourOutcomeValue,
} from "../enums";
import type { IsoDate } from "./wire";

/**
 * `weightLbs` is the external load. A bodyweight exercise (requiresExternalWeight
 * false) logs reps only: omit it or pass null. It is stored as NULL — never 0,
 * never a fake positive number, never a guessed bodyweight.
 *
 * `rir` is the optional reps in reserve (RIR Logging & Autoregulation R4):
 * omitted or null is stored as NULL ("not recorded") — never 0.
 */
export type LogSetInput = {
  loggedExerciseId: string;
  setNumber: number;
  weightLbs?: number | null;
  reps: number;
  rir?: number | null;
};

/**
 * `rir`: undefined leaves the stored value unchanged, so a payload without it
 * can never silently erase it; null clears it to "not recorded"; 0..4 sets it
 * (R9).
 */
export type EditLoggedSetInput = {
  loggedSetId: string;
  weightLbs?: number | null;
  reps: number;
  rir?: number | null;
};

/** `PUT /logged-exercises/{loggedExerciseId}/sets/{setNumber}`. */
export type LogSetRequest = Omit<LogSetInput, "loggedExerciseId" | "setNumber">;

/** `PATCH /sets/{loggedSetId}`. */
export type EditLoggedSetRequest = Omit<EditLoggedSetInput, "loggedSetId">;

/** `POST /workouts`: start, or resume the workout already started for this occurrence. */
export type StartWorkoutRequest = {
  sessionId: string;
  scheduledFor: IsoDate;
  gymId: string;
};

/** `PUT /workouts/{loggedSessionId}/gym`. */
export type ChangeGymRequest = { gymId: string };

/** `PUT /logged-exercises/{loggedExerciseId}/exercise`. */
export type SwapExerciseRequest = { newExerciseId: string };

/** `PUT /logged-exercises/{loggedExerciseId}/skipped`. */
export type SetSkippedRequest = { skipped: boolean };

/** `PATCH /logged-exercises/{loggedExerciseId}/planned-sets`. */
export type EditPlannedSetsRequest = { plannedSets: number };

/** `PUT /mesocycles/{mesocycleId}/missed-days/{missedOn}`. */
export type ResolveMissedDayRequest = { outcome: ResolvableMissedDayOutcome };

/** `PUT /mesocycles/{mesocycleId}/cardio-logs/{scheduledFor}`. */
export type LogCardioRequest = { type: string; durationMin: number };

/** `PATCH /cardio-logs/{cardioLogId}`. */
export type EditCardioLogRequest = { type: string; durationMin: number };

/** `POST /goals` (with an `Idempotency-Key` header). */
export type CreateGoalRequest = {
  exerciseId: string;
  /** Required for a machine or cable exercise; null otherwise. */
  gymId: string | null;
  targetWeightLbs: number;
  targetReps: number;
};

/** `POST /gyms` (with an `Idempotency-Key` header). */
export type CreateGymRequest = { name: string; address: string | null };

/** `POST /exercises` (with an `Idempotency-Key` header). */
export type CreateCustomExerciseRequest = {
  name: string;
  primaryMuscle: MuscleGroupValue;
  equipmentType: EquipmentValue;
  secondaryMuscles: MuscleGroupValue[];
};

/** `PUT /exercises/{exerciseId}/favorite`. */
export type SetFavoriteRequest = { isFavorite: boolean };

/**
 * `PUT /exercises/{exerciseId}/archived` and `PUT /gyms/{gymId}/archived`
 * (Pitch 21h): an absolute value, so a retry writes nothing more. Only the
 * account's own custom exercises and gyms; `false` is the archive's Undo.
 */
export type SetArchivedRequest = { archived: boolean };

/** `PUT /me/profile`: a full replace. */
export type UpdateProfileRequest = {
  firstName: string;
  lastName: string;
  username: string;
  timeZone: string;
};

/** `PUT /me/appearance`. */
export type UpdateAppearanceRequest = { appearance: Appearance };

/** `PUT /me/tour/outcome`. */
export type TourOutcomeRequest = { outcome: TourOutcomeValue };

/** `POST /feedback` (multipart; screenshots are file parts). */
export type FeedbackRequest = {
  category: FeedbackCategoryValue;
  message: string;
};

/** `POST /me/delete`: confirmed with the current password (the web form's field). */
export type DeleteAccountRequest = { password: string };

/**
 * `POST /api/mobile/v1/accounts` (Pitch 21d, public and version-gated): the
 * web signup's fields, with no invite code. The server runs the same signUp
 * module and every one of its defenses. `challengeToken` is the Turnstile
 * token when app config asks for a challenge. `timeZone` is the device's IANA
 * zone; an invalid one falls back to the server default.
 */
export type SignUpRequest = {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  timeZone: string;
  challengeToken?: string | null;
};

/**
 * `POST /api/mobile/v1/password-reset` (Pitch 21d, public and version-gated).
 * Every well-formed request that passes the challenge gets the identical
 * answer, whether or not the email has an account.
 */
export type PasswordResetRequest = {
  email: string;
  challengeToken?: string | null;
};

/** `PUT /logged-exercises/{loggedExerciseId}/correction` (OVE-319). */
export type CorrectExerciseRequest = { exerciseId: string };

/**
 * One change in an Edit workout draft (OVE-320, spec §8). The server applies
 * a save's edits in a fixed order — change exercise, add exercise, edit set,
 * add set — whatever order they arrive in.
 */
export type WorkoutEdit =
  | { kind: "change_exercise"; loggedExerciseId: string; exerciseId: string }
  /** Wing-It workouts only. */
  | { kind: "add_exercise"; exerciseId: string }
  | {
      kind: "edit_set";
      loggedSetId: string;
      /** Null or omitted for a bodyweight set. */
      weightLbs?: number | null;
      reps: number;
      /** Null or omitted = not recorded. */
      rir?: number | null;
    }
  | {
      kind: "add_set";
      /** The exercise's row — or, for one added in the same save, `exerciseId`. */
      loggedExerciseId?: string;
      exerciseId?: string;
      setNumber: number;
      weightLbs?: number | null;
      reps: number;
      rir?: number | null;
    };

/** `POST /workouts/{loggedSessionId}/edits` (OVE-320), with an Idempotency-Key. */
export type SaveWorkoutEditsRequest = { edits: WorkoutEdit[] };

/*
 * Overload 2.0 A4b — the plan builder (spec §10). Numbers are JSON numbers; a
 * string where a number belongs is a shape error. Every value is then checked
 * by the shared plan parsers, exactly as on the web. Ids in the path; never
 * an account.
 */

/** `POST /mesocycles` (keyed): a new draft. A preset adds named, empty sessions. */
export type CreateBlockRequest = {
  name: string;
  splitType: SplitTypeValue;
  lengthWeeks: number;
  deloadEveryWeeks: number;
  startDate?: IsoDate | null;
};

/** `PUT /mesocycles/{mesocycleId}/details`: the block's details, replaced whole. */
export type UpdateBlockDetailsRequest = {
  name: string;
  startDate: IsoDate | null;
  lengthWeeks: number;
  deloadEveryWeeks: number;
};

/**
 * A session's weekday, 1 (Monday) to 7, or null for "Not on the schedule".
 * `replace` moves a draft's occupant off the schedule; on the active block it
 * is refused (RD-2).
 */
export type SessionDayRequest = {
  dayOfWeek: number | null;
  replace?: boolean;
};

/** `POST /mesocycles/{mesocycleId}/sessions` (keyed). */
export type AddSessionRequest = SessionDayRequest & { name: string };

/** `PATCH /mesocycles/{mesocycleId}/sessions/{sessionId}`. */
export type RenameSessionRequest = { name: string };

/** `PUT /mesocycles/{mesocycleId}/sessions/{sessionId}/day` (drafts only). */
export type SetSessionDayRequest = SessionDayRequest;

/** `POST /mesocycles/{mesocycleId}/sessions/{sessionId}/duplicate` (keyed). */
export type DuplicateSessionRequest = SessionDayRequest;

/** A planned exercise's sets and rep target (a fixed target has equal ends). */
export type PlannedExercisePrescriptionRequest = {
  plannedSets: number;
  targetRepMin: number;
  targetRepMax: number;
};

/** `POST /mesocycles/{mesocycleId}/sessions/{sessionId}/exercises` (keyed). */
export type AddPlannedExerciseRequest = PlannedExercisePrescriptionRequest & {
  exerciseId: string;
};

/**
 * `PUT /mesocycles/{mesocycleId}/sessions/{sessionId}/exercises/order`: every
 * planned exercise id of the session, in the new order (absolute, RD-3).
 */
export type ReorderPlannedExercisesRequest = { order: string[] };

/** `PATCH /mesocycles/{mesocycleId}/sessions/{sessionId}/exercises/{sessionExerciseId}`. */
export type UpdatePlannedExerciseRequest = PlannedExercisePrescriptionRequest;

/** `PUT …/exercises/{sessionExerciseId}/exercise`: sets and reps are kept. */
export type ReplacePlannedExerciseRequest = { exerciseId: string };

/** `POST /mesocycles/{mesocycleId}/planned-cardio` and `PUT …/planned-cardio/{plannedCardioId}` (keyed). */
export type PlannedCardioRequest = {
  dayOfWeek: number;
  type: string;
  durationMin: number;
};
