import { Pressable, View, useWindowDimensions } from "react-native";
import { HELP_COPY } from "@overload/shared/help/copy";
import { HELP_TOPICS, type HelpTopic } from "@overload/shared/help/topics";
import type { HelpTopicId } from "@overload/shared/help/types";
import { IconTile } from "../ui/GroupedList";
import { Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { HELP_STACK_SCALE, helpSymbol, iosArticlesInTopic } from "./help-model";

/**
 * HC1 Topics (design §6, `p3h-help-*`): the eight topics as cards in two
 * columns, each with its icon tile, its name and its real iPhone article
 * count (Account and Pro has 6: the two billing articles are web-only,
 * RD-A5-43). At accessibility text sizes the grid becomes one column. A card
 * reads "Progress and deloads, 9 articles" to VoiceOver, the words it shows,
 * so Voice Control finds it by them (RD-A5-93; design §21 said "guides").
 */
export function TopicGrid({
  onOpen,
}: {
  onOpen: (topic: HelpTopicId) => void;
}) {
  const { spacing } = useTheme();
  const { fontScale } = useWindowDimensions();
  const columns = fontScale >= HELP_STACK_SCALE ? 1 : 2;
  const rows: HelpTopic[][] = [];
  HELP_TOPICS.forEach((t, i) => {
    if (i % columns === 0) rows.push([]);
    rows[rows.length - 1].push(t);
  });
  return (
    <View testID="help-topic-grid" style={{ gap: spacing.sm + 2 }}>
      {rows.map((row) => (
        <View
          key={row[0].id}
          testID="help-topic-row"
          style={{ flexDirection: "row", gap: spacing.sm + 2 }}
        >
          {row.map((t) => (
            <TopicCard key={t.id} topic={t} onOpen={onOpen} />
          ))}
        </View>
      ))}
    </View>
  );
}

function TopicCard({
  topic,
  onOpen,
}: {
  topic: HelpTopic;
  onOpen: (topic: HelpTopicId) => void;
}) {
  const { colors, spacing } = useTheme();
  const count = iosArticlesInTopic(topic.id).length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${topic.title}, ${HELP_COPY.articleCount(count)}`}
      onPress={() => onOpen(topic.id)}
      style={{ flex: 1 }}
    >
      {({ pressed }) => (
        <Surface
          style={[
            { flex: 1, gap: spacing.md },
            pressed ? { backgroundColor: colors.surfaceRaised } : null,
          ]}
        >
          <IconTile name={helpSymbol(topic.icon)} />
          <View style={{ gap: spacing.xxs }}>
            <Text variant="bodyStrong">{topic.title}</Text>
            <Text variant="caption" tone="muted">
              {HELP_COPY.articleCount(count)}
            </Text>
          </View>
        </Surface>
      )}
    </Pressable>
  );
}
