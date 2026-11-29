"use server";

import { refresh } from "next/cache";
import { requireAccount } from "@/lib/data/account";
import { toActionResult, type ActionResult } from "@/lib/actions/result";
import { acceptInvitationWithKey } from "@/lib/api/mobile/social";
import { addSharedBlockWithKey } from "@/lib/api/mobile/sharing";
import {
  fromKeyedResponse,
  requireFormKey,
} from "@/lib/api/mobile/keyed-response";
import { listFriends } from "@/lib/social/friends";
import { findPeople } from "@/lib/social/profiles";
import {
  declineInvitation,
  sendInvitation,
  withdrawInvitation,
} from "@/lib/social/invitations";
import { normalizeShareCode } from "@overload/shared/sharing/code";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import { DomainError } from "@/lib/actions/result";
import type {
  AcceptInvitationResponseDto,
  AddSharedBlockResponseDto,
  FriendsResponseDto,
  InvitationResponseDto,
  PeopleSearchResponseDto,
  SendInvitationResponseDto,
} from "@overload/shared/contracts/social";

/*
 * Pitch 27B: direct sharing server actions. Each re-checks the auth session
 * FIRST and calls the same modules the mobile API calls. The acting account is
 * the session's; a username or invitation id only selects a target.
 */

/** Send in Overload (RD-1, RD-25). */
export async function sendInvitationAction(input: {
  username: string;
  kind: string;
  sourceId: string;
}): Promise<ActionResult<SendInvitationResponseDto>> {
  const account = await requireAccount();
  const result = await toActionResult(() => sendInvitation(account, input));
  if (result.ok) refresh();
  return result;
}

/** The recipient picker's friends and search (W4). */
export async function recipientFriendsAction(): Promise<
  ActionResult<FriendsResponseDto>
> {
  const account = await requireAccount();
  return toActionResult(() => listFriends(account));
}

export async function searchPeopleAction(
  q: string,
): Promise<ActionResult<PeopleSearchResponseDto>> {
  const account = await requireAccount();
  return toActionResult(() => findPeople(account, q));
}

/** Accept: a per-form key, so a double submit answers with the first copy. */
export async function acceptInvitationAction(input: {
  id: string;
  requestKey: string;
  body: Record<string, unknown>;
}): Promise<ActionResult<AcceptInvitationResponseDto>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    const key = requireFormKey(input.requestKey);
    const res = await acceptInvitationWithKey(account, {
      key,
      id: input.id,
      body: input.body,
    });
    return fromKeyedResponse<AcceptInvitationResponseDto>(res);
  });
  if (result.ok) refresh();
  return result;
}

export async function declineInvitationAction(input: {
  id: string;
}): Promise<ActionResult<InvitationResponseDto>> {
  const account = await requireAccount();
  const result = await toActionResult(() =>
    declineInvitation(account, input.id),
  );
  if (result.ok) refresh();
  return result;
}

export async function withdrawInvitationAction(input: {
  id: string;
}): Promise<ActionResult<InvitationResponseDto>> {
  const account = await requireAccount();
  const result = await toActionResult(() =>
    withdrawInvitation(account, input.id),
  );
  if (result.ok) refresh();
  return result;
}

/** Add block to my plan, from a link (RD-33). */
export async function addSharedBlockAction(input: {
  code: string;
  requestKey: string;
  version: string;
}): Promise<ActionResult<AddSharedBlockResponseDto>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    const code = normalizeShareCode(input.code);
    if (!code) throw new DomainError("not_found", SHARE_COPY.invalid);
    const res = await addSharedBlockWithKey(account, {
      key: requireFormKey(input.requestKey),
      code,
      body: { version: input.version },
    });
    return fromKeyedResponse<AddSharedBlockResponseDto>(res);
  });
  if (result.ok) refresh();
  return result;
}
