import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { searchFromRequest } from "@/lib/api/mobile/social";

/**
 * GET /api/mobile/v1/people?q= (Pitch 27B spec §6, RD-21): discoverable
 * accounts by username prefix (3+ characters, 10 results, 30 a minute).
 */
export const GET = mobileRoute(async ({ account, request }) =>
  apiJson(await searchFromRequest(account, request)),
);
