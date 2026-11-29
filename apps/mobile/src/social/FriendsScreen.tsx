import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { Stack, router } from "expo-router";
import { SOCIAL_COPY } from "@overload/shared/social/copy";
import type { PersonDto } from "@overload/shared/contracts/social";
import { ApiError } from "../api/errors";
import {
  useFriends,
  useRelationship,
  type RelationshipOp,
} from "../api/social";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { headerActions } from "../ui/stackOptions";
import { personHref } from "../sharing/share-model";

const name = (p: PersonDto) => p.displayName ?? `@${p.username}`;

/**
 * N5 Friends (Pitch 27B design §4): requests both ways with their actions
 * inline, friends (each opens the profile), and blocked people with Unblock.
 */
export function FriendsScreen() {
  const { colors, spacing } = useTheme();
  const query = useFriends();
  const rel = useRelationship();
  const [failure, setFailure] = useState<string | null>(null);
  const d = query.data;

  function run(op: RelationshipOp, username: string) {
    setFailure(null);
    rel
      .mutateAsync({ op, username })
      .then(() => void haptic.light())
      .catch((e: unknown) => {
        void haptic.warning();
        setFailure(
          e instanceof ApiError ? e.message : "Couldn't do that. Try again.",
        );
      });
  }

  const inline = (
    label: string,
    op: RelationshipOp,
    username: string,
    variant: "text" | "destructive-text" = "text",
  ) => (
    <Button
      key={op}
      label={label}
      variant={variant}
      disabled={rel.isPending}
      // Review NB5: each inline action names its person for VoiceOver.
      accessibilityLabel={`${label} @${username}`}
      onPress={() => run(op, username)}
    />
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: SOCIAL_COPY.friends,
          ...headerActions({
            right: (
              <Button
                label="+"
                variant="text"
                accessibilityLabel={SOCIAL_COPY.findPeople}
                onPress={() => router.push("/more/people")}
              />
            ),
          }),
        }}
      />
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
        {failure ? <Banner message={failure} /> : null}
        {!d ? (
          query.isError ? (
            <LoadErrorState
              error={query.error}
              subject="Your friends"
              request="GET /friends"
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ) : (
            <SkeletonCard rows={4} />
          )
        ) : (
          <>
            {d.incoming.length + d.outgoing.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <Text size="xs" weight="medium" tone="muted">
                  {SOCIAL_COPY.requests.toUpperCase()}
                </Text>
                {d.incoming.map((p) => (
                  <View key={p.username} style={{ gap: spacing.xxs }}>
                    <Text weight="medium">{name(p)}</Text>
                    <Text size="sm" tone="muted">
                      @{p.username} · Wants to be friends
                    </Text>
                    <View style={{ flexDirection: "row", gap: spacing.md }}>
                      {inline(SOCIAL_COPY.accept, "accept", p.username)}
                      {inline(SOCIAL_COPY.decline, "decline", p.username)}
                    </View>
                  </View>
                ))}
                {d.outgoing.map((p) => (
                  <View key={p.username} style={{ gap: spacing.xxs }}>
                    <Text weight="medium">{name(p)}</Text>
                    <Text size="sm" tone="muted">
                      @{p.username} · Friend request sent
                    </Text>
                    <View style={{ flexDirection: "row" }}>
                      {inline(SOCIAL_COPY.cancelRequest, "end", p.username)}
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
            {d.friends.length > 0 ? (
              <GroupedList header={SOCIAL_COPY.friends}>
                {d.friends.map((p) => (
                  <ListRow
                    key={p.username}
                    title={name(p)}
                    subtitle={`@${p.username}`}
                    accessory="chevron"
                    onPress={() => router.push(personHref(p.username))}
                  />
                ))}
              </GroupedList>
            ) : (
              <Text size="sm" tone="muted">
                {SOCIAL_COPY.noFriends}
              </Text>
            )}
            {d.blocked.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <Text size="xs" weight="medium" tone="muted">
                  {SOCIAL_COPY.blocked.toUpperCase()}
                </Text>
                {d.blocked.map((p) => (
                  <View
                    key={p.username}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: spacing.md,
                    }}
                  >
                    <Text style={{ flex: 1 }}>@{p.username}</Text>
                    {inline(SOCIAL_COPY.unblock, "unblock", p.username)}
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </>
  );
}
