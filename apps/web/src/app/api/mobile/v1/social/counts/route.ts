import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readCounts } from "@/lib/api/mobile/social";

/**
 * GET /api/mobile/v1/social/counts (Pitch 27B RD-36): pending invitations and
 * incoming friend requests, for the More screen's counts.
 */
export const GET = mobileRoute(async ({ account }) =>
  apiJson(await readCounts(account)),
);
