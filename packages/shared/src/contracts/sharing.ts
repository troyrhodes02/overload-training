/**
 * Friends & Workout Sharing (Pitch 27 spec §8). Built by
 * apps/web/src/lib/sharing/. Wire conventions: ./wire.ts.
 */
import type { EquipmentValue, MuscleGroupValue } from "../exercises/taxonomy";
import type { MesocycleStatusValue, WorkoutShareKindValue } from "../enums";

/** One of the sender's own live share links. */
export type ShareDto = {
  id: string;
  kind: WorkoutShareKindValue;
  title: string;
  /** Canonical 20-symbol code; show it with formatShareCode. */
  code: string;
  /** The web link the server composes; clients never build it. */
  url: string;
  exerciseCount: number;
  /** ISO timestamp. */
  expiresAt: string;
  createdAt: string;
};

/** `POST /shares` (E1) and each row of `GET /shares` (E2). */
export type ShareResponseDto = { share: ShareDto };
export type SharesResponseDto = { shares: ShareDto[] };
/** `DELETE /shares/{id}` (E3). */
export type RevokeShareResponseDto = { share: { id: string; revoked: true } };

/** One exercise of a share, as a recipient sees it. */
export type SharedExerciseDto = {
  position: number;
  name: string;
  primaryMuscle: MuscleGroupValue;
  equipmentType: EquipmentValue;
  custom: boolean;
  sets: number;
  /** Template only. */
  repRange: { min: number; max: number } | null;
  /** False when a library exercise isn't available any more. */
  available: boolean;
};

/** A block the recipient may add a template to, with each weekday's occupant. */
export type ShareBlockOptionDto = {
  id: string;
  name: string;
  status: MesocycleStatusValue;
  /** Monday (1) … Sunday (7); `occupiedBy` names the session on that day. */
  days: { dayOfWeek: number; occupiedBy: string | null }[];
};

/** Pitch 27B: a shared block as the recipient sees it. */
export type SharedBlockDto = {
  lengthWeeks: number;
  deloadEveryWeeks: number;
  sessions: {
    name: string;
    /** Monday (1) … Sunday (7); null = not on the schedule. */
    dayOfWeek: number | null;
    exercises: SharedExerciseDto[];
  }[];
  cardio: { dayOfWeek: number; type: string; durationMin: number }[];
};

/** `GET /shared/{code}` (E4): the recipient's preview. Writes nothing. */
export type SharePreviewDto =
  | {
      status: "live";
      kind: WorkoutShareKindValue;
      title: string;
      /** Send back on import; a changed share is refused (409). */
      version: string;
      /** The signed-in account created this share. */
      isOwn: boolean;
      exercises: SharedExerciseDto[];
      /** Pitch 27B: a block's structure (exercises above is every entry, in order). */
      block?: SharedBlockDto;
      options: {
        /** Template: the recipient's draft and active blocks. */
        blocks: ShareBlockOptionDto[];
        /** Structure: the recipient's active gyms. */
        gyms: { id: string; name: string }[];
        /** Structure: the date window, ISO dates in the account's time zone. */
        today: string;
        earliestDate: string;
      };
    }
  | { status: "unavailable" };

/** `POST /shared/{code}/plan` (E5). */
export type AddSharedToPlanResponseDto = {
  mesocycleId: string;
  sessionId: string;
  createdMesocycle: boolean;
};

/** `POST /shared/{code}/workout` (E6). */
export type RecordSharedWorkoutResponseDto = { loggedSessionId: string };
