import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { addPlannedExerciseFromRequest } from "@/lib/api/mobile/plan-builder";

/**
 * POST /api/mobile/v1/mesocycles/{mesocycleId}/sessions/{sessionId}/exercises,
 * with an `Idempotency-Key` (Overload 2.0 A4b spec §10 E8): add an active
 * exercise at the end of the session with the sets and rep target typed.
 * Nothing is suggested or defaulted. 201 `{ id }`.
 */
export const POST = mobileRoute<{ mesocycleId: string; sessionId: string }>(
  async ({ account, request }, path) =>
    addPlannedExerciseFromRequest(account, path, request),
);
