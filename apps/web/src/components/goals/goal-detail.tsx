import Link from "next/link";
import { Archive, CircleCheck, Share2 } from "lucide-react";
import type { GoalDetailDto } from "@overload/shared/contracts/goals";
import { CARD_COPY } from "@overload/shared/cards/copy";
import {
  GOALS_COPY,
  goalBestLine,
  goalDetailLine,
  goalOutcomeLine,
  goalRingLabel,
  goalRingSpoken,
  goalRingValue,
  goalScopeFootnote,
  goalTargetLine,
} from "@overload/shared/goals/goal-card";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/layered/card";
import { GroupedList, Row } from "@/components/layered/grouped-list";
import { Ring } from "@/components/layered/ring";
import { Tag } from "@/components/layered/tag";
import { BackLink, StickyActions } from "@/components/plan/plan-bits";
import { exerciseHistoryHref } from "@/lib/progression/history-href";
import { ArchiveGoalButton } from "./archive-goal-button";
import { GoalReachedCard } from "./goal-reached-card";

const TARGET =
  "text-[28px] leading-[34px] font-semibold tracking-[-0.02em] tabular-nums";

/** The detail ring (design.md G2): 104, its stroke in proportion. */
const DETAIL_RING = { size: 104, stroke: 7 } as const;

function historyHref(goal: GoalDetailDto): string {
  // A machine goal carries its gym; a free-weight goal has none.
  return exerciseHistoryHref(
    goal.exerciseId,
    goal.gymId ? { gymId: goal.gymId } : null,
  );
}

function ArchivedTags({ goal }: { goal: GoalDetailDto }) {
  if (!goal.exerciseArchived && !goal.gymArchived) return null;
  return (
    <span className="flex flex-wrap justify-center gap-1.5">
      {goal.exerciseArchived ? <Tag>Exercise archived</Tag> : null}
      {goal.gymArchived ? <Tag>Gym archived</Tag> : null}
    </span>
  );
}

function ExerciseHistoryRow({ goal }: { goal: GoalDetailDto }) {
  return (
    <GroupedList>
      <Row
        href={historyHref(goal)}
        title={GOALS_COPY.exerciseHistory}
        titleClassName="text-accent-text"
      />
    </GroupedList>
  );
}

/**
 * G2 Goal detail (Overload 2.0 A4 design.md §8 G2, preview `GoalDetail`):
 * an active goal leads with a 104 ring (the whole percent on one line, or
 * "—" before any performance), the target in `title1`, Best and Target rows,
 * the scope footnote, Exercise history and Archive goal (asks first). A
 * reached or archived goal shows its outcome, target and dates, Exercise
 * history, Share achievement for a reached goal, and Set a new goal when the
 * server allows one. Every number arrives from the server.
 */
export function GoalDetailView({ goal }: { goal: GoalDetailDto }) {
  return goal.kind === "active" ? (
    <ActiveGoal goal={goal} />
  ) : (
    <ArchivedGoal goal={goal} />
  );
}

