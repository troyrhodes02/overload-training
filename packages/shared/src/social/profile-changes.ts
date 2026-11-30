import type { MySocialDto } from "../contracts/social";
import type { IncomingSharePolicyValue } from "../enums";
import type { SocialProfileInput } from "./validate";

/**
 * Which profile fields a save sends (post-TestFlight cleanup). The profile
 * forms on the web and the iPhone show four fields: display name, bio, and the
 * two privacy choices. Sending all four with every save wrote back whatever
 * the screen loaded with, so a bio edit on one device silently undid a
 * privacy choice made on the other since the form opened. Now a save sends
 * only the fields the lifter changed on this form, measured against what the
 * form last loaded or saved; the server already updates only the fields it
 * receives (`updateMySocial`).
 */

/** The four editable values as the form holds them (text fields as strings). */
export type SocialProfileDraft = {
  displayName: string;
  bio: string;
  discoverable: boolean;
  incomingShares: IncomingSharePolicyValue;
};

/** The form's starting values for a loaded profile. */
export function socialProfileDraft(profile: MySocialDto): SocialProfileDraft {
  return {
    displayName: profile.displayName ?? "",
    bio: profile.bio ?? "",
    discoverable: profile.discoverable,
    incomingShares: profile.incomingShares,
  };
}

/**
 * The save body: each field whose value differs from `baseline`, and nothing
 * else. An unchanged form sends `{}`, which changes nothing.
 */
export function changedSocialFields(
  baseline: SocialProfileDraft,
  draft: SocialProfileDraft,
): SocialProfileInput {
  const body: SocialProfileInput = {};
  if (draft.displayName !== baseline.displayName) {
    body.displayName = draft.displayName;
  }
  if (draft.bio !== baseline.bio) body.bio = draft.bio;
  if (draft.discoverable !== baseline.discoverable) {
    body.discoverable = draft.discoverable;
  }
  if (draft.incomingShares !== baseline.incomingShares) {
    body.incomingShares = draft.incomingShares;
  }
  return body;
}
