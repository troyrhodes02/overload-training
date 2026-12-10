import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { LOCK_COPY } from "@overload/shared/entitlements/copy";

/**
 * A record tile (A4 design.md §6 H5; RD-A4-10): the label, the value in
 * `title2` with tabular figures and its unit, and a caption. `locked` (a Pro
 * record on a Free account) shows a lock and "Part of Pro" and never a
 * number, so it cannot hint at the hidden value.
 */
export function RecordTile({
  label,
  value,
  unit,
  note,
  locked = false,
  spoken,
}: {
  label: string;
  value?: ReactNode;
  unit?: string;
  note?: ReactNode;
  locked?: boolean;
  /** "Best set, 185 pounds for 8, December 3" (design.md §17). */
  spoken?: string;
}) {
  return (
    <div
      role="group"
      aria-label={locked ? `${label}${LOCK_COPY.spokenSuffix}` : spoken}
      data-locked={locked || undefined}
      className="layered-card flex min-h-[92px] flex-col rounded-card p-3.5"
    >
      <span className="text-[13px] leading-[18px] text-text-secondary">
        {label}
      </span>
      {locked ? (
        <span className="mt-2.5 flex items-center gap-1.5 text-[15px] leading-5 text-text-secondary">
          <Lock aria-hidden strokeWidth={2} className="size-4" />
          {LOCK_COPY.tile}
        </span>
      ) : (
        <>
          <span className="mt-1.5 text-xl leading-[26px] font-semibold tabular-nums">
            {value}
            {unit ? (
              <span className="ml-1 text-[13px] font-normal text-text-secondary">
                {unit}
              </span>
            ) : null}
          </span>
          {note ? (
            <span className="mt-0.5 text-[13px] leading-[18px] text-text-secondary tabular-nums">
              {note}
            </span>
          ) : null}
        </>
      )}
    </div>
  );
}
