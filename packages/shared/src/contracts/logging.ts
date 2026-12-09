/**
 * Today, the workout, swaps, the week schedule, a logged workout, and missed-
 * day resolutions. The web's server reads
 * (apps/web/src/lib/logging/queries.ts, missed-days.ts) build these exact
 * types (moved here in Pitch 21b, so the compiler holds the server's output to
 * the contract). Wire conventions: ./wire.ts.
 */
import type {
  LoggedSessionKindValue as LoggedSessionKind,
  LoggedSessionStatusValue as LoggedSessionStatus,
  ResolvableMissedDayOutcome,
} from "../enums";
import type { EquipmentValue, MuscleGroupValue } from "../exercises/taxonomy";
import type { CardioOccurrenceDto } from "./cardio";

export type DashboardExercisePreview = {
  name: string;
  scheme: string;
  done: boolean;
  /** Performed/planned exercise identity, so the dashboard can derive its tag (OVE-28). */
  exerciseId: string;
  isGymVariable: boolean;
  /**
   * Overload 2.0 A3: the working sets planned and saved, for the workout
   * card's set ring. Optional so an older server's answer still type-checks.
   */
  plannedSets?: number;
  setsDone?: number;
};

export type MissedDayInfo = {
  mesocycleId: string;
  sessionId: string;
  sessionName: string;
  missedOn: string;
  daysAgo: number;
};

export type DashboardTodayDto = {
  kind: "pending" | "in_progress" | "complete";
  sessionId: string;
  loggedSessionId: string | null;
  sessionName: string;
  scheduledFor: string;
  week: number;
  /** This occurrence's week is a scheduled-deload week (OVE-28; R41). */
  scheduledDeloadWeek: boolean;
  gymName: string | null;
  exercises: DashboardExercisePreview[];
  setsLogged: number;
  /**
   * Overload 2.0 A3: when this session was last finished, and where ("last
   * trained Mon, Nov 30"), or null if never. Absent from an older server.
   */
  lastTrained?: { on: string; gymName: string | null } | null;
  /** Today's cardio (Cardio Logging): independent of the lifting state. */
  cardio: CardioOccurrenceDto[];
};

/**
 * The dashboard state. Cardio never changes the kind (Cardio Logging R66): a
 * cardio-only day is still `rest` for lifting, with its cardio alongside, so
 * the lifting state machine and the Goals rules keyed on `kind` are unchanged.
 */
export type DashboardDto =
  | { kind: "no_plan" }
  | { kind: "rest"; week: number; cardio: CardioOccurrenceDto[] }
  | {
      kind: "missed_day";
      today: string;
      missed: MissedDayInfo;
      below: DashboardTodayDto | null;
      cardio: CardioOccurrenceDto[];
    }
  | DashboardTodayDto;

