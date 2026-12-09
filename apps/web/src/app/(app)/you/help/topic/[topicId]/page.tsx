import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HELP_COPY } from "@overload/shared/help/copy";
import { helpTopic } from "@overload/shared/help/topics";
import { ArticleView } from "@/components/help/article-view";
import { HelpSearch } from "@/components/help/help-search";
import {
  ArticleList,
  BackLink,
  HELP_TITLE,
  TopicPane,
} from "@/components/help/help-panes";
import { HELP_PAGE, READING_PANE } from "@/components/help/help-page";
import { requireAccount } from "@/lib/data/account";
import { getHelpBlockFact } from "@/lib/help/personal";
import { webArticlesInTopic } from "@/lib/help/web-catalog";
import { isAppShellRequest } from "@/lib/platform/request";
import { cn } from "@/lib/utils";

type Params = { params: Promise<{ topicId: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const topic = helpTopic((await params).topicId);
  return { title: `${topic?.title ?? HELP_COPY.title} · Help · Overload` };
}

/**
 * HC3 A topic, signed in (Overload 2.0 A5, spec §10.1; design §8, §10): the
 * topic's articles in catalogue order with their reading time. From 1024 the
 * topic is selected in the topics pane and its first article fills the
 * reading pane (URL state: this page is the topic). An unknown topic is
 * not-found inside the shell.
 */
export default async function HelpTopicPage({ params }: Params) {
  const account = await requireAccount();
  const topic = helpTopic((await params).topicId);
  if (!topic) notFound();
  const inAppShell = await isAppShellRequest();
  const articles = webArticlesInTopic(topic.id, inAppShell);
  const first = articles[0] ?? null;
  const blockFact = first ? await getHelpBlockFact(account) : null;

  return (
    <section data-wide-page className={HELP_PAGE}>
      <HelpSearch
        surface="app"
        base="/you/help"
        panes
        headingAs="p"
        headingWideOnly
        back={<BackLink href="/you/help">{HELP_COPY.title}</BackLink>}
        fieldOnPhone={false}
        chips={false}
        topics={<TopicPane selected={topic.id} onTopicPage />}
        middle={
          <div className="grid gap-4">
            <div className="grid gap-1.5 lg:sr-only">
              <h1 className={HELP_TITLE}>{topic.title}</h1>
              <p className="text-[15px] leading-[21px] text-text-secondary">
                {topic.blurb}
              </p>
            </div>
            <ArticleList
              base="/you/help"
              articles={articles}
              label={topic.title}
              selected={first ? { id: first.id, mode: "wide" } : undefined}
            />
          </div>
        }
        reading={
          first ? (
            <div className={cn("hidden lg:block", READING_PANE)}>
              <ArticleView
                article={first}
                surface="app"
                base="/you/help"
                headingLevel={2}
                blockFact={blockFact}
                inAppShell={inAppShell}
              />
            </div>
          ) : null
        }
        blockFact={blockFact}
        pageHeadingIn="middle"
        inAppShell={inAppShell}
      />
    </section>
  );
}
