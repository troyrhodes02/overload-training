import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { articlesInTopic } from "@overload/shared/help/catalog";
import { HELP_COPY } from "@overload/shared/help/copy";
import { HELP_TOPICS, helpTopic } from "@overload/shared/help/topics";
import { ArticleList, HELP_TITLE } from "@/components/help/help-panes";
import { PUBLIC_HELP_PAGE } from "@/components/help/help-page";
import { publicPageMetadata } from "@/lib/marketing/site";

type Params = { params: Promise<{ topicId: string }> };

/** Every topic is prerendered (static, indexable). */
export function generateStaticParams() {
  return HELP_TOPICS.map((t) => ({ topicId: t.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const topic = helpTopic((await params).topicId);
  if (!topic) return { title: `${HELP_COPY.title} · Overload` };
  return publicPageMetadata({
    path: `/help/topic/${topic.id}`,
    title: `${topic.title} · Overload Help`,
    description: topic.blurb,
  });
}

/**
 * PW3 A public topic (Overload 2.0 A5, spec §10.1; design §11): the topic's
 * articles in catalogue order, static and indexable, the same for every
 * visitor. An unknown topic is not-found.
 */
export default async function PublicHelpTopicPage({ params }: Params) {
  const topic = helpTopic((await params).topicId);
  if (!topic) notFound();
  return (
    <div className={PUBLIC_HELP_PAGE}>
      <div className="grid max-w-[680px] gap-5">
        <Breadcrumb />
        <div className="grid gap-1.5">
          <h1 className={HELP_TITLE}>{topic.title}</h1>
          <p className="text-[15px] leading-[21px] text-text-secondary">
            {topic.blurb}
          </p>
        </div>
        <ArticleList
          base="/help"
          articles={articlesInTopic(topic.id, "web")}
          label={topic.title}
        />
      </div>
    </div>
  );
}

function Breadcrumb() {
  return (
    <nav aria-label="Breadcrumb" className="text-[15px] text-text-secondary">
      <Link href="/help" className="text-accent-text hover:underline">
        {HELP_COPY.title}
      </Link>
    </nav>
  );
}
