import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TagTone =
  "progress" | "deload" | "record" | "accent" | "attention" | "neutral";

const TONES: Record<TagTone, string> = {
  progress: "bg-progress-fill text-progress-text",
  deload: "bg-deload-fill text-deload-text",
  record: "bg-record-fill text-record-text",
  accent: "bg-accent-soft text-accent-text",
  attention: "border border-attention text-attention",
  neutral: "bg-surface-raised text-text-secondary",
};

/**
 * A Layered tag (design.md §5.1): 24 tall, a pill, 13 px semibold, from the
 * status pairs. Always words, never color alone. A plain hold has no tag.
 */
export function Tag({
  tone = "neutral",
  icon,
  children,
  className,
}: {
  tone?: TagTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap [&_svg]:size-3.5",
        TONES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}
