import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { useMySocial, useSocialCounts } from "../../../api/social";
import { privacyLine, SOCIAL_COPY } from "@overload/shared/social/copy";
import { router, Stack } from "expo-router";
import { useMe } from "../../../api/queries";
import { useSession } from "../../../auth/session";
import { APP_VERSION, BUILD_NUMBER, ENV } from "../../../config/env";
import { footerLine } from "../../../diagnostics/build-identity";
import { diagnosticsAvailable } from "../../../diagnostics/availability";
import { TourScrollProvider, useTourScroll } from "../../../tour/anchors";
import { useTour } from "../../../tour/TourProvider";
import { GroupedList, ListRow } from "../../../ui/GroupedList";
import { LoadErrorState } from "../../../ui/LoadErrorState";
import { SkeletonCard } from "../../../ui/Skeleton";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { Symbol } from "../../../ui/Symbol";
import { Text } from "../../../ui/Text";
import { useTheme } from "../../../ui/ThemeProvider";

/**
 * Y1 You (Pitch 27C design §3.3, RD-16; was M1 More, 21d design §6 and 21j
 * design §6 M1): the profile card (→ Profile & privacy), friends and
 * sharing, the training library, Settings (account, plan, appearance, your
 * data, deletion: RD-17), updates and help, and sign-out with a confirmation.
 * The route stays `more`, so links, the tour, and navigation state hold.
 */
export default function MoreScreen() {
  const { colors, radius, spacing } = useTheme();
  // Pitch 27B: pending invitations and incoming requests (counts only).
  const counts = useSocialCounts();
  const social = useMySocial();
  const { signOut } = useSession();
  const tour = useTour();
  const tourScroll = useTourScroll();
  const me = useMe(true);
  const profile = me.data?.profile;

  const confirmSignOut = () =>
    Alert.alert("Sign out of Overload on this iPhone?", undefined, [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void signOut() },
    ]);

  return (
    <>
      <Stack.Screen options={{ title: "You", headerShown: false }} />
      <ScrollView
        {...tourScroll.scrollProps}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.md,
          paddingBottom: spacing.xxl,
          gap: spacing.xl,
        }}
        refreshControl={
          <RefreshControl
            refreshing={me.isRefetching}
            onRefresh={() => void me.refetch()}
          />
        }
      >
        <TourScrollProvider scroller={tourScroll.scroller}>
          <ScreenHeader eyebrow="Profile, friends, and settings" title="You" />
          {profile && me.data ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={[
                social.data?.displayName ??
                  `${profile.firstName} ${profile.lastName}`,
                profile.username ? `@${profile.username}` : null,
                social.data
                  ? privacyLine(
                      social.data.discoverable,
                      social.data.incomingShares,
                    )
                  : null,
                SOCIAL_COPY.profileAndPrivacy,
              ]
                .filter(Boolean)
                .join(", ")}
              accessibilityHint="Opens your profile and privacy choices"
              onPress={() => router.push("/more/profile-social")}
              style={({ pressed }) => ({
                opacity: pressed ? 0.7 : 1,
                backgroundColor: colors.card,
                borderRadius: radius.xl,
                borderWidth: 1,
                borderColor: colors.border,
                padding: spacing.lg,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
              })}
            >
              <View style={{ flex: 1, gap: spacing.xs }}>
                <Text size="lg" weight="semibold">
                  {social.data?.displayName ??
                    `${profile.firstName} ${profile.lastName}`}
                </Text>
                <Text size="sm" tone="muted">
                  {profile.username
                    ? `@${profile.username}`
                    : SOCIAL_COPY.needUsername}
                </Text>
                {social.data ? (
                  <Text size="sm" tone="muted">
                    {privacyLine(
                      social.data.discoverable,
                      social.data.incomingShares,
                    )}
                  </Text>
                ) : null}
              </View>
              <Symbol
                name="chevron.right"
                size={14}
                color={colors.mutedForeground}
              />
            </Pressable>
          ) : me.isError ? (
            <LoadErrorState
              error={me.error}
              subject="Your account"
              request="GET /me"
              onRetry={() => void me.refetch()}
              retrying={me.isFetching}
            />
          ) : (
            <SkeletonCard rows={2} />
          )}

          {/* Pitch 27C RD-16: people first (27B RD-36: counts, no badge). */}
          <GroupedList header="Friends & sharing">
            <ListRow
              title={SOCIAL_COPY.friends}
              value={
                (counts.data?.incomingRequests ?? 0) > 0
                  ? `${counts.data?.incomingRequests} new`
                  : undefined
              }
              accessory="chevron"
              onPress={() => router.push("/more/friends")}
            />
            <ListRow
              title={SOCIAL_COPY.sharedWithMe}
              value={
                (counts.data?.pendingInvitations ?? 0) > 0
                  ? `${counts.data?.pendingInvitations} new`
                  : undefined
              }
              accessory="chevron"
              onPress={() => router.push("/more/shared-with-me")}
            />
            <ListRow
              title={SOCIAL_COPY.findPeople}
              accessory="chevron"
              onPress={() => router.push("/more/people")}
            />
          </GroupedList>

          <GroupedList header="Training">
            <ListRow
              title="Exercises"
              accessory="chevron"
              tourAnchor="more-exercises"
              onPress={() => router.push("/more/exercises")}
            />
            <ListRow
              title="Gyms"
              accessory="chevron"
              tourAnchor="more-gyms"
              onPress={() => router.push("/more/gyms")}
            />
          </GroupedList>

          {/* Pitch 27C RD-17: account, plan, appearance, data, deletion. */}
          <GroupedList>
            <ListRow
              title="Settings"
              subtitle="Account, plan, appearance, and your data"
              accessory="chevron"
              onPress={() => router.push("/more/settings")}
            />
          </GroupedList>

          <GroupedList header="Updates & help">
            <ListRow
              title="What's New"
              accessory="chevron"
              onPress={() => router.push("/more/whats-new")}
            />
            {/* Pitch 21k K0: opens the tour over this screen, so no chevron. */}
            <ListRow
              title="Take a tour"
              subtitle="A one-minute walkthrough of the app"
              tourAnchor="more-tour"
              onPress={() => void tour.start("manual")}
            />
            <ListRow
              title="Send feedback"
              accessory="chevron"
              onPress={() => router.push("/feedback")}
            />
            <ListRow
              title="Get help"
              accessory="chevron"
              onPress={() => router.push("/more/help")}
            />
          </GroupedList>

          <GroupedList>
            <ListRow
              title="Sign out"
              tone="destructive"
              onPress={confirmSignOut}
            />
          </GroupedList>

          <View style={{ gap: spacing.sm, alignItems: "center" }}>
            <Text size="xs" tone="muted" align="center">
              {footerLine({
                env: ENV,
                version: APP_VERSION,
                buildNumber: BUILD_NUMBER,
              })}
            </Text>
            {/* Pitch 21l A1: in every build. Diagnostics: staging only. */}
            <View style={{ alignSelf: "stretch" }}>
              <GroupedList>
                <ListRow
                  title="About this app"
                  accessory="chevron"
                  onPress={() => router.push("/more/about")}
                />
                {diagnosticsAvailable() ? (
                  <ListRow
                    title="Diagnostics"
                    accessory="chevron"
                    onPress={() => router.push("/more/diagnostics")}
                  />
                ) : null}
              </GroupedList>
            </View>
          </View>
        </TourScrollProvider>
      </ScrollView>
    </>
  );
}
