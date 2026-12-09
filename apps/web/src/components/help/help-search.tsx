"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { HELP_SUGGESTED } from "@overload/shared/help/catalog";
import { HELP_COPY } from "@overload/shared/help/copy";
import {
  searchHelp,
  type HelpHighlight,
  type HelpSearchResult,
} from "@overload/shared/help/search";
import { helpTopic } from "@overload/shared/help/topics";
import type { HelpArticle } from "@overload/shared/help/types";
import { GroupedList, IconTile, Row } from "@/components/layered/grouped-list";
import { Button } from "@/components/ui/button";
import { feedbackQuestionHref } from "@/lib/feedback/prefill";
import { webHelpIndex } from "@/lib/help/web-catalog";
import { cn } from "@/lib/utils";
import type { HelpBlockFact } from "./article-body";
import { ArticleView, articleLinks, type HelpSurface } from "./article-view";
import { HELP_ICONS } from "./help-icons";
import { READING_PANE } from "./help-page";
import {
  HELP_TITLE,
  HelpLabel,
  articleHref,
  type HelpBase,
} from "./help-panes";

/** The longest query read from a `?q=` link (a sentence, not a document). */
const QUERY_MAX = 200;
/** How long typing pauses before the count is announced and the URL kept. */
const SETTLE_MS = 400;
/** Tailwind's `lg`: the width from which every Help page has the search field. */
const WIDE_QUERY = "(min-width: 1024px)";

/** `?q=` from the address bar: read on the client only (RD-A5-51). */
function urlQuery(): string {
  const q = new URLSearchParams(window.location.search).get("q");
  return q ? q.slice(0, QUERY_MAX) : "";
}

/** Keeps `?q=` in the address bar without a request or a history entry. */
function keepQueryInUrl(query: string) {
  const url = new URL(window.location.href);
  if (query.trim()) url.searchParams.set("q", query);
  else url.searchParams.delete("q");
  if (url.href !== window.location.href) {
    window.history.replaceState(null, "", url);
  }
}

/**
 * "Not what you need?": a person reads it (RD-A5-7); never sent by itself.
 * In the app the search words ride in the URL hash (RD-A5-85), so neither a
 * prefetch nor the click sends them to the server.
 */
export function notWhatYouNeedHref(
  surface: HelpSurface,
  query: string,
): string {
  if (surface === "public") return "/help#contact";
  return feedbackQuestionHref(query);
}

