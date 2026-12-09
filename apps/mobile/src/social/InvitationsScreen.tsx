import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { PullRefresh } from "../ui/PullRefresh";
import { Stack, router } from "expo-router";
import type { InvitationSummaryDto } from "@overload/shared/contracts/social";
import {
  INVITATION_KIND_LABEL,
  INVITATION_STATUS_LABEL,
  SOCIAL_COPY,
  personLabel,
} from "@overload/shared/social/copy";
import { ApiError } from "../api/errors";
import { useInvitations, useWithdrawInvitation } from "../api/social";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SegmentedControl } from "../ui/SegmentedControl";
import { SkeletonCard } from "../ui/Skeleton";
import { Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { invitationHref } from "../sharing/share-model";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import { icons } from "@overload/shared/design/icons";

const line = (i: InvitationSummaryDto, dir: "in" | "out") =>
  `${INVITATION_KIND_LABEL[i.kind]} · ${i.summary} · ${
    dir === "in"
      ? SOCIAL_COPY.fromLine(personLabel(i.person))
      : SOCIAL_COPY.toLine(personLabel(i.person))
  }`;

/**
 * N7 Shared with me / Shared by me (Pitch 27B design §4): pending first, a
 * status word on every sent item, and Withdraw on a pending send (asked
 * first). Links stay under Shared links (27A M5). Overload 2.0 A4 (design
 * §11; RD-A4-24): restyled only, in Layered (Pending and Earlier sections,
 * icon tiles, the sent list as one card); what each row says is unchanged.
 */
export function InvitationsScreen({
  initial = "with",
}: {
  initial?: "with" | "by";
}) {
  const { colors, spacing } = useTheme();
  const [tab, setTab] = useState<"with" | "by">(initial);
  const query = useInvitations();
  const withdraw = useWithdrawInvitation();
  const [failure, setFailure] = useState<string | null>(null);
  const d = query.data;

  function confirmWithdraw(i: InvitationSummaryDto) {
    Alert.alert(SOCIAL_COPY.withdrawTitle, SOCIAL_COPY.withdrawBody, [
      { text: "Keep", style: "cancel" },
      {
        text: SOCIAL_COPY.withdraw,
        style: "destructive",
        onPress: () => {
          setFailure(null);
          withdraw
            .mutateAsync({ id: i.id })
            .then(() => void haptic.light())
            .catch((e: unknown) => {
              void haptic.warning();
              setFailure(
                e instanceof ApiError
                  ? e.message
                  : "Couldn't withdraw it. Try again.",
              );
            });
        },
      },
    ]);
  }

  const pending = d?.incoming.filter((i) => i.status === "pending") ?? [];
  const earlier = d?.incoming.filter((i) => i.status !== "pending") ?? [];
  return (
    <>
      <Stack.Screen
        options={{
          title:
            tab === "with" ? SOCIAL_COPY.sharedWithMe : SOCIAL_COPY.sharedByMe,
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}
      >
        <SegmentedControl
          label="Show"
          options={[
            { value: "with", label: SOCIAL_COPY.sharedWithMe },
            { value: "by", label: SOCIAL_COPY.sharedByMe },
          ]}
          value={tab}
          onChange={setTab}
        />
        {failure ? <Banner message={failure} /> : null}
        {!d ? (
          query.isError ? (
            <LoadErrorState
              error={query.error}
              subject="Shared workouts"
              request="GET /invitations"
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ) : (
            <SkeletonCard rows={3} />
          )
        ) : tab === "with" ? (
          d.incoming.length === 0 ? (
            <Text variant="callout" tone="muted">
              {SOCIAL_COPY.nothingShared}
            </Text>
          ) : (
            <>
              {pending.length > 0 ? (
                <GroupedList header="Pending">
                  {pending.map((i) => (
                    <ListRow
                      key={i.id}
                      iconTile={icons.sharedInbox.sf}
                      title={i.title}
                      subtitle={line(i, "in")}
                      accessory="chevron"
                      onPress={() => router.push(invitationHref(i.id))}
                    />
                  ))}
                </GroupedList>
              ) : null}
              {earlier.length > 0 ? (
                <GroupedList header="Earlier">
                  {earlier.map((i) => (
                    <ListRow
                      key={i.id}
                      iconTile={icons.sharedInbox.sf}
                      title={i.title}
                      subtitle={line(i, "in")}
                      value={INVITATION_STATUS_LABEL[i.status]}
                    />
                  ))}
                </GroupedList>
              ) : null}
            </>
          )
        ) : d.outgoing.length === 0 ? (
          <Text variant="callout" tone="muted">
            {SOCIAL_COPY.nothingSent}
          </Text>
        ) : (
          <Surface padded={false}>
            {d.outgoing.map((i, n) => (
              <View
                key={i.id}
                style={{
                  gap: spacing.xxs,
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.md,
                  borderTopWidth: n === 0 ? 0 : 1,
                  borderTopColor: colors.edge,
                }}
              >
                <Text variant="bodyStrong">{i.title}</Text>
                <Text variant="caption" tone="muted">
                  {line(i, "out")} · {INVITATION_STATUS_LABEL[i.status]}
                </Text>
                {i.status === "pending" ? (
                  <View style={{ flexDirection: "row" }}>
                    <Button
                      label={SOCIAL_COPY.withdraw}
                      variant="destructive-text"
                      disabled={withdraw.isPending}
                      accessibilityHint={`Withdraws ${i.title}`}
                      onPress={() => confirmWithdraw(i)}
                    />
                  </View>
                ) : null}
              </View>
            ))}
          </Surface>
        )}
        {/* Pitch 27C RD-18: the link tools moved here from the You hub. */}
        <GroupedList header={SHARE_COPY.moreWays}>
          <ListRow
            iconTile={icons.openShared.sf}
            title={SHARE_COPY.openLinkOrCode}
            subtitle={SHARE_COPY.openLinkOrCodeHelp}
            accessory="chevron"
            onPress={() => router.push("/more/open-share")}
          />
          <ListRow
            iconTile={icons.shareLink.sf}
            title={SHARE_COPY.linksShared}
            accessory="chevron"
            onPress={() => router.push("/more/shares")}
          />
        </GroupedList>
      </ScrollView>
    </>
  );
}
