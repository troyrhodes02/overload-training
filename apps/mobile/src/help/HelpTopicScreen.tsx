import { ScrollView } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { helpTopic } from "@overload/shared/help/topics";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import {
  helpArticleHref,
  helpSymbol,
  iosArticlesInTopic,
  rowMeta,
} from "./help-model";
import { MovedNotice } from "./MovedNotice";

/**
 * HC3 A topic on iPhone (Overload 2.0 A5, spec §11.1; design §8): pushed in
 * the You stack with the topic as the title, its one-line summary, and its
 * articles in catalogue order with their reading time (and a quiet Pro
 * caption; nothing is locked, RD-A5-33). The two web-only billing articles
 * are not in the list (RD-A5-43). An unknown topic shows the moved notice (RD-A5-91).
 */
export function HelpTopicScreen() {
  const { colors, spacing } = useTheme();
  const { topicId } = useLocalSearchParams<{ topicId?: string }>();
  const topic = typeof topicId === "string" ? helpTopic(topicId) : null;
  if (!topic) return <MovedNotice />;
  const articles = iosArticlesInTopic(topic.id);
  return (
    <>
      <Stack.Screen options={{ title: topic.title }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.lg,
        }}
      >
        <Text
          variant="callout"
          tone="muted"
          style={{ paddingHorizontal: spacing.xs }}
        >
          {topic.blurb}
        </Text>
        <GroupedList>
          {articles.map((a) => (
            <ListRow
              key={a.id}
              title={a.title}
              subtitle={rowMeta(a)}
              iconTile={helpSymbol("helpArticle")}
              accessory="chevron"
              onPress={() => router.push(helpArticleHref(a.id))}
            />
          ))}
        </GroupedList>
      </ScrollView>
    </>
  );
}
