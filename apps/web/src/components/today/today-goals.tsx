import Link from "next/link";
import type { TodayGoalsDto } from "@overload/shared/contracts/views";
import { SectionLabel } from "@/components/layered/section-label";
import { GoalCard } from "@/components/goals/goal-card";
import { GoalReachedCard } from "@/components/goals/goal-reached-card";

/**
 * Today's Goals section (Overload 2.0 A3; design.md §5.2 GoalCard,
 * p3t-todayScroll-*): a reached goal first as its calm card, then up to three
 * active goals as GoalCards (shared with the Goals tab, A4 RD-A4-14). "All
 * goals" on the label. With none, one quiet link.
 */
export function TodayGoals({ goals }: { goals: TodayGoalsDto }) {
  const { reached, active, activeTotal } = goals;
  return (
    <section aria-label="Goals" className="space-y-3">
      <div>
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
          {active.map((g) => (
            <li key={g.goalId}>
              <GoalCard goal={g} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