export type ExerciseCardDto = {
  loggedExerciseId: string;
  performedExerciseName: string;
  plannedExerciseName: string;
  performedExerciseId: string;
  plannedPrimaryMuscle: MuscleGroupValue;
  swapped: boolean;
  performedArchived: boolean;
  isGymVariable: boolean;
  /** False for a pure bodyweight exercise: sets are reps only, no weight input. */
  requiresExternalWeight: boolean;
  /**
   * Overload 2.0 A3 workout: the performed exercise's equipment, for the
   * editor's step sizes only (OD-13). Absent from an older server.
   */
  equipmentType?: EquipmentValue;
  gymName: string | null;
  plannedSets: number;
  plannedRepRange: { min: number; max: number };
  /**
   * The working weight: the first set's offered weight (Faster Logging UX R6,
   * R9). Since Prescription-Aware Intelligence (spec §7.2) it is only ever a
   * weight lifted before in THIS recurring workout at a comparable
   * prescription (gym-scoped for gym-variable exercises); null for bodyweight
   * or when no such performance exists — never another workout's weight.
   * Display/prefill only — never written on its own.
   */
  suggestedWeightLbs: number | null;
  /**
   * Always false since Prescription-Aware Intelligence (RD-9): the gym
   * baseline is no longer a weight source. Kept so older readers parse.
   */
  workingWeightFromBaseline: boolean;
  /**
   * The most recent earlier comparable performance of this recurring workout
   * (Faster Logging UX R11; Prescription-Aware Intelligence §7.2). Null when
   * there is none — then `referencePerformance` may say what else exists.
   */
  previousPerformance: PreviousPerformanceDto | null;
  /**
   * Display-only context when there is no comparable performance: the most
   * recent other earlier performance of the exercise (another workout, the
   * same workout at another rep range, or the other deload status).
   * Never a weight source.
   */
  referencePerformance: ReferencePerformanceDto | null;
  /**
   * "trusted": `previousPerformance` is this workout's comparable last time,
   *   and `suggestedWeightLbs` its weight when the exercise takes one (null
   *   for bodyweight).
   * "reference_only": no comparable last time; `referencePerformance` is
   *   shown and nothing is offered.
   * "none": nothing to show or offer.
   */
  weightContext: WeightContext;
  /** Marked "Didn't do" (or left with no sets when the workout finished). */
  skipped: boolean;
  /**
   * Pitch 25: an exercise of a Wing-It workout, with no plan. Its rows are
   * the saved sets plus, while the workout is open, one open row (the next
   * set number); none is extra. `plannedSets` then counts the rows sent and
   * `plannedRepRange` is LEGACY_OPEN_REP_RANGE, only so an installed app that
   * predates Wing-It keeps working (spec §8): never show either as a target.
   * Absent from an older server: treat as false.
   */
  openEnded?: boolean;
  /**
   * Overload 2.0 A3b: the lifter added this open-ended exercise to a planned
   * workout; it belongs to this workout only, never to the plan. Absent from
   * an older server: treat as false.
   */
  added?: boolean;
  /**
   * Pitch 27: on an open-ended exercise of a workout prepared from a shared
   * workout's structure, how many set rows it starts with. While the workout
   * is open the server already sends rows up to max(preparedSets, saved + 1),
   * all but the saved ones empty; this is a layout fact, never a target.
   * Null or absent otherwise (and from an older server).
   */
  preparedSets?: number | null;
  /** Planned rows 1..plannedSets, then any logged extra sets. */
  sets: {
    setNumber: number;
    /** The LoggedSet's id when saved (in-card correction); null otherwise. */
    loggedSetId: string | null;
    weightLbs: number | null;
    reps: number | null;
    /** Recorded reps in reserve; null when not recorded or not saved (never 0). */
    rir: number | null;
    saved: boolean;
    /** Beyond the plan: recorded, not used by progression. */
    extra: boolean;
  }[];
};

/**
 * What the lifter did the last time they performed this exercise (Faster
 * Logging UX §11.1). Read-only context for the card; never fed to the engine.
 */
export type PreviousPerformanceDto = {
  /** The earlier workout's scheduled date, YYYY-MM-DD. */
  dateIso: string;
  /** True for a gym-variable exercise: only this gym's history counts. */
  gymScoped: boolean;
  /** Set-number order, extras included. Null weight = a bodyweight set. */
  sets: { setNumber: number; weightLbs: number | null; reps: number }[];
  /** The workout it was logged in ("Push"); null when it had no session. */
  sessionName: string | null;
  /** That occurrence's planned rep range (its copied plan context). */
  repRange: { min: number; max: number };
  /**
   * Pitch 25: it was logged in a Wing-It workout, which has no rep range;
   * `repRange` is then LEGACY_OPEN_REP_RANGE and must not be shown.
   */
  openEnded?: boolean;
};

/** Another performance shown only as labeled reference (never prefilled). */
export type ReferencePerformanceDto = PreviousPerformanceDto;

/** Where the card's weight came from (Prescription-Aware Intelligence). */
export type WeightContext = "trusted" | "reference_only" | "none";

export type WorkoutDto = {
  loggedSessionId: string;
  /**
   * Pitch 25: "planned" or "wing_it" (no plan: exercises are added while
   * training). Absent from an older server: "planned".
   */
  kind?: LoggedSessionKind;
  sessionName: string;
  scheduledFor: string;
  status: LoggedSessionStatus;
  gymName: string | null;
  gymLocked: boolean;
  isHistoricalDate: boolean;
  /** The occurrence falls in a scheduled-deload week of its block. */
  scheduledDeloadWeek: boolean;
  exercises: ExerciseCardDto[];
  complete: boolean;
};

export type SwapCandidate = { id: string; name: string; isFavorite: boolean };

export type SwapContextDto = {
  loggedExerciseId: string;
  plannedExerciseName: string;
  /** The planned exercise's primary muscle (the picker's starting filter). */
  plannedMuscle: MuscleGroupValue;
  primaryMuscleLabel: string;
  /** The muscle group the candidates are listed for. */
  selectedMuscle: MuscleGroupValue;
  selectedMuscleLabel: string;
  swapLocked: boolean;
  candidates: SwapCandidate[];
};

