"use client";

import Link from "next/link";
import { Check, CirclePlus } from "lucide-react";
import type { ExerciseCardDto } from "@overload/shared/contracts/logging";
import {
  exerciseState,
  exerciseStatusLabel,
  targetLine,
} from "@overload/shared/logging/workout-nav";
import { WING_IT_COPY } from "@overload/shared/logging/wing-it";
import { FINISH_COPY } from "@overload/shared/logging/corrections";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/**
 * All exercises (A3 workout design §9.6): a numbered list with each
 * exercise's target and state, the current one marked; tap to jump. Add
 * exercise on a Wing-It workout, and Finish workout (which asks first).
 * Bottom sheet on phones, a side sheet from lg.
 */
export function AllExercisesSheet({
  open,
  onOpenChange,
  exercises,
  currentIndex,
  onSelect,
  addHref,
  canFinish,
  onFinish,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exercises: ExerciseCardDto[];
  currentIndex: number;
  onSelect: (index: number) => void;
  addHref: string | null;
  canFinish: boolean;
  onFinish: () => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[85dvh] max-w-lg gap-0 overflow-y-auto rounded-t-card border-edge-strong pb-[calc(1rem+env(safe-area-inset-bottom))] lg:inset-y-0 lg:right-0 lg:left-auto lg:h-full lg:max-h-none lg:w-96 lg:rounded-none lg:border-t-0 lg:border-l"
      >
        <SheetHeader className="pr-14">
          <SheetTitle className="text-[22px] leading-7">
            All exercises
          </SheetTitle>
          <SheetDescription className="sr-only">
            Choose an exercise to go to it.
          </SheetDescription>
        </SheetHeader>
        <ol className="divide-y divide-edge px-2">
          {exercises.map((e, i) => {
            const state = exerciseState(e);
            const current = i === currentIndex;
            return (
              <li key={e.loggedExerciseId}>
                <button
                  type="button"
                  aria-current={current ? "step" : undefined}
                  onClick={() => onSelect(i)}
                  className={cn(
                    "flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    current && "bg-accent-soft",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold tabular-nums",
                      state === "done"
                        ? "bg-primary text-primary-foreground"
                        : current
                          ? "ring-2 ring-primary text-accent-text"
                          : "bg-surface-raised text-text-secondary",
                    )}
                  >
                    {state === "done" ? <Check className="size-3.5" /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block truncate text-[15px] font-medium",
                        state === "not_done" && "text-text-secondary",
                      )}
                    >
                      {e.performedExerciseName}
                    </span>
                    <span className="block text-[13px] text-text-secondary tabular-nums">
                      {targetLine(e)}
                    </span>
                  </span>
                  <span className="shrink-0 text-[13px] text-text-secondary tabular-nums">
                    {current ? (
                      <span className="sr-only">Current. </span>
                    ) : null}
                    {exerciseStatusLabel(e)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="mt-3 space-y-2 px-4">
          {addHref ? (
            <Button asChild variant="secondary" className="w-full">
              <Link href={addHref}>
                <CirclePlus aria-hidden />
                {WING_IT_COPY.addExercise}
              </Link>
            </Button>
          ) : null}
          <Button className="w-full" disabled={!canFinish} onClick={onFinish}>
            {FINISH_COPY.finish}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
