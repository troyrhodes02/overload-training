import type { CSSProperties } from "react";
import { UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

type AvatarSize = 28 | 36 | 40 | 88 | 96 | 112;

/**
 * The neutral profile placeholder (design.md §5.1): a person glyph in a
 * raised circle with an edge ring. There are no photo avatars (OD-9).
 *
 * Overload 2.0 B (design §4, §13; RD-B-19): `ring="accent"` is your own
 * avatar's 1.5 px `accentEdge` ring (a ring, never a glow), and `wideSize`
 * grows it from 768 px (the desktop profile header's 112).
 */
export function PlaceholderAvatar({
  size = 40,
  wideSize,
  ring = "edge",
  className,
}: {
  size?: AvatarSize;
  wideSize?: AvatarSize;
  ring?: "edge" | "accent";
  className?: string;
}) {
  const style: CSSProperties = wideSize
    ? ({
        "--avatar": `${size}px`,
        "--avatar-wide": `${wideSize}px`,
      } as CSSProperties)
    : { width: size, height: size };
  return (
    <span
      aria-hidden
      data-ring={ring}
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full bg-surface-raised text-text-secondary",
        ring === "accent"
          ? "ring-[1.5px] ring-accent-edge"
          : "ring-1 ring-edge-strong",
        wideSize && "size-(--avatar) md:size-(--avatar-wide)",
        className,
      )}
      style={style}
    >
      <UserRound strokeWidth={1.75} style={{ width: "50%", height: "50%" }} />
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
