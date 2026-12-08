import { ADDED_EXERCISE_COPY } from "@overload/shared/logging/wing-it";
import { Tag } from "@/components/layered/tag";
import { cn } from "@/lib/utils";

/**
 * Overload 2.0 A3b (design §3, §5): an exercise added to a planned workout,
 * for that workout only. The visible word is "Added"; a screen reader hears
 * "Added to this workout" once (the visible tag is hidden from it).
 */
export function AddedTag({ className }: { className?: string }) {
  return (
    <span data-testid="added-tag" className={cn("inline-flex", className)}>
      <span aria-hidden="true">
        <Tag>{ADDED_EXERCISE_COPY.tag}</Tag>
      </span>
      <span className="sr-only">{ADDED_EXERCISE_COPY.spoken}</span>
    </span>
  );
}
