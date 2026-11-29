import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { declineFromPath } from "@/lib/api/mobile/social";

/** POST /api/mobile/v1/invitations/{id}/decline (Pitch 27B spec §6). */
export const POST = mobileRoute<{ id: string }>(async ({ account }, { id }) =>
  apiJson(await declineFromPath(account, id)),
);