/** The best match's summary with the matched words marked (RD-A5-37). */
export function Highlighted({
  text,
  ranges,
}: {
  text: string;
  ranges: readonly HelpHighlight[];
}) {
  const parts: ReactNode[] = [];
  let at = 0;
  ranges.forEach(([start, end], i) => {
    if (start > at) parts.push(text.slice(at, start));
    parts.push(
      <mark
        key={i}
        className="rounded-[4px] bg-accent-soft px-0.5 text-foreground"
      >
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  });
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
}

/**
 * HC2 Best match (design §7; `p3h-helpSearch-*`): the topic, the title, the
 * summary with the matched words marked, Read the guide and the article's
 * primary deep link on the web.
 */
export function BestMatchCard({
  article,
  highlights,
  base,
  surface,
}: {
  article: HelpArticle;
  highlights: readonly HelpHighlight[];
  base: HelpBase;
  surface: HelpSurface;
}) {
  const topic = helpTopic(article.topic);
  const primary = articleLinks(article, surface, null)[0] ?? null;
  return (
    <div
      className="layered-card grid gap-2 rounded-card p-4"
      aria-label={`${HELP_COPY.bestMatch}: ${article.title}, ${topic?.title ?? ""}`}
      role="group"
    >
      {topic ? (
        <p className="text-[13px] leading-[18px] font-semibold text-accent-text">
          {topic.title}
        </p>
      ) : null}
      <p className="text-[22px] leading-7 font-semibold tracking-[-0.01em]">
        {article.title}
      </p>
      <p className="text-[15px] leading-[23px] text-text-secondary">
        <Highlighted text={article.summary} ranges={highlights} />
      </p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <Button
          asChild
          size="sm"
          className="h-10 border border-accent-edge bg-accent-soft font-semibold text-accent-text hover:brightness-95"
        >
          <Link href={articleHref(base, article.id)} data-help-result="">
            <HELP_ICONS.readGuide aria-hidden />
            {HELP_COPY.readGuide}
          </Link>
        </Button>
        {primary ? (
          <Button asChild size="sm" variant="secondary" className="h-10">
            <Link href={primary.href}>
              <HELP_ICONS.openInApp aria-hidden />
              {primary.label}
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** The four suggested questions (RD-A5-6): a chip fills the search. */
export function SuggestionChips({
  onPick,
  className,
}: {
  onPick?: (phrase: string) => void;
  className?: string;
}) {
  return (
    <ul
      aria-label="Suggested questions"
      className={cn("flex list-none flex-wrap gap-2 p-0", className)}
    >
      {HELP_SUGGESTED.map((s) => (
        <li key={s.phrase}>
          <button
            type="button"
            onClick={() => onPick?.(s.phrase)}
            className="inline-flex min-h-10 items-center rounded-full bg-surface-raised px-3.5 text-[15px] leading-5 text-foreground ring-1 ring-edge-strong ring-inset hover:bg-surface-inset focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {s.phrase}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The search field (design §6): a real search input, `/` focuses it. */
function SearchField({
  value,
  onChange,
  onClear,
  inputRef,
  onArrowDown,
}: {
  value: string;
  onChange: (v: string) => void;
  onClear: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  onArrowDown: () => void;
}) {
  const id = useId();
  return (
    <div role="search" className="relative">
      <label htmlFor={id} className="sr-only">
        {HELP_COPY.searchLabel}
      </label>
      <HELP_ICONS.search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-text-secondary"
        strokeWidth={2}
      />
      <input
        ref={inputRef}
        id={id}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        maxLength={QUERY_MAX}
        value={value}
        placeholder={HELP_COPY.searchPlaceholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            if (value) {
              e.preventDefault();
              onClear();
            } else {
              e.currentTarget.blur();
            }
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            onArrowDown();
          }
        }}
        className={cn(
          "h-12 w-full appearance-none rounded-[14px] bg-surface-raised pr-11 pl-10 text-base text-foreground ring-1 ring-edge-strong ring-inset placeholder:text-text-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden",
          value && "ring-accent-edge",
        )}
      />
      {value ? (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-full text-text-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <HELP_ICONS.close aria-hidden className="size-4" strokeWidth={2} />
        </button>
      ) : null}
    </div>
  );
}

/** Focus moves through the visible results with the arrow keys. */
function moveFocus(container: HTMLElement | null, step: 1 | -1 | 0) {
  if (!container) return;
  const links = [
    ...container.querySelectorAll<HTMLElement>("[data-help-result]"),
  ].filter((el) => el.getClientRects().length > 0);
  if (links.length === 0) return;
  const at = links.indexOf(document.activeElement as HTMLElement);
  const next =
    step === 0 ? 0 : Math.min(links.length - 1, Math.max(0, at + step));
  links[next]?.focus();
}

function NotWhatYouNeed({ href }: { href: string }) {
  return (
    <GroupedList>
      <Row
        href={href}
        lead={<IconTile icon={HELP_ICONS.feedback} />}
        title={HELP_COPY.notWhatYouNeed}
        subtitle={HELP_COPY.askUs}
        data={{ "data-help-result": "" }}
        // Never requested before a click (RD-A5-85).
        prefetch={false}
      />
    </GroupedList>
  );
}

function ResultRows({
  articles,
  base,
  compact,
  selectedId,
}: {
  articles: readonly HelpArticle[];
  base: HelpBase;
  compact?: boolean;
  selectedId?: string;
}) {
  return (
    <GroupedList>
      {articles.map((a) => (
        <Row
          key={a.id}
          href={articleHref(base, a.id)}
          lead={<IconTile icon={HELP_ICONS.helpArticle} />}
          title={a.title}
          titleClassName={compact ? "text-[15px] font-medium" : undefined}
          subtitle={compact ? undefined : helpTopic(a.topic)?.title}
          selected={a.id === selectedId ? "wide" : false}
          chevron={a.id !== selectedId}
          data={{ "data-help-result": "" }}
        />
      ))}
    </GroupedList>
  );
}

function NoResults({
  query,
  onPick,
  notHref,
}: {
  query: string;
  onPick: (phrase: string) => void;
  notHref: string;
}) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-1.5 px-1 pt-2">
        <p className="text-[17px] leading-[22px] font-semibold break-words">
          {HELP_COPY.noMatch(query.trim())}
        </p>
        <p className="text-[15px] leading-5 text-text-secondary">
          {HELP_COPY.tryFewer}
        </p>
      </div>
      <SuggestionChips onPick={onPick} />
      <NotWhatYouNeed href={notHref} />
    </div>
  );
}

/**
 * The results as a phone lays them out (HC2; every width on the public
 * page): Best match as a card, More results as rows, Not what you need?.
 */
function ColumnResults({
  result,
  query,
  base,
  surface,
  onPick,
}: {
  result: HelpSearchResult;
  query: string;
  base: HelpBase;
  surface: HelpSurface;
  onPick: (phrase: string) => void;
}) {
  const notHref = notWhatYouNeedHref(surface, query);
  if (result.hits.length === 0) {
    return <NoResults query={query} onPick={onPick} notHref={notHref} />;
  }
  const best = result.best;
  const rest = result.hits
    .map((h) => h.article)
    .filter((a) => a.id !== best?.article.id);
  return (
    <div className="grid gap-3">
      {best ? (
        <>
          <HelpLabel>{HELP_COPY.bestMatch}</HelpLabel>
          <BestMatchCard
            article={best.article}
            highlights={best.highlights}
            base={base}
            surface={surface}
          />
        </>
      ) : null}
      {rest.length > 0 ? (
        <>
          {best ? (
            <div className="pt-3">
              <HelpLabel>{HELP_COPY.moreResults}</HelpLabel>
            </div>
          ) : null}
          <ResultRows articles={rest} base={base} />
        </>
      ) : null}
      <NotWhatYouNeed href={notHref} />
    </div>
  );
}

/**
 * The results in the desktop middle pane (design §10, RD-A5-34): the best
 * match first and marked, then the rest; the reading pane shows the best
 * match, or the first result.
 */
function PaneResults({
  result,
  query,
  base,
  surface,
  onPick,
}: {
  result: HelpSearchResult;
  query: string;
  base: HelpBase;
  surface: HelpSurface;
  onPick: (phrase: string) => void;
}) {
  const notHref = notWhatYouNeedHref(surface, query);
  if (result.hits.length === 0) {
    return <NoResults query={query} onPick={onPick} notHref={notHref} />;
  }
  const best = result.best?.article ?? null;
  const shown = best ?? result.hits[0].article;
  const rest = result.hits
    .map((h) => h.article)
    .filter((a) => a.id !== best?.id);
  return (
    <div className="grid gap-2">
      {best ? (
        <>
          <HelpLabel>{HELP_COPY.bestMatch}</HelpLabel>
          <ResultRows
            articles={[best]}
            base={base}
            compact
            selectedId={shown.id}
          />
        </>
      ) : null}
      {rest.length > 0 ? (
        <>
          <div className={best ? "pt-3" : undefined}>
            <HelpLabel>{HELP_COPY.moreResults}</HelpLabel>
          </div>
          <ResultRows
            articles={rest}
            base={base}
            compact
            selectedId={shown.id}
          />
        </>
      ) : null}
      <div className="pt-1">
        <NotWhatYouNeed href={notHref} />
      </div>
    </div>
  );
}

/**
 * HC1/HC2/HC5 and PW1: Help & guides with its search (Overload 2.0 A5, spec
 * §10.1–§10.2; design §6, §7, §10, §11). The server renders the page's own
 * content (`middle`, `reading`, the desktop `topics`); this island adds the
 * search. Typing shows results at once from the catalogue in the bundle —
 * nothing is sent, stored or logged (RD-A5-4) — and keeps `?q=` in the
 * address bar so Back returns to them. `?q=` is read only here, after the
 * page has loaded, so the server-rendered (and indexable) HTML never holds
 * the query (RD-A5-51).
 *
 * `panes` is the signed-in desktop layout from 1024: topics | the page's
 * list | the reading pane. Below 1024 (and on the public page) it is one
 * column, where results replace the page's own content.
 *
 * A page with no search field below 1024 (`fieldOnPhone={false}`: a topic or
 * an article) searches from 1024 only: below it a `?q=` changes nothing, so
 * results never appear where they can't be cleared (RD-A5-87). While results
 * hide the page's own h1, "Help & guides" becomes the h1 (RD-A5-88).
 */
export function HelpSearch({
  surface,
  base,
  panes,
  headingAs,
  headingWideOnly = false,
  back,
  fieldOnPhone,
  chips,
  topics,
  middle,
  reading,
  blockFact = null,
  pageHeadingIn,
  inAppShell = false,
}: {
  surface: HelpSurface;
  base: HelpBase;
  panes: boolean;
  /** "Help & guides" is the page's h1 on home; on a topic or article page it is a title only. */
  headingAs: "h1" | "p";
  /** Show "Help & guides" from 1024 only (a topic or article page on a phone). */
  headingWideOnly?: boolean;
  /** The way back below 1024. */
  back?: ReactNode;
  /** The search field below 1024 (Help home only). */
  fieldOnPhone: boolean;
  /** The suggested questions under the field below 1024 (Help home only). */
  chips: boolean;
  /** The desktop topics pane (signed in, from 1024). */
  topics?: ReactNode;
  /** The page's list: the column below 1024, the middle pane from 1024. */
  middle: ReactNode;
  /** The page's reading content: after the list below 1024, the reading pane from 1024. */
  reading: ReactNode;
  blockFact?: HelpBlockFact | null;
  /**
   * Where the page's own h1 is, when it isn't "Help & guides": in the list
   * (a topic) or the reading content (an article). Results that hide it from
   * 1024 make "Help & guides" the h1 instead (RD-A5-88).
   */
  pageHeadingIn?: "middle" | "reading";
  /** The purchase-free app shell: no web-only billing articles (RD-A5-86). */
  inAppShell?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [announced, setAnnounced] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  // ?q= is read here only, once the page is in the browser (RD-A5-51): the
  // address bar exists only after mount, and the server HTML must not hold it.
  useEffect(() => {
    const q = urlQuery();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q) setQuery(q);
  }, []);

  // `/` focuses the search on Help pages, unless the lifter is typing.
  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))
      )
        return;
      e.preventDefault();
      inputRef.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const searching = query.trim().length > 0;
  const result = useMemo<HelpSearchResult>(
    () =>
      searching
        ? searchHelp(query, webHelpIndex(inAppShell))
        : { hits: [], best: null },
    [query, searching, inAppShell],
  );
  const hits = result.hits.length;
  // The field exists below 1024 on Help home only (RD-A5-87).
  const wideOnly = !fieldOnPhone;

  // Once typing pauses: announce the count politely and keep ?q= in the URL.
  // A page searching from 1024 only says nothing below it, where no results show.
  useEffect(() => {
    const t = setTimeout(() => {
      const shown =
        !wideOnly ||
        typeof window.matchMedia !== "function" ||
        window.matchMedia(WIDE_QUERY).matches;
      setAnnounced(searching && shown ? HELP_COPY.guidesFound(hits) : "");
      keepQueryInUrl(query);
    }, SETTLE_MS);
    return () => clearTimeout(t);
  }, [query, searching, hits, wideOnly]);

  const pick = (phrase: string) => {
    setQuery(phrase);
    inputRef.current?.focus();
  };

  const onResultsKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      moveFocus(resultsRef.current, e.key === "ArrowDown" ? 1 : -1);
    }
  };

  const readingArticle =
    searching && hits > 0
      ? (result.best?.article ?? result.hits[0].article)
      : null;
  // From 1024, results hide the list while searching, and the reading content
  // when a result fills the reading pane: then "Help & guides" is the h1.
  const pageHeadingHidden =
    searching &&
    (pageHeadingIn === "middle" ||
      (pageHeadingIn === "reading" && readingArticle !== null));
  const Heading = headingAs === "h1" || pageHeadingHidden ? "h1" : "p";

  return (
    <div className="grid gap-5">
      {back ? <div className={cn(panes && "lg:hidden")}>{back}</div> : null}
      <div
        className={cn(
          "grid gap-4",
          panes && "lg:flex lg:items-center lg:justify-between lg:gap-6",
        )}
      >
        <Heading
          className={cn(HELP_TITLE, headingWideOnly && "hidden lg:block")}
        >
          {HELP_COPY.title}
        </Heading>
        <div
          className={cn(
            panes && "lg:w-[440px]",
            !fieldOnPhone && "hidden lg:block",
          )}
        >
          <SearchField
            value={query}
            onChange={setQuery}
            onClear={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            inputRef={inputRef}
            onArrowDown={() => moveFocus(resultsRef.current, 0)}
          />
        </div>
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announced}
      </p>

      {chips && !searching ? (
        <SuggestionChips onPick={pick} className={cn(panes && "lg:hidden")} />
      ) : null}

      <div
        className={cn(
          "grid gap-6",
          panes &&
            "lg:grid-cols-[240px_300px_minmax(0,1fr)] lg:items-start lg:gap-4",
        )}
      >
        {panes && topics ? (
          <div className="hidden lg:block">{topics}</div>
        ) : null}

        <div
          className={cn(
            "min-w-0",
            searching && (wideOnly ? "lg:hidden" : "hidden"),
          )}
        >
          {middle}
        </div>

        {searching ? (
          <div ref={resultsRef} onKeyDown={onResultsKey} className="min-w-0">
            {panes && wideOnly ? null : (
              <div
                className={cn(
                  panes && "lg:hidden",
                  !panes && wideOnly && "hidden lg:block",
                )}
              >
                <ColumnResults
                  result={result}
                  query={query}
                  base={base}
                  surface={surface}
                  onPick={pick}
                />
              </div>
            )}
            {panes ? (
              <div className="hidden lg:block">
                <PaneResults
                  result={result}
                  query={query}
                  base={base}
                  surface={surface}
                  onPick={pick}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        <div
          className={cn(
            "min-w-0",
            // Searching: the public page keeps its contact card; in the app
            // the results replace the page below 1024 (on Help home; a page
            // searching from 1024 only stays as it is there), and from 1024
            // the reading pane shows the best match (or stays, with no
            // results).
            searching &&
              surface === "app" &&
              (wideOnly
                ? readingArticle && "lg:hidden"
                : readingArticle
                  ? "hidden"
                  : "max-lg:hidden"),
          )}
        >
          {reading}
        </div>

        {panes && readingArticle ? (
          <div className={cn("hidden lg:block", READING_PANE)}>
            <ArticleView
              article={readingArticle}
              surface={surface}
              base={base}
              headingLevel={2}
              blockFact={blockFact}
              inAppShell={inAppShell}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
