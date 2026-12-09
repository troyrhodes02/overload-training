import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { SETTINGS_COPY } from "@overload/shared/settings/rows";

/** The Layered page title (`title1`), as on the tab roots. */
export const SETTINGS_TITLE =
  "text-[28px] leading-[34px] font-semibold tracking-[-0.02em] text-foreground";

/**
 * A Settings sub-page (Overload 2.0 A4 design.md §9 S1: "sub-pages use the
 * same width"): the way back to Settings, the title, an optional line under
 * it, then the page. One centred column, 720 at most.
 */
export function SettingsSubpage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section
      data-wide-page
      aria-labelledby="settings-subpage-title"
      className="mx-auto grid w-full max-w-[720px] gap-5 pb-24 md:pb-0"
    >
      <Link
        href="/settings"
        className="inline-flex min-h-11 items-center gap-1 justify-self-start text-[15px] text-accent-text hover:underline"
      >
        <ChevronLeft aria-hidden className="size-4" strokeWidth={2} />
        {SETTINGS_COPY.back}
      </Link>
      <div className="grid gap-1.5">
        <h1 id="settings-subpage-title" className={SETTINGS_TITLE}>
          {title}
        </h1>
        {intro ? (
          <p className="text-[15px] leading-[21px] text-text-secondary">
            {intro}
          </p>
        ) : null}
      </div>
      {children}
    </section>
  );
}
