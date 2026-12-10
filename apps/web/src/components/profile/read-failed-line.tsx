"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { PLAN_CHECK_COPY } from "@overload/shared/entitlements/copy";
import { PROFILE_COPY } from "@overload/shared/profile/copy";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Overload 2.0 B (design §8; RD-B-32): one read on your profile failed. Its
 * own plain line and Retry, where the part would be, and never an empty
 * state or a zero (contract §5.1). Retry re-reads the page
 * (`router.refresh()`), as A6's calls-failed line does, and changes nothing
 * on the server. The words name no plan and no other account.
 */
export function ReadFailedLine({
  message,
  className,
  testId,
}: {
  message: string;
  className?: string;
  testId?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div
      role="status"
      data-testid={testId ?? "read-failed"}
      className={cn(
        "flex min-h-11 items-center gap-2 text-sm leading-5 text-text-secondary",
        className,
      )}
    >
      <span className="min-w-0 flex-1">{message}</span>
      <Button
        variant="quiet"
        className="shrink-0 px-3.5 font-semibold text-accent-text hover:bg-accent-soft"
        disabled={pending}
        onClick={() => start(() => router.refresh())}
      >
        {pending ? PLAN_CHECK_COPY.retrying : PROFILE_COPY.retry}
      </Button>
    </div>
  );
}
