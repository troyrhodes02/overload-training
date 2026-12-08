"use client";

import { useState } from "react";
import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import type { EquipmentValue } from "@overload/shared/exercises/taxonomy";
import {
  formatStep,
  stepChipLabel,
  stepSpoken,
  stepSuggestionLine,
  weightSteps,
} from "@overload/shared/logging/increments";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/**
 * The editor's − · middle · + pill (A3 workout design §9.4). Each button is
 * 44 px and names what it does. It never takes focus from a field on press
 * (the phone keyboard stays up).
 */
export function StepperPill({
  decreaseLabel,
  increaseLabel,
  onDecrease,
  onIncrease,
  canDecrease,
  canIncrease,
  disabled,
  children,
}: {
  decreaseLabel: string;
  increaseLabel: string;
  onDecrease: () => void;
  onIncrease: () => void;
  canDecrease: boolean;
  canIncrease: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const round =
    "grid size-11 shrink-0 place-items-center rounded-full text-foreground hover:bg-surface-inset focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:text-text-secondary/50";
  return (
    <div
      data-no-swipe
      className="flex min-w-0 items-center justify-between rounded-full bg-surface-inset py-0.5"
    >
      <button
        type="button"
        aria-label={decreaseLabel}
        disabled={disabled || !canDecrease}
        onPointerDown={(e) => e.preventDefault()}
        onClick={onDecrease}
        className={round}
      >
        <Minus aria-hidden className="size-4.5" />
      </button>
      {children}
      <button
        type="button"
        aria-label={increaseLabel}
        disabled={disabled || !canIncrease}
        onPointerDown={(e) => e.preventDefault()}
        onClick={onIncrease}
        className={round}
      >
        <Plus aria-hidden className="size-4.5" />
      </button>
    </div>
  );
}

/**
 * The step chip (OD-13, RD-A3-12): "± 5 lb ⌄" opens the equipment's steps.
 * Choosing one changes what − and + do; the value in the box never changes.
 * Drawn 36 px tall; its tap area is 44 px.
 */
export function StepChip({
  equipment,
  step,
  onChange,
  disabled,
}: {
  equipment: EquipmentValue | null | undefined;
  step: number;
  onChange: (step: number) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { options } = weightSteps(equipment);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={`Weight step, ${stepSpoken(step)}. Change step`}
          className="relative flex h-9 min-w-0 items-center gap-0.5 rounded-full before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] border border-edge bg-surface-raised px-2 text-[13px] font-medium whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {stepChipLabel(step)}
          <ChevronDown
            aria-hidden
            className="size-3 shrink-0 text-text-secondary"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent align="center" className="w-60 p-1.5">
        <p className="px-2.5 pt-1.5 pb-2 text-[13px] text-text-secondary">
          Step for − and +
          <br />
          {stepSuggestionLine(equipment)}
        </p>
        <div role="radiogroup" aria-label="Weight step">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={o === step}
              onClick={() => {
                onChange(o);
                setOpen(false);
              }}
              className={cn(
                "flex h-11 w-full items-center justify-between rounded-lg px-2.5 text-left text-[15px] tabular-nums hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                o === step && "bg-accent-soft text-accent-text",
              )}
            >
              {formatStep(o)} lb
              {o === step ? <Check aria-hidden className="size-4" /> : null}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
