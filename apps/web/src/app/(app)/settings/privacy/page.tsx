import { requireAccount } from "@/lib/data/account";
import { getMySocial } from "@/lib/social/profiles";
import { SETTINGS_COPY } from "@overload/shared/settings/rows";
import { LayeredCard } from "@/components/layered/card";
import { SettingsSubpage } from "@/components/settings/settings-subpage";
import { PrivacyForm } from "@/components/social/privacy-form";

export const metadata = { title: "Profile & privacy · Overload" };

/**
 * Settings → Profile & privacy (Pitch 27B W3; its own page since Overload
 * 2.0 A4, RD-A4-17): the shipped form, unchanged in behaviour. You's Edit
 * profile and the People pages link here; an old `/settings#profile-privacy`
 * link is carried over by Settings.
 */
export default async function ProfilePrivacyPage() {
  const account = await requireAccount();
  const initial = await getMySocial(account);
  return (
    <SettingsSubpage
      title={SETTINGS_COPY.privacyTitle}
      intro={SETTINGS_COPY.privacyIntro}
    >
      <LayeredCard>
        <PrivacyForm initial={initial} />
      </LayeredCard>
    </SettingsSubpage>
  );
}
