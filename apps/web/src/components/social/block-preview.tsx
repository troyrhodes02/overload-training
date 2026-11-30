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
      <p className="text-sm text-muted-foreground">
        {block.lengthWeeks} {block.lengthWeeks === 1 ? "week" : "weeks"} ·
        deload every{" "}
        {block.deloadEveryWeeks === 1
          ? "week"
          : `${block.deloadEveryWeeks} weeks`}
      </p>
      <ol className="space-y-3">
        {block.sessions.map((s, i) => (
          <li
            key={`${s.name}-${i}`}
            className="rounded-xl border border-border bg-card p-4"
          >
            <p className="text-sm text-muted-foreground">
              {s.dayOfWeek ? dayName(s.dayOfWeek) : SHARE_COPY.notScheduledDay}
            </p>
            <h3 className="font-medium">{s.name}</h3>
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
                        <span className="text-muted-foreground"> · custom</span>
                      ) : null}
                      {!e.available ? (
                        <span className="text-destructive">
                          {" "}
                          · not available
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {sharedSchemeLine(e)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                No exercises yet.
              </p>
            )}
          </li>
        ))}
      </ol>
      {block.cardio.length > 0 ? (
        <ul className="space-y-1 rounded-xl border border-border bg-card p-4 text-sm">
          {block.cardio.map((c, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span>{dayName(c.dayOfWeek)}</span>
              <span className="text-muted-foreground">
                {SHARE_COPY.cardioLine(c.type, c.durationMin)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
