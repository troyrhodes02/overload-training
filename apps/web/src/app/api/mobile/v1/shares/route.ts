import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readShares, shareFromRequest } from "@/lib/api/mobile/sharing";

/**
 * POST /api/mobile/v1/shares (Pitch 27 spec §8 E1): share one of the
 * account's planned sessions (`{ kind: "template", sessionId }`) or finished
 * workouts (`{ kind: "structure", loggedSessionId }`). One live link per
 * workout: repeating returns the same link, refreshed. Free.
 *
 * GET /api/mobile/v1/shares (E2): the account's live links, newest first.
 */
export const POST = mobileRoute(async ({ account, request }) =>
  apiJson(await shareFromRequest(account, request)),
);

export const GET = mobileRoute(async ({ account }) =>
  apiJson(await readShares(account)),
);
