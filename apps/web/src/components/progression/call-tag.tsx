import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import type { ProgressionTag } from "@overload/shared/progression/types";
import { Tag } from "@/components/layered/tag";

/**
 * The engine's call as a Layered tag (Overload 2.0 A3; icons from the shared
 * map: progress, deload, holdFlat). Nothing for a plain hold, insufficient
 * history, or a scheduled-deload week, as the shipped ProgressTag.
 */
export function CallTag({ tag }: { tag: ProgressionTag | null }) {
  if (tag === "progress")
    return (
      <Tag tone="progress" icon={<TrendingUp aria-hidden strokeWidth={2} />}>
        Progress
      </Tag>
    );
  if (tag === "deload")
    return (
      <Tag tone="deload" icon={<TrendingDown aria-hidden strokeWidth={2} />}>
        Deload
      </Tag>
    );
  if (tag === "stalled")
    return (
      <Tag tone="deload" icon={<Minus aria-hidden strokeWidth={2} />}>
        Hold — trend flat
      </Tag>
    );
  return null;
}
