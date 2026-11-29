import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readFriends, requestFromBody } from "@/lib/api/mobile/social";

/**
 * GET /api/mobile/v1/friends: friends, requests both ways, and blocked.
 * POST /api/mobile/v1/friends `{ username }`: a friend request, or accepting
 * theirs when they already asked (Pitch 27B RD-26).
 */
export const GET = mobileRoute(async ({ account }) =>
  apiJson(await readFriends(account)),
);

export const POST = mobileRoute(async ({ account, request }) =>
  apiJson(await requestFromBody(account, request)),
);
