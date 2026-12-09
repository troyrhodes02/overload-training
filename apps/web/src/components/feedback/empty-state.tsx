import type { ReactNode } from "react";

/**
 * One sentence naming what's missing and at most one action
 * (overload-ui-design), on a Layered card (Overload 2.0 A4).
 */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="layered-card space-y-3 rounded-card p-6">
      <div>
        <p className="text-[15px] font-semibold">{title}</p>
        {description && (
          <p className="mt-1 text-sm text-text-secondary">{description}</p>
        )}
      </div>
      {action}
    </div>
  );
}
