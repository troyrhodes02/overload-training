/**
 * Shareable Progress Cards (Pitch 28, spec §13): what a card may be made
 * from. Built on read by the server from existing records (the goal's
 * completed state, Pitch 5's qualifying performances, the logged-workout
 * detail); never stored. Ids are for navigation and re-reading only — the
 * content model (`@overload/shared/cards/content`) never draws one.
 *
 * Mobile API (all Free, GET, read-only):
 *   C1 GET /cards/goals/{goalId}             → GoalCardSourceDto
 *   C2 GET /cards/sets/{loggedSetId}         → SetCardSourceDto
 *   C3 GET /cards/workouts/{loggedSessionId} → WorkoutCardSetsDto
 * Another account's id is a 404 exactly like a missing one; a goal that is
 * not reached, or a workout that is not finished, is 400
 * invalid_state_transition.
 */

/** The acting account's own public profile fields (Pitch 27B). Never first or last name or email. */
export type CardIdentityDto = {
  displayName: string | null;
  username: string | null;
};

export type GoalCardSourceDto = {
  kind: "goal";
  /** Navigation and re-reading only; never drawn. */
  goalId: string;
  /** As recorded; an archived exercise keeps its name. */
  exerciseName: string;
  targetWeightLbs: number;
  targetReps: number;
  /**
   * The earliest qualifying performance, dated on or before the completion
   * date, that meets the target (spec RD-4). Null when none does any more.
   */
  achieved: { weightLbs: number; reps: number } | null;
  /** The completion date (YYYY-MM-DD) on the account's calendar. */
  reachedOnIso: string;
  identity: CardIdentityDto;
};

export type SetCardSourceDto = {
  kind: "set";
  /** Navigation and re-reading only; never drawn. */
  loggedSetId: string;
  /** The workout, for the back link; never drawn. */
  loggedSessionId: string;
  /** The exercise performed (a swap shows what was done). */
  exerciseName: string;
  /** Null = a bodyweight set (reps only). */
  weightLbs: number | null;
  reps: number;
  /** The date History shows for this workout (YYYY-MM-DD). */
  performedOnIso: string;
  identity: CardIdentityDto;
};

export type CardSourceDto = GoalCardSourceDto | SetCardSourceDto;

export type CardSetChoiceDto = {
  loggedSetId: string;
  setNumber: number;
  weightLbs: number | null;
  reps: number;
};

/** A finished workout's sets to choose from (exercises with ≥1 set, in workout order). */
export type WorkoutCardSetsDto = {
  loggedSessionId: string;
  /** History's name for the workout (the back link only; never drawn). */
  title: string;
  dateIso: string;
  exercises: {
    loggedExerciseId: string;
    exerciseName: string;
    sets: CardSetChoiceDto[];
  }[];
  identity: CardIdentityDto;
};
