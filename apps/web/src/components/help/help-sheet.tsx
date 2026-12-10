"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
// The shared icon map has no back concept; the sheet's Back draws Lucide's
// ChevronLeft directly, as Help's BackLink and the A4 sub-page header do.
import { ChevronLeft } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { HELP_COPY } from "@overload/shared/help/copy";
import {
  HELP_CONTEXTS,
  callHelp,
  type CallHelpInput,
  type HelpContextId,
} from "@overload/shared/help/contextual";
import { readingMinutes, updatedLabel } from "@overload/shared/help/reading";
import { sheetSteps } from "@overload/shared/help/sheet";
import { helpTopic } from "@overload/shared/help/topics";
import type { HelpArticle } from "@overload/shared/help/types";
import { IconTile, ROW_TITLE } from "@/components/layered/grouped-list";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ArticleBody, HelpSteps } from "./article-body";
import { CallHelpView } from "./call-help";
import { loadHelpCatalog, type HelpCatalogModule } from "./help-catalog-loader";
import { HELP_ICONS } from "./help-icons";

/** Where a sheet was opened: inside a workout, or on any other page. */
export type HelpPlace = "workout" | "page";

/**
 * The catalogue for an open sheet, loaded on demand (RD-A5-52). The sheet's
 * explanation never waits for it; only article text does.
 */
function useHelpCatalog() {
  const [mod, setMod] = useState<HelpCatalogModule | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadHelpCatalog().then(
      (m) => {
        if (!live) return;
        setMod(m);
        setFailed(false);
      },
      () => {
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [attempt]);
  return {
    mod,
    failed,
    retry: () => {
      setFailed(false);
      setAttempt((a) => a + 1);
    },
  };
}

/**
 * An article as a help sheet shows it. In the app shell the two web-only
 * billing articles are never reached (RD-A5-86); a sheet has no purchase
 * context, so it leaves them out everywhere (RD-A5-98).
 */
const sheetArticle = (mod: HelpCatalogModule | null, id: string) =>
  mod ? mod.webHelpArticle(id, true) : null;

/** A 36 px capsule with a 44 px target (design §12; the sheet's ✕ and back). */
function Capsule({
  label,
  onClick,
  children,
  asClose = false,
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
  asClose?: boolean;
}) {
  const button = (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="group grid size-11 shrink-0 place-items-center rounded-full"
    >
      <span
        aria-hidden
        className="grid size-9 place-items-center rounded-full bg-surface-raised text-text-secondary ring-1 ring-edge ring-inset group-hover:text-foreground [&_svg]:size-[18px]"
      >
        {children}
      </span>
    </button>
  );
  return asClose ? (
    <DialogPrimitive.Close asChild>{button}</DialogPrimitive.Close>
  ) : (
    button
  );
}

/** The sheet's closing action: the workout's "Back to the set", else Done. */
function CloseAction({ place }: { place: HelpPlace }) {
  return (
    <DialogPrimitive.Close asChild>
      <Button size="lg" className="w-full" data-help-close="">
        {place === "workout" ? HELP_COPY.backToSet : HELP_COPY.done}
      </Button>
    </DialogPrimitive.Close>
  );
}

/** A row that opens an article inside the sheet (CX1's article row, Related). */
function ArticleRow({
  article,
  icon,
  onOpen,
}: {
  article: HelpArticle | null;
  icon: "readGuide" | "helpArticle";
  onOpen: () => void;
}) {
  const sub = article
    ? `${HELP_COPY.helpArticle} · ${HELP_COPY.min(readingMinutes(article, "web"))}`
    : HELP_COPY.helpArticle;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={article ? `${article.title}, ${sub}` : HELP_COPY.helpArticle}
      data-help-article-row={article?.id ?? ""}
      className="layered-card flex min-h-14 w-full items-center gap-3 rounded-card px-4 py-3 text-left hover:bg-surface-raised"
    >
      <IconTile icon={HELP_ICONS[icon]} />
      <span className="grid min-w-0 flex-1 gap-0.5">
        {article ? (
          <span className={ROW_TITLE}>{article.title}</span>
        ) : (
          <Skeleton
            aria-hidden
            className="h-[22px] w-48 max-w-full bg-surface-raised motion-reduce:animate-none"
          />
        )}
        <span className="text-[13px] leading-[18px] text-text-secondary">
          {sub}
        </span>
      </span>
      <HELP_ICONS.disclosure
        aria-hidden
        className="size-4 shrink-0 text-text-secondary"
        strokeWidth={2}
      />
    </button>
  );
}

