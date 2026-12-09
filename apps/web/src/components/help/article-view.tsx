import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { HELP_COPY } from "@overload/shared/help/copy";
import {
  resolveDeepLink,
  type HelpLinkContext,
  type ResolvedHelpLink,
} from "@overload/shared/help/destinations";
import { readingMinutes, updatedLabel } from "@overload/shared/help/reading";
import { helpTopic } from "@overload/shared/help/topics";
import type { HelpArticle } from "@overload/shared/help/types";
import { GroupedList, IconTile, Row } from "@/components/layered/grouped-list";
import { Button } from "@/components/ui/button";
import { webRelatedArticles } from "@/lib/help/web-catalog";
import { cn } from "@/lib/utils";
import { ArticleBody, type HelpBlockFact } from "./article-body";
import { ArticleShare } from "./article-share";
import { ArticleTourButton } from "./tour-cards";
import { HELP_ICONS } from "./help-icons";
import {
  HELP_TITLE,
  HelpLabel,
  articleHref,
  type HelpBase,
} from "./help-panes";

/** Who is reading: the signed-in app, or anyone on the public web. */
export type HelpSurface = "app" | "public";

/** The lift an article was opened for (the personal deep-link label). */
export type HelpExerciseContext = { exerciseId: string; exerciseName: string };

/**
 * An article's links on the web (spec §8.5, RD-A5-45): its destination when
 * every value it needs is in hand, otherwise its fallback. The public web
 * never personalises, so a parameterised destination always falls back.
 */
export function articleLinks(
  article: HelpArticle,
  surface: HelpSurface,
  exercise: HelpExerciseContext | null,
): ResolvedHelpLink[] {
  const context: HelpLinkContext =
    surface === "public" ? { public: true } : { ...(exercise ?? {}) };
  return article.deepLinks
    .map((l) => resolveDeepLink(l, "web", context))
    .filter((l): l is ResolvedHelpLink => l !== null);
}

/**
 * HC4/PW2 An article (design §9; `p3h-article-*`, the reading pane of
 * `p3w-dHelp-*`): the topic, the title, "N min read · Updated for Overload
 * 2.0" (and a quiet Pro caption), the answer first, steps and callouts, the
 * primary deep link, Related, and Still stuck. Signed in, the deload callout
 * names the lifter's own block and a lift's link names the lift; the public
 * web always shows the general words. Signed in, an article with a tour
 * offers "Take the N-second tour" beside its deep link (A5 PR 5).
 */
export function ArticleView({
  article,
  surface,
  base,
  headingLevel = 1,
  blockFact = null,
  exercise = null,
  share = false,
  eyebrow = "always",
  inAppShell = false,
}: {
  article: HelpArticle;
  surface: HelpSurface;
  base: HelpBase;
  /** 1 on the article's own page; 2 in a pane under another page's h1. */
  headingLevel?: 1 | 2;
  blockFact?: HelpBlockFact | null;
  exercise?: HelpExerciseContext | null;
  /** The share / copy-link button beside the title (signed in). */
  share?: boolean;
  /** The topic above the title: always, or only from 1024 (a phone's back link names it). */
  eyebrow?: "always" | "wide";
  /** In the app shell, Related leaves out the web-only billing articles (RD-A5-86). */
  inAppShell?: boolean;
}) {
  const personal = surface === "app";
  // The article's tour (design §9): signed in only; the public web has none.
  const tour = surface === "app" ? (article.tour ?? null) : null;
  const topic = helpTopic(article.topic);
  const links = articleLinks(article, surface, personal ? exercise : null);
  const related = webRelatedArticles(article, inAppShell);
  const H = headingLevel === 1 ? "h1" : "h2";
  const meta = [
    HELP_COPY.minRead(readingMinutes(article, "web")),
    updatedLabel(article),
    ...(article.audience === "pro" ? [HELP_COPY.pro] : []),
  ].join(" · ");

  return (
    <article
      className="grid max-w-[680px] gap-5"
      data-help-article={article.id}
    >
      <header className="grid gap-1.5">
        {topic ? (
          <p
            className={cn(
              "text-[13px] leading-[18px] font-semibold text-accent-text",
              eyebrow === "wide" && "hidden lg:block",
            )}
          >
            {topic.title}
          </p>
        ) : null}
        <div className="flex items-start justify-between gap-3">
          <H className={HELP_TITLE}>{article.title}</H>
          {share ? <ArticleShare article={article} /> : null}
        </div>
        <p className="text-[13px] leading-[18px] text-text-secondary">{meta}</p>
      </header>

      <ArticleBody
        blocks={article.body}
        headingLevel={headingLevel === 1 ? 2 : 3}
        blockFact={personal ? blockFact : null}
      />

      {links.length > 0 || tour ? (
        <div className="flex flex-wrap gap-2">
          {links.map((l, i) => (
            <Button
              key={l.destination}
              asChild
              variant={i === 0 ? "default" : "secondary"}
              className="max-sm:w-full"
            >
              <Link href={l.href}>
                <HELP_ICONS.openInApp aria-hidden />
                {l.label}
              </Link>
            </Button>
          ))}
          {tour ? <ArticleTourButton tourId={tour} /> : null}
        </div>
      ) : null}

      {related.length > 0 ? (
        <section className="grid gap-2" aria-label={HELP_COPY.related}>
          <HelpLabel>{HELP_COPY.related}</HelpLabel>
          <GroupedList>
            {related.map((r) => (
              <Row
                key={r.id}
                href={articleHref(base, r.id)}
                lead={<IconTile icon={HELP_ICONS.helpArticle} />}
                title={r.title}
                subtitle={`${HELP_COPY.helpArticle} · ${HELP_COPY.min(readingMinutes(r, "web"))}`}
              />
            ))}
          </GroupedList>
        </section>
      ) : null}

      <p>
        <Link
          href={
            surface === "public"
              ? "/help#contact"
              : "/feedback?category=question"
          }
          className="inline-flex min-h-11 items-center gap-1 px-1 text-[15px] font-semibold text-accent-text hover:underline"
        >
          {surface === "public"
            ? HELP_COPY.stillStuckContact
            : HELP_COPY.stillStuckAsk}
          <ChevronRight aria-hidden className="size-4" strokeWidth={2} />
        </Link>
      </p>
    </article>
  );
}

/** An unknown or removed article id (design §9): never an error page. */
export function MovedNotice({ base }: { base: HelpBase }) {
  return (
    <div className="grid max-w-[680px] gap-4">
      <h1 className={HELP_TITLE}>{HELP_COPY.moved}</h1>
      <div>
        <Button asChild>
          <Link href={base}>{HELP_COPY.goToHelp}</Link>
        </Button>
      </div>
    </div>
  );
}
