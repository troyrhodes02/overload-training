import {
  Pressable,
  ScrollView,
  Share,
  View,
  useWindowDimensions,
} from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { HELP_COPY } from "@overload/shared/help/copy";
import { helpTopic } from "@overload/shared/help/topics";
import type { HelpArticle } from "@overload/shared/help/types";
import { tourDefinition, tourLengthWords } from "@overload/shared/tour/tours";
import { useTour } from "../tour/TourProvider";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { HeaderCapsule } from "../ui/HeaderCapsule";
import { headerActions } from "../ui/stackOptions";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { fontFamily } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import { ArticleBody } from "./ArticleBody";
import { HelpActionButton } from "./HelpActionButton";
import {
  FEEDBACK_QUESTION_HREF,
  HELP_STACK_SCALE,
  articleLinks,
  articleMeta,
  cachedBlockFact,
  cachedExerciseContext,
  helpArticleHref,
  helpSymbol,
  iosArticle,
  iosRelated,
  publicArticleUrl,
  relatedMeta,
} from "./help-model";
import { MovedNotice } from "./MovedNotice";
import { openHelpLink } from "./open-link";

/**
 * Share this guide (RD-A5-22): the system share sheet with the article's
 * public page on the Overload website, whatever build is running, and
 * nothing about the lifter. Closing the sheet, or a failure, changes nothing.
 */
export async function shareArticle(article: HelpArticle): Promise<void> {
  try {
    await Share.share({
      url: publicArticleUrl(article.id),
      title: article.title,
    });
  } catch {
    // Nothing to do: the guide is still on screen.
  }
}

/**
 * HC4 An article on iPhone (Overload 2.0 A5, spec §11.1; design §9, §25;
 * `p3h-article-*`): pushed in the You stack with its topic as the title and a
 * Share capsule. The title, "N min read · Updated for Overload 2.0", the
 * answer first, steps and callouts, the article's links for iPhone (the
 * first is the one primary action; the Privacy Policy opens the website in
 * the browser), Related, and "Still stuck? Ask us". The deload callout names
 * the lifter's own block, and `?exercise=` a lift, only from data the app
 * already holds; otherwise the general words (RD-A5-21, RD-A5-45). A web-only
 * or unknown id shows "This guide has moved." An article with a tour offers
 * "Take the N-second tour" beside its links (A5 PR 5, OVE-365), which goes
 * back to You's root and runs it (RD-A5-16); help sheets never show it
 * (RD-A5-9).
 */
export function HelpArticleScreen() {
  const { articleId, exercise } = useLocalSearchParams<{
    articleId?: string;
    exercise?: string;
  }>();
  const article = iosArticle(articleId);
  if (!article) return <MovedNotice />;
  return <ArticleView article={article} exerciseId={exercise} />;
}

function ArticleView({
  article,
  exerciseId,
}: {
  article: HelpArticle;
  exerciseId: unknown;
}) {
  const { colors, controlHeight, spacing } = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= HELP_STACK_SCALE;
  const client = useQueryClient();
  const blockFact = cachedBlockFact(client);
  const links = articleLinks(
    article,
    cachedExerciseContext(client, exerciseId),
  );
  const related = iosRelated(article);
  const topic = helpTopic(article.topic);
  const tour = useTour();
  const guided = article.tour ? tourDefinition(article.tour) : null;

  return (
    <>
      <Stack.Screen
        options={{
          title: topic?.title ?? HELP_COPY.title,
          ...headerActions({
            right: (
              <HeaderCapsule
                icon={helpSymbol("share") as never}
                label={HELP_COPY.shareGuide}
                showLabel={false}
                onPress={() => void shareArticle(article)}
              />
            ),
          }),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl,
          gap: spacing.xl,
        }}
      >
        <View style={{ gap: spacing.xs + 2 }}>
          <Text variant="title1" accessibilityRole="header">
            {article.title}
          </Text>
          <Text variant="caption" tone="muted">
            {articleMeta(article)}
          </Text>
        </View>

        <ArticleBody blocks={article.body} blockFact={blockFact} />

        {links.length > 0 || guided ? (
          <View
            style={{
              flexDirection: stacked ? "column" : "row",
              flexWrap: "wrap",
              gap: spacing.sm,
            }}
          >
            {links.map((l, i) => (
              <HelpActionButton
                key={l.destination}
                kind={i === 0 ? "primary" : "secondary"}
                symbol={helpSymbol(l.external ? "external" : "openInApp")}
                label={l.label}
                accessibilityHint={
                  l.external ? "Opens the Overload website" : undefined
                }
                onPress={() => openHelpLink(l)}
                stretch={stacked}
              />
            ))}
            {guided ? (
              <HelpActionButton
                kind={links.length > 0 ? "secondary" : "primary"}
                symbol={helpSymbol("tour")}
                label={HELP_COPY.takeTour(tourLengthWords(guided))}
                accessibilityHint={`Starts the ${guided.title} tour`}
                onPress={() => void tour.start("manual", guided.id)}
                stretch={stacked}
              />
            ) : null}
          </View>
        ) : null}

        {related.length > 0 ? (
          <GroupedList header={HELP_COPY.related}>
            {related.map((r) => (
              <ListRow
                key={r.id}
                title={r.title}
                subtitle={relatedMeta(r)}
                iconTile={helpSymbol("helpArticle")}
                accessory="chevron"
                onPress={() => router.push(helpArticleHref(r.id))}
              />
            ))}
          </GroupedList>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={HELP_COPY.stillStuckAsk}
          onPress={() => router.push(FEEDBACK_QUESTION_HREF)}
          hitSlop={4}
          style={{
            minHeight: controlHeight.touchMin,
            alignSelf: "flex-start",
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.xs,
            paddingHorizontal: spacing.xs,
          }}
        >
          <Text
            variant="callout"
            tone="primary"
            style={{ fontFamily: fontFamily.semibold, flexShrink: 1 }}
          >
            {HELP_COPY.stillStuckAsk}
          </Text>
          <Symbol
            name={helpSymbol("disclosure") as never}
            size={12}
            color={colors.primaryText}
          />
        </Pressable>
      </ScrollView>
    </>
  );
}
