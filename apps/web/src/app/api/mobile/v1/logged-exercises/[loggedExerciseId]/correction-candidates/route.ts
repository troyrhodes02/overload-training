import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readCorrectionCandidates } from "@/lib/api/mobile/corrections";

/**
 * GET /api/mobile/v1/logged-exercises/{loggedExerciseId}/correction-candidates
 * (OVE-319): what this occurrence can be changed to, for one muscle group
 * (`?muscle=`, default the current exercise's). Leaves out exercises the
 * workout already shows and, with sets logged, those that load differently.
 * Only the shared library and the account's own exercises appear.
 */
export const GET = mobileRoute<{ loggedExerciseId: string }>(
  async ({ account, request }, { loggedExerciseId }) =>
    apiJson(
      await readCorrectionCandidates(
        account,
        loggedExerciseId,
        new URL(request.url).searchParams.get("muscle"),
      ),
    ),
);
