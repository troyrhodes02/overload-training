"use client";

import Link from "next/link";
import { useRef, type KeyboardEvent } from "react";
import { Lock } from "lucide-react";
import { LOCK_COPY } from "@overload/shared/entitlements/copy";
import { cn } from "@/lib/utils";

export type Segment = {
  key: string;
  label: string;
  /** Link mode: the segment's own URL (History's Workouts · Calendar · Exercises). */
  href?: string;
  /** A Pro segment on a Free account: a lock, still choosable (it explains). */
  locked?: boolean;
};

const itemClass = (selected: boolean) =>
  cn(
    "relative inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] px-3 text-[15px] leading-5 font-semibold whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']",
    selected
      ? "bg-surface text-foreground ring-1 ring-edge-strong"
      : "text-text-secondary hover:text-foreground",
  );

/**
 * The Layered segmented control (design.md §5.1; A4 §15). Two modes:
 * links, for segments that are URLs (a nav whose current item carries
 * `aria-current`), or a tablist for in-page state (← → move the choice).
 * 36 tall inside a 44 hit row (each option's hit area is the full 44 row,
 * A6 RD-A6-92); no glow on the selected segment (OD-15).
 */
export function SegmentedControl({
  segments,
  value,
  label,
  onChange,
  className,
}: {
  segments: readonly Segment[];
  value: string;
  label: string;
  onChange?: (key: string) => void;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const shell = cn(
    "flex min-h-11 items-center gap-1 rounded-control bg-surface-raised p-1 ring-1 ring-edge ring-inset",
    className,
  );
  const lockIcon = (
    <Lock aria-hidden strokeWidth={2} className="size-3.5 shrink-0" />
  );

  if (segments.every((s) => s.href)) {
    return (
      <nav aria-label={label} className={shell}>
        {segments.map((s) => (
          <Link
            key={s.key}
            href={s.href as string}
            aria-current={s.key === value ? "page" : undefined}
            className={itemClass(s.key === value)}
          >
            {s.locked ? lockIcon : null}
            {s.label}
          </Link>
        ))}
      </nav>
    );
  }

  const move = (e: KeyboardEvent, i: number) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + segments.length) % segments.length;
    refs.current[next]?.focus();
    onChange?.(segments[next].key);
  };
  return (
    <div role="tablist" aria-label={label} className={shell}>
      {segments.map((s, i) => (
        <button
          key={s.key}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          aria-selected={s.key === value}
          tabIndex={s.key === value ? 0 : -1}
          onClick={() => onChange?.(s.key)}
          onKeyDown={(e) => move(e, i)}
          className={itemClass(s.key === value)}
        >
          {s.locked ? lockIcon : null}
          {s.label}
          {s.locked ? (
            <span className="sr-only">{LOCK_COPY.spokenSuffix}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
