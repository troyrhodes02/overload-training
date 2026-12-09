import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readPlanLibrary } from "@/lib/api/mobile/plan-library";
import { createBlockFromRequest } from "@/lib/api/mobile/plan-builder";

/**
 * GET /api/mobile/v1/mesocycles (Pitch 27C spec §4): the Plan Library — the
 * account's active block, drafts, and archived blocks. Read-only and Free.
 */
export const GET = mobileRoute(async ({ account }) =>
  apiJson(await readPlanLibrary(account)),
);

/**
 * POST /api/mobile/v1/mesocycles, with an `Idempotency-Key` (Overload 2.0
 * A4b spec §10 E1): a new DRAFT block with a name, structure, length, and
 * deload cadence. A preset adds only named, empty sessions. 201 `{ id }`.
 */
export const POST = mobileRoute(async ({ account, request }) =>
  createBlockFromRequest(account, request),
);
