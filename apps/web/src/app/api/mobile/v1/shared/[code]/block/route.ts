import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { addSharedBlockFromRequest } from "@/lib/api/mobile/sharing";

/**
 * POST /api/mobile/v1/shared/{code}/block, with an `Idempotency-Key` (Pitch
 * 27B RD-9, RD-33): Add block to my plan from a link — a new independent
 * draft block. Nothing existing changes.
 */
export const POST = mobileRoute<{ code: string }>(
  async ({ account, request }, { code }) =>
    addSharedBlockFromRequest(account, code, request),
);
