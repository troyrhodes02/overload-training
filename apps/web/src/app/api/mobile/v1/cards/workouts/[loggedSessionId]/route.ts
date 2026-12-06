import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { cardSourceOrThrow, getWorkoutCardSets } from "@/lib/cards/sources";

/**
 * C3 GET /api/mobile/v1/cards/workouts/{loggedSessionId} (Pitch 28 spec
 * §11): a finished workout's sets to choose a card from. Read-only; Free.
 * Another account's workout is a 404 like a missing one; an unfinished one
 * is 400 invalid_state_transition.
 */
export const GET = mobileRoute<{ loggedSessionId: string }>(
  async ({ account }, { loggedSessionId }) =>
    apiJson(
      cardSourceOrThrow(await getWorkoutCardSets(account, loggedSessionId)),
    ),
);
