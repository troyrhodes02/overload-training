import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { Stack } from "expo-router";
import { SOCIAL_COPY } from "@overload/shared/social/copy";
import type { ProfileDto } from "@overload/shared/contracts/social";
import { ApiError } from "../api/errors";
import {
  useProfile,
  useRelationship,
  type RelationshipOp,
} from "../api/social";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { changeFailureMessage } from "../workout/messages";

/**
 * N4 Person (Pitch 27B design §4): the public fields and the actions its
 * relationship allows. Anyone the account may not see is the neutral "We
 * couldn't find that person." (RD-29). Sending starts from a workout or block
 * (RD-44). Remove friend and Block ask first.
 */
export function PersonScreen({ username }: { username: string }) {
  const { colors, spacing } = useTheme();
  const query = useProfile(username);
  const notFound =
    query.error instanceof ApiError && query.error.code === "not_found";
  return (
    <>
      <Stack.Screen
        options={{ title: query.data ? `@${query.data.username}` : "Profile" }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        {query.data ? (
          <Profile p={query.data} />
        ) : notFound || username === "" ? (
          <StateView
            icon="person.crop.circle.badge.questionmark"
            title={SOCIAL_COPY.notFound}
          />
        ) : query.isError ? (
          <LoadErrorState
            error={query.error}
            subject="This profile"
            request="GET /people/{username}"
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        ) : (
          <SkeletonCard rows={3} />
        )}
      </ScrollView>
    </>
  );
}

function Profile({ p }: { p: ProfileDto }) {
  const { spacing } = useTheme();
  const rel = useRelationship();
  const [failure, setFailure] = useState<string | null>(null);

  function run(op: RelationshipOp) {
    setFailure(null);
    rel
      .mutateAsync({ op, username: p.username })
      .then(() => void haptic.light())
      .catch((error: unknown) => {
        void haptic.warning();
        setFailure(
          error instanceof ApiError && error.code !== "internal_error"
            ? error.message
            : changeFailureMessage(error, "do that"),
        );
      });
  }

  function confirm(
    title: string,
    body: string,
    action: string,
    op: RelationshipOp,
  ) {
    Alert.alert(title, body, [
      { text: "Cancel", style: "cancel" },
      { text: action, style: "destructive", onPress: () => run(op) },
    ]);
  }

  const busy = rel.isPending;
  return (
    <>
      <View style={{ gap: spacing.xs }}>
        <Text size="xl" weight="semibold" accessibilityRole="header">
          {p.displayName ?? `@${p.username}`}
        </Text>
        <Text tone="muted">@{p.username}</Text>
        {p.bio ? <Text style={{ paddingTop: spacing.sm }}>{p.bio}</Text> : null}
      </View>
      {failure ? <Banner message={failure} /> : null}
      {p.relationship === "self" ? (
        <Text size="sm" tone="muted">
          {SOCIAL_COPY.yourProfile}
        </Text>
      ) : p.relationship === "blocked" ? (
        <View style={{ gap: spacing.sm }}>
          <Text size="sm" tone="muted">
            {SOCIAL_COPY.blockedNotice(p.username)}
          </Text>
          <Button
            label={SOCIAL_COPY.unblock}
            variant="secondary"
            loading={busy}
            onPress={() => run("unblock")}
          />
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {p.relationship === "none" ? (
            <Button
              label={SOCIAL_COPY.addFriend}
              loading={busy}
              onPress={() => run("request")}
            />
          ) : null}
          {p.relationship === "outgoing" ? (
            <Button
              label={SOCIAL_COPY.cancelRequest}
              variant="secondary"
              loading={busy}
              onPress={() => run("end")}
            />
          ) : null}
          {p.relationship === "incoming" ? (
            <>
              <Button
                label={SOCIAL_COPY.acceptRequest}
                loading={busy}
                onPress={() => run("accept")}
              />
              <Button
                label={SOCIAL_COPY.decline}
                variant="secondary"
                disabled={busy}
                onPress={() => run("decline")}
              />
            </>
          ) : null}
          {p.relationship === "friends" ? (
            <Button
              label={SOCIAL_COPY.removeFriend}
              variant="secondary"
              loading={busy}
              onPress={() =>
                confirm(
                  SOCIAL_COPY.removeFriendTitle(p.username),
                  SOCIAL_COPY.removeFriendBody,
                  SOCIAL_COPY.removeFriend,
                  "end",
                )
              }
            />
          ) : null}
          <Button
            label={SOCIAL_COPY.block(p.username)}
            variant="destructive-text"
            disabled={busy}
            style={{ alignSelf: "flex-start", marginTop: spacing.md }}
            onPress={() =>
              confirm(
                SOCIAL_COPY.blockTitle(p.username),
                SOCIAL_COPY.blockBody,
                "Block",
                "block",
              )
            }
          />
        </View>
      )}
    </>
  );
}
