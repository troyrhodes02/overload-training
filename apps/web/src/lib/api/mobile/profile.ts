import "server-only";
import type { Account } from "@/lib/data/account";
import { getProfileSummary } from "@/lib/profile/summary";
import type { ProfileSummaryDto } from "@overload/shared/contracts/profile";

/**
 * Overload 2.0 B — `GET /me/profile-summary` (spec §8.5, §9.1 E1). The web's
 * own profile summary, serialized as-is: the acting account's counts,
 * achievements, finished workouts per block and Highlights. This file sets no
 * view option of its own; the summary resolves no entitlement and reads no
 * Pro value (RD-B-43), so the answer is the same on every plan state.
 */
export const readProfileSummary = (
  account: Account,
): Promise<ProfileSummaryDto> => getProfileSummary(account);
