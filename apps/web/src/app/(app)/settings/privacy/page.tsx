import { requireAccount } from "@/lib/data/account";
import { getMySocial } from "@/lib/social/profiles";
import { SETTINGS_COPY } from "@overload/shared/settings/rows";
import { HELP_CONTEXTS } from "@overload/shared/help/contextual";
import { HelpButton } from "@/components/help/help-button";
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
      {/* A5 CX3 (`settings.privacy`): the footer's "?". */}
      <div className="-mt-2 flex items-center justify-end gap-0.5 text-[13px] text-text-secondary">
        <span aria-hidden>{HELP_CONTEXTS["settings.privacy"].label}</span>
        <HelpButton context="settings.privacy" />
      </div>
    </SettingsSubpage>
  );
}
