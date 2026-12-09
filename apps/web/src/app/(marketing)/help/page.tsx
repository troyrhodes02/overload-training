import { Suspense } from "react";
import { HELP_COPY } from "@overload/shared/help/copy";
import { SupportCard } from "@/components/auth/support-card";
import { HelpSearch } from "@/components/help/help-search";
import { HelpLabel, TopicGrid } from "@/components/help/help-panes";
import { PUBLIC_HELP_PAGE } from "@/components/help/help-page";
import { Skeleton } from "@/components/ui/skeleton";
import { supportEmail } from "@/lib/accounts/support-email";
import { getMarketingContext } from "@/lib/marketing/context";
import { publicPageMetadata } from "@/lib/marketing/site";

export const metadata = publicPageMetadata({
  path: "/help",
  title: "Help & guides · Overload",
  description:
    "Plain answers about Overload: logging workouts, progress and deloads, plans, goals, sharing, your account and your data.",
});

/**
 * PW1 The public Help & guides (Overload 2.0 A5, spec §10.1, §14; design §11;
 * RD-A5-10, RD-A5-11, RD-A5-23, RD-A5-51): search, the suggested questions,
 * the eight topics with their web counts, and the contact card at the bottom
 * (`#contact`). `/support` now redirects to `/help`. Static and indexable: it
 * reads the shared catalogue only, and the same HTML serves every visitor.
 * Only the contact card's variant reads the session's presence (never
 * account data), behind its own Suspense boundary, as `/support` did. No
 * personal facts and no tours; `?q=` is read only by the search island.
 */
export default function PublicHelpPage() {
  return (
    <div className={PUBLIC_HELP_PAGE}>
      <HelpSearch
        surface="public"
        base="/help"
        panes={false}
        headingAs="h1"
        fieldOnPhone
        chips
        middle={
          <div className="grid gap-2">
            <HelpLabel>{HELP_COPY.topics}</HelpLabel>
            <TopicGrid base="/help" wide />
          </div>
        }
        reading={
          <section
            id="contact"
            aria-label="Contact"
            className="grid scroll-mt-20 gap-2"
          >
            <HelpLabel>Contact</HelpLabel>
            <Suspense fallback={<ContactSkeleton />}>
              <HelpContact />
            </Suspense>
          </section>
        }
      />
    </div>
  );
}

/** The shipped contact card, by the session's presence only (RD-A5-36). */
async function HelpContact() {
  const { signedIn } = await getMarketingContext();
  return <SupportCard signedIn={signedIn} supportAddress={supportEmail()} />;
}

function ContactSkeleton() {
  return <Skeleton className="h-52 w-full max-w-[520px] rounded-card" />;
}
