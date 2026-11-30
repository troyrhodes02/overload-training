import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readSharePreview } from "@/lib/api/mobile/sharing";

/**
 * GET /api/mobile/v1/shared/{code} (Pitch 27 spec §8 E4): the preview of a
 * share someone sent — its snapshot only, plus the signed-in account's own
 * import options. Writes nothing. An unknown or malformed code is a 404; a
 * revoked or expired share is `{ status: "unavailable" }`.
 */
export const GET = mobileRoute<{ code: string }>(
  async ({ account }, { code }) =>
    apiJson(await readSharePreview(account, code)),
);
