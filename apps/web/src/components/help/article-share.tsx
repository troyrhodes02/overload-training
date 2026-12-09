"use client";

import { toast } from "sonner";
import { HELP_COPY } from "@overload/shared/help/copy";
import type { HelpArticle } from "@overload/shared/help/types";
import { PUBLIC_SITE_ORIGIN } from "@overload/shared/site/origin";
import { HELP_ICONS } from "./help-icons";

/** The public URL a guide is shared as (RD-A5-22): never anything personal. */
export function publicArticleUrl(id: string): string {
  return `${PUBLIC_SITE_ORIGIN}/help/${id}`;
}

/**
 * Share this guide (design §9; spec RD-A5-22): the system share sheet where
 * the browser has one (Web Share), otherwise the link is copied with the
 * shipped toast. It shares the article's public page on the Production site,
 * whatever deployment renders it, and nothing about the lifter.
 */
export function ArticleShare({ article }: { article: HelpArticle }) {
  async function share() {
    const url = publicArticleUrl(article.id);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: article.title, url });
        return;
      } catch (error) {
        // The lifter closed the share sheet: nothing more to do.
        if (error instanceof DOMException && error.name === "AbortError")
          return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(HELP_COPY.linkCopied);
    } catch {
      // No clipboard either: the address bar still has the page.
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label={HELP_COPY.shareGuide}
      title={HELP_COPY.shareGuide}
      className="grid size-11 shrink-0 place-items-center rounded-full border border-edge-strong bg-card text-text-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <HELP_ICONS.share aria-hidden className="size-5" strokeWidth={1.75} />
    </button>
  );
}