export type WeekDayState =
  "upcoming" | "in_progress" | "complete" | "skipped" | "shifted";

export type WeekDayDto = {
  dateIso: string;
  dayLabel: string;
  sessionName: string;
  state: WeekDayState;
  loggedSessionId: string | null;
};

export type WeekScheduleDto = {
  weekNumber: number;
  lengthWeeks: number;
  rangeLabel: string;
  days: WeekDayDto[];
  /** The week's cardio, placed on effective dates (Cardio Logging). */
  cardio: CardioOccurrenceDto[];
};

export type LoggedWorkoutDetailDto = {
  loggedSessionId: string;
  /** Pitch 25; absent from an older server: "planned". */
  kind?: LoggedSessionKind;
  /**
   * Pitch 27: the workout is finished (only a finished workout's structure
   * can be shared). Absent from an older server. Deliberately NOT named
   * `status`: TestFlight 1.0.0 (2) tells this record from a workout by
   * `"status" in` (edit-set-model), so a `status` key here would break its
   * set corrections from History.
   */
  finished?: boolean;
  sessionName: string;
  dateIso: string;
  dateLabel: string;
  gymName: string | null;
  exercises: {
    /** The LoggedExercise row id — the target of a planned-sets correction. */
    loggedExerciseId: string;
    /** The PERFORMED exercise (its history is what the lifter did). */
    exerciseId: string;
    /** Its history page; a machine/cable opens on this workout's gym. */
    historyHref: string;
    performedName: string;
    plannedName: string;
    swapped: boolean;
    archived: boolean;
    /** Didn't do it (no sets). */
    skipped: boolean;
    /** False for a pure bodyweight exercise: corrections edit reps only. */
    requiresExternalWeight: boolean;
    /** For an open-ended (Wing-It) exercise: the sets logged (no plan). */
    plannedSets: number;
    /** Pitch 25: a Wing-It exercise — no plan, no "x of y planned sets". */
    openEnded?: boolean;
    /** Overload 2.0 A3b: added to a planned workout (this workout only). */
    added?: boolean;
    /**
     * Workout Corrections & Recovery (additive): the performed exercise's
     * muscle group, where Edit workout's picker starts. Absent from an older
     * server.
     */
    primaryMuscle?: MuscleGroupValue;
    /**
     * Overload 2.0 A4 (spec §6.4, RD-A4-23): present only on a finished
     * workout's exercise whose best working set here beat every earlier
     * finished performance's best set, in the same scope (the gym for a
     * machine). `loggedSetId` is the set a progress card opens on. Absent
     * from an older server.
     */
    newBestSet?: NewBestSetDto;
    sets: {
      loggedSetId: string;
      setNumber: number;
      /** Null for a bodyweight (reps-only) set — shown as reps, never "0 lbs". */
      weightLbs: number | null;
      reps: number;
      /** Recorded reps in reserve; null = not recorded (never shown as 0). */
      rir: number | null;
      /** Beyond the plan. */
      extra: boolean;
    }[];
  }[];
};

/** A new best set and the best it beat (A4 spec §6.4). Free. */
export type NewBestSetDto = {
  loggedSetId: string;
  /** Null for a bodyweight lift's set (most reps). */
  weightLbs: number | null;
  reps: number;
  previousBest: { weightLbs: number | null; reps: number; dateIso: string };
};

export type MissedDayResolutionDto = {
  id: string;
  missedOn: string;
  /** Shift or skip; "log it late" starts a workout instead. */
  outcome: ResolvableMissedDayOutcome;
};

/** `POST /workouts` (Pitch 21e): the started or resumed workout. */
export type StartWorkoutResponseDto = { loggedSessionId: string };

/**
 * `POST /workouts/{loggedSessionId}/complete` (Pitch 21e). Finishing an
 * already finished workout answers the same and changes nothing.
 */
export type CompleteWorkoutResponseDto = {
  loggedSessionId: string;
  status: "complete";
};

/**
 * `PUT /workouts/{loggedSessionId}/gym` (Pitch 21f): the gym every exercise of
 * the workout is now logged at. Allowed only while the workout has no set.
 */
export type ChangeGymResponseDto = { loggedSessionId: string; gymId: string };

