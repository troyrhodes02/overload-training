import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { setSessionDayFromRequest } from "@/lib/api/mobile/plan-builder";

/**
 * PUT /api/mobile/v1/mesocycles/{mesocycleId}/sessions/{sessionId}/day
 * (Overload 2.0 A4b spec §10 E6): put a draft's session on a day or off the
 * schedule. The same day is a no-op. The active block's days are fixed
 * (OVE-138). 200 `{ id, displacedId }`.
 */
export const PUT = mobileRoute<{ mesocycleId: string; sessionId: string }>(
  async ({ account, request }, path) =>
    setSessionDayFromRequest(account, path, request),
);
