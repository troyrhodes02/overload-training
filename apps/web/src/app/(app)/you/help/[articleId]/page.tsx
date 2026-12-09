import type { Metadata } from "next";
import { HELP_COPY } from "@overload/shared/help/copy";
import { helpTopic } from "@overload/shared/help/topics";
import { ArticleView, MovedNotice } from "@/components/help/article-view";
import { HelpSearch } from "@/components/help/help-search";
import {
  ArticleList,
  BackLink,
  TopicPane,
  topicHref,
} from "@/components/help/help-panes";
import { HELP_PAGE, READING_PANE } from "@/components/help/help-page";
import { requireAccount } from "@/lib/data/account";
import { getHelpBlockFact, getHelpExercise } from "@/lib/help/personal";
import { webArticlesInTopic, webHelpArticle } from "@/lib/help/web-catalog";
import { isAppShellRequest } from "@/lib/platform/request";

type Props = {
  params: Promise<{ articleId: string }>;
  searchParams: Promise<{ exercise?: string | string[] }>;
};

export async function generateMetadata({
  params,
}: Pick<Props, "params">): Promise<Metadata> {
  const article = webHelpArticle(
    (await params).articleId,
    await isAppShellRequest(),
  );
  return {
    title: `${article?.title ?? HELP_COPY.moved} · Help · Overload`,
  };
}

/**
 * HC4 An article, signed in (Overload 2.0 A5, spec §10.1; design §9, §10;
 * `p3h-article-*`, `p3w-dHelp-*`). From 1024 its topic is selected and the
 * topic's articles fill the middle pane. `?exercise=<uuid>` names the lift in
 * the article's link through a scoped read (spec §6.3): any id the account
 * can't see shows the general link. An unknown or web-absent id (or, in the
 * app shell, a web-only billing article; RD-A5-86) shows "This guide has
 * moved." inside the shell, never an error page.
 */
export default async function HelpArticlePage({ params, searchParams }: Props) {
  const account = await requireAccount();
  const inAppShell = await isAppShellRequest();
  const article = webHelpArticle((await params).articleId, inAppShell);
  if (!article) {
    return (
      <section data-wide-page className={HELP_PAGE}>
        <MovedNotice base="/you/help" />
      </section>
    );
  }
  const raw = (await searchParams).exercise;
  const [blockFact, exercise] = await Promise.all([
    getHelpBlockFact(account),
    getHelpExercise(account, typeof raw === "string" ? raw : undefined),
  ]);
  const topic = helpTopic(article.topic);

  return (
    <section data-wide-page className={HELP_PAGE}>
      <HelpSearch
        surface="app"
        base="/you/help"
        panes
        headingAs="p"
        headingWideOnly
        back={
          topic ? (
            <BackLink href={topicHref("/you/help", topic.id)}>
              {topic.title}
            </BackLink>
          ) : (
            <BackLink href="/you/help">{HELP_COPY.title}</BackLink>
          )
        }
        fieldOnPhone={false}
        chips={false}
        topics={<TopicPane selected={article.topic} />}
        middle={
          <div className="hidden lg:block">
            <ArticleList
              base="/you/help"
              articles={webArticlesInTopic(article.topic, inAppShell)}
              label={topic?.title}
              selected={{ id: article.id, mode: true }}
            />
          </div>
        }
        reading={
          <div className={READING_PANE}>
            <ArticleView
              article={article}
              surface="app"
              base="/you/help"
              blockFact={blockFact}
              exercise={exercise}
              share
              eyebrow="wide"
              inAppShell={inAppShell}
            />
          </div>
        }
        blockFact={blockFact}
        pageHeadingIn="reading"
        inAppShell={inAppShell}
      />
    </section>
  );
}
