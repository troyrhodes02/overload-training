import { useState } from "react";
import { ScrollView } from "react-native";
import { Stack, router } from "expo-router";
import { SOCIAL_COPY, relationshipHint } from "@overload/shared/social/copy";
import { PEOPLE_QUERY_MIN } from "@overload/shared/social/limits";
import { normalizeUsernameQuery } from "@overload/shared/social/validate";
import { ApiError } from "../api/errors";
import { useMySocial, usePeopleSearch } from "../api/social";
import { Banner } from "../ui/Banner";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { Text } from "../ui/Text";
import { TextField } from "../ui/TextField";
import { useTheme } from "../ui/ThemeProvider";
import { personHref } from "../sharing/share-model";

/** N3 Find people (Pitch 27B design §4): a username prefix, 3+ characters. */
export function FindPeopleScreen() {
  const { colors, spacing } = useTheme();
  const [q, setQ] = useState("");
  const query = normalizeUsernameQuery(q);
  const search = usePeopleSearch(query);
  const results = search.data?.results ?? [];
  const ready = query.length >= PEOPLE_QUERY_MIN;
  // Pitch 27C RD-15: private by default, so say how to be found.
  const me = useMySocial();
  const hidden = me.data ? !me.data.discoverable : false;
  return (
    <>
      <Stack.Screen options={{ title: SOCIAL_COPY.findPeople }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        {hidden ? (
          <Banner
            tone="info"
            message={SOCIAL_COPY.hiddenNotice}
            action={{
              label: SOCIAL_COPY.turnOnDiscovery,
              onPress: () => router.push("/more/profile-social"),
            }}
          />
        ) : null}
        <TextField
          label={SOCIAL_COPY.findPeople}
          value={q}
          onChangeText={setQ}
          placeholder={SOCIAL_COPY.searchPlaceholder}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          hint={ready ? undefined : SOCIAL_COPY.searchHint}
          error={search.error instanceof ApiError ? search.error.message : null}
        />
        {ready && results.length > 0 ? (
          <GroupedList>
            {results.map((p) => (
              <ListRow
                key={p.username}
                title={p.displayName ?? `@${p.username}`}
                subtitle={[`@${p.username}`, relationshipHint(p.relationship)]
                  .filter(Boolean)
                  .join(" · ")}
                accessory="chevron"
                onPress={() => router.push(personHref(p.username))}
              />
            ))}
          </GroupedList>
        ) : ready && !search.isFetching && search.data ? (
          <Text size="sm" tone="muted" accessibilityLiveRegion="polite">
            {SOCIAL_COPY.noResults}
          </Text>
        ) : null}
      </ScrollView>
    </>
  );
}
