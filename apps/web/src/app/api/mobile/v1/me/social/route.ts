import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readMySocial, patchMySocial } from "@/lib/api/mobile/social";

/**
 * GET|PATCH /api/mobile/v1/me/social (Pitch 27B spec §6): the account's own
 * public profile fields (display name, bio) and privacy choices
 * (discoverable, who can send it workouts). The username is changed in the
 * existing profile path.
 */
export const GET = mobileRoute(async ({ account }) =>
  apiJson(await readMySocial(account)),
);

export const PATCH = mobileRoute(async ({ account, request }) =>
  apiJson(await patchMySocial(account, request)),
);
