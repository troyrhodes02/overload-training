import type { DayMarkKind } from "@overload/shared/history/calendar";
import { cn } from "@/lib/utils";

/**
 * One History Calendar day mark (Pitch 26, design §3): a shape and a token,
 * so no state depends on color. Decorative: the cell's label and the day
 * panel say everything in words.
 */
export function DayMark({
  kind,
  className,
}: {
  kind: DayMarkKind;
  className?: string;
}) {
  const base = "inline-block shrink-0";
  switch (kind) {
    case "workout":
      return (
        <span
          aria-hidden
          className={cn(base, "size-1.5 rounded-full bg-foreground", className)}
        />
      );
    case "wing_it":
      return (
        <span
          aria-hidden
          className={cn(base, "size-1.5 rounded-[1px] bg-primary", className)}
        />
      );
    case "in_progress":
      return (
        <span
          aria-hidden
          className={cn(
            base,
            "size-1.5 rounded-full border-2 border-primary",
            className,
          )}
        />
      );
    case "planned":
      return (
        <span
          aria-hidden
          className={cn(
            base,
            "size-1.5 rounded-full border border-muted-foreground",
            className,
          )}
        />
      );
    case "skipped":
      return (
        <span
          aria-hidden
          className={cn(base, "h-px w-2 bg-muted-foreground", className)}
        />
      );
    case "cardio":
      return (
        <span
          aria-hidden
          className={cn(
            base,
            "size-0 border-x-[3px] border-b-[6px] border-x-transparent border-b-muted-foreground",
            className,
          )}
        />
      );
  }
}
