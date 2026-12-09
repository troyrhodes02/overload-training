import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { addPlannedCardioFromRequest } from "@/lib/api/mobile/plan-builder";

/**
 * POST /api/mobile/v1/mesocycles/{mesocycleId}/planned-cardio, with an
 * `Idempotency-Key` (Overload 2.0 A4b spec §10 E13): planned cardio (an
 * activity and whole minutes) on a weekday. One per day. 201 `{ id }`.
 */
export const POST = mobileRoute<{ mesocycleId: string }>(
  async ({ account, request }, { mesocycleId }) =>
    addPlannedCardioFromRequest(account, { mesocycleId }, request),
);
