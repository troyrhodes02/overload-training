/**
 * Share codes (Pitch 27 spec §4): 20 symbols of Crockford base32 — digits and
 * capitals without I, L, O, U — carrying 100 random bits. The code is the
 * share's only identifier a person ever sees, and it is also the link path
 * (`/share/<code>`, or the app scheme `…://share/<code>`).
 *
 * Pure: no database, framework, or server dependency. Randomness is passed in
 * (the server supplies `crypto.randomBytes`), so this module stays portable.
 */

export const SHARE_CODE_LENGTH = 20;

/** The 32 symbols, in value order. */
export const SHARE_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{20}$/;

/**
 * A new code from `bytes` (at least 13 random bytes: 100 bits are used).
 * Each symbol takes 5 bits, so the alphabet is uniform (no modulo bias).
 */
export function generateShareCode(bytes: Uint8Array): string {
  if (bytes.length < 13) throw new Error("A share code needs 13 random bytes.");
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5 && out.length < SHARE_CODE_LENGTH) {
      out += SHARE_CODE_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
    if (out.length === SHARE_CODE_LENGTH) break;
  }
  return out;
}

/** True for a canonical code (exactly as stored). */
export function isShareCode(value: unknown): value is string {
  return typeof value === "string" && CODE_PATTERN.test(value);
}

/**
 * A typed or pasted code → the canonical code, or null. Case, spaces, and
 * dashes don't matter, and the look-alikes people type by mistake are
 * accepted (O → 0, I and L → 1), as Crockford base32 intends.
 */
export function normalizeShareCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const compact = raw
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  return CODE_PATTERN.test(compact) ? compact : null;
}

/**
 * Whatever someone pasted — a bare code (grouped or not), a web link whose
 * path is `/share/<code>`, or an app link `scheme://share/<code>` — → the
 * canonical code, or null. Only the path is read; the host is not trusted or
 * needed, because the server resolves the code itself.
 */
export function parseShareInput(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (text === "") return null;
  const direct = normalizeShareCode(text);
  if (direct) return direct;
  const match = /(?:^|[/:])share\/([0-9A-Za-z-]{20,40})\/?(?:[?#].*)?$/.exec(
    text,
  );
  return match ? normalizeShareCode(match[1]) : null;
}

/** "7K3Q-MZ8D-XW2P-4RTB-9HJC": groups of four for reading aloud or typing. */
export function formatShareCode(code: string): string {
  return code.match(/.{1,4}/g)?.join("-") ?? code;
}

/** A screen-reader label: each symbol spoken, groups separated by commas. */
export function spokenShareCode(code: string): string {
  return (code.match(/.{1,4}/g) ?? [code])
    .map((group) => group.split("").join(" "))
    .join(", ");
}

/** The web path of a share (the server prefixes its public origin). */
export function sharePath(code: string): string {
  return `/share/${code}`;
}
