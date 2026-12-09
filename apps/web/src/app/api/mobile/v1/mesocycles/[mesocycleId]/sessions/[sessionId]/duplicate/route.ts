import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { duplicateSessionFromRequest } from "@/lib/api/mobile/plan-builder";

/**
 * POST /api/mobile/v1/mesocycles/{mesocycleId}/sessions/{sessionId}/duplicate,
 * with an `Idempotency-Key` (Overload 2.0 A4b spec §10 E7): an independent
 * copy of the session's plan on a day or not on the schedule, with the same
 * day rules as adding a session. 201 `{ id }`.
 */
export const POST = mobileRoute<{ mesocycleId: string; sessionId: string }>(
  async ({ account, request }, path) =>
    duplicateSessionFromRequest(account, path, request),
);
