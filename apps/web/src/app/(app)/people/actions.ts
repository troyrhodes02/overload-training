"use server";

import { refresh, revalidatePath } from "next/cache";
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
import { sendInvitation } from "@/lib/social/invitations";
import type {
  MySocialDto,
  PersonResponseDto,
  SendInvitationResponseDto,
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

/**
 * Overload 2.0 B — Send a workout from a person's profile (spec §8.6;
 * RD-B-16, RD-B-42, RD-B-51). The sender is always the auth session's
 * account; the three arguments are client input and only select a target
 * and one of the sender's own sources. The unchanged `sendInvitation` alone
 * decides what they may reach: `resolvePerson` (a missing, hidden, suspended
 * or blocking person is the neutral not-found), the block refusal, the
 * recipient's preference (refused only here, in answer to the send), the
 * sender's scoped source read (another account's id, or one of the wrong
 * kind, is not-found like a random one), the pending cap, the throttle and
 * the frozen snapshot.
 */
export async function sendToPersonAction(
  username: string,
  kind: string,
  sourceId: string,
): Promise<ActionResult<SendInvitationResponseDto>> {
  const account = await requireAccount();
  const result = await toActionResult(() =>
    sendInvitation(account, { username, kind, sourceId }),
  );
  if (result.ok) {
    revalidatePath("/people/[username]", "page");
    revalidatePath("/shared");
  }
  return result;
}
