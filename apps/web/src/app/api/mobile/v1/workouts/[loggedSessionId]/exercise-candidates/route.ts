import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readAddExerciseCandidates } from "@/lib/api/mobile/wing-it";

/**
 * GET /api/mobile/v1/workouts/{loggedSessionId}/exercise-candidates (Pitch 25
 * spec §8 W2): the Add exercise picker's list for a Wing-It workout. `?muscle=`
 * names one muscle group; without it, or with an unknown value, every group
 * is listed. Only the shared library and the account's own exercises appear.
 * `?purpose=edit` (OVE-320) lists for Edit workout's Add exercise, on a
 * FINISHED Wing-It workout; without it only an open one has a list.
 */
export const GET = mobileRoute<{ loggedSessionId: string }>(
  async ({ account, request }, { loggedSessionId }) => {
    const params = new URL(request.url).searchParams;
    return apiJson(
      await readAddExerciseCandidates(
        account,
        loggedSessionId,
        params.get("muscle"),
        params.get("purpose") === "edit" ? "edit" : null,
      ),
    );
  },
);
