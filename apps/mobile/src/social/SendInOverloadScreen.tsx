import { useState } from "react";
import { AccessibilityInfo, ScrollView, View } from "react-native";
import { Stack } from "expo-router";
import type { PersonDto } from "@overload/shared/contracts/social";
import type { WorkoutShareKindValue } from "@overload/shared/enums";
import { SOCIAL_COPY, personLabel } from "@overload/shared/social/copy";
import { normalizeUsernameQuery } from "@overload/shared/social/validate";
import { PEOPLE_QUERY_MIN } from "@overload/shared/social/limits";
import { ApiError } from "../api/errors";
import { useFriends, usePeopleSearch, useSendInvitation } from "../api/social";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { StateView } from "../ui/StateView";
import { Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { TextField } from "../ui/TextField";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import { headerActions } from "../ui/stackOptions";
import { changeFailureMessage } from "../workout/messages";

/**
 * N6 Send in Overload (Pitch 27B design §4): friends first, then a username
 * search; picking someone shows who exactly before the final tap (design
 * principle "Confirm the person"). The server builds the snapshot from the
 * sender's own workout; nothing about the recipient but the username leaves.
 */
export function SendInOverloadScreen({
  kind,
  id,
  title,
}: {
  kind: WorkoutShareKindValue;
  id: string;
  title: string;
}) {
  const { colors, spacing } = useTheme();
  const close = useModalClose();
  const [q, setQ] = useState("");
  const query = normalizeUsernameQuery(q);
  const friends = useFriends();
  const search = usePeopleSearch(query);
  const send = useSendInvitation();
  const [picked, setPicked] = useState<PersonDto | null>(null);
  const [sentLine, setSentLine] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  async function submit() {
    if (!picked) return;
    setFailure(null);
    try {
      const r = await send.mutateAsync({
        username: picked.username,
        kind,
        sourceId: id,
      });
      void haptic.success();
      const line = r.refreshed
        ? SOCIAL_COPY.refreshed(picked.username)
        : SOCIAL_COPY.sent(picked.username);
      setSentLine(line);
      AccessibilityInfo.announceForAccessibility(line);
    } catch (error) {
      void haptic.warning();
      setFailure(
        error instanceof ApiError && error.code !== "internal_error"
          ? error.message
          : changeFailureMessage(error, "send it"),
      );
    }
  }

  const header = (
    <Stack.Screen
      options={{
        title: SOCIAL_COPY.sendTo(title),
        ...headerActions({
          left: (
            <Button
              label={sentLine ? "Done" : "Cancel"}
              variant="text"
              onPress={close}
            />
          ),
        }),
      }}
    />
  );

  if (sentLine) {
    return (
      <>
        {header}
        <View
          style={{
            flex: 1,
            padding: spacing.lg,
            backgroundColor: colors.background,
          }}
        >
          <StateView
            icon="paperplane"
            title={sentLine}
            message={SOCIAL_COPY.sentHelp}
            action={{ label: "Done", onPress: close }}
          />
        </View>
      </>
    );
  }

  if (picked) {
    const who = picked.displayName ?? `@${picked.username}`;
    return (
      <>
        {header}
        <ScrollView
          style={{ backgroundColor: colors.background }}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        >
          <Surface>
            <View style={{ padding: spacing.md, gap: spacing.xs }}>
              <Text size="sm" tone="muted">
                {SOCIAL_COPY.pickRecipient}
              </Text>
              <Text size="lg" weight="semibold">
                {personLabel(picked)}
              </Text>
            </View>
          </Surface>
          <Text size="sm">{SOCIAL_COPY.confirmBody(who, title)}</Text>
          {failure ? <Banner message={failure} /> : null}
          <View style={{ gap: spacing.sm }}>
            <Button
              label={SOCIAL_COPY.send}
              size="lg"
              loading={send.isPending}
              accessibilityHint={`Sends ${title} to @${picked.username}`}
              onPress={() => void submit()}
            />
            <Button
              label="Choose someone else"
              variant="text"
              onPress={() => setPicked(null)}
            />
          </View>
        </ScrollView>
      </>
    );
  }

  const results =
    query.length >= PEOPLE_QUERY_MIN ? (search.data?.results ?? []) : [];
  const friendRows = friends.data?.friends ?? [];
  return (
    <>
      {header}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <TextField
          label={SOCIAL_COPY.findPeople}
          value={q}
          onChangeText={setQ}
          placeholder={SOCIAL_COPY.searchPlaceholder}
          autoCapitalize="none"
          autoCorrect={false}
          hint={
            query.length < PEOPLE_QUERY_MIN ? SOCIAL_COPY.searchHint : undefined
          }
          error={search.error instanceof ApiError ? search.error.message : null}
        />
        {query.length >= PEOPLE_QUERY_MIN ? (
          results.length > 0 ? (
            <GroupedList header="Results">
              {results.map((p) => (
                <ListRow
                  key={p.username}
                  title={p.displayName ?? `@${p.username}`}
                  subtitle={`@${p.username}`}
                  accessory="chevron"
                  onPress={() => setPicked(p)}
                />
              ))}
            </GroupedList>
          ) : search.isFetching ? null : (
            <Text size="sm" tone="muted">
              {SOCIAL_COPY.noResults}
            </Text>
          )
        ) : null}
        {friendRows.length > 0 ? (
          <GroupedList header={SOCIAL_COPY.friends}>
            {friendRows.map((p) => (
              <ListRow
                key={p.username}
                title={p.displayName ?? `@${p.username}`}
                subtitle={`@${p.username}`}
                accessory="chevron"
                onPress={() => setPicked(p)}
              />
            ))}
          </GroupedList>
        ) : null}
      </ScrollView>
    </>
  );
}
