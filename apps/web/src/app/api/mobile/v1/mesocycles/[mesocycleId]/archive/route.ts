import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { archiveBlockFromRequest } from "@/lib/api/mobile/plan-library";

/**
 * POST /api/mobile/v1/mesocycles/{mesocycleId}/archive, with an `Idempotency-Key`
 * (Pitch 27C spec §4). Archive a draft (RD-6). Never a delete.
 */
export const POST = mobileRoute<{ mesocycleId: string }>(
  async ({ account, request }, { mesocycleId }) =>
    archiveBlockFromRequest(account, mesocycleId, request),
);
