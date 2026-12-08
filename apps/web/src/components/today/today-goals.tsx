import Link from "next/link";
import type { TodayGoalsDto } from "@overload/shared/contracts/views";
import { LayeredCard } from "@/components/layered/card";
import { Ring } from "@/components/layered/ring";
import { SectionLabel } from "@/components/layered/section-label";
import { GoalReachedCard } from "@/components/goals/goal-reached-card";

/**
 * Today's Goals section (Overload 2.0 A3; design.md §5.2 GoalCard,
 * p3t-todayScroll-*): a reached goal first as its calm card, then up to three
 * active goals, each a ring with its one-line percent, the target and the
 * current e1RM. "All goals" on the label. With none, one quiet link.
 */
export function TodayGoals({ goals }: { goals: TodayGoalsDto }) {
  const { reached, active, activeTotal } = goals;
  return (
    <section aria-labelledby="today-goals" className="space-y-3">
      <div id="today-goals">
        <SectionLabel
          action={{
            label:
              activeTotal > active.length
                ? `All goals (${activeTotal})`
                : "All goals",
            href: "/goals",
          }}
        >
          Goals
        </SectionLabel>
      </div>
      {reached.map((r) => (
        <GoalReachedCard
          key={r.goalId}
          goalId={r.goalId}
          exerciseName={r.exerciseName}
          gymName={r.gymName}
          targetLabel={r.targetLabel}
          alreadyReached={r.alreadyReached}
          newGoalHref={r.newGoalHref}
        />
      ))}
      {active.length === 0 ? (
        <Link
          href="/goals/new"
          className="flex min-h-11 items-center text-[15px] text-text-secondary hover:text-foreground"
        >
          No active goals. Set one ›
        </Link>
      ) : (
        <ul className="space-y-3">
          {active.map((g) => {
            const pct = g.percent;
            return (
              <li key={g.goalId}>
                <Link
                  href={`/goals/${g.goalId}`}
                  className="block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <LayeredCard className="flex items-center gap-4">
                    <Ring
                      value={(pct ?? 0) / 100}
                      label={pct === null ? "—" : `${pct}%`}
                      ariaLabel={
                        pct === null
                          ? `${g.exerciseName}: no performance recorded yet`
                          : `${g.exerciseName}: ${pct}% of the goal`
                      }
                    />
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="block truncate text-xs leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase">
                        Goal · {g.exerciseName}
                      </span>
                      <span className="block text-[17px] leading-[22px] font-semibold tabular-nums">
                        {g.targetLabel}
                      </span>
                      <span className="block text-[13px] text-text-secondary tabular-nums">
                        {g.best
                          ? `e1RM ${Math.round(g.best.e1rm)} of ${g.targetE1rm} lb`
                          : "No performance recorded yet"}
                        {g.gymName ? ` · ${g.gymName}` : ""}
                      </span>
                    </span>
                  </LayeredCard>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
