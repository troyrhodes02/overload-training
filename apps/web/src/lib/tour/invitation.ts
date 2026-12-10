import "server-only";
import { cache } from "react";
import type { Account } from "@/lib/data/account";
import {
  getWhatsNewDialog,
  type WhatsNewDialogData,
} from "@/lib/release-notes/seen";
import {
  overload2Cutover,
  overload2InvitationEligible,
} from "@overload/shared/help/invitation";

/**
 * True when the acting account is eligible for the Overload 2.0 invitation
 * (Overload 2.0 A5, spec §5.2, §6.1): it was created before the cutover, no
 * What's New dialog is pending for it, and no tour outcome has been recorded
 * on or after the cutover.
 *
 * Computed on read, never stored (RD-A5-12): it reads only the acting
 * account's profile creation time, its TourProgress outcome time and its
 * What's New state, all on `account.db`, so another account's rows are out of
 * reach. No id input, no write: the invitation is spent by the shipped
 * `recordTourOutcome`. Memoized per request (React cache), like
 * `getTourAutoStart`. A failed read means "not eligible": the invitation
 * never takes Today or `GET /me` down.
 *
 * `whatsNew` is the caller's own read of the account's What's New dialog,
 * when it already makes one (`GET /me`, whose route handler has no React
 * cache): passed in, What's New is read once per request, not twice
 * (RD-A5-138). Without it, the memoized `getWhatsNewDialog` is read here.
 */
export const getOverload2Invitation = cache(
  async function getOverload2Invitation(
    account: Account,
    whatsNew?: Promise<WhatsNewDialogData | null>,
  ): Promise<boolean> {
    const cutover = overload2Cutover();
    if (!cutover) return false;
    try {
      const [profile, tour, dialog] = await Promise.all([
        account.db.profile.findUnique({
          where: { userId: account.userId },
          select: { createdAt: true },
        }),
        account.db.tourProgress.findUnique({
          where: { userId: account.userId },
          select: { outcomeAt: true },
        }),
        whatsNew ?? getWhatsNewDialog(account),
      ]);
      if (!profile) return false;
      return overload2InvitationEligible({
        createdAt: profile.createdAt,
        whatsNewPending: dialog !== null,
        tourOutcomeAt: tour?.outcomeAt ?? null,
        cutover,
      });
    } catch (error) {
      console.error(
        "invitation: could not read eligibility",
        error instanceof Error ? error.name : "unknown",
      );
      return false;
    }
  },
);
