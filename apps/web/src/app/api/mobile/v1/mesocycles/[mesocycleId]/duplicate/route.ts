import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { duplicateBlockFromRequest } from "@/lib/api/mobile/plan-library";

/**
 * POST /api/mobile/v1/mesocycles/{mesocycleId}/duplicate, with an `Idempotency-Key`
 * (Pitch 27C spec §4). Duplicate any block, or use an archived one again (RD-4, RD-5): a new draft with no start date. The source is only read.
 */
export const POST = mobileRoute<{ mesocycleId: string }>(
  async ({ account, request }, { mesocycleId }) =>
    duplicateBlockFromRequest(account, mesocycleId, request),
);
