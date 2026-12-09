import { dayName } from "@overload/shared/plan/calendar";
import type { SharedBlockDto } from "@overload/shared/contracts/sharing";
import { SHARE_COPY, sharedSchemeLine } from "@overload/shared/sharing/copy";

/**
 * A shared block as the recipient sees it (design W6): each workout with its
 * day, its exercises with sets and rep ranges, then planned cardio by day.
 */
export function BlockPreview({ block }: { block: SharedBlockDto }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-text-secondary">
        {block.lengthWeeks} {block.lengthWeeks === 1 ? "week" : "weeks"} ·
        deload every{" "}
        {block.deloadEveryWeeks === 1
          ? "week"
          : `${block.deloadEveryWeeks} weeks`}
      </p>
      <ol className="space-y-3">
        {block.sessions.map((s, i) => (
          <li key={`${s.name}-${i}`} className="layered-card rounded-card p-4">
            <p className="text-sm text-text-secondary">
              {s.dayOfWeek ? dayName(s.dayOfWeek) : SHARE_COPY.notScheduledDay}
            </p>
            <h3 className="text-[15px] font-semibold">{s.name}</h3>
            {s.exercises.length > 0 ? (
              <ul className="mt-2 space-y-1">
                {s.exercises.map((e) => (
                  <li
                    key={e.position}
                    className="flex justify-between gap-3 text-sm"
                  >
                    <span className="min-w-0">
                      {e.name}
                      {e.custom ? (
                        <span className="text-text-secondary"> · custom</span>
                      ) : null}
                      {!e.available ? (
                        <span className="text-destructive-text">
                          {" "}
                          · not available
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 tabular-nums text-text-secondary">
                      {sharedSchemeLine(e)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-text-secondary">
                No exercises yet.
              </p>
            )}
          </li>
        ))}
      </ol>
      {block.cardio.length > 0 ? (
        <ul className="layered-card space-y-1 rounded-card p-4 text-sm">
          {block.cardio.map((c, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span>{dayName(c.dayOfWeek)}</span>
              <span className="text-text-secondary">
                {SHARE_COPY.cardioLine(c.type, c.durationMin)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
