import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { activateBlockFromRequest } from "@/lib/api/mobile/plan-library";

/**
 * POST /api/mobile/v1/mesocycles/{mesocycleId}/activate, with an `Idempotency-Key`
 * (Pitch 27C spec §4). Activate a draft (RD-2): the confirmed active block is archived in the same transaction; a stale confirmation is a 409 and changes nothing.
 */
export const POST = mobileRoute<{ mesocycleId: string }>(
  async ({ account, request }, { mesocycleId }) =>
    activateBlockFromRequest(account, mesocycleId, request),
);
