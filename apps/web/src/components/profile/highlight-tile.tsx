import Link from "next/link";
import type { LoggedExerciseListItemDto } from "@overload/shared/contracts/exercise-history";
import { highlightTileWords } from "@overload/shared/profile/highlights";
import { PROFILE_COPY } from "@overload/shared/profile/copy";
import { cn } from "@/lib/utils";

/**
 * A Highlights tile (design §4 "Highlight tile", §6.3, §10; `p3s-me-*`,
 * `p3w-dProfile-*`; RD-B-6, RD-B-46): the lift, its best set ("180 × 8",
 * "BW × 15"), "Best set · Dec 3" with "New · " in `accentText` for a new
 * best set, and a machine's gym on a second line (your own gym on your own
 * profile). One link to the lift's exercise page in History, read as one
 * sentence. It shows the summary's Free values only: no call, no lock, no
 * Pro note (RD-B-43).
 */
export function HighlightTile({
  item,
  todayIso,
}: {
  item: LoggedExerciseListItemDto;
  todayIso: string;
}) {
  const words = highlightTileWords(item, todayIso);
  if (!words) return null;
  return (
    <Link
      href={item.historyHref}
      aria-label={words.a11y}
      data-testid="highlight-tile"
      className="layered-card grid min-h-[96px] content-start gap-1.5 rounded-card px-3.5 py-3 text-card-foreground hover:bg-surface-raised md:px-4 md:py-3.5"
    >
      <span className="truncate text-[13px] leading-[18px] text-text-secondary">
        {item.name}
      </span>
      <span className="text-[28px] leading-[34px] font-semibold tracking-[-0.02em] whitespace-nowrap tabular-nums md:text-[26px] md:leading-8">
        {words.value}
      </span>
      <span className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
        {words.isNew ? (
          <strong className="font-semibold text-accent-text">
            {PROFILE_COPY.newLabel} ·{" "}
          </strong>
        ) : null}
        {words.meta}
      </span>
      {words.gymLine ? (
        <span className="truncate text-[13px] leading-[18px] text-text-secondary">
          {words.gymLine}
        </span>
      ) : null}
    </Link>
  );
}

/** The tiles: two columns on a phone, four across from 768 px; one at 200 % zoom. */
export function HighlightTiles({
  items,
  todayIso,
  className,
}: {
  items: readonly LoggedExerciseListItemDto[];
  todayIso: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-2.5 min-[340px]:grid-cols-2 md:grid-cols-4",
        className,
      )}
    >
      {items.map((item) => (
        <HighlightTile key={item.exerciseId} item={item} todayIso={todayIso} />
      ))}
    </div>
  );
}
