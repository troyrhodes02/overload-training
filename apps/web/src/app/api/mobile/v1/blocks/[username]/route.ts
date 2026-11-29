import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { unblockPerson } from "@/lib/api/mobile/social";

/** DELETE /api/mobile/v1/blocks/{username}: unblock (Pitch 27B spec §6). */
export const DELETE = mobileRoute<{ username: string }>(
  async ({ account }, { username }) =>
    apiJson(await unblockPerson(account, username)),
);
