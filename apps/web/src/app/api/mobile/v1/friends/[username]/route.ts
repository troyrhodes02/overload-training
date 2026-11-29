import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { endFriend } from "@/lib/api/mobile/social";

/**
 * DELETE /api/mobile/v1/friends/{username}: cancel the account's request, or
 * remove the friend (Pitch 27B spec §6).
 */
export const DELETE = mobileRoute<{ username: string }>(
  async ({ account }, { username }) =>
    apiJson(await endFriend(account, username)),
);
