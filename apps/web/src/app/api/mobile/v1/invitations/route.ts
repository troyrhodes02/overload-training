import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readInvitations, sendFromRequest } from "@/lib/api/mobile/social";

/**
 * GET /api/mobile/v1/invitations: Shared with me and Shared by me.
 * POST /api/mobile/v1/invitations `{ username, kind, sourceId }` (Pitch 27B
 * spec §6, RD-25): Send in Overload. 201 for a new invitation; 200 when the
 * pending copy of the same source to the same person was refreshed.
 */
export const GET = mobileRoute(async ({ account }) =>
  apiJson(await readInvitations(account)),
);

export const POST = mobileRoute(async ({ account, request }) => {
  const result = await sendFromRequest(account, request);
  return apiJson(result, { status: result.refreshed ? 200 : 201 });
});