/** "Couldn't load this guide." with Try again (the chunk failed, offline). */
function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="grid justify-items-start gap-2" role="alert">
      <p className="text-[15px] text-text-secondary">{HELP_COPY.loadFailed}</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        {HELP_COPY.tryAgain}
      </Button>
    </div>
  );
}

/** One line while an article's text loads (design §17). */
function LineSkeleton() {
  return (
    <Skeleton
      data-help-loading=""
      className="h-5 w-3/4 bg-surface-raised motion-reduce:animate-none"
    />
  );
}

const TITLE =
  "min-w-0 flex-1 pt-2 text-[22px] leading-7 font-semibold tracking-[-0.01em] text-foreground outline-none";

/**
 * HelpSheet (Overload 2.0 A5, design §12 CX1–CX3, §17, §21; spec §10.2;
 * `p3t-workoutHelp-*`, the preview's sheet, CX1 and CX2 frames,
 * `ArticleInSheet`, `RirSheet`, `DesktopDialogOverWorkout`). A real modal
 * dialog (Radix): a bottom sheet under 768 px and a centred 560 px dialog
 * above, on the solid glass surface over the scrim. Focus moves to the
 * title, stays inside, and Escape, ✕ or the closing action return it to the
 * "?" that opened it.
 *
 * Its first page is the call's explanation (CX1, from `callHelp` and the
 * call the server already returned) or a context's summary and first steps
 * (CX3). The article opens on an inner page of the same sheet, with Related
 * pushing further and Back returning; the sheet never navigates, so it shows
 * no deep link, tour or contact link (RD-A5-9). The explanation renders at
 * once; article text comes from the catalogue, loaded on demand with a
 * one-line skeleton (RD-A5-52). Reduce Motion: it appears and leaves at
 * once, with no slide, scale or fade (RD-A6-105); the surface is solid, so
 * Reduce Transparency changes nothing.
 *
 * It is rendered inside its Dialog.Root at all times, as the Layered dialog
 * is: Radix mounts the overlay and content only while open and keeps them
 * through the exit animation. The pages (their stack and the catalogue
 * load) live inside the content, so they start fresh on every open and the
 * catalogue is still requested only when a sheet opens (RD-A5-111).
 */
