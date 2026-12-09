import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { replacePlannedExerciseFromRequest } from "@/lib/api/mobile/plan-builder";

/**
 * PUT /api/mobile/v1/mesocycles/{mesocycleId}/sessions/{sessionId}/exercises/{sessionExerciseId}/exercise
 * (Overload 2.0 A4b spec §10 E11): replace the planned exercise with another
 * active one, keeping its sets, rep target, and place. The same exercise is a
 * no-op. 200 `{ id }`.
 */
export const PUT = mobileRoute<{
  mesocycleId: string;
  sessionId: string;
  sessionExerciseId: string;
}>(async ({ account, request }, path) =>
  replacePlannedExerciseFromRequest(account, path, request),
);
