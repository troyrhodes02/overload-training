import { View } from "react-native";
import { HELP_COPY } from "@overload/shared/help/copy";
import { sheetSteps } from "@overload/shared/help/sheet";
import { helpTopic } from "@overload/shared/help/topics";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { ArticleBody, HelpSteps } from "./ArticleBody";
import {
  HELP_PLATFORM,
  articleMeta,
  helpSymbol,
  iosArticle,
  iosRelated,
  relatedMeta,
} from "./help-model";

/**
 * The parts of the iPhone help sheet that show article text (Overload 2.0
 * A5, design §12 CX1–CX3; spec §8.7, RD-A5-52). This is the one module the
 * sheet loads on demand (`React.lazy`), so the workout and the other screens
 * with a "?" never evaluate the catalogue on their path; Metro ships one
 * bundle, so this defers work, not bytes. The iPhone catalogue leaves out the
 * two web-only billing articles (RD-A5-43). Nothing here navigates: an
 * article's Related rows open inside the same sheet.
 */

/** The sheet's title: the article's own, or the "?"'s question until known. */
export function SheetArticleTitle({
  articleId,
  fallback,
}: {
  articleId: string;
  fallback: string;
}) {
  const article = iosArticle(articleId);
  return (
    <Text variant="title2" accessibilityRole="header">
      {article?.title ?? fallback}
    </Text>
  );
}

/** CX1's article row: the kind's article, opened inside the sheet. */
export function SheetArticleRow({
  articleId,
  onOpen,
}: {
  articleId: string;
  onOpen: (id: string) => void;
}) {
  const article = iosArticle(articleId);
  if (!article) return null;
  return (
    <GroupedList>
      <ListRow
        title={article.title}
        subtitle={relatedMeta(article)}
        iconTile={helpSymbol("readGuide")}
        accessory="chevron"
        accessibilityHint="Opens the guide here"
        onPress={() => onOpen(article.id)}
      />
    </GroupedList>
  );
}

/** CX3's first page: the article's summary and its first steps. */
export function SheetSummary({ articleId }: { articleId: string }) {
  const { spacing } = useTheme();
  const article = iosArticle(articleId);
  if (!article) return null;
  const steps = sheetSteps(article, HELP_PLATFORM);
  return (
    <View testID="help-sheet-summary" style={{ gap: spacing.md }}>
      <Text variant="body" style={{ lineHeight: 24 }}>
        {article.summary}
      </Text>
      {steps.length > 0 ? <HelpSteps items={steps} /> : null}
    </View>
  );
}

/**
 * CX2 The article inside the sheet: its topic and reading time, the answer
 * first, steps and callouts in their general words (the sheet names no block
 * of the lifter's, as on the web; RD-A5-101), and Related, which opens inside
 * the sheet. No deep link, tour or contact link: the sheet never leaves
 * (RD-A5-9, RD-A5-99).
 */
export function SheetArticle({
  articleId,
  onOpen,
}: {
  articleId: string;
  onOpen: (id: string) => void;
}) {
  const { spacing } = useTheme();
  const article = iosArticle(articleId);
  if (!article) {
    return (
      <Text variant="body" tone="muted">
        {HELP_COPY.moved}
      </Text>
    );
  }
  const topic = helpTopic(article.topic);
  const related = iosRelated(article);
  return (
    <View
      testID={`help-sheet-article-${article.id}`}
      style={{ gap: spacing.xl }}
    >
      <Text variant="caption" tone="muted">
        {[topic?.title, articleMeta(article)].filter(Boolean).join(" · ")}
      </Text>
      <ArticleBody blocks={article.body} />
      {related.length > 0 ? (
        <GroupedList header={HELP_COPY.related}>
          {related.map((r) => (
            <ListRow
              key={r.id}
              title={r.title}
              subtitle={relatedMeta(r)}
              iconTile={helpSymbol("helpArticle")}
              accessory="chevron"
              accessibilityHint="Opens the guide here"
              onPress={() => onOpen(r.id)}
            />
          ))}
        </GroupedList>
      ) : null}
    </View>
  );
}
