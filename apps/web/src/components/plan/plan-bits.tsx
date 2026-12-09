import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, CircleCheck } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Tag } from "@/components/layered/tag";
import {
  readinessIssueHref,
  readinessIssueMessage,
  type ReadinessIssue,
} from "@overload/shared/plan/readiness";
import type { MesocycleStatusValue } from "@/lib/plan/queries";
import { cn } from "@/lib/utils";

/** Draft / Active / Archived — Layered tags, words never color alone. */
export function MesocycleStatusBadge({
  status,
}: {
  status: MesocycleStatusValue;
}) {
  if (status === "active") return <Tag tone="accent">Active</Tag>;
  if (status === "draft") return <Tag>Draft</Tag>;
  return <Tag>Archived</Tag>;
}

/**
 * The thumb-reach action bar: fixed to the bottom edge on phones, inline at
 * md+. Pages that use it add bottom padding so content clears it.
 */
export function StickyActions({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-(--tabbar-space) z-10 border-t border-edge bg-canvas/95 px-4 py-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
      <div className="mx-auto w-full max-w-screen-sm md:max-w-none">
        {children}
      </div>
    </div>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center text-sm text-text-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      ‹ {label}
    </Link>
  );
}

export function SectionHeading({
  children,
  level = 2,
}: {
  children: ReactNode;
  /** Pitch 27C: the Plan Library's groups sit under its own h2. */
  level?: 2 | 3;
}) {
  const El = level === 3 ? "h3" : "h2";
  return (
    <El className="mb-2 text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase">
      {children}
    </El>
  );
}

/**
 * What stands between this plan and activation (draft), or what needs fixing
 * in the live plan (active, informational). Each row links to its fix.
 */
export function ReadinessPanel({
  mesocycleId,
  status,
  issues,
}: {
  mesocycleId: string;
  status: MesocycleStatusValue;
  issues: ReadinessIssue[];
}) {
  if (status === "archived") return null;
  if (issues.length === 0) {
    if (status === "active") return null;
    return (
      <p className="flex items-center gap-2 text-sm">
        <CircleCheck aria-hidden className="size-4 text-accent-text" />
        Ready to activate.
      </p>
    );
  }
  return (
    <Alert className="rounded-panel border-edge-strong bg-surface-raised">
      <div className="space-y-1">
        <p className="mb-1 leading-none font-medium tracking-tight">
          {status === "draft" ? "Before you can activate" : "Needs attention"}
        </p>
        {status === "active" && (
          <p className="text-sm">This plan stays active.</p>
        )}
        <ul className="-mx-1 divide-y divide-edge">
          {issues.map((issue, i) => (
            <li key={`${issue.code}-${i}`}>
              <Link
                href={readinessIssueHref(mesocycleId, issue)}
                className="flex min-h-11 items-center gap-2 rounded-sm px-1 text-sm hover:bg-surface-inset focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="flex-1">{readinessIssueMessage(issue)}</span>
                <ChevronRight
                  aria-hidden
                  className="size-4 text-text-secondary"
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Alert>
  );
}

export function MetaLine({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <p className={cn("text-sm text-text-secondary tabular-nums", className)}>
      {children}
    </p>
  );
}
