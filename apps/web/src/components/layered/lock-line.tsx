import Link from "next/link";
import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { EXPLORE_PRO } from "@overload/shared/entitlements/copy";
import { UPGRADE_HREF } from "@/lib/billing/config";
import { cn } from "@/lib/utils";

/**
 * The lock line (Overload 2.0 A6 L1; design §4 and §6; spec §8.3; RD-A6-4,
 * RD-A6-47): one quiet line that marks a single withheld value. The lock (the
 * icon map's `locked`) in `textSecondary`, the words in `textSecondary`, and
 * never a dismiss: the value stays withheld whatever the lifter does. Sparkles
 * belong to the Pro note, which explains; a lock withholds.
 *
 * - plain (plan import, the trend): no fill, as `p3e-entStates-*` draws the
 *   plan-import line;
 * - `boxed` (the Spotlight): the shipped raised, ringed box, as
 *   `p3x-spotlight-*` and `p3e-freeToday-*` draw the lock inside it.
 *
 * `explore` adds the web's "Explore Pro" link (plan import only). The icon is
 * hidden from assistive technology: the words carry the meaning.
 */
export function LockLine({
  children,
  explore = false,
  boxed = false,
  className,
  testId,
}: {
  children: ReactNode;
  explore?: boolean;
  boxed?: boolean;
  className?: string;
  testId?: string;
}) {
  return (
    <span
      data-testid={testId ?? "lock-line"}
      data-boxed={boxed || undefined}
      className={cn(
        "flex items-start gap-2 text-sm leading-5 text-text-secondary",
        boxed &&
          "rounded-xl bg-surface-raised px-3 py-2.5 ring-1 ring-edge ring-inset",
        className,
      )}
    >
      <Lock aria-hidden strokeWidth={2} className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">
        {children}
        {explore ? (
          <>
            {" "}
            <Link
              href={UPGRADE_HREF}
              className="rounded-sm font-semibold text-accent-text underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {EXPLORE_PRO}
            </Link>
          </>
        ) : null}
      </span>
    </span>
  );
}
