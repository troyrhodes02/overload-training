import { requireAccount } from "@/lib/data/account";
import { getAccountAppearance } from "@/lib/accounts/appearance";
import { getBillingScreen } from "@/lib/billing/screen";
import { isAdminUserId } from "@/lib/data/admin/identity";
import { getMySocial } from "@/lib/social/profiles";
import {
  profilePrivacySubtitle,
  SETTINGS_COPY,
} from "@overload/shared/settings/rows";
import { ProfilePrivacyRedirect } from "@/components/settings/profile-privacy-redirect";
import { SettingsList } from "@/components/settings/settings-list";
import { SETTINGS_TITLE } from "@/components/settings/settings-subpage";

export const metadata = { title: "Settings · Overload" };

/**
 * S1 Settings (Overload 2.0 A4 design.md §9 S1, `p3s-settings-*`;
 * RD-A4-17 to RD-A4-20): the grouped list, one centred column. The profile
 * and time zone form moved to /settings/account and the Profile & privacy
 * form to /settings/privacy (an old #profile-privacy link is carried over);
 * the Tour section became the Take a tour row; the duplicate Shared
 * workouts section left (it lives on /shared). Reads only: the plan's short
 * label from the resolved entitlement, the two privacy choices, the
 * appearance and the zone. The Admin row is shown only to an allowlisted
 * account; /admin re-checks on the server either way.
 */
export default async function SettingsPage() {
  const account = await requireAccount();
  const [appearance, billing, social] = await Promise.all([
    getAccountAppearance(account),
    // Read only: the label, never a Stripe call (the billing page refreshes).
    // A failed read shows the Plan row without its label, never a failed
    // page (Sign out and Export stay reachable; review of #490).
    getBillingScreen(account).catch(() => null),
    // A failed read shows the row without its subtitle (design S1 States).
    getMySocial(account).catch(() => null),
  ]);

  return (
    <section
      data-wide-page
      aria-labelledby="settings-title"
      className="mx-auto grid w-full max-w-[720px] gap-5 pb-24 md:pb-0"
    >
      <ProfilePrivacyRedirect />
      <h1 id="settings-title" className={SETTINGS_TITLE}>
        {SETTINGS_COPY.title}
      </h1>
      <SettingsList
        isAdmin={isAdminUserId(account.userId)}
        privacySubtitle={
          social
            ? profilePrivacySubtitle(social.discoverable, social.incomingShares)
            : undefined
        }
        timeZone={account.timeZone}
        planLabel={billing?.shortLabel ?? null}
        appearance={appearance}
      />
    </section>
  );
}