/**
 * `PUT /logged-exercises/{loggedExerciseId}/exercise` (Pitch 21f): the
 * exercise performed in this occurrence now. The planned one never changes.
 */
export type SwapExerciseResponseDto = {
  loggedExerciseId: string;
  exerciseId: string;
};

/**
 * `PUT /logged-exercises/{loggedExerciseId}/correction` (Workout Corrections
 * & Recovery, OVE-319): the exercise this occurrence performed, corrected.
 * Its logged sets moved with it unchanged. `changed` is false when it already
 * was that exercise (a retry).
 */
export type CorrectExerciseResponseDto = {
  loggedExerciseId: string;
  exerciseId: string;
  changed: boolean;
  /** How many logged sets now belong to the corrected exercise. */
  movedSets: number;
};

/**
 * `GET /logged-exercises/{loggedExerciseId}/correction-candidates?muscle=`
 * (OVE-319): what this occurrence can be corrected to. Leaves out the current
 * exercise, any other one the workout shows, and — with sets logged — any
 * that loads differently (weighted vs bodyweight).
 */
export type CorrectionContextDto = {
  loggedExerciseId: string;
  loggedSessionId: string;
  /** The workout is finished: it is changed through Edit workout only. */
  finished: boolean;
  currentExerciseName: string;
  currentMuscle: MuscleGroupValue;
  currentMuscleLabel: string;
  loggedSetCount: number;
  selectedMuscle: MuscleGroupValue;
  selectedMuscleLabel: string;
  /**
   * `requiresExternalWeight` (always sent): weighted or bodyweight, so Edit
   * workout keeps a draft's rows valid after a change.
   */
  candidates: (SwapCandidate & { requiresExternalWeight?: boolean })[];
};

/**
 * `POST /workouts/{loggedSessionId}/edits` (OVE-320): a finished workout's
 * Edit workout draft was saved as one change. `changed` is false when every
 * edit was already in place (a retry). The workout is still finished.
 */
export type SaveWorkoutEditsResponseDto = {
  loggedSessionId: string;
  changed: boolean;
};

/** `PUT /logged-exercises/{loggedExerciseId}/skipped` (Pitch 21f). */
export type SetSkippedResponseDto = {
  loggedExerciseId: string;
  skipped: boolean;
};

/**
 * `PATCH /logged-exercises/{loggedExerciseId}/planned-sets` (Pitch 21f): this
 * occurrence's planned-set count after the call. The plan is never written.
 */
export type EditPlannedSetsResponseDto = {
  loggedExerciseId: string;
  plannedSets: number;
};

/**
 * `POST /wing-it-workouts` (Pitch 25 W1): the open Wing-It workout, started
 * now or resumed (an account has at most one open). Refused with 409
 * `conflict` and `details { loggedSessionId, sessionName }` while another
 * workout is in progress with saved sets.
 */
export type StartWingItResponseDto = {
  loggedSessionId: string;
  resumed: boolean;
};

/**
 * `PUT /workouts/{loggedSessionId}/exercises/{exerciseId}` (Pitch 25 W3).
 * One card per exercise per Wing-It workout: adding one already there
 * answers with it (`added: false`) and creates nothing.
 */
export type AddWingItExerciseResponseDto = {
  loggedExerciseId: string;
  exerciseId: string;
  added: boolean;
};

export type AddExerciseCandidateDto = {
  id: string;
  name: string;
  primaryMuscle: MuscleGroupValue;
  isFavorite: boolean;
  /** Already in this workout: choosing it opens its card, adds nothing. */
  inWorkout: boolean;
  /**
   * Workout Corrections & Recovery (additive): weighted (true) or bodyweight
   * (false), so an edit draft knows whether a new set takes a weight.
   * Absent from an older server.
   */
  requiresExternalWeight?: boolean;
};

/**
 * `GET /workouts/{loggedSessionId}/exercise-candidates?muscle=` (Pitch 25
 * W2): every active exercise the account can see (the library and its own
 * custom ones), favorites first, for one muscle group or `all` (the default).
 */
export type AddExerciseContextDto = {
  loggedSessionId: string;
  /**
   * A planned workout (Overload 2.0 A3b): the exercise is added to this
   * workout only, never to the plan. Absent from servers before A3b.
   */
  planned?: boolean;
  selectedMuscle: MuscleGroupValue | "all";
  selectedMuscleLabel: string;
  candidates: AddExerciseCandidateDto[];
};
