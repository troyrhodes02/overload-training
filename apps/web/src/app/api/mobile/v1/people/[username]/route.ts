import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readProfile } from "@/lib/api/mobile/social";

/**
 * GET /api/mobile/v1/people/{username} (Pitch 27B spec §6): a minimal
 * profile as the acting account may see it; anyone hidden is 404 (RD-29).
 */
export const GET = mobileRoute<{ username: string }>(
  async ({ account }, { username }) =>
    apiJson(await readProfile(account, username)),
);
