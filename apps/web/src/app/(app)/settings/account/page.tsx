import { requireUser } from "@/lib/auth";
import { requireAccount } from "@/lib/data/account";
import { getSettingsProfile, timeZoneOptions } from "@/lib/accounts/profile";
import { getEmailVerification } from "@/lib/accounts/verification";
import { SETTINGS_COPY } from "@overload/shared/settings/rows";
import { ProfileForm } from "@/components/settings/profile-form";
import { SettingsSubpage } from "@/components/settings/settings-subpage";

export const metadata = { title: "Account details · Overload" };

/**
 * Settings → Account details (Overload 2.0 A4 design.md §9 S1, RD-A4-17,
 * RD-A4-18): the shipped profile form, moved here unchanged in behaviour:
 * name, username, email with the verify nudge, and the time zone, saved
 * together with one Save through the shipped action. The Time zone row on
 * Settings lands on the zone field (`#time-zone`).
 */
export default async function AccountDetailsPage() {
  const [account, user] = await Promise.all([requireAccount(), requireUser()]);
  const [profile, verification] = await Promise.all([
    getSettingsProfile(account),
    getEmailVerification(account, user.email ?? ""),
  ]);
  return (
    <SettingsSubpage title={SETTINGS_COPY.accountTitle}>
      <ProfileForm
        firstName={profile.firstName}
        lastName={profile.lastName}
        username={profile.username}
        email={user.email ?? ""}
        emailVerified={verification.verified}
        timeZone={profile.timeZone}
        timeZones={timeZoneOptions(profile.timeZone)}
      />
    </SettingsSubpage>
  );
}
