import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { cardSourceOrThrow, getGoalCardSource } from "@/lib/cards/sources";

/**
 * C1 GET /api/mobile/v1/cards/goals/{goalId} (Pitch 28 spec §11): what a
 * Goal Achievement Card may show. Read-only; Free. Another account's goal is
 * a 404 like a missing one; a goal that isn't reached is 400
 * invalid_state_transition.
 */
export const GET = mobileRoute<{ goalId: string }>(
  async ({ account }, { goalId }) =>
    apiJson(cardSourceOrThrow(await getGoalCardSource(account, goalId))),
);
