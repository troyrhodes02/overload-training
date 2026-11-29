"use server";

import { refresh } from "next/cache";
import { requireAccount } from "@/lib/data/account";
import { toActionResult, type ActionResult } from "@/lib/actions/result";
import {
  acceptFriendRequest,
  block,
  declineFriendRequest,
  endRelationship,
  sendFriendRequest,
  unblock,
} from "@/lib/social/friends";
import { updateMySocial } from "@/lib/social/profiles";
import type {
  MySocialDto,
  PersonResponseDto,
} from "@overload/shared/contracts/social";

/*
 * Pitch 27B: profile, friend, and block server actions. Each re-checks the
 * auth session FIRST; the username only selects the other person.
 */

export type RelationshipOp =
  "request" | "accept" | "decline" | "end" | "block" | "unblock";

const OPS = {
  request: sendFriendRequest,
  accept: acceptFriendRequest,
  decline: declineFriendRequest,
  end: endRelationship,
  block,
  unblock,
} as const;

export async function relationshipAction(input: {
  op: RelationshipOp;
  username: string;
}): Promise<ActionResult<PersonResponseDto>> {
  const account = await requireAccount();
  const fn = Object.prototype.hasOwnProperty.call(OPS, input.op)
    ? OPS[input.op]
    : null;
  const result = await toActionResult(async () => {
    if (!fn) throw new Error("unknown relationship op");
    return fn(account, input.username);
  });
  if (result.ok) refresh();
  return result;
}

export async function updateSocialAction(
  input: unknown,
): Promise<ActionResult<MySocialDto>> {
  const account = await requireAccount();
  const result = await toActionResult(() => updateMySocial(account, input));
  if (result.ok) refresh();
  return result;
}
