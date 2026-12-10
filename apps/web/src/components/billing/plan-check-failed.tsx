"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { PLAN_CHECK_COPY } from "@overload/shared/entitlements/copy";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Overload 2.0 A6 F1 — the plan-check line (design §4 and §7; spec §8.3;
 * RD-A6-7, RD-A6-8, RD-A6-37). Shown once per page when the server could not
 * check the plan: the page around it renders every Free part and no Pro
 * part. It names no plan and carries no icon (neither a lock nor sparkles):
 * nothing is known to be locked. The contract's Note: `surfaceRaised` with an
 * `edgeStrong` ring, the preview's 14 px corners. Retry re-reads the page
 * (`router.refresh()`), and never changes anything on the server.
 *
 * `compact` lays the words and Retry in one row (Plan & Billing's plan card,
 * as `preview.tsx` draws it).
 */
export function PlanCheckFailed({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div
      role="status"
      data-testid="plan-check-failed"
      className={cn(
        "flex rounded-[14px] bg-surface-raised p-3.5 text-foreground ring-1 ring-edge-strong ring-inset",
        compact
          ? "flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:gap-3"
          : "flex-col items-start gap-2.5",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-[15px] leading-[21px] font-medium tracking-[-0.01em]">
          {PLAN_CHECK_COPY.title}
        </p>
        <p className="text-sm leading-5 text-text-secondary">
          {PLAN_CHECK_COPY.body}
        </p>
      </div>
      <Button
        variant="secondary"
        className="shrink-0"
        disabled={pending}
        onClick={() => start(() => router.refresh())}
      >
        {pending ? PLAN_CHECK_COPY.retrying : PLAN_CHECK_COPY.retry}
      </Button>
    </div>
  );
}

/**
 * A6 (RD-A6-10): the plan resolved but the page's calls read failed, on
 * Today, the workout and the summary. The page renders without calls, as the
 * shipped calls-failed line reads (design §4): `callout` in `textSecondary`
 * and a 44 px Retry. Names no plan, so it is never a lock or a note.
 */
export function CallsFailedLine({ className }: { className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div
      role="status"
      data-testid="calls-failed"
      className={cn(
        "flex min-h-11 items-center gap-2 text-sm leading-5 text-text-secondary",
        className,
      )}
    >
      <span className="min-w-0 flex-1">{PLAN_CHECK_COPY.workoutCalls}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() => start(() => router.refresh())}
        className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3.5 text-[15px] font-semibold text-accent-text hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:text-text-secondary"
      >
        {pending ? PLAN_CHECK_COPY.retrying : PLAN_CHECK_COPY.retry}
      </button>
    </div>
  );
}
