import type { ReactNode } from "react";
import { Text as RNText, View, useWindowDimensions } from "react-native";
import { HELP_COPY } from "@overload/shared/help/copy";
import type { HelpHighlight } from "@overload/shared/help/search";
import { helpTopic } from "@overload/shared/help/topics";
import type { HelpArticle } from "@overload/shared/help/types";
import { Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { fontFamily } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import { HelpActionButton } from "./HelpActionButton";
import { openHelpLink } from "./open-link";
import { HELP_STACK_SCALE, articleLinks, helpSymbol } from "./help-model";

/**
 * The best match's summary with the matched words marked (RD-A5-37):
 * `accentSoft` behind `text`, never a color alone, inside one Text so
 * VoiceOver reads the sentence once and never the marks separately.
 */
export function Highlighted({
  text,
  ranges,
}: {
  text: string;
  ranges: readonly HelpHighlight[];
}) {
  const { colors } = useTheme();
  const parts: ReactNode[] = [];
  let at = 0;
  ranges.forEach(([start, end], i) => {
    if (start > at) parts.push(text.slice(at, start));
    parts.push(
      <RNText
        key={i}
        testID="help-highlight"
        style={{
          backgroundColor: colors.accentSoft,
          color: colors.foreground,
          fontFamily: fontFamily.medium,
        }}
      >
        {text.slice(start, end)}
      </RNText>,
    );
    at = end;
  });
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}

/**
 * HC2 Best match (design §7, `p3h-helpSearch-*`): the topic in the accent
 * text color, the title, the summary with the matched words marked, then
 * "Read the guide" (tinted) and the article's primary deep link on iPhone
 * (secondary; absent when it has none here). At large text the buttons stack
 * full width. The "Best match" section label above is the one place
 * VoiceOver hears those words; the title reads as itself and its topic.
 */
export function BestMatchCard({
  article,
  highlights,
  onRead,
}: {
  article: HelpArticle;
  highlights: readonly HelpHighlight[];
  onRead: () => void;
}) {
  const { spacing } = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= HELP_STACK_SCALE;
  const topic = helpTopic(article.topic);
  const primary = articleLinks(article)[0] ?? null;
  return (
    <Surface testID="help-best-match" style={{ gap: spacing.sm }}>
      {topic ? (
        <Text
          variant="caption"
          tone="primary"
          style={{ fontFamily: fontFamily.semibold }}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {topic.title}
        </Text>
      ) : null}
      <Text
        variant="title2"
        accessibilityRole="header"
        accessibilityLabel={
          topic ? `${article.title}, ${topic.title}` : article.title
        }
      >
        {article.title}
      </Text>
      <Text variant="callout" tone="muted" style={{ lineHeight: 22 }}>
        <Highlighted text={article.summary} ranges={highlights} />
      </Text>
      <View
        style={{
          flexDirection: stacked ? "column" : "row",
          flexWrap: "wrap",
          gap: spacing.sm,
          marginTop: spacing.xs,
        }}
      >
        <HelpActionButton
          kind="tinted"
          symbol={helpSymbol("readGuide")}
          label={HELP_COPY.readGuide}
          onPress={onRead}
          stretch={stacked}
        />
        {primary ? (
          <HelpActionButton
            kind="secondary"
            symbol={helpSymbol(primary.external ? "external" : "openInApp")}
            label={primary.label}
            accessibilityHint={
              primary.external ? "Opens the Overload website" : undefined
            }
            onPress={() => openHelpLink(primary)}
            stretch={stacked}
          />
        ) : null}
      </View>
    </Surface>
  );
}
