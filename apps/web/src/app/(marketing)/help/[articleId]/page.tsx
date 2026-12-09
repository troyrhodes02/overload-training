import type { Metadata } from "next";
import Link from "next/link";
import { articlesFor, helpArticle } from "@overload/shared/help/catalog";
import { HELP_COPY } from "@overload/shared/help/copy";
import { helpTopic } from "@overload/shared/help/topics";
import { ArticleView, MovedNotice } from "@/components/help/article-view";
import { topicHref } from "@/components/help/help-panes";
import { PUBLIC_HELP_PAGE } from "@/components/help/help-page";
import { publicPageMetadata } from "@/lib/marketing/site";

type Params = { params: Promise<{ articleId: string }> };

/** Every web article is prerendered (static, indexable; RD-A5-23). */
export function generateStaticParams() {
  return articlesFor("web").map((a) => ({ articleId: a.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const article = helpArticle((await params).articleId, "web");
  if (!article) {
    return {
      title: `${HELP_COPY.moved} · Overload`,
      robots: { index: false, follow: true },
    };
  }
  return publicPageMetadata({
    path: `/help/${article.id}`,
    title: `${article.title} · Overload Help`,
    description: article.summary,
  });
}

/**
 * PW2 A public article (Overload 2.0 A5, spec §10.1, §14; design §11): the
 * article in a 680 column with Related, general words only (no personal
 * facts, no tour), and "Still stuck? Contact us" to `/help#contact`. Its links
 * are plain links to app routes; a signed-out visitor signs in and lands
 * there. Static and indexable, the same for every visitor; an unknown id shows
 * "This guide has moved.", never an error page.
 */
export default async function PublicHelpArticlePage({ params }: Params) {
  const article = helpArticle((await params).articleId, "web");
  if (!article) {
    return (
      <div className={PUBLIC_HELP_PAGE}>
        <MovedNotice base="/help" />
      </div>
    );
  }
  const topic = helpTopic(article.topic);
  return (
    <div className={PUBLIC_HELP_PAGE}>
      <div className="grid max-w-[680px] gap-4">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap gap-1.5 text-[15px] text-text-secondary"
        >
          <Link href="/help" className="text-accent-text hover:underline">
            {HELP_COPY.title}
          </Link>
          {topic ? (
            <>
              <span aria-hidden>›</span>
              <Link
                href={topicHref("/help", topic.id)}
                className="text-accent-text hover:underline"
              >
                {topic.title}
              </Link>
            </>
          ) : null}
        </nav>
        <ArticleView article={article} surface="public" base="/help" />
      </div>
    </div>
  );
}
