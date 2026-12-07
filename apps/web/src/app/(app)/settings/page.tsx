import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { requireAccount } from "@/lib/data/account";
import { getSettingsProfile, timeZoneOptions } from "@/lib/accounts/profile";
import { getAccountAppearance } from "@/lib/accounts/appearance";
import { getEmailVerification } from "@/lib/accounts/verification";
import { ProfileForm } from "@/components/settings/profile-form";
import { DataExportSection } from "@/components/settings/data-export-section";
import { AppearanceSetting } from "@/components/settings/appearance-setting";
import { Button } from "@/components/ui/button";
import { ReplayTourButton } from "@/components/settings/replay-tour-button";
import { SharedWorkoutsSection } from "@/components/sharing/shared-workouts-section";
import { listShares } from "@/lib/sharing/shares";
import { getMySocial } from "@/lib/social/profiles";
import { PrivacyForm } from "@/components/social/privacy-form";
import { SettingsLinks } from "@/components/shell/settings-links";
import { isAdminUserId } from "@/lib/data/admin/identity";

export const metadata = { title: "Settings · Overload" };

/**
 * Settings (Accounts design doc Screen 6): routine profile editing above, the
 * appearance preference (Personalization & Navigation Polish — the only place
 * it can be changed), the tour replay (Onboarding Tour), the data export, and
 * the one irreversible action set apart below, behind its own page. Plan &
 * Billing and What's New are navigation destinations of their own (OVE-119),
 * so they are no longer listed here.
 */
export default async function SettingsPage() {
  const [account, user] = await Promise.all([requireAccount(), requireUser()]);
  const [profile, appearance, verification] = await Promise.all([
    getSettingsProfile(account),
    getAccountAppearance(account),
    getEmailVerification(account, user.email ?? ""),
  ]);

  return (
    <section className="space-y-6 pb-20 md:pb-0">
      <h1 className="text-xl font-semibold">Settings</h1>
      <ProfileForm
        firstName={profile.firstName}
        lastName={profile.lastName}
        username={profile.username}
        email={user.email ?? ""}
        emailVerified={verification.verified}
        timeZone={profile.timeZone}
        timeZones={timeZoneOptions(profile.timeZone)}
      />
      {/* Pitch 27B W3: public profile fields and the two privacy choices. */}
      <div
        id="profile-privacy"
        className="scroll-mt-20 space-y-3 rounded-xl border border-border bg-card p-4"
      >
        <div>
          <h2 className="text-base font-semibold">Profile &amp; privacy</h2>
          <p className="text-sm text-muted-foreground">
            What other Overload users see: your username, and the name and bio
            you add here. Never your training.
          </p>
        </div>
        <PrivacyForm initial={await getMySocial(account)} />
      </div>
      <AppearanceSetting initial={appearance} />
      {/* Overload 2.0 A2: billing, updates, help, feedback, Admin, sign-out. */}
      <SettingsLinks isAdmin={isAdminUserId(account.userId)} />
      {/* Onboarding Tour: the one permanent way to take the tour again. */}
      <div className="space-y-2">
        <h2 className="text-base font-semibold">Tour</h2>
        <p className="text-sm text-muted-foreground">
          A short walk through Today, Plan, History, Goals, Gyms, and Settings.
        </p>
        <ReplayTourButton />
      </div>
      {/* Public Accounts: the complete, private, Free data export (R7). It sits
          below the profile (which carries Timezone) and above the one
          irreversible action. */}
      {/* Friends & Workout Sharing (Pitch 27): live share links. */}
      <SharedWorkoutsSection
        shares={await listShares(account)}
        timeZone={account.timeZone}
      />
      <DataExportSection />
      <div className="space-y-2 border-t border-border pt-6">
        <h2 className="text-base font-semibold">Delete account</h2>
        <p className="text-sm text-muted-foreground">
          Permanently delete your account and all of its training history.
        </p>
        <Button
          asChild
          variant="outline"
          className="border-destructive/40 text-destructive hover:text-destructive"
        >
          <Link href="/settings/delete-account">Delete account…</Link>
        </Button>
      </div>
    </section>
  );
}
