import type { EarlierBlock } from "@overload/shared/contracts/history";
import { HISTORY_COPY } from "@overload/shared/progression/logged-exercise-list";
import { GroupedList, Row } from "@/components/layered/grouped-list";

/** Earlier blocks (A4 design.md §6 H1): a grouped list, name and range. */
export function EarlierBlocks({ blocks }: { blocks: EarlierBlock[] }) {
  if (blocks.length === 0) return null;
  return (
    <nav aria-labelledby="earlier-blocks" className="grid gap-2">
      <h2
        id="earlier-blocks"
        className="px-1 text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase"
      >
        {HISTORY_COPY.earlierBlocks}
      </h2>
      <GroupedList>
        {blocks.map((b) => (
          <Row
            key={b.mesocycleId}
            href={`/history?week=${b.weekStart}`}
            title={b.name}
            subtitle={b.rangeLabel}
          />
        ))}
      </GroupedList>
    </nav>
  );
}