function ActiveGoal({
  goal,
}: {
  goal: Extract<GoalDetailDto, { kind: "active" }>;
}) {
  return (
    <section className="grid gap-5">
      <div>
        <BackLink href="/goals" label="Goals" />
      </div>
      <div className="grid justify-items-center gap-3 text-center">
        <h1 className="text-[13px] leading-[18px] text-text-secondary">
          {goalDetailLine(goal)}
        </h1>
        <ArchivedTags goal={goal} />
        <div className="py-2">
          <Ring
            value={goalRingValue(goal.percent)}
            label={goalRingLabel(goal.percent)}
            ariaLabel={goalRingSpoken(goal.percent)}
            unmeasured={goal.percent === null}
            size={DETAIL_RING.size}
            stroke={DETAIL_RING.stroke}
          />
        </div>
        <p className={TARGET}>{goal.targetLabel}</p>
        {goal.percent === null ? (
          <p className="text-[13px] text-text-secondary">
            No performance recorded yet
            {goal.gymName ? ` at ${goal.gymName}` : ""}.
          </p>
        ) : null}
      </div>

      <div className="grid gap-2">
        <GroupedList label="Progress">
          {goal.best ? (
            <Row title={GOALS_COPY.best} subtitle={goalBestLine(goal.best)} />
          ) : null}
          <Row
            title={GOALS_COPY.target}
            subtitle={goalTargetLine(goal.targetE1rm)}
          />
        </GroupedList>
        <p className="px-1 text-[13px] text-text-secondary">
          {goalScopeFootnote(goal)}
        </p>
      </div>

      {goal.exerciseArchived ? (
        <Panel className="text-[15px]">
          This exercise is archived, so new sessions won&apos;t add to this
          goal. Archive the goal when you&apos;re done with it.
        </Panel>
      ) : goal.gymArchived ? (
        <Panel className="text-[15px]">
          {goal.gymName} is archived. This goal stays measured there; archive it
          when you&apos;re done with it.
        </Panel>
      ) : null}

      <ExerciseHistoryRow goal={goal} />

      <div className="flex justify-center">
        <ArchiveGoalButton
          goalId={goal.goalId}
          exerciseName={goal.exerciseName}
          targetLabel={goal.targetLabel}
        />
      </div>
    </section>
  );
}

function ArchivedGoal({
  goal,
}: {
  goal: Extract<GoalDetailDto, { kind: "archived" }>;
}) {
  const reached = goal.outcome === "completed";
  const newGoalHref = goal.unacknowledged ? null : goal.newGoalHref;
  return (
    <section
      className={newGoalHref ? "grid gap-5 pb-24 md:pb-0" : "grid gap-5"}
    >
      <div>
        <BackLink href="/goals/history" label="Goal history" />
      </div>
      {goal.unacknowledged ? (
        <GoalReachedCard
          goalId={goal.goalId}
          exerciseName={goal.exerciseName}
          gymName={goal.gymName}
          targetLabel={goal.targetLabel}
          alreadyReached={goal.alreadyReached}
          newGoalHref={goal.newGoalHref ?? "/goals/new"}
        />
      ) : null}
      <div className="grid justify-items-center gap-2 text-center">
        <h1 className="text-[13px] leading-[18px] text-text-secondary">
          {[goal.exerciseName, goal.gymName].filter(Boolean).join(" · ")}
        </h1>
        <ArchivedTags goal={goal} />
        <p className="flex items-center gap-1.5 text-[15px] font-medium text-text-secondary tabular-nums">
          {reached ? (
            <CircleCheck
              aria-hidden
              strokeWidth={2}
              className="size-4 text-accent-text"
            />
          ) : (
            <Archive aria-hidden strokeWidth={2} className="size-4" />
          )}
          {goalOutcomeLine(goal)}
        </p>
        <p className={TARGET}>{goal.targetLabel}</p>
        <p className="text-[13px] text-text-secondary tabular-nums">
          Set {goal.createdLabel}
        </p>
        {/* Shareable Progress Cards (Pitch 28 R1, design §16.2): reached
            goals only. */}
        {reached ? (
          <Button asChild variant="outline" size="sm" className="mt-2">
            <Link
              href={`/cards/goal/${goal.goalId}`}
              aria-description={CARD_COPY.shareAchievementHint}
            >
              <Share2 aria-hidden className="size-4" />
              {CARD_COPY.shareAchievement}
            </Link>
          </Button>
        ) : null}
      </div>

      <ExerciseHistoryRow goal={goal} />

      {newGoalHref ? (
        <StickyActions>
          <Button asChild size="lg" className="w-full md:w-auto">
            <Link href={newGoalHref}>{GOALS_COPY.setNew}</Link>
          </Button>
        </StickyActions>
      ) : null}
    </section>
  );
}
