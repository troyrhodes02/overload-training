import "server-only";
import type { Account } from "@/lib/data/account";
import {
  block,
  unblock,
  acceptFriendRequest,
  declineFriendRequest,
  endRelationship,
  listFriends,
  sendFriendRequest,
} from "@/lib/social/friends";
import {
  acceptInvitation,
  declineInvitation,
  getInvitationPreview,
  getSocialCounts,
  listInvitations,
  sendInvitation,
  withdrawInvitation,
} from "@/lib/social/invitations";
import {
  findPeople,
  getMySocial,
  getProfile,
  updateMySocial,
} from "@/lib/social/profiles";
import type {
  FriendsResponseDto,
  InvitationPreviewDto,
  InvitationResponseDto,
  InvitationsResponseDto,
  MySocialDto,
  PeopleSearchResponseDto,
  PersonResponseDto,
  ProfileDto,
  SendInvitationResponseDto,
  SocialCountsDto,
} from "@overload/shared/contracts/social";
import { readJsonObject } from "./body";
import { withIdempotency } from "./idempotency";
import { requireIdempotencyKey } from "./resources";

/**
 * Pitch 27B's mobile API (spec §6): thin adapters over src/lib/social. The
 * acting account is the bearer's; a username or invitation id in the path
 * only selects a target, and every lookup is the acting account's own view
 * (RD-29: anyone hidden is not found).
 */

export const SOCIAL_BODY_LIMIT = 2_048;

export const readMySocial = (account: Account): Promise<MySocialDto> =>
  getMySocial(account);

export async function patchMySocial(
  account: Account,
  request: Request,
): Promise<MySocialDto> {
  return updateMySocial(
    account,
    await readJsonObject(request, SOCIAL_BODY_LIMIT),
  );
}

export async function searchFromRequest(
  account: Account,
  request: Request,
): Promise<PeopleSearchResponseDto> {
  return findPeople(account, new URL(request.url).searchParams.get("q") ?? "");
}

export const readProfile = (
  account: Account,
  username: string,
): Promise<ProfileDto> => getProfile(account, username);

export const readFriends = (account: Account): Promise<FriendsResponseDto> =>
  listFriends(account);

export async function requestFromBody(
  account: Account,
  request: Request,
): Promise<PersonResponseDto> {
  const body = await readJsonObject(request, SOCIAL_BODY_LIMIT);
  return sendFriendRequest(account, body.username);
}

export const acceptFriend = (account: Account, username: string) =>
  acceptFriendRequest(account, username);
export const declineFriend = (account: Account, username: string) =>
  declineFriendRequest(account, username);
export const endFriend = (account: Account, username: string) =>
  endRelationship(account, username);

export async function blockFromBody(
  account: Account,
  request: Request,
): Promise<PersonResponseDto> {
  const body = await readJsonObject(request, SOCIAL_BODY_LIMIT);
  return block(account, body.username);
}

export const unblockPerson = (account: Account, username: string) =>
  unblock(account, username);

export const readCounts = (account: Account): Promise<SocialCountsDto> =>
  getSocialCounts(account);

export async function sendFromRequest(
  account: Account,
  request: Request,
): Promise<SendInvitationResponseDto> {
  return sendInvitation(
    account,
    await readJsonObject(request, SOCIAL_BODY_LIMIT),
  );
}

export const readInvitations = (
  account: Account,
): Promise<InvitationsResponseDto> => listInvitations(account);

export const readInvitation = (
  account: Account,
  id: string,
): Promise<InvitationPreviewDto> => getInvitationPreview(account, id);

/** `POST /invitations/{id}/accept`, keyed: a retry replays the stored answer. */
export async function acceptFromRequest(
  account: Account,
  id: string,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  const body = await readJsonObject(request, SOCIAL_BODY_LIMIT);
  return acceptInvitationWithKey(account, { key, id, body });
}

export function acceptInvitationWithKey(
  account: Account,
  args: { key: string; id: string; body: unknown },
): Promise<Response> {
  return withIdempotency(
    account,
    {
      key: args.key,
      scope: "POST /v1/invitations/{id}/accept",
      body: { id: args.id, body: args.body },
    },
    // One transaction: the key's claim, the invitation's row lock, the
    // import, and the status change.
    async (tx) => ({
      status: 200,
      body: await acceptInvitation(account, args.id, args.body, tx),
    }),
  );
}

export const declineFromPath = (
  account: Account,
  id: string,
): Promise<InvitationResponseDto> => declineInvitation(account, id);

export const withdrawFromPath = (
  account: Account,
  id: string,
): Promise<InvitationResponseDto> => withdrawInvitation(account, id);
