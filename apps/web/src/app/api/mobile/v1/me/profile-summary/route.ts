import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readProfileSummary } from "@/lib/api/mobile/profile";

/**
 * GET /api/mobile/v1/me/profile-summary (Overload 2.0 B, spec §9.1 E1): your
 * own profile's counts, achievements, finished workouts per block and
 * Highlights, computed on read. Owner-only: the account comes only from the
 * verified bearer token, and the route takes no parameters (any query is
 * ignored). A read, so no Idempotency-Key. Free; no plan check.
 */
export const GET = mobileRoute(async ({ account }) =>
  apiJson(await readProfileSummary(account)),
);
