import "server-only";
import type { Account } from "@/lib/data/account";
import { getCorrectionContext } from "@/lib/logging/corrections";
import {
  correctExerciseAndReconcile,
  reconcileAfterKeyedWrite,
} from "@/lib/logging/workflows";
import { saveWorkoutEdits } from "@/lib/logging/workout-edits";
import { parseWorkoutEdits } from "@overload/shared/logging/corrections";
import type {
  CorrectExerciseResponseDto,
  CorrectionContextDto,
  SaveWorkoutEditsResponseDto,
} from "@overload/shared/contracts/logging";
import { readJsonObject } from "./body";
import { ApiFailure, shapeError } from "./errors";
import { withIdempotency } from "./idempotency";
import { requireIdempotencyKey } from "./resources";

/**
 * Workout Corrections & Recovery's mobile adapters (spec §8). Thin: the web's
 * own services do the work, scoped to the acting account, so another
 * account's ids read as missing.
 */

/** `GET /logged-exercises/{id}/correction-candidates?muscle=` (OVE-319). */
export async function readCorrectionCandidates(
  account: Account,
  loggedExerciseId: string,
  muscle: string | null,
): Promise<CorrectionContextDto> {
  const context = await getCorrectionContext(account, loggedExerciseId, muscle);
  if (!context) {
    throw new ApiFailure(
      "not_found",
      "That exercise isn't part of this workout.",
    );
  }
  return context;
}

/**
 * `PUT /logged-exercises/{id}/correction` (OVE-319): change the exercise of a
 * workout in progress; its sets move unchanged. Absolute, so a retry answers
 * the same (`changed: false`). Goals are reconciled after the commit.
 */
export async function correctExerciseFromRequest(
  account: Account,
  loggedExerciseId: string,
  body: Record<string, unknown>,
): Promise<CorrectExerciseResponseDto> {
  const { exerciseId } = body;
  if (typeof exerciseId !== "string") {
    throw shapeError("exerciseId", "That exercise isn't available.");
  }
  return correctExerciseAndReconcile(account, { loggedExerciseId, exerciseId });
}

/** At most 100 edits of ~200 bytes each, with room to spare. */
export const WORKOUT_EDITS_BODY_LIMIT = 64 * 1024;

/**
 * `POST /workouts/{id}/edits` + `Idempotency-Key` (OVE-320, spec §8): Edit
 * workout's Save changes. The whole draft runs in the key's transaction, so
 * the edits and the key's record commit or roll back together; a retry
 * answers the stored response. Every edit is also absolute or naturally
 * keyed, so even a new key for the same draft changes nothing (RD-18).
 * Goals are reconciled once after the commit, from the committed state.
 */
export async function saveWorkoutEditsFromRequest(
  account: Account,
  loggedSessionId: string,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  const body = await readJsonObject(request, WORKOUT_EDITS_BODY_LIMIT);
  const parsed = parseWorkoutEdits(body.edits);
  if (!parsed.ok) throw shapeError("edits", parsed.message);
  const response = await withIdempotency<SaveWorkoutEditsResponseDto>(
    account,
    {
      key,
      scope: `POST /v1/workouts/${loggedSessionId}/edits`,
      body: { edits: parsed.edits },
    },
    async (tx) => ({
      status: 200,
      body: await saveWorkoutEdits(
        account,
        { loggedSessionId, edits: parsed.edits },
        tx,
      ),
    }),
  );
  await reconcileAfterKeyedWrite(account);
  return response;
}
