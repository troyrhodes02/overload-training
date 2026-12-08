import Link from "next/link";
import type { RecentWorkoutDto } from "@overload/shared/contracts/views";
import { LayeredCard } from "@/components/layered/card";
import { SectionLabel } from "@/components/layered/section-label";
import { formatPlanDate } from "@overload/shared/plan/calendar";
import { recentSetsLabel } from "@overload/shared/today/today";

/**
 * Today's Recent section (Overload 2.0 A3; design.md §6 order 7,
 * p3w-dToday-*): the latest finished workouts, each a row to its History
 * detail. Nothing shows before the first finished workout.
 */
export function TodayRecent({ recent }: { recent: RecentWorkoutDto[] }) {
  if (recent.length === 0) return null;
  return (
    <section aria-labelledby="today-recent" className="space-y-3">
      <div id="today-recent">
        <SectionLabel action={{ label: "History", href: "/history" }}>
          Recent
        </SectionLabel>
      </div>
      <LayeredCard className="p-0">
        <ul className="divide-y divide-edge">
          {recent.map((w) => (
            <li key={w.loggedSessionId}>
              <Link
                href={`/history/${w.loggedSessionId}`}
                className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium">
                    {w.name}
                  </span>
                  {w.gymName ? (
                    <span className="block truncate text-[13px] text-text-secondary">
                      {w.gymName}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-right text-[13px] text-text-secondary tabular-nums">
                  <span className="block">{formatPlanDate(w.performedOn)}</span>
                  <span className="block">{recentSetsLabel(w.sets)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </LayeredCard>
    </section>
  );
}
