import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { saveWorkoutEditsFromRequest } from "@/lib/api/mobile/corrections";

/**
 * POST /api/mobile/v1/workouts/{loggedSessionId}/edits (Workout Corrections &
 * Recovery, OVE-320): Edit workout's Save changes for a FINISHED workout.
 * Body `{ edits: WorkoutEdit[] }` with an `Idempotency-Key` header. Applied
 * as one change or not at all; the workout stays finished with its dates.
 */
export const POST = mobileRoute<{ loggedSessionId: string }>(
  async ({ account, request }, { loggedSessionId }) =>
    saveWorkoutEditsFromRequest(account, loggedSessionId, request),
);
