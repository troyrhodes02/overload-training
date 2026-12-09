import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { updateBlockDetailsFromRequest } from "@/lib/api/mobile/plan-builder";

/**
 * PUT /api/mobile/v1/mesocycles/{mesocycleId}/details (Overload 2.0 A4b spec
 * §10 E2): the block's name, start date, length, and deload cadence, replaced
 * whole. A draft may be incomplete; the active block keeps its start date.
 * Archived blocks are read-only. Another account's id is a 404.
 */
export const PUT = mobileRoute<{ mesocycleId: string }>(
  async ({ account, request }, { mesocycleId }) =>
    updateBlockDetailsFromRequest(account, { mesocycleId }, request),
);
