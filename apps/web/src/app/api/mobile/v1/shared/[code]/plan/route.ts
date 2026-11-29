import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { addSharedToPlanFromRequest } from "@/lib/api/mobile/sharing";

/**
 * POST /api/mobile/v1/shared/{code}/plan (Pitch 27 spec §8 E5), with an
 * `Idempotency-Key`: Add to my plan — an independent copy of a shared
 * template as a new session in one of the account's blocks (or a new draft
 * block), on a free day or off the schedule. Nothing is replaced.
 */
export const POST = mobileRoute<{ code: string }>(
  async ({ account, request }, { code }) =>
    addSharedToPlanFromRequest(account, code, request),
);