export function HelpSheet({
  context,
  call,
  place,
}: {
  context: HelpContextId;
  /** The call as the screen shows it (CX1); null for a CX3 context. */
  call: CallHelpInput | null;
  place: HelpPlace;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <DialogPrimitive.Portal>
      {/* A drag that starts on the scrim never pages the workout's card
          (the runner's NO_SWIPE list; React events bubble from a portal). */}
      <DialogPrimitive.Overlay
        data-help-overlay=""
        className="fixed inset-0 z-50 bg-scrim duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none!"
      />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        data-help-sheet={context}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          titleRef.current?.focus();
        }}
        className={cn(
          "fixed z-50 grid max-h-[90dvh] w-full content-start gap-4 overflow-y-auto bg-glass-solid text-foreground layered-float outline-none",
          // Under 768: a bottom sheet with a grabber.
          "inset-x-0 bottom-0 rounded-t-sheet px-5 pt-2.5 pb-[calc(1.75rem+env(safe-area-inset-bottom))]",
          // From 768: a centred dialog, 560 wide.
          "md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:max-h-[85dvh] md:w-[560px] md:max-w-[calc(100%-2rem)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[24px] md:p-6",
          // Standard motion. Under Reduce Motion the sheet appears and leaves
          // at once, as the overlay primitives do (RD-A6-93, RD-A6-105).
          "duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none!",
          "motion-safe:max-md:data-[state=closed]:slide-out-to-bottom-8 motion-safe:max-md:data-[state=open]:slide-in-from-bottom-8",
          "motion-safe:md:data-[state=closed]:zoom-out-95 motion-safe:md:data-[state=open]:zoom-in-95",
        )}
      >
        <SheetPages
          context={context}
          call={call}
          place={place}
          titleRef={titleRef}
        />
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** The sheet's pages: mounted only while the content is (RD-A5-111). */
function SheetPages({
  context,
  call,
  place,
  titleRef,
}: {
  context: HelpContextId;
  call: CallHelpInput | null;
  place: HelpPlace;
  titleRef: RefObject<HTMLHeadingElement | null>;
}) {
  const { mod, failed, retry } = useHelpCatalog();
  const [stack, setStack] = useState<string[]>([]);
  const model = call ? callHelp(call) : null;
  const firstArticleId = model?.articleId ?? HELP_CONTEXTS[context].articleId;
  const openId = stack.length > 0 ? stack[stack.length - 1] : null;

  // A new page announces itself: focus moves to its title.
  const depth = stack.length;
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    titleRef.current?.focus();
  }, [depth, titleRef]);

  const push = (id: string) => setStack((s) => [...s, id]);
  const pop = () => setStack((s) => s.slice(0, -1));

  let body: ReactNode;
  let title: ReactNode;
  if (openId) {
    const article = sheetArticle(mod, openId);
    const topic = article ? helpTopic(article.topic) : null;
    const related = article && mod ? mod.webRelatedArticles(article, true) : [];
    title = article ? article.title : HELP_COPY.helpArticle;
    body = (
      <div className="grid gap-5" data-help-sheet-article={openId}>
        {article ? (
          <>
            <p className="-mt-3 text-[13px] leading-[18px] text-text-secondary">
              {[
                topic?.title,
                HELP_COPY.minRead(readingMinutes(article, "web")),
                updatedLabel(article),
                ...(article.audience === "pro" ? [HELP_COPY.pro] : []),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <ArticleBody blocks={article.body} headingLevel={3} />
            {related.length > 0 ? (
              <section className="grid gap-2" aria-label={HELP_COPY.related}>
                <h3 className="px-1 text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase">
                  {HELP_COPY.related}
                </h3>
                {related.map((r) => (
                  <ArticleRow
                    key={r.id}
                    article={r}
                    icon="helpArticle"
                    onOpen={() => push(r.id)}
                  />
                ))}
              </section>
            ) : null}
          </>
        ) : failed ? (
          <LoadFailed onRetry={retry} />
        ) : (
          <LineSkeleton />
        )}
        <CloseAction place={place} />
      </div>
    );
  } else if (model) {
    title = model.title;
    body = (
      <div className="grid gap-4">
        <CallHelpView model={model} />
        <ArticleRow
          article={sheetArticle(mod, model.articleId)}
          icon="readGuide"
          onOpen={() => push(model.articleId)}
        />
        <CloseAction place={place} />
      </div>
    );
  } else {
    const article = sheetArticle(mod, firstArticleId);
    const steps = article ? sheetSteps(article, "web") : [];
    title = article ? article.title : HELP_CONTEXTS[context].label;
    body = (
      <div className="grid gap-4" data-help-sheet-summary={firstArticleId}>
        {article ? (
          <>
            <p className="text-base leading-6">{article.summary}</p>
            {steps.length > 0 ? <HelpSteps items={steps} /> : null}
          </>
        ) : failed ? (
          <LoadFailed onRetry={retry} />
        ) : (
          <LineSkeleton />
        )}
        <Button
          className="w-full border border-accent-edge bg-accent-soft font-semibold text-accent-text hover:brightness-95"
          onClick={() => push(firstArticleId)}
          data-help-read-full=""
        >
          <HELP_ICONS.readGuide aria-hidden />
          {HELP_COPY.readFullGuide}
        </Button>
      </div>
    );
  }

  return (
    <>
      <div
        aria-hidden
        className="mx-auto h-[5px] w-10 rounded-full bg-surface-strong md:hidden"
      />
      <div className="flex items-start gap-2">
        {openId ? (
          <Capsule label={HELP_COPY.back} onClick={pop}>
            <ChevronLeft strokeWidth={2} />
          </Capsule>
        ) : null}
        <DialogPrimitive.Title ref={titleRef} tabIndex={-1} className={TITLE}>
          {title}
        </DialogPrimitive.Title>
        <Capsule label={HELP_COPY.close} asClose>
          <HELP_ICONS.close strokeWidth={2} />
        </Capsule>
      </div>
      {body}
    </>
  );
}
