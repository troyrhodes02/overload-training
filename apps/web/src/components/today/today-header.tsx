import { OverloadLockup } from "@/components/brand/overload-lockup";
import { tourAnchor } from "@/lib/tour/steps";
import { longDateLabel, splitGreeting } from "@overload/shared/today/today";

/**
 * Today's first two rows (Overload 2.0 A3; design.md §6 order 1–2): the
 * compact mark and the long date (the mark only on phones — the rail and
 * sidebar carry it at md+), then the greeting, its second clause in the
 * secondary text color. `data-brand-row` tells the shell to drop its own
 * phone header on this page, so the mark appears once.
 */
export function TodayHeader({
  greeting,
  today,
}: {
  greeting: string;
  /** The account's calendar date (IsoDate). */
  today: string;
}) {
  const [lead, rest] = splitGreeting(greeting);
  return (
    <header {...tourAnchor("today-heading")} className="space-y-2">
      <p
        data-brand-row
        className="flex h-8 items-center gap-2.5 text-[15px] text-text-secondary"
      >
        <span className="md:hidden">
          <OverloadLockup size="sm" markOnly />
        </span>
        <span>{longDateLabel(today)}</span>
      </p>
      {/* Focusable by script only: where focus lands when a card above the
          block closes under it (the Overload 2.0 invitation, A5). */}
      <h1
        data-today-heading=""
        tabIndex={-1}
        className="text-[22px] leading-[30px] tracking-[-0.02em] text-balance outline-none md:text-[32px] md:leading-10"
      >
        {lead}
        {rest ? <span className="text-text-secondary"> {rest}</span> : null}
      </h1>
    </header>
  );
}
