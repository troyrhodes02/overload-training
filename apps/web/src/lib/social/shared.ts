import "server-only";
import { DomainError } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import { throttleRequest } from "@/lib/accounts/throttle";
import type { PersonRow } from "@/lib/data/social-access";
import type { PersonDto } from "@overload/shared/contracts/social";
import { SOCIAL_COPY } from "@overload/shared/social/copy";
import { usernameParam } from "@overload/shared/social/validate";

/** A person as the wire sees them: never an id (spec §10). */
export function personDto(p: PersonRow): PersonDto {
  return {
    username: p.username,
    displayName: p.displayName,
    relationship: p.relationship,
  };
}

/** A username from a path or body, or the neutral not-found (RD-29). */
export function requireUsername(raw: unknown): string {
  const u = usernameParam(raw);
  if (!u) throw new DomainError("not_found", SOCIAL_COPY.notFound);
  return u;
}

/**
 * The per-account throttles (spec §5): a tripped limit is `rate_limited`; a
 * counter that can't be written refuses too (fail closed), as an outage.
 */
export async function throttle(
  account: Account,
  action: "people_search" | "social_send",
): Promise<void> {
  const r = await throttleRequest(action, account.userId);
  if (r.allowed) return;
  // The counter couldn't be written: refused (fail closed) as an outage,
  // which every boundary answers as its generic internal error.
  if (r.failed) throw new Error("social throttle unavailable");
  throw new DomainError(
    "rate_limited",
    action === "people_search"
      ? SOCIAL_COPY.searchLimited
      : SOCIAL_COPY.sendLimited,
  );
}
