import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readLibraryBlock } from "@/lib/api/mobile/plan-library";

/**
 * GET /api/mobile/v1/mesocycles/{mesocycleId} (Pitch 27C spec §4): one of the
 * account's blocks, any status — its details, week template, unscheduled
 * workouts, cardio, and readiness. Another account's id is a 404.
 */
export const GET = mobileRoute<{ mesocycleId: string }>(
  async ({ account }, { mesocycleId }) =>
    apiJson(await readLibraryBlock(account, mesocycleId)),
);
