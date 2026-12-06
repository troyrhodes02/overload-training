import "server-only";
import type { Account } from "@/lib/data/account";
import { getCorrectionContext } from "@/lib/logging/corrections";
import { correctExerciseAndReconcile } from "@/lib/logging/workflows";
import type {
  CorrectExerciseResponseDto,
  CorrectionContextDto,
} from "@overload/shared/contracts/logging";
import { ApiFailure, shapeError } from "./errors";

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
