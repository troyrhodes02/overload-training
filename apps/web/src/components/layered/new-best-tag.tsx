import { Trophy } from "lucide-react";
import { NEW_BEST_COPY } from "@overload/shared/progression/logged-exercise-list";
import { Tag } from "./tag";

/**
 * New best (A4 design.md §4): the record pair with the trophy, blue and never
 * gold. "New best" in lists, "New best set" on a workout's card.
 */
export function NewBestTag({
  variant = "list",
  className,
}: {
  variant?: "list" | "card";
  className?: string;
}) {
  return (
    <Tag
      tone="record"
      icon={<Trophy aria-hidden strokeWidth={2} />}
      className={className}
    >
      {variant === "card" ? NEW_BEST_COPY.cardTag : NEW_BEST_COPY.tag}
    </Tag>
  );
}
