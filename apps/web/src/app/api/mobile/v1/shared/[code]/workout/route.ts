import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { recordSharedFromRequest } from "@/lib/api/mobile/sharing";

/**
 * POST /api/mobile/v1/shared/{code}/workout (Pitch 27 spec §8 E6): Record my
 * workout — a prepared Wing-It workout with the shared exercises and empty
 * set rows, on the chosen date and gym. No set is logged. 409 `conflict`
 * (details name the workout) while another workout is in progress with
 * saved sets. A repeat answers with the same prepared workout.
 */
export const POST = mobileRoute<{ code: string }>(
  async ({ account, request }, { code }) =>
    apiJson(await recordSharedFromRequest(account, code, request)),
);
