import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readPlanLibrary } from "@/lib/api/mobile/plan-library";

/**
 * GET /api/mobile/v1/mesocycles (Pitch 27C spec §4): the Plan Library — the
 * account's active block, drafts, and archived blocks. Read-only and Free.
 */
export const GET = mobileRoute(async ({ account }) =>
  apiJson(await readPlanLibrary(account)),
);
