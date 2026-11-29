import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readInvitation, withdrawFromPath } from "@/lib/api/mobile/social";

/**
 * GET /api/mobile/v1/invitations/{id}: the recipient's preview (writes
 * nothing; anyone else gets 404). DELETE: the sender withdraws a pending
 * invitation (Pitch 27B RD-13).
 */
export const GET = mobileRoute<{ id: string }>(async ({ account }, { id }) =>
  apiJson(await readInvitation(account, id)),
);

export const DELETE = mobileRoute<{ id: string }>(async ({ account }, { id }) =>
  apiJson(await withdrawFromPath(account, id)),
);
