"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { toast } from "sonner";
import { acknowledgeGoalCompletionAction } from "@/app/(app)/goals/actions";
import { GOALS_COPY } from "@overload/shared/goals/goal-card";
import { Button } from "@/components/ui/button";

/**
 * The one-time "Goal reached" acknowledgement (design Screen 6; R32–R36, R58).
 * Calm (Overload 2.0 A4 RD-A4-15): the Layered card surface with an accent
 * check, no tint — no confetti, badge, streak, sound, or animation beyond the
 * stock fade (none with Reduce Motion). Both actions acknowledge it, so it is never
 * shown as a card again. "Set a new goal" opens a BLANK target form for the
 * same lift; Overload never proposes the number.
 */
export function GoalReachedCard({
  goalId,
  exerciseName,
  gymName,
  targetLabel,
  alreadyReached,
  newGoalHref,
}: {
  goalId: string;
  exerciseName: string;
  gymName: string | null;
  targetLabel: string;
  alreadyReached: boolean;
  newGoalHref: string;
}) {
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  const [isPending, startTransition] = useTransition();

  function acknowledge(then?: () => void) {
    startTransition(async () => {
      const result = await acknowledgeGoalCompletionAction(goalId);
      if (!result.ok) {
        toast.error(result.error.message, { duration: Infinity });
        return;
      }
      if (then) then();
      else setHidden(true);
    });
  }

  if (hidden) return null;

  return (
    <div
      role="status"
      className="layered-card animate-in space-y-4 rounded-card p-4 duration-300 fade-in motion-reduce:animate-none"
    >
      <p className="flex items-center gap-1.5 text-base leading-[22px] font-semibold text-accent-text">
        <CircleCheck aria-hidden strokeWidth={2} className="size-[18px]" />
        {GOALS_COPY.reached}
      </p>
      <div className="space-y-0.5">
        <p className="text-[17px] leading-[22px] font-semibold tabular-nums">
          {exerciseName} · {targetLabel}
        </p>
        {gymName ? (
          <p className="text-[13px] text-text-secondary">{gymName}</p>
        ) : null}
        {alreadyReached ? (
          <p className="pt-1 text-[13px] text-text-secondary">
            Already reached — your best session meets this target.
          </p>
        ) : null}
      </div>
      <div className="flex gap-2">
        <Button
          className="flex-1 sm:flex-none"
          disabled={isPending}
          aria-label={`Set a new goal for ${exerciseName}`}
          onClick={() => acknowledge(() => router.push(newGoalHref))}
        >
          {GOALS_COPY.setNew}
        </Button>
        <Button
          variant="quiet"
          disabled={isPending}
          onClick={() => acknowledge()}
        >
          {GOALS_COPY.done}
        </Button>
      </div>
    </div>
  );
}
