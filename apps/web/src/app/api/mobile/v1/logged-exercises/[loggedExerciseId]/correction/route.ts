import { readJsonObject } from "@/lib/api/mobile/body";
import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { WORKOUT_BODY_LIMIT } from "@/lib/api/mobile/workouts";
import { correctExerciseFromRequest } from "@/lib/api/mobile/corrections";

/**
 * PUT /api/mobile/v1/logged-exercises/{loggedExerciseId}/correction
 * (Workout Corrections & Recovery, OVE-319): change the exercise of an
 * occurrence that already has logged sets, in a workout in progress. The
 * sets move with it unchanged; no set and no gym baseline is written. Body
 * `{ exerciseId }`. A finished workout is changed through
 * `POST /workouts/{id}/edits` instead.
 */
export const PUT = mobileRoute<{ loggedExerciseId: string }>(
  async ({ account, request }, { loggedExerciseId }) => {
    const body = await readJsonObject(request, WORKOUT_BODY_LIMIT);
    return apiJson(
      await correctExerciseFromRequest(account, loggedExerciseId, body),
    );
  },
);
