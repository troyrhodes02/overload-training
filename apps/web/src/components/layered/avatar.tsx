import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The neutral profile placeholder (design.md §5.1): a person glyph in a
 * raised circle with an edge ring. There are no photo avatars (OD-9).
 */
export function PlaceholderAvatar({
  size = 40,
  className,
}: {
  size?: 36 | 40 | 88 | 112;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full bg-surface-raised text-text-secondary ring-1 ring-edge-strong",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <UserRound
        strokeWidth={1.75}
        style={{ width: size * 0.5, height: size * 0.5 }}
      />
    </span>
  );
}

/** An 18 px accent count badge (design.md §5.1), for tabs and rows. */
export function CountBadge({ count, label }: { count: number; label: string }) {
  if (count <= 0) return null;
  return (
    <span className="inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground tabular-nums">
      <span aria-hidden>{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
