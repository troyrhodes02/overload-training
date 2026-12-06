"use client";

import { useRef, type KeyboardEvent } from "react";
import {
  CARD_POSITIONS,
  type CardPosition,
} from "@overload/shared/cards/content";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { cn } from "@/lib/utils";

/**
 * Pitch 28 R4 — the Position control on the web (design §18.4, RD-71): a
 * radiogroup of nine 44-pixel cells in reading order, with a roving tab
 * stop. Left and Right step through the cells in reading order, across
 * rows; Up and Down move a row; Home and End go to the first and last.
 */

/** The cell a key moves to from `index`, or null for any other key. */
export function positionForKey(key: string, index: number): number | null {
  switch (key) {
    case "ArrowRight":
      return (index + 1) % 9;
    case "ArrowLeft":
      return (index + 8) % 9;
    case "ArrowDown":
      return index + 3 < 9 ? index + 3 : index;
    case "ArrowUp":
      return index - 3 >= 0 ? index - 3 : index;
    case "Home":
      return 0;
    case "End":
      return 8;
    default:
      return null;
  }
}

export function PositionGrid({
  value,
  onChange,
  disabled,
}: {
  value: CardPosition;
  onChange: (position: CardPosition) => void;
  disabled?: boolean;
}) {
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const current = CARD_POSITIONS.indexOf(value);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const next = positionForKey(e.key, current);
    if (next === null) return;
    e.preventDefault();
    const p = CARD_POSITIONS[next]!;
    if (p !== value) onChange(p);
    cells.current[next]?.focus();
  }

  return (
    <div className="space-y-2">
      <div className="flex max-w-[9.5rem] items-center justify-between gap-3 text-sm">
        <p id="card-position-label" className="font-medium">
          {CARD_COPY.position.label}
        </p>
        <span
          className="text-muted-foreground"
          data-testid="card-position-name"
        >
          {CARD_COPY.position.names[value]}
        </span>
      </div>
      <div
        role="radiogroup"
        aria-labelledby="card-position-label"
        aria-describedby="card-position-hint"
        className="grid w-fit grid-cols-3 gap-1"
      >
        {CARD_POSITIONS.map((p, i) => {
          const on = p === value;
          const [row, col] = p.split("-");
          return (
            <button
              key={p}
              ref={(el) => {
                cells.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={CARD_COPY.position.names[p]}
              tabIndex={on ? 0 : -1}
              disabled={disabled}
              data-testid={`card-position-${p}`}
              // Clicking the shown default chooses it, so it holds across
              // templates too (review R4 #8).
              onClick={() => onChange(p)}
              onKeyDown={onKeyDown}
              className={cn(
                "flex size-11 rounded-md border p-2 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
                on
                  ? "border-primary bg-primary"
                  : "border-border bg-secondary hover:bg-accent",
                row === "top"
                  ? "items-start"
                  : row === "middle"
                    ? "items-center"
                    : "items-end",
                col === "left"
                  ? "justify-start"
                  : col === "center"
                    ? "justify-center"
                    : "justify-end",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "h-1.5 w-4 rounded-full",
                  on ? "bg-primary-foreground" : "bg-muted-foreground/50",
                )}
              />
            </button>
          );
        })}
      </div>
      <p id="card-position-hint" className="sr-only">
        {CARD_COPY.position.hint}
      </p>
    </div>
  );
}
