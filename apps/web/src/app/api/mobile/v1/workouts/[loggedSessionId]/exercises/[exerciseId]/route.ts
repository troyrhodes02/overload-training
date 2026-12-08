import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { addWingItExerciseFromRequest } from "@/lib/api/mobile/wing-it";

/**
 * PUT /api/mobile/v1/workouts/{loggedSessionId}/exercises/{exerciseId} (Pitch
 * 25 spec §8 W3): add an exercise to a workout (Wing-It, or since A3b a
 * planned one, for that workout only), with the web's own
 * addExerciseToWorkout. A natural key: one card per exercise, so a repeat
 * answers with the same card (`added: false`). No body is read.
 */
export const PUT = mobileRoute<{ loggedSessionId: string; exerciseId: string }>(
  async ({ account }, params) =>
    apiJson(await addWingItExerciseFromRequest(account, params)),
);
