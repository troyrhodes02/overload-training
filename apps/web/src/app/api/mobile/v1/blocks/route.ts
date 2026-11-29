import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { blockFromBody } from "@/lib/api/mobile/social";

/**
 * POST /api/mobile/v1/blocks `{ username }` (Pitch 27B RD-37): block, which
 * ends the friendship and requests and closes pending sends both ways.
 */
export const POST = mobileRoute(async ({ account, request }) =>
  apiJson(await blockFromBody(account, request)),
);
