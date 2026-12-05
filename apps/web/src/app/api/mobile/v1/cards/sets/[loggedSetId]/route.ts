import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { cardSourceOrThrow, getSetCardSource } from "@/lib/cards/sources";

/**
 * C2 GET /api/mobile/v1/cards/sets/{loggedSetId} (Pitch 28 spec §11): what a
 * Logged Set Card may show — the set as History shows it. Read-only; Free.
 * Another account's set is a 404 like a missing one; a set of an unfinished
 * workout is 400 invalid_state_transition.
 */
export const GET = mobileRoute<{ loggedSetId: string }>(
  async ({ account }, { loggedSetId }) =>
    apiJson(cardSourceOrThrow(await getSetCardSource(account, loggedSetId))),
);
