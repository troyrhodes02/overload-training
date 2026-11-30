import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { declineFriend } from "@/lib/api/mobile/social";

/** POST /api/mobile/v1/friends/{username}/decline (Pitch 27B spec §6). */
export const POST = mobileRoute<{ username: string }>(
  async ({ account }, { username }) =>
    apiJson(await declineFriend(account, username)),
);
