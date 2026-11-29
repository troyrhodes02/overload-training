import { Linking, ScrollView, View } from "react-native";
import { router, Stack } from "expo-router";
import { billingCopy } from "@overload/shared/billing/copy";
import { PRIVACY_POLICY_URL } from "@overload/shared/legal/privacy";
import { useMe } from "../../../api/queries";
import { GroupedList, ListRow } from "../../../ui/GroupedList";
import { useTheme, useThemeContext } from "../../../ui/ThemeProvider";

const APPEARANCE_LABEL = {
  system: "System",
  light: "Light",
  dark: "Dark",
} as const;

/**
 * S1 Settings (Pitch 27C design §3.4, RD-17): what used to fill the More
 * list — account details, plan and access (read-only, no purchase path),
 * appearance, your data, and account deletion, apart and last (21j RD-1).
 */
export default function SettingsScreen() {
  const { colors, spacing } = useTheme();
  const { preference } = useThemeContext();
  const me = useMe(true);
  const plan = me.data
    ? billingCopy(me.data.entitlement.displayState, {
        trialDaysLeft: me.data.entitlement.trialDaysLeft,
        endsOn: null,
      }).shortLabel
    : "—";
  return (
    <>
      <Stack.Screen options={{ title: "Settings" }} />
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
          <ListRow
            title="Account details"
            subtitle={me.data?.email}
            accessory="chevron"
            onPress={() => router.push("/more/profile")}
          />
          <ListRow
            title="Plan"
            value={plan}
            accessory="chevron"
            onPress={() => router.push("/more/plan")}
          />
          <ListRow
            title="Appearance"
            value={APPEARANCE_LABEL[preference]}
            accessory="chevron"
            onPress={() => router.push("/more/appearance")}
          />
        </GroupedList>

        <GroupedList header="Your data">
          <ListRow
            title="Export your data"
            accessory="chevron"
            onPress={() => router.push("/more/export")}
          />
          {/* OVE-265: the one public policy, in every build (Apple 5.1.1(i)). */}
          <ListRow
            title="Privacy Policy"
            accessory="external"
            onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
          />
        </GroupedList>

        {/* Apart and last (21j design M1; RD-1). */}
        <View style={{ marginTop: spacing.md }}>
          <GroupedList>
            <ListRow
              title="Delete account"
              tone="destructive"
              accessory="chevron"
              onPress={() => router.push("/more/delete-account")}
            />
          </GroupedList>
        </View>
      </ScrollView>
    </>
  );
}
