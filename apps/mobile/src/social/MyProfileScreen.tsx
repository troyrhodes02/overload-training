import { useState } from "react";
import { AccessibilityInfo, ScrollView, Switch, View } from "react-native";
import { Stack } from "expo-router";
import {
  INCOMING_SHARE_POLICIES,
  type IncomingSharePolicyValue,
} from "@overload/shared/enums";
import {
  INCOMING_SHARE_LABEL,
  SOCIAL_COPY,
} from "@overload/shared/social/copy";
import { BIO_MAX, DISPLAY_NAME_MAX } from "@overload/shared/social/limits";
import {
  changedSocialFields,
  socialProfileDraft,
} from "@overload/shared/social/profile-changes";
import type { MySocialDto } from "@overload/shared/contracts/social";
import { HELP_CONTEXTS } from "@overload/shared/help/contextual";
import { ApiError } from "../api/errors";
import { HelpButton } from "../help/HelpButton";
import { useMySocial, useUpdateMySocial } from "../api/social";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { Text } from "../ui/Text";
import { TextField } from "../ui/TextField";
import { useTheme } from "../ui/ThemeProvider";
import { headerActions } from "../ui/stackOptions";

/**
 * N2 My profile (Pitch 27B design §4): the public fields others see (display
 * name, bio) and the two privacy choices. The username shows read-only; it is
 * changed in Profile (21j). Never training data.
 */
export function MyProfileScreen() {
  const query = useMySocial();
  const { colors, spacing } = useTheme();
  if (!query.data) {
    return (
      <View
        style={{
          flex: 1,
          padding: spacing.lg,
          backgroundColor: colors.background,
        }}
      >
        <Stack.Screen options={{ title: SOCIAL_COPY.profileAndPrivacy }} />
        {query.isError ? (
          <LoadErrorState
            error={query.error}
            subject="Your profile"
            request="GET /me/social"
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        ) : (
          <SkeletonCard rows={4} />
        )}
      </View>
    );
  }
  return <MyProfileForm initial={query.data} />;
}

function MyProfileForm({ initial }: { initial: MySocialDto }) {
  const { colors, spacing } = useTheme();
  const update = useUpdateMySocial();
  const [displayName, setDisplayName] = useState(initial.displayName ?? "");
  const [bio, setBio] = useState(initial.bio ?? "");
  const [discoverable, setDiscoverable] = useState(initial.discoverable);
  const [incoming, setIncoming] = useState<IncomingSharePolicyValue>(
    initial.incomingShares,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // What this screen last loaded or saved. A save sends only the fields
  // changed since, so a bio edit here never writes back a privacy choice made
  // on the web after this screen opened (post-TestFlight cleanup).
  const [baseline, setBaseline] = useState(() => socialProfileDraft(initial));

  async function save() {
    setFailure(null);
    setSaved(false);
    const draft = {
      displayName,
      bio,
      discoverable,
      incomingShares: incoming,
    };
    try {
      const stored = await update.mutateAsync(
        changedSocialFields(baseline, draft),
      );
      // Show what is stored now, including a choice made on another device
      // since this screen opened, and measure the next save against it.
      const next = socialProfileDraft(stored);
      setDisplayName(next.displayName);
      setBio(next.bio);
      setDiscoverable(next.discoverable);
      setIncoming(next.incomingShares);
      setBaseline(next);
      setErrors({});
      setSaved(true);
      void haptic.success();
      AccessibilityInfo.announceForAccessibility(SOCIAL_COPY.saved);
    } catch (error) {
      void haptic.warning();
      if (error instanceof ApiError) {
        setErrors(error.details ?? {});
        setFailure(error.message);
      } else setFailure("Couldn't save. Try again.");
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: SOCIAL_COPY.profileAndPrivacy,
          ...headerActions({
            right: (
              <Button
                label="Save"
                variant="text"
                loading={update.isPending}
                onPress={() => void save()}
              />
            ),
          }),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <View style={{ gap: spacing.xs }}>
          <Text size="lg" weight="semibold">
            {initial.username ? `@${initial.username}` : SOCIAL_COPY.myProfile}
          </Text>
          <Text size="sm" tone="muted">
            {initial.username
              ? SOCIAL_COPY.usernameReadOnly
              : SOCIAL_COPY.needUsername}
          </Text>
        </View>
        {failure ? <Banner message={failure} /> : null}
        {saved ? <Banner tone="info" message={SOCIAL_COPY.saved} /> : null}
        <TextField
          label={SOCIAL_COPY.displayName}
          value={displayName}
          onChangeText={setDisplayName}
          maxLength={DISPLAY_NAME_MAX}
          error={errors.displayName}
        />
        <TextField
          label={SOCIAL_COPY.bio}
          value={bio}
          onChangeText={setBio}
          maxLength={BIO_MAX}
          multiline
          hint={`${[...bio].length}/${BIO_MAX}`}
          error={errors.bio}
        />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
            minHeight: 44,
          }}
        >
          <View style={{ flex: 1, gap: spacing.xxs }}>
            <Text weight="medium">{SOCIAL_COPY.discoverable}</Text>
            <Text size="sm" tone="muted">
              {SOCIAL_COPY.discoverableHelp}
            </Text>
          </View>
          <Switch
            value={discoverable}
            onValueChange={setDiscoverable}
            accessibilityLabel={SOCIAL_COPY.discoverable}
            accessibilityHint={SOCIAL_COPY.discoverableHelp}
          />
        </View>
        <GroupedList
          header={SOCIAL_COPY.incomingShares}
          footer={SOCIAL_COPY.incomingHelp}
        >
          {INCOMING_SHARE_POLICIES.map((v) => (
            <ListRow
              key={v}
              title={INCOMING_SHARE_LABEL[v]}
              accessory={incoming === v ? "check" : "none"}
              selected={incoming === v}
              onPress={() => setIncoming(v)}
            />
          ))}
        </GroupedList>
        {/* Overload 2.0 A5 CX3 (`settings.privacy`): the footer's "?". */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "flex-end",
          }}
        >
          <Text
            variant="caption"
            tone="muted"
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            {HELP_CONTEXTS["settings.privacy"].label}
          </Text>
          <HelpButton context="settings.privacy" place="page" />
        </View>
      </ScrollView>
    </>
  );
}
