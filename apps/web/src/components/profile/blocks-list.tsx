import Link from "next/link";
import { Layers } from "lucide-react";
import type { MesocycleSummaryDto } from "@overload/shared/contracts/plan";
import { PROFILE_COPY } from "@overload/shared/profile/copy";
import { blockMetaLine } from "@overload/shared/profile/blocks";
import { GroupedList, IconTile, Row } from "@/components/layered/grouped-list";
import { Tag } from "@/components/layered/tag";
import { Button } from "@/components/ui/button";

/**
 * One block (design §6.4; `p3w-dProfile-*`): the layers tile, the name, its
 * meta line ("Week 4 of 6 · Upper/lower · 4 sessions", RD-B-48), a neutral
 * status tag and a chevron. Opens the block on Plan.
 */
export function BlockRow({
  block,
  todayIso,
  finishedWorkouts,
}: {
  block: MesocycleSummaryDto;
  todayIso: string;
  /** Finished workouts in this block; undefined when the summary failed. */
  finishedWorkouts: number | undefined;
}) {
  const tag =
    PROFILE_COPY.blockTags[
      block.status === "active"
        ? "active"
        : block.status === "draft"
          ? "draft"
          : "archived"
    ];
  return (
    <Row
      href={`/plan/${block.id}`}
      lead={<IconTile icon={Layers} />}
      title={block.name}
      subtitle={blockMetaLine(block, todayIso, finishedWorkouts)}
      trail={<Tag tone="neutral">{tag}</Tag>}
    />
  );
}

/**
 * The Blocks list (design §6.4): one grouped card in `orderBlocks` order, or
 * "No blocks yet." with Build a block. `blockWorkouts` is the summary's
 * finished workouts per block; null when the summary failed, so an archived
 * line leaves its count out rather than show a zero.
 */
export function BlocksList({
  blocks,
  todayIso,
  blockWorkouts,
}: {
  blocks: readonly MesocycleSummaryDto[];
  todayIso: string;
  blockWorkouts: Record<string, number> | null;
}) {
  if (blocks.length === 0) {
    return (
      <div className="grid justify-items-center gap-3.5 px-2 py-7 text-center">
        <p className="text-sm leading-5 text-text-secondary">
          {PROFILE_COPY.blocksEmpty}
        </p>
        <Button asChild size="sm">
          <Link href="/plan">{PROFILE_COPY.buildBlock}</Link>
        </Button>
      </div>
    );
  }
  return (
    <GroupedList>
      {blocks.map((b) => (
        <BlockRow
          key={b.id}
          block={b}
          todayIso={todayIso}
          finishedWorkouts={
            blockWorkouts === null ? undefined : (blockWorkouts[b.id] ?? 0)
          }
        />
      ))}
    </GroupedList>
  );
}
