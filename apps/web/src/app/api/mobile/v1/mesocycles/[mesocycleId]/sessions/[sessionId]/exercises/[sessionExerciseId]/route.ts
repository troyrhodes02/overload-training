import { mobileRoute } from "@/lib/api/mobile/pipeline";
import {
  removePlannedExerciseFromRequest,
  updatePlannedExerciseFromRequest,
} from "@/lib/api/mobile/plan-builder";

type Path = {
  mesocycleId: string;
  sessionId: string;
  sessionExerciseId: string;
};

/**
 * PATCH /api/mobile/v1/mesocycles/{mesocycleId}/sessions/{sessionId}/exercises/{sessionExerciseId}
 * (Overload 2.0 A4b spec §10 E10): the planned sets and rep target. A
 * workout already started keeps what it started with. 200 `{ id }`.
 */
export const PATCH = mobileRoute<Path>(async ({ account, request }, path) =>
  updatePlannedExerciseFromRequest(account, path, request),
);

/**
 * DELETE, with an `Idempotency-Key` (A4b E12): take the exercise off the
 * session. The exercise itself and logged workouts are untouched.
 */
export const DELETE = mobileRoute<Path>(async ({ account, request }, path) =>
  removePlannedExerciseFromRequest(account, path, request),
);
