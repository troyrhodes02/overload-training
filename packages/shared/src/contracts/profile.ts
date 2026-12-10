/**
 * Overload 2.0 B — Profile & Friends (spec §7.6): your own profile's summary.
 * Built by apps/web/src/lib/profile/summary.ts on every read from the acting
 * account's own rows and served only to it; nothing here is stored. Wire
 * conventions: ./wire.ts. Weights are pounds on the wire (RD-B-29).
 */
import type { LoggedExerciseListItemDto } from "./exercise-history";

export type ProfileCountsDto = {
  /** Finished workouts, planned and Wing-It (no cardio, no in-progress). */
  workouts: number;
  /** The Friends list's set: accepted, active, with a username, unblocked. */
  friends: number;
  /** Goals archived as completed. */
  goalsReached: number;
};

/** The workout counts that are milestones (`WORKOUT_MILESTONES` lists them). */
export type WorkoutMilestone = 10 | 25 | 50 | 100 | 250 | 500 | 1000;

/** One quiet milestone (RD-B-8), computed on read by `achievementsOf`. */
export type AchievementDto =
  | { kind: "first_workout"; dateIso: string; loggedSessionId: string }
  | {
      kind: "workouts";
      count: WorkoutMilestone;
      dateIso: string;
    }
  | {
      kind: "goal_reached";
      goalId: string;
      exerciseName: string;
      /** The goal's gym for a machine goal (owner-only, RD-B-46); else null. */
      gymName: string | null;
      targetWeightLbs: number;
      targetReps: number;
      dateIso: string;
    }
  | {
      kind: "block_finished";
      mesocycleId: string;
      blockName: string;
      dateIso: string;
    };

/** `GET /me/profile-summary` (Overload 2.0 B). Owner-only; computed on read. */
export type ProfileSummaryDto = {
  counts: ProfileCountsDto;
  /** Newest first, at most ACHIEVEMENTS_MAX. */
  achievements: AchievementDto[];
  /** Finished workouts per block id the account owns; blocks with none are absent. */
  blockWorkouts: Record<string, number>;
  /**
   * Up to HIGHLIGHTS_MAX best-set tiles, chosen by selectHighlights from the
   * account's History → Exercises list read without calls (RD-B-43). The
   * items carry no call, lock or other Pro value; empty when no lift has a
   * best set.
   */
  highlights: LoggedExerciseListItemDto[];
};

/** The API path of the profile summary (relative to `/api/mobile/v1`). */
export const PROFILE_SUMMARY_PATH = "/me/profile-summary";
