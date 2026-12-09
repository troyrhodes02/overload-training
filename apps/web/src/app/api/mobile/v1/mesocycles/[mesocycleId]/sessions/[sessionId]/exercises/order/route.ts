import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { reorderPlannedExercisesFromRequest } from "@/lib/api/mobile/plan-builder";

/**
 * PUT /api/mobile/v1/mesocycles/{mesocycleId}/sessions/{sessionId}/exercises/order
 * (Overload 2.0 A4b spec §10 E9, RD-3): the session's planned exercises in a
 * new order, sent whole. A list that isn't exactly the current slots is a 409
 * and changes nothing; the same order again is a no-op. 200 `{ id, order }`.
 */
export const PUT = mobileRoute<{ mesocycleId: string; sessionId: string }>(
  async ({ account, request }, path) =>
    reorderPlannedExercisesFromRequest(account, path, request),
);
