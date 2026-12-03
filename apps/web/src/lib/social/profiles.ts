import "server-only";
import { DomainError } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import { resolvePerson, searchPeople } from "@/lib/data/social-access";
import type {
  MySocialDto,
  PeopleSearchResponseDto,
  ProfileDto,
} from "@overload/shared/contracts/social";
import { SOCIAL_COPY } from "@overload/shared/social/copy";
import { PEOPLE_QUERY_MIN } from "@overload/shared/social/limits";
import {
  normalizeUsernameQuery,
  parseSocialProfileInput,
} from "@overload/shared/social/validate";
import { personDto, requireUsername, throttle } from "./shared";

/**
 * Profiles and search (Pitch 27B spec §5). The account's OWN fields are read
 * and written through its scoped client; anyone else is seen only through the
 * sanctioned resolver, which applies visibility and blocks (RD-29).
 */

const mySelect = {
  username: true,
  displayName: true,
  bio: true,
  discoverable: true,
  incomingShares: true,
} as const;

export async function getMySocial(account: Account): Promise<MySocialDto> {
  const p = await account.db.profile.findUnique({
    where: { userId: account.userId },
    select: mySelect,
  });
  if (!p) throw new DomainError("not_found", "Your profile isn't set up yet.");
  return p;
}

/** Display name, bio, and the two privacy choices. The username is changed elsewhere. */
export async function updateMySocial(
  account: Account,
  raw: unknown,
): Promise<MySocialDto> {
  const parsed = parseSocialProfileInput(raw);
  if (!parsed.ok) {
    throw new DomainError(
      "validation_error",
      "Check the highlighted fields.",
      parsed.details,
    );
  }
  // Pitch 27C RD-14: changing a privacy choice records that it was chosen.
  // Current clients send only the fields the lifter changed (post-TestFlight
  // cleanup), but app builds 1.0.0 (2) and (3) send every field on each save,
  // so only a value that differs from the stored one counts (review NB4):
  // editing the bio chooses nothing. A field that isn't sent is left as is.
  const current = await account.db.profile.findUnique({
    where: { userId: account.userId },
    select: { discoverable: true, incomingShares: true },
  });
  const choosesPrivacy =
    (parsed.value.discoverable !== undefined &&
      parsed.value.discoverable !== current?.discoverable) ||
    (parsed.value.incomingShares !== undefined &&
      parsed.value.incomingShares !== current?.incomingShares);
  return account.db.profile.update({
    where: { userId: account.userId },
    data: {
      ...parsed.value,
      ...(choosesPrivacy ? { privacyChosenAt: new Date() } : {}),
    },
    select: mySelect,
  });
}

/** A profile as the actor may see it; not-found for anyone hidden (RD-29). */
export async function getProfile(
  account: Account,
  rawUsername: unknown,
): Promise<ProfileDto> {
  const username = requireUsername(rawUsername);
  const p = await resolvePerson(account, username);
  if (!p) throw new DomainError("not_found", SOCIAL_COPY.notFound);
  return { ...personDto(p), bio: p.bio, canSend: p.canSend };
}

/** Username search (RD-21): 3+ characters, 10 results, 30 a minute. */
export async function findPeople(
  account: Account,
  rawQuery: unknown,
): Promise<PeopleSearchResponseDto> {
  const q = normalizeUsernameQuery(rawQuery);
  if (q.length < PEOPLE_QUERY_MIN) return { results: [] };
  await throttle(account, "people_search");
  const rows = await searchPeople(account, q);
  return { results: rows.map(personDto) };
}
