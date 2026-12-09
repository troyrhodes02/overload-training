import { HELP_SUGGESTED, helpArticle } from "@overload/shared/help/catalog";
import { HELP_COPY } from "@overload/shared/help/copy";
import type { HelpArticle } from "@overload/shared/help/types";
import { HelpSearch } from "@/components/help/help-search";
import {
  ArticleList,
  BackLink,
  HelpLabel,
  StillStuck,
  TopicGrid,
  TopicPane,
} from "@/components/help/help-panes";
import { HELP_PAGE } from "@/components/help/help-page";
import { GuidedTours } from "@/components/help/tour-cards";
import { supportEmail } from "@/lib/accounts/support-email";
import { requireAccount } from "@/lib/data/account";
import { getHelpBlockFact } from "@/lib/help/personal";
import { isAppShellRequest } from "@/lib/platform/request";

export const metadata = { title: "Help & guides · Overload" };

/**
 * HC1 Help & guides, signed in (Overload 2.0 A5, spec §10.1; design §6, §10;
 * `p3h-help-*`, `p3w-dHelp-*`): search, the suggested questions, Guided
 * tours, the eight topics with their real counts, and Still stuck?. From
 * 1024 it is three panes: topics, Suggested, and Guided tours with Still
 * stuck in the reading pane (RD-A5-34). Reached from You's "?", the sidebar
 * and rail, and Settings (Take a tour opens it at Guided tours with
 * `?section=tours`, RD-A5-19). Free: Help is never gated. In the app shell
 * the web-only billing articles are left out (RD-A5-86).
 */
export default async function HelpHomePage() {
  const account = await requireAccount();
  const [blockFact, inAppShell] = await Promise.all([
    getHelpBlockFact(account),
    isAppShellRequest(),
  ]);
  const suggested = HELP_SUGGESTED.map((s) =>
    helpArticle(s.articleId, "web"),
  ).filter((a): a is HelpArticle => a !== null);

  return (
    <section data-wide-page className={HELP_PAGE}>
      <HelpSearch
        surface="app"
        base="/you/help"
        panes
        headingAs="h1"
        back={<BackLink href="/you">You</BackLink>}
        fieldOnPhone
        chips
        topics={<TopicPane />}
        middle={
          <>
            <GuidedTours layout="row" className="mb-6 lg:hidden" />
            <div className="grid gap-2 lg:hidden">
              <HelpLabel>{HELP_COPY.topics}</HelpLabel>
              <TopicGrid base="/you/help" inAppShell={inAppShell} />
            </div>
            <div className="hidden gap-2 lg:grid">
              <HelpLabel>{HELP_COPY.suggested}</HelpLabel>
              <ArticleList
                base="/you/help"
                articles={suggested}
                label={HELP_COPY.suggested}
              />
            </div>
          </>
        }
        reading={
          <div className="grid gap-6">
            <GuidedTours layout="grid" className="hidden lg:grid" />
            <StillStuck supportAddress={supportEmail()} />
          </div>
        }
        blockFact={blockFact}
        inAppShell={inAppShell}
      />
    </section>
  );
}
