import { Alert, Linking, ScrollView, View } from "react-native";
import { router, Stack } from "expo-router";
import { billingCopy } from "@overload/shared/billing/copy";
import { icons } from "@overload/shared/design/icons";
import { PRIVACY_POLICY_URL } from "@overload/shared/legal/privacy";
import {
  APPEARANCE_LABELS,
  profilePrivacySubtitle,
  settingsRow,
  SETTINGS_COPY,
  timeZoneCity,
  type SettingsRowId,
} from "@overload/shared/settings/rows";
import { useMe } from "../../../api/queries";
import { useMySocial } from "../../../api/social";
import { useSession } from "../../../auth/session";
import { APP_VERSION, BUILD_NUMBER, ENV } from "../../../config/env";
import { diagnosticsAvailable } from "../../../diagnostics/availability";
import { footerLine } from "../../../diagnostics/build-identity";
import { useTour } from "../../../tour/TourProvider";
import {
  GroupedList,
  ListRow,
  type ListRowAccessory,
} from "../../../ui/GroupedList";
import { useTheme, useThemeContext } from "../../../ui/ThemeProvider";

/**
 * S1 Settings (Overload 2.0 A4 design.md §9 S1, `p3s-settings-*`; was
 * Pitch 27C RD-17): the grouped list, with the rows that used to sit on You
 * (RD-A4-16: What's New, Take a tour, Send feedback, Get help as Help &
 * guides, Sign out, About and Diagnostics). The words, icons and order are
 * the shared SETTINGS_ROWS. Every row opens the screen it always did, so no
 * `more/*` route or deep link changes; Time zone opens Account details,
 * where the zone is saved with the profile (RD-A4-18). The plan row is
 * read-only: no price, no link, no purchase path (OD-11). Delete account is
 * apart and last.
 */
export default function SettingsScreen() {
  const { colors, spacing } = useTheme();
  const { preference } = useThemeContext();
  const me = useMe(true);
  const social = useMySocial();
  const { signOut } = useSession();
  const tour = useTour();

  const plan = me.data
    ? billingCopy(me.data.entitlement.displayState, {
        trialDaysLeft: me.data.entitlement.trialDaysLeft,
        endsOn: null,
      }).shortLabel
    : "—";
  const zone = me.data ? timeZoneCity(me.data.profile.timeZone) : "—";
  // A failed social read shows the row without a subtitle (design S1 States).
  const privacy = social.data
    ? profilePrivacySubtitle(
        social.data.discoverable,
        social.data.incomingShares,
      )
    : undefined;

  const confirmSignOut = () =>
    Alert.alert("Sign out of Overload on this iPhone?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void signOut() },
    ]);

  const row = (
    id: SettingsRowId,
    props: {
      onPress: () => void;
      subtitle?: string;
      value?: string;
      accessory?: ListRowAccessory;
      tone?: "default" | "destructive";
    },
  ) => {
    const def = settingsRow(id);
    return (
      <ListRow
        key={id}
        title={def.title}
        subtitle={props.subtitle ?? def.subtitle}
        value={props.value}
        iconTile={icons[def.icon].sf}
        accessory={props.accessory ?? "chevron"}
        tone={props.tone}
        onPress={props.onPress}
      />
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: SETTINGS_COPY.title }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.xl,
        }}
      >
        <GroupedList header="Account">
          {row("accountDetails", {
            onPress: () => router.push("/more/profile"),
          })}
          {row("profilePrivacy", {
            subtitle: privacy,
            onPress: () => router.push("/more/profile-social"),
          })}
          {row("timeZone", {
            value: zone,
            onPress: () => router.push("/more/profile"),
          })}
        </GroupedList>

        <GroupedList header="Plan">
          {row("plan", {
            subtitle: plan,
            onPress: () => router.push("/more/plan"),
          })}
        </GroupedList>

        <GroupedList header="App">
          {row("appearance", {
            value: APPEARANCE_LABELS[preference],
            onPress: () => router.push("/more/appearance"),
          })}
          {row("whatsNew", { onPress: () => router.push("/more/whats-new") })}
          {/* Goes back to You's root and starts the tour there (RD-A4-29). */}
          {row("tour", { onPress: () => void tour.start("manual") })}
        </GroupedList>

        <GroupedList header="Help">
          {row("help", { onPress: () => router.push("/more/help") })}
          {row("feedback", { onPress: () => router.push("/feedback") })}
        </GroupedList>

        <GroupedList header="Your data">
          {row("export", { onPress: () => router.push("/more/export") })}
          {/* OVE-265: the one public policy, in every build (Apple 5.1.1(i)). */}
          {row("privacyPolicy", {
            accessory: "external",
            onPress: () => void Linking.openURL(PRIVACY_POLICY_URL),
          })}
        </GroupedList>

        {/* Pitch 21l A1: About in every build; Diagnostics staging only. */}
        <GroupedList
          header="About"
          footer={footerLine({
            env: ENV,
            version: APP_VERSION,
            buildNumber: BUILD_NUMBER,
          })}
        >
          {row("about", { onPress: () => router.push("/more/about") })}
          {diagnosticsAvailable()
            ? row("diagnostics", {
                onPress: () => router.push("/more/diagnostics"),
              })
            : null}
        </GroupedList>

        <GroupedList>
          {row("signOut", {
            accessory: "none",
            tone: "destructive",
            onPress: confirmSignOut,
          })}
        </GroupedList>

        {/* Apart and last (21j design M1; RD-1; A4 S1). */}
        <View style={{ marginTop: spacing.md }}>
          <GroupedList>
            {row("deleteAccount", {
              tone: "destructive",
              onPress: () => router.push("/more/delete-account"),
            })}
          </GroupedList>
        </View>
      </ScrollView>
    </>
  );
}
