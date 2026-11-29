/**
 * Pitch 27B input parsing (spec §3). Pure; the server is the authority and
 * both clients use the same checks for inline messages.
 */
import {
  INCOMING_SHARE_POLICIES,
  type IncomingSharePolicyValue,
} from "../enums";
import { USERNAME_MAX } from "../accounts/validation";
import { BIO_MAX, DISPLAY_NAME_MAX } from "./limits";

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f]/;

const RESERVED_NAME =
  /^(overload|admin|support|staff|official|moderator|system)/;

export type SocialProfileInput = {
  displayName?: string | null;
  bio?: string | null;
  discoverable?: boolean;
  incomingShares?: IncomingSharePolicyValue;
};

export type Parsed<T> =
  { ok: true; value: T } | { ok: false; details: Record<string, string> };

function optionalText(
  raw: unknown,
  max: number,
  field: string,
  details: Record<string, string>,
  opts: { multiline: boolean },
): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== "string") {
    details[field] = "Enter text.";
    return undefined;
  }
  const value = opts.multiline
    ? raw.replace(/\r\n?/g, "\n").trim()
    : raw.replace(/\s+/g, " ").trim();
  if (!value) return null;
  if (CONTROL.test(value) || (!opts.multiline && value.includes("\n"))) {
    details[field] = "Remove the special characters.";
    return undefined;
  }
  if ([...value].length > max) {
    details[field] = `Keep it to ${max} characters or fewer.`;
    return undefined;
  }
  // A display name can't pass for Overload itself or its staff (review NB5),
  // ignoring case and separators, like reserved usernames.
  if (
    field === "displayName" &&
    RESERVED_NAME.test(value.toLowerCase().replace(/[^a-z]/g, ""))
  ) {
    details[field] = "That name isn't available.";
    return undefined;
  }
  return value;
}

/** A PATCH of the profile's public fields and privacy choices. */
export function parseSocialProfileInput(
  raw: unknown,
): Parsed<SocialProfileInput> {
  const o =
    typeof raw === "object" && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const details: Record<string, string> = {};
  const value: SocialProfileInput = {};
  const displayName = optionalText(
    o.displayName,
    DISPLAY_NAME_MAX,
    "displayName",
    details,
    { multiline: false },
  );
  if (displayName !== undefined) value.displayName = displayName;
  const bio = optionalText(o.bio, BIO_MAX, "bio", details, { multiline: true });
  if (bio !== undefined) value.bio = bio;
  if (o.discoverable !== undefined) {
    if (typeof o.discoverable === "boolean")
      value.discoverable = o.discoverable;
    else details.discoverable = "Choose on or off.";
  }
  if (o.incomingShares !== undefined) {
    if (
      (INCOMING_SHARE_POLICIES as readonly unknown[]).includes(o.incomingShares)
    )
      value.incomingShares = o.incomingShares as IncomingSharePolicyValue;
    else details.incomingShares = "Choose who can send you workouts.";
  }
  return Object.keys(details).length
    ? { ok: false, details }
    : { ok: true, value };
}

/**
 * A search query as a username prefix: trimmed, a leading "@" dropped,
 * lowercased, and only the username alphabet kept. Capped at the username
 * length. The server compares it as an exact prefix (never LIKE, where "_"
 * would match any character; review B2).
 */
export function normalizeUsernameQuery(raw: unknown): string {
  const s = (typeof raw === "string" ? raw.trim() : "")
    .replace(/^@/, "")
    .toLowerCase();
  return s.replace(/[^a-z0-9_]/g, "").slice(0, USERNAME_MAX);
}

/** A username in a path: exactly the stored shape, or null. */
export function usernameParam(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().replace(/^@/, "").toLowerCase();
  return /^[a-z0-9_]{3,20}$/.test(s) ? s : null;
}
