import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, ChevronLeft } from "lucide-react";
import { HELP_COPY } from "@overload/shared/help/copy";
import { readingMinutes } from "@overload/shared/help/reading";
import { HELP_TOPICS } from "@overload/shared/help/topics";
import type { HelpArticle, HelpTopicId } from "@overload/shared/help/types";
import { GroupedList, IconTile, Row } from "@/components/layered/grouped-list";
import { SectionLabel } from "@/components/layered/section-label";
import { webArticlesInTopic } from "@/lib/help/web-catalog";
import { cn } from "@/lib/utils";
import { HELP_ICONS, TOPIC_ICONS } from "./help-icons";

/**
 * The Help & guides building blocks (Overload 2.0 A5, design §6, §8, §10,
 * §11; preview `TopicGrid`, `TopicPane`, `ArticlePane`, `StillStuck`). Pure
 * markup over the shared catalogue, used by the signed-in pages under
 * `/you/help` and the public pages under `/help`; they read no account data.
 */

/** Where a Help surface lives: the signed-in pages or the public ones. */
export type HelpBase = "/you/help" | "/help";

export const articleHref = (base: HelpBase, id: string) => `${base}/${id}`;
export const topicHref = (base: HelpBase, id: HelpTopicId) =>
  `${base}/topic/${id}`;

/** The Layered page title (`title1`). */
export const HELP_TITLE =
  "text-[28px] leading-[34px] font-semibold tracking-[-0.02em] text-foreground";

/**
 * The way back on a phone (the A4 sub-page pattern). The shared icon map has
 * no back concept, so this draws Lucide's ChevronLeft directly, as the A4
 * sub-page header does (`settings-subpage.tsx`).
 */
export function BackLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 items-center gap-1 justify-self-start text-[15px] text-accent-text hover:underline",
        className,
      )}
    >
      <ChevronLeft aria-hidden className="size-4" strokeWidth={2} />
      {children}
    </Link>
  );
}

/** An article's reading time and Pro caption (spec §8.6, RD-A5-33). */
export function articleMeta(article: HelpArticle): string {
  const min = HELP_COPY.min(readingMinutes(article, "web"));
  return article.audience === "pro" ? `${min} · ${HELP_COPY.pro}` : min;
}

/**
 * HC1/PW1 Topics: a grid of cards, each with the topic's icon, name and its
 * real article count on the web (two columns on phones; four on the public
 * page from 1024). In the app shell the count leaves out the web-only
 * billing articles (RD-A5-86).
 */
export function TopicGrid({
  base,
  wide = false,
  inAppShell = false,
}: {
  base: HelpBase;
  /** Four columns from 1024 (the public page). */
  wide?: boolean;
  inAppShell?: boolean;
}) {
  return (
    <ul
      className={cn(
        "grid list-none grid-cols-2 gap-2.5 p-0",
        wide && "lg:grid-cols-4",
      )}
    >
      {HELP_TOPICS.map((t) => {
        const count = webArticlesInTopic(t.id, inAppShell).length;
        return (
          <li key={t.id} className="grid">
            <Link
              href={topicHref(base, t.id)}
              aria-label={`${t.title}, ${HELP_COPY.articleCount(count)}`}
              className="layered-card flex flex-col gap-3 rounded-card p-3.5 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <IconTile icon={TOPIC_ICONS[t.id]} />
              <span className="grid gap-0.5">
                <span className="text-base leading-[22px] font-semibold">
                  {t.title}
                </span>
                <span className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
                  {HELP_COPY.articleCount(count)}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * HC5 the desktop topics pane (240): every topic, the chosen one marked. On
 * the topic's own page it is the current page; on one of its articles it is
 * only the selected topic (`aria-current="true"`).
 */
export function TopicPane({
  selected,
  onTopicPage = false,
}: {
  selected?: HelpTopicId;
  /** Whether this page is the selected topic itself (not one of its articles). */
  onTopicPage?: boolean;
}) {
  return (
    <nav aria-label={HELP_COPY.topics}>
      <GroupedList>
        {HELP_TOPICS.map((t) => (
          <Row
            key={t.id}
            href={topicHref("/you/help", t.id)}
            lead={<IconTile icon={TOPIC_ICONS[t.id]} />}
            title={t.title}
            titleClassName="text-[15px] font-medium"
            chevron={false}
            selected={t.id === selected}
            current={onTopicPage ? "page" : "true"}
          />
        ))}
      </GroupedList>
    </nav>
  );
}

/**
 * A topic's articles (HC3 and the desktop middle pane): each with its reading
 * time and a quiet Pro caption. `selected` marks the article the reading pane
 * shows: `true` on its own page, `"wide"` when only the desktop pane shows it.
 */
export function ArticleList({
  base,
  articles,
  selected,
  label,
}: {
  base: HelpBase;
  articles: readonly HelpArticle[];
  selected?: { id: string; mode: true | "wide" };
  label?: string;
}) {
  return (
    <GroupedList label={label}>
      {articles.map((a) => (
        <Row
          key={a.id}
          href={articleHref(base, a.id)}
          lead={<IconTile icon={HELP_ICONS.helpArticle} />}
          title={a.title}
          subtitle={articleMeta(a)}
          selected={selected?.id === a.id ? selected.mode : false}
        />
      ))}
    </GroupedList>
  );
}

/**
 * Still stuck? (design §6): today's Get help, so nothing is lost — Send
 * feedback with Question chosen and, when an address is configured, Email
 * support with the address as a selectable caption.
 */
export function StillStuck({
  supportAddress,
}: {
  supportAddress: string | null;
}) {
  return (
    <section aria-labelledby="help-still-stuck" className="grid gap-2">
      <h2
        id="help-still-stuck"
        className="px-1 text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase"
      >
        {HELP_COPY.stillStuck}
      </h2>
      <GroupedList>
        <Row
          href="/feedback?category=question"
          lead={<IconTile icon={HELP_ICONS.feedback} />}
          title={HELP_COPY.sendFeedback}
          subtitle={HELP_COPY.askUs}
        />
        {supportAddress ? (
          <Row
            href={`mailto:${supportAddress}`}
            lead={<IconTile icon={HELP_ICONS.email} />}
            title={HELP_COPY.emailSupport}
            chevron={false}
            trail={
              <ArrowUpRight
                aria-hidden
                strokeWidth={2}
                className="size-4 text-text-secondary"
              />
            }
          />
        ) : null}
      </GroupedList>
      {supportAddress ? (
        <p className="text-center text-[13px] text-text-secondary select-all">
          {supportAddress}
        </p>
      ) : null}
    </section>
  );
}

/** A section label for Help's lists (uppercase `label`). */
export function HelpLabel({ children }: { children: string }) {
  return (
    <div className="px-1">
      <SectionLabel>{children}</SectionLabel>
    </div>
  );
}
