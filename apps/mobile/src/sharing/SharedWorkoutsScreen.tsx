import { useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  RefreshControl,
  ScrollView,
  Share,
} from "react-native";
import { Stack } from "expo-router";
import { formatShareCode } from "@overload/shared/sharing/code";
import {
  SHARE_COPY,
  SHARE_KIND_LABEL,
  shareExpiryLine,
  shareSheetMessage,
} from "@overload/shared/sharing/copy";
import type { ShareDto } from "@overload/shared/contracts/sharing";
import { useRevokeShare, useShares } from "../api/sharing";
import { Banner } from "../ui/Banner";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { changeFailureMessage } from "../workout/messages";

/**
 * M5 Shared workouts (Pitch 27 design §15): the live links, each with a
 * choice to send it again or stop sharing (confirmed). Nothing about who
 * opened or used a link exists to show.
 */
export function SharedWorkoutsScreen() {
  const { colors, spacing } = useTheme();
  const query = useShares();
  const revoke = useRevokeShare();
  const [failure, setFailure] = useState<string | null>(null);
  const shares = query.data?.shares ?? null;

  function choose(s: ShareDto) {
    Alert.alert(
      s.title,
      `${SHARE_KIND_LABEL[s.kind]} · ${shareExpiryLine(s.expiresAt)}`,
      [
        {
          text: SHARE_COPY.shareLink,
          onPress: () =>
            void Share.share({
              message: shareSheetMessage(s.url, formatShareCode(s.code)),
            }).catch(() => setFailure("Couldn't open the share sheet.")),
        },
        {
          text: SHARE_COPY.stop,
          style: "destructive",
          onPress: () => confirmStop(s),
        },
        { text: "Cancel", style: "cancel" },
      ],
    );
  }

  function confirmStop(s: ShareDto) {
    Alert.alert(SHARE_COPY.stopConfirmTitle, SHARE_COPY.stopConfirmBody, [
      { text: SHARE_COPY.keep, style: "cancel" },
      {
        text: SHARE_COPY.stop,
        style: "destructive",
        onPress: () => {
          setFailure(null);
          revoke
            .mutateAsync({ shareId: s.id })
            .then(() => {
              void haptic.light();
              AccessibilityInfo.announceForAccessibility(
                `Stopped sharing ${s.title}.`,
              );
            })
            .catch((error: unknown) => {
              void haptic.warning();
              setFailure(changeFailureMessage(error, "stop sharing"));
            });
        },
      },
    ]);
  }

  return (
    <>
      <Stack.Screen options={{ title: SHARE_COPY.listTitle }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.mutedForeground}
          />
        }
      >
        <Text size="sm" tone="muted">
          {SHARE_COPY.listHelp}
        </Text>
        {failure ? <Banner message={failure} /> : null}
        {shares === null ? (
          query.isError ? (
            <LoadErrorState
              error={query.error}
              subject="Your shared workouts"
              request="GET /shares"
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ) : (
            <SkeletonCard rows={3} />
          )
        ) : shares.length === 0 ? (
          <Text tone="muted">{SHARE_COPY.listEmpty}</Text>
        ) : (
          <GroupedList>
            {shares.map((s) => (
              <ListRow
                key={s.id}
                title={s.title}
                subtitle={`${SHARE_KIND_LABEL[s.kind]} · ${shareExpiryLine(s.expiresAt)}`}
                accessory="chevron"
                accessibilityHint="Send it again or stop sharing"
                onPress={() => choose(s)}
              />
            ))}
          </GroupedList>
        )}
      </ScrollView>
    </>
  );
}
