import Link from "next/link";
import { Plus, Target } from "lucide-react";
import type {
  ActiveGoalDto,
  GoalReachedDto,
} from "@overload/shared/contracts/goals";
import { GOALS_COPY } from "@overload/shared/goals/goal-card";
import { Button } from "@/components/ui/button";
import { GroupedList, Row } from "@/components/layered/grouped-list";
import { StickyActions } from "@/components/plan/plan-bits";
import { tourAnchor } from "@/lib/tour/steps";
import { GoalCard } from "./goal-card";
import { GoalReachedCard } from "./goal-reached-card";

export const GOALS_TITLE =
  "text-[28px] leading-[34px] font-semibold tracking-[-0.02em] text-foreground";

/**
 * G1 Goals (Overload 2.0 A4 design.md §8 G1; `p3x-rings-*`, preview
 * `GoalsRoot`): the title with New goal inline from `md`, the calm reached
 * cards full width, the active goals as GoalCards (two columns from 1024),
 * the Goal history row with its count, and New goal at thumb reach on phones.
 * With no goal at all, one card says so and offers New goal. All numbers
 * arrive from the page's reads.
 */
export function GoalsOverview({
  reached,
  goals,
  historyCount,
}: {
  reached: GoalReachedDto[];
  goals: ActiveGoalDto[];
  historyCount: number;
}) {
  const empty = goals.length === 0 && reached.length === 0;
  return (
    <section
      data-wide-page
      className="grid gap-4 pb-24 md:pb-0"
      aria-labelledby="goals-title"
    >
      <div className="flex items-center justify-between gap-3">
        <h1
          id="goals-title"
          className={GOALS_TITLE}
          {...tourAnchor("page-goals")}
        >
          {GOALS_COPY.title}
        </h1>
        {empty ? null : (
          <Button asChild className="hidden md:inline-flex">
            <Link href="/goals/new">
              <Plus aria-hidden />
              {GOALS_COPY.newGoal}
            </Link>
          </Button>
        )}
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

      {empty ? (
        <div className="layered-card grid justify-items-center gap-1 rounded-card px-6 py-7 text-center">
          <Target
            aria-hidden
            strokeWidth={1.75}
            className="size-6 text-text-secondary"
          />
          <p className="mt-2 text-base font-semibold">
            {GOALS_COPY.emptyTitle}
          </p>
          <p className="mb-3 text-[15px] text-text-secondary">
            {GOALS_COPY.emptyBody}
          </p>
          <Button asChild>
            <Link href="/goals/new">{GOALS_COPY.newGoal}</Link>
          </Button>
        </div>
      ) : goals.length > 0 ? (
        <ul aria-label="Active goals" className="grid gap-3 lg:grid-cols-2">
          {goals.map((g) => (
            <li key={g.goalId}>
              <GoalCard goal={g} />
            </li>
          ))}
        </ul>
      ) : null}

      {historyCount > 0 ? (
        <GroupedList className="mt-1">
          <Row
            href="/goals/history"
            title={GOALS_COPY.history}
            label={`${GOALS_COPY.history}, ${historyCount}`}
            trail={
              <span className="text-[15px] text-text-secondary tabular-nums">
                {historyCount}
              </span>
            }
          />
        </GroupedList>
      ) : null}

      {/* Thumb reach on phones (design.md G1); inline in the title row from md. */}
      {empty ? null : (
        <div className="md:hidden">
          <StickyActions>
            <Button asChild size="lg" className="w-full">
              <Link href="/goals/new">
                <Plus aria-hidden />
                {GOALS_COPY.newGoal}
              </Link>
            </Button>
          </StickyActions>
        </div>
      )}
    </section>
  );
}
