"use server";

import { requireAccount } from "@/lib/data/account";
import {
  DomainError,
  toActionResult,
  type ActionResult,
} from "@/lib/actions/result";
import {
  cardSourceOrThrow,
  getGoalCardSource,
  getSetCardSource,
} from "@/lib/cards/sources";
import type { CardSourceDto } from "@overload/shared/contracts/cards";

/**
 * Re-read a card's source right before an export (Pitch 28 spec RD-14), so
 * the image always shows the latest saved values. Read-only: nothing is
 * written, and the account comes from the session.
 */
export async function refreshCardSourceAction(input: {
  kind: unknown;
  id: unknown;
}): Promise<ActionResult<CardSourceDto>> {
  return toActionResult(async () => {
    const account = await requireAccount();
    const id = typeof input?.id === "string" ? input.id : "";
    if (input?.kind === "goal") {
      return cardSourceOrThrow(await getGoalCardSource(account, id));
    }
    if (input?.kind === "set") {
      return cardSourceOrThrow(await getSetCardSource(account, id));
    }
    throw new DomainError("validation_error", "Unknown card type.");
  });
}
