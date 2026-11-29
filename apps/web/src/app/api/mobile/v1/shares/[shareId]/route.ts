import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { revokeShareFromRequest } from "@/lib/api/mobile/sharing";

/**
 * DELETE /api/mobile/v1/shares/{shareId} (Pitch 27 spec §8 E3): stop sharing
 * one of the account's links. Idempotent. Copies already taken are untouched.
 * Another account's id is a 404 like a missing one.
 */
export const DELETE = mobileRoute<{ shareId: string }>(
  async ({ account }, { shareId }) =>
    apiJson(await revokeShareFromRequest(account, shareId)),
);
