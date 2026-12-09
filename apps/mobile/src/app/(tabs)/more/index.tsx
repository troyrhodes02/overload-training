import { Pressable, ScrollView, View } from "react-native";
import { PullRefresh } from "../../../ui/PullRefresh";
import { useMySocial, useSocialCounts } from "../../../api/social";
import { privacyLine, SOCIAL_COPY } from "@overload/shared/social/copy";
import { YOU_COPY } from "@overload/shared/social/you";
import { router, Stack } from "expo-router";
import { useMe } from "../../../api/queries";
import {
  TourAnchor,
  TourScrollProvider,
  useTourScroll,
} from "../../../tour/anchors";
import { PlaceholderAvatar } from "../../../ui/Avatar";
import { Button } from "../../../ui/Button";
import { GroupedList, ListRow } from "../../../ui/GroupedList";
import { LoadErrorState } from "../../../ui/LoadErrorState";
import { SkeletonCard } from "../../../ui/Skeleton";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { Surface } from "../../../ui/Surface";
import { Symbol } from "../../../ui/Symbol";
import { Text } from "../../../ui/Text";
import { useTheme } from "../../../ui/ThemeProvider";

/**
 * Y1 You (Pitch 27C design §3.3, RD-16; was M1 More, 21d design §6 and 21j
 * design §6 M1): the profile card (→ Profile & privacy), Friends & sharing,
 * and the owner note, with Help and Settings as header buttons. Overload 2.0
 * A4 (RD-A4-16) moved What's New, Take a tour, Send feedback, Get help, Sign
 * out, About and Diagnostics into Settings; Phase B redesigns this page.
 * The route stays `more`, so links, the tour, and navigation state hold.
 */
export default function MoreScreen() {
  const { colors, spacing } = useTheme();
  // Pitch 27B: pending invitations and incoming requests (counts only).
  const counts = useSocialCounts();
  const social = useMySocial();
  const tourScroll = useTourScroll();
  const me = useMe(true);
  const profile = me.data?.profile;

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
          // Everything this tab shows (OVE-339 review): the profile, its
          // social fields, and the friends counts.
          <PullRefresh
            onRefresh={() =>
              Promise.all([me.refetch(), social.refetch(), counts.refetch()])
            }
          />
        }
      >
        <TourScrollProvider scroller={tourScroll.scroller}>
          {/* Overload 2.0 A2 (design.md §5): the title with Help and
              Settings as round buttons on the right. */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: spacing.md,
            }}
          >
            <View style={{ flex: 1 }}>
              <ScreenHeader title={YOU_COPY.title} tourAnchor="more-header" />
            </View>
            {/* A5: the tours' Help & guides step points here. */}
            <TourAnchor name="more-help">
              <HeaderButton
                symbol="questionmark.circle"
                label="Help"
                onPress={() => router.push("/more/help")}
              />
            </TourAnchor>
            {/* A4 RD-A4-29: the tour's Settings step points here. */}
            <TourAnchor name="more-settings">
              <HeaderButton
                symbol="gearshape"
                label="Settings"
                onPress={() => router.push("/more/settings")}
              />
            </TourAnchor>
          </View>
          {profile && me.data ? (
            <Surface style={{ alignItems: "center", gap: spacing.md }}>
              <PlaceholderAvatar size={88} />
              <View style={{ alignItems: "center", gap: spacing.xs }}>
                <Text
                  variant="title2"
                  align="center"
                  accessibilityRole="header"
                >
                  {social.data?.displayName ??
                    (profile.username
                      ? `@${profile.username}`
                      : YOU_COPY.noName)}
                </Text>
                {/* The handle under a display name; with none, the name
                    above is the handle. */}
                {profile.username &&
                (social.data?.displayName ||
                  social.data?.discoverable === false) ? (
                  <View
                    accessible
                    accessibilityLabel={[
                      social.data?.displayName ? `@${profile.username}` : null,
                      social.data && !social.data.discoverable
                        ? YOU_COPY.hiddenLabel
                        : null,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    {social.data?.displayName ? (
                      <Text tone="muted">@{profile.username}</Text>
                    ) : null}
                    {social.data && !social.data.discoverable ? (
                      <Symbol
                        name="lock.fill"
                        size={12}
                        color={colors.textSecondary}
                      />
                    ) : null}
                  </View>
                ) : null}
                {profile.username ? null : (
                  <Text size="sm" tone="muted" align="center">
                    {SOCIAL_COPY.needUsername}
                  </Text>
                )}
              </View>
              {social.data?.bio ? (
                <Text align="center">{social.data.bio}</Text>
              ) : null}
              {social.data ? (
                <Text size="sm" tone="muted" align="center">
                  {privacyLine(
                    social.data.discoverable,
                    social.data.incomingShares,
                  )}
                </Text>
              ) : null}
              <View
                style={{
                  flexDirection: "row",
                  gap: spacing.sm,
                  alignSelf: "stretch",
                }}
              >
                <View style={{ flex: 1 }}>
                  <Button
                    label={SOCIAL_COPY.editProfile}
                    variant="secondary"
                    onPress={() => router.push("/more/profile-social")}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    label={YOU_COPY.findFriends}
                    onPress={() => router.push("/more/people")}
                  />
                </View>
              </View>
            </Surface>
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
              title={YOU_COPY.friendsRow}
              value={
                (counts.data?.incomingRequests ?? 0) > 0
                  ? `${counts.data?.incomingRequests} new`
                  : undefined
              }
              accessory="chevron"
              tourAnchor="more-friends"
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
              tourAnchor="more-shared"
              onPress={() => router.push("/more/shared-with-me")}
            />
          </GroupedList>

          <Text size="sm" tone="muted" align="center">
            {YOU_COPY.ownerNote}
          </Text>
        </TourScrollProvider>
      </ScrollView>
    </>
  );
}

/** A round header button (Help, Settings): 44 pt, labelled (design.md §5). */
function HeaderButton({
  symbol,
  label,
  onPress,
}: {
  symbol: "questionmark.circle" | "gearshape";
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? colors.surfaceInset : colors.surface,
        borderWidth: 1,
        borderColor: colors.edgeStrong,
      })}
    >
      <Symbol name={symbol} size={20} color={colors.textSecondary} />
    </Pressable>
  );
}
