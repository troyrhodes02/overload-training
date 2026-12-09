"use client";

import { useState, type ReactNode } from "react";
import { Check, ChevronRight } from "lucide-react";
import type { CardioOccurrenceDto } from "@/lib/cardio/queries";
import {
  CardioLogDialog,
  LogCardioButton,
  plannedComparison,
} from "@/components/cardio/cardio-log-dialog";

/**
 * One cardio line in the week at a glance (Cardio Logging design Screen 6).
 * Logged → ✓ the actual activity and minutes (plus the plan, muted, when they
 * differ), tap to correct. Missed → muted "Missed" and an optional Log — a
 * fact, never a prompt. Today → Log. Later → "Upcoming". No colour beyond
 * foreground and muted; no delete anywhere.
 */
export function CardioHistoryLine({
  entry,
  lead,
}: {
  entry: CardioOccurrenceDto;
  /** The row's date column (Overload 2.0 A4: History's Layered rows). */
  lead: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const shown = entry.log ?? entry.planned;
  const comparison = plannedComparison(entry);
  // Second line: the plan when the record differs, or "Missed" — kept off the
  // first line so the activity never truncates at phone width.
  const note = comparison ?? (entry.state === "missed" ? "Missed" : null);

  const body = (
    <>
      <span className="shrink-0">{lead}</span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-base leading-[22px] font-semibold">Cardio</span>
        <span className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
          {shown.type} · {shown.durationMin} min
          {note ? ` · ${note}` : ""}
        </span>
      </span>
    </>
  );

  if (entry.state === "complete") {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Edit cardio: ${shown.type}, ${shown.durationMin} minutes, ${entry.dateLabel}`}
          className="flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
        >
          {body}
          <span className="flex items-center gap-1 text-text-secondary">
            <Check aria-hidden className="size-4" />
            <span className="sr-only">Logged</span>
            <ChevronRight aria-hidden className="size-4" />
          </span>
        </button>
        {open && (
          <CardioLogDialog
            key={`${shown.type}-${shown.durationMin}`}
            open={open}
            onOpenChange={setOpen}
            entry={entry}
          />
        )}
      </>
    );
  }

  return (
    <div className="flex min-h-11 items-center gap-3 px-4 py-3">
      {body}
      {entry.state === "upcoming" ? (
        <span className="text-[13px] text-text-secondary">Upcoming</span>
      ) : (
        <LogCardioButton entry={entry} variant="ghost" className="px-3">
          Log
        </LogCardioButton>
      )}
    </div>
  );
}
