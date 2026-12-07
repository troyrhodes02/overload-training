import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The Layered card (Overload 2.0 design.md §5.1): the surface with the dark
 * top gradient (flat white in light), an inner highlight, the strong edge and
 * the card elevation, at the card radius (20). `hero` adds the top light line
 * that marks Today's workout card and the Spotlight.
 */
export function LayeredCard({
  className,
  hero = false,
  ...props
}: ComponentProps<"div"> & { hero?: boolean }) {
  return (
    <div
      data-slot="layered-card"
      className={cn(
        "layered-card relative rounded-card p-4 text-card-foreground",
        className,
      )}
      {...props}
    >
      {hero ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-linear-to-r from-transparent via-accent-text to-transparent opacity-80"
        />
      ) : null}
      {props.children}
    </div>
  );
}

/**
 * The inset panel (design.md §5.1): the raised surface with an inner edge, at
 * the panel radius (16). The recommendation, the current set and next time.
 * `current` marks the set being entered: the accent edge and its glow.
 */
export function Panel({
  className,
  current = false,
  ...props
}: ComponentProps<"div"> & { current?: boolean }) {
  return (
    <div
      data-slot="panel"
      className={cn(
        "layered-panel rounded-panel p-3.5",
        current && "bg-accent-soft shadow-glow-current ring-1 ring-accent-edge",
        className,
      )}
      {...props}
    />
  );
}
