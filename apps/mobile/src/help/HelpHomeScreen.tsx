import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  AccessibilityInfo,
  ScrollView,
  Text as RNText,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { HELP_COPY } from "@overload/shared/help/copy";
import type { HelpSearchResult } from "@overload/shared/help/search";
import { helpTopic } from "@overload/shared/help/topics";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { SectionLabel } from "../ui/SectionLabel";
import type { TextInputHandle } from "../ui/TextField";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { BestMatchCard } from "./BestMatchCard";
import { HelpSearchField } from "./HelpSearchField";
import {
  HELP_ANNOUNCE_MS,
  HELP_FOCUS_MS,
  helpArticleHref,
  helpQueryParam,
  helpSectionParam,
  helpSymbol,
  helpTopicHref,
  searchIosHelp,
} from "./help-model";
import { NotWhatYouNeed, StillStuck } from "./StillStuck";
import { SuggestionChips } from "./SuggestionChips";
import { TopicGrid } from "./TopicGrid";

const EMPTY: HelpSearchResult = { hits: [], best: null };

/**
 * HC1/HC2 Help & guides on iPhone (Overload 2.0 A5, spec §11.1; design §6,
 * §7, §25; `p3h-help-*`, `p3h-helpSearch-*`): pushed on You by the "?" and
 * Settings → Help & guides, at the route every build already knows
 * (`more/help`). Search, the four suggested questions, the eight topics with
 * their iPhone counts, and Still stuck?. Typing replaces the sections with
 * results at once; clearing brings them back. Search runs on the phone over
 * the bundled catalogue: nothing is sent, stored or logged (RD-A5-4), and the
 * count is announced once typing pauses. `?q=` opens with a search, and
 * `?section=contact` (Delete account's Contact support, the web's
 * `/help#contact`) opens at Still stuck? with VoiceOver focus on it. Guided
 * tours and `?section=tours` join with the tours in A5 PR 5 (RD-A5-75).
 * Free: Help is never gated.
 */
export function HelpHomeScreen() {
  const { colors, spacing } = useTheme();
  const params = useLocalSearchParams<{ q?: string; section?: string }>();
  const [query, setQuery] = useState(() => helpQueryParam(params.q));
  const input = useRef<TextInputHandle>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const contactHeader = useRef<ComponentRef<typeof RNText>>(null);
  // `?section=contact` jumps once, the first time Still stuck? is laid out.
  const toContact = useRef(helpSectionParam(params.section) === "contact");
  const [focusContact, setFocusContact] = useState(false);

  const searching = query.trim().length > 0;
  const result = useMemo(
    () => (searching ? searchIosHelp(query) : EMPTY),
    [query, searching],
  );
  const hits = result.hits.length;

  // Announce the count politely once typing pauses (design §7, §21).
  useEffect(() => {
    if (!searching) return;
    const t = setTimeout(() => {
      AccessibilityInfo.announceForAccessibility(HELP_COPY.guidesFound(hits));
    }, HELP_ANNOUNCE_MS);
    return () => clearTimeout(t);
  }, [query, searching, hits]);

  // Then VoiceOver moves to Still stuck?'s header, once the jump has settled.
  useEffect(() => {
    if (!focusContact) return;
    const t = setTimeout(() => {
      if (contactHeader.current) {
        AccessibilityInfo.sendAccessibilityEvent(
          contactHeader.current,
          "focus",
        );
      }
    }, HELP_FOCUS_MS);
    return () => clearTimeout(t);
  }, [focusContact]);

  const onContactLayout = (e: LayoutChangeEvent) => {
    if (!toContact.current) return;
    toContact.current = false;
    scroll.current?.scrollTo({ y: e.nativeEvent.layout.y, animated: false });
    setFocusContact(true);
  };

  const openArticle = (id: string) => router.push(helpArticleHref(id));
  const pick = (phrase: string) => setQuery(phrase);

  return (
    <>
      <Stack.Screen options={{ title: HELP_COPY.title }} />
      <ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.lg,
        }}
      >
        <HelpSearchField
          value={query}
          onChangeText={setQuery}
          onClear={() => {
            setQuery("");
            input.current?.focus();
          }}
          inputRef={input}
        />

        {searching ? (
          <Results
            result={result}
            query={query}
            onOpen={openArticle}
            onPick={pick}
          />
        ) : (
          <>
            <SuggestionChips onPick={pick} />
            <View style={{ gap: spacing.sm }}>
              <SectionLabel>{HELP_COPY.topics}</SectionLabel>
              <TopicGrid onOpen={(id) => router.push(helpTopicHref(id))} />
            </View>
            <StillStuck headerRef={contactHeader} onLayout={onContactLayout} />
          </>
        )}
      </ScrollView>
    </>
  );
}

/**
 * HC2 (design §7): Best match when one clearly leads (spec §8.4), More
 * results as rows with their topic, and Not what you need?, which always
 * ends the list. With nothing found: the words, the suggested questions, and
 * Not what you need?.
 */
function Results({
  result,
  query,
  onOpen,
  onPick,
}: {
  result: HelpSearchResult;
  query: string;
  onOpen: (id: string) => void;
  onPick: (phrase: string) => void;
}) {
  const { spacing } = useTheme();
  if (result.hits.length === 0) {
    return (
      <View testID="help-no-results" style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.xs + 2, paddingHorizontal: spacing.xs }}>
          <Text variant="headline">{HELP_COPY.noMatch(query.trim())}</Text>
          <Text variant="callout" tone="muted">
            {HELP_COPY.tryFewer}
          </Text>
        </View>
        <SuggestionChips onPick={onPick} />
        <NotWhatYouNeed query={query} />
      </View>
    );
  }
  const best = result.best;
  const rest = result.hits
    .map((h) => h.article)
    .filter((a) => a.id !== best?.article.id);
  return (
    <View testID="help-results" style={{ gap: spacing.lg }}>
      {best ? (
        <View style={{ gap: spacing.sm }}>
          <SectionLabel>{HELP_COPY.bestMatch}</SectionLabel>
          <BestMatchCard
            article={best.article}
            highlights={best.highlights}
            onRead={() => onOpen(best.article.id)}
          />
        </View>
      ) : null}
      {rest.length > 0 ? (
        <GroupedList header={best ? HELP_COPY.moreResults : undefined}>
          {rest.map((a) => (
            <ListRow
              key={a.id}
              title={a.title}
              subtitle={helpTopic(a.topic)?.title}
              iconTile={helpSymbol("helpArticle")}
              accessory="chevron"
              onPress={() => onOpen(a.id)}
            />
          ))}
        </GroupedList>
      ) : null}
      <NotWhatYouNeed query={query} />
    </View>
  );
}
