import "server-only";
import { DomainError } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import {
  acceptFriendship,
  blockPerson,
  countPendingRequestsFrom,
  endFriendship,
  listRelationships,
  requestFriendship,
  resolvePerson,
  unblockByUsername,
  type PersonView,
} from "@/lib/data/social-access";
import type {
  FriendsResponseDto,
  PersonResponseDto,
} from "@overload/shared/contracts/social";
import { SOCIAL_COPY } from "@overload/shared/social/copy";
import { FRIEND_REQUESTS_PENDING_MAX } from "@overload/shared/social/limits";
import type { AccountTx } from "@/lib/data/account-db";
import {
  personDto,
  requireOwnUsername,
  requireUsername,
  throttle,
} from "./shared";

/**
 * Friends and blocks (Pitch 27B spec §5, RD-5, RD-26, RD-27, RD-37). Each
 * write is one transaction on the acting account's client; the pair row's
 * lock serializes races. Friendship grants nothing (RD-5).
 */

async function other(
  account: Account,
  t: AccountTx,
  rawUsername: unknown,
): Promise<PersonView> {
  const p = await resolvePerson(account, requireUsername(rawUsername), {
    db: t,
  });
  if (!p) throw new DomainError("not_found", SOCIAL_COPY.notFound);
  if (p.relationship === "self") {
    throw new DomainError("validation_error", "That's you.");
  }
  return p;
}

async function answer(
  account: Account,
  t: AccountTx,
  username: string,
): Promise<PersonResponseDto> {
  const p = await resolvePerson(account, username, { db: t });
  if (!p) throw new DomainError("not_found", SOCIAL_COPY.notFound);
  return { person: personDto(p) };
}

export async function listFriends(
  account: Account,
): Promise<FriendsResponseDto> {
  const lists = await listRelationships(account);
  return {
    friends: lists.friends.map(personDto),
    incoming: lists.incoming.map(personDto),
    outgoing: lists.outgoing.map(personDto),
    blocked: lists.blocked.map(personDto),
  };
}

/** Request, or accept their request if they already asked (RD-26). */
export async function sendFriendRequest(
  account: Account,
  rawUsername: unknown,
): Promise<PersonResponseDto> {
  requireUsername(rawUsername);
  await requireOwnUsername(account);
  await throttle(account, "social_send");
  return account.db.$transaction(async (t) => {
    const p = await other(account, t, rawUsername);
    if (p.relationship === "blocked") {
      throw new DomainError(
        "validation_error",
        `Unblock @${p.username} to send a request.`,
      );
    }
    if (
      p.relationship === "none" &&
      (await countPendingRequestsFrom(t, account.userId)) >=
        FRIEND_REQUESTS_PENDING_MAX
    ) {
      throw new DomainError("validation_error", SOCIAL_COPY.requestCap);
    }
    const r = await requestFriendship(
      t,
      account.userId,
      p.personId,
      new Date(),
    );
    // A block that landed between the lookup and the write (review NB1).
    if (r === "blocked")
      throw new DomainError("not_found", SOCIAL_COPY.notFound);
    return answer(account, t, p.username);
  });
}

export async function acceptFriendRequest(
  account: Account,
  rawUsername: unknown,
): Promise<PersonResponseDto> {
  return account.db.$transaction(async (t) => {
    const p = await other(account, t, rawUsername);
    const r = await acceptFriendship(t, account.userId, p.personId, new Date());
    if (!r) {
      throw new DomainError("not_found", "There's no request to accept.");
    }
    return answer(account, t, p.username);
  });
}

export async function declineFriendRequest(
  account: Account,
  rawUsername: unknown,
): Promise<PersonResponseDto> {
  return account.db.$transaction(async (t) => {
    const p = await other(account, t, rawUsername);
    const ok = await endFriendship(t, account.userId, p.personId, "decline");
    if (!ok)
      throw new DomainError("not_found", "There's no request to decline.");
    return { person: { ...personDto(p), relationship: "none" } };
  });
}

/** Cancel my request, or remove a friend (`DELETE /friends/{username}`). */
export async function endRelationship(
  account: Account,
  rawUsername: unknown,
): Promise<PersonResponseDto> {
  return account.db.$transaction(async (t) => {
    const p = await other(account, t, rawUsername);
    const ok = await endFriendship(t, account.userId, p.personId, "either");
    if (!ok) {
      throw new DomainError(
        "not_found",
        "You aren't friends or waiting on a request.",
      );
    }
    return { person: { ...personDto(p), relationship: "none" } };
  });
}

/** Block (RD-37): ends the friendship and requests, closes pending sends. */
export async function block(
  account: Account,
  rawUsername: unknown,
): Promise<PersonResponseDto> {
  return account.db.$transaction(async (t) => {
    const p = await other(account, t, rawUsername);
    await blockPerson(t, account.userId, p.personId, new Date());
    return { person: { ...personDto(p), relationship: "blocked" } };
  });
}

export async function unblock(
  account: Account,
  rawUsername: unknown,
): Promise<PersonResponseDto> {
  const row = await unblockByUsername(account, requireUsername(rawUsername));
  if (!row) throw new DomainError("not_found", SOCIAL_COPY.notFound);
  return { person: personDto(row) };
}
