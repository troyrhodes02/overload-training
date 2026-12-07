import type { ReactNode } from "react";
import Link from "next/link";
import { exerciseHistoryHref } from "@/lib/progression/history-href";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Archive, CircleCheck, Share } from "lucide-react";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreatedToast } from "@/components/feedback/created-toast";
import { ArchiveGoalButton } from "@/components/goals/archive-goal-button";
import { GoalProgressBar } from "@/components/goals/goal-progress-bar";
import { GoalReachedCard } from "@/components/goals/goal-reached-card";
import { BackLink } from "@/components/plan/plan-bits";
import { reconcileGoalCompletionsSafely } from "@/lib/goals/goals";
import { getGoalDetail, type GoalDetailDto } from "@/lib/goals/queries";
import { requireAccount } from "@/lib/data/account";

export const metadata = { title: "Goal · Overload" };

type PageProps = {
  params: Promise<{ goalId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Goal detail (design Screen 4): the target, one floored percentage, and the
 * best qualifying session behind it — all derived on this read. Completion is
 * reconciled first (R54), so a met target shows its "Goal reached" card rather
 * than an active 100%. An archived goal shows its lifecycle outcome and NO
 * re-derived percentage (R60).
 */
export default async function GoalDetailPage({
  params,
  searchParams,
}: PageProps) {
  const account = await requireAccount();
  const [{ goalId }, sp] = await Promise.all([params, searchParams]);
  // Request-time only: reconciliation may write a completion, which must
  // never happen during a build-time prerender (and reads the clock).
  await connection();
  await reconcileGoalCompletionsSafely(account);
  const goal = await getGoalDetail(account, goalId);
  if (!goal) notFound();

  return (
    <section className="space-y-6 pb-24 md:pb-0">
      <CreatedToast show={sp.created === "1"} message="Goal set" />
      {goal.kind === "active" ? (
        <ActiveGoal goal={goal} />
      ) : (
        <ArchivedGoal goal={goal} />
      )}
    </section>
  );
}

function historyHref(goal: GoalDetailDto): string {
  // A machine goal carries its gym; a free-weight goal has none.
  return exerciseHistoryHref(
    goal.exerciseId,
    goal.gymId ? { gymId: goal.gymId } : null,
  );
}

function Heading({ goal }: { goal: GoalDetailDto }) {
  return (
    <div className="space-y-1">
      <h1 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
        {goal.exerciseName}
        {goal.exerciseArchived ? (
          <Badge variant="outline" className="text-muted-foreground">
            Exercise archived
          </Badge>
        ) : null}
      </h1>
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {goal.gymName ? (
          <>
            <span>{goal.gymName}</span>
            {goal.gymArchived ? (
              <Badge variant="outline" className="text-muted-foreground">
                Gym archived
              </Badge>
            ) : null}
            <span>· set {goal.createdLabel}</span>
          </>
        ) : (
          <span>Goal · set {goal.createdLabel}</span>
        )}
      </p>
    </div>
  );
}

function ActiveGoal({
  goal,
}: {
  goal: Extract<GoalDetailDto, { kind: "active" }>;
}) {
  return (
    <>
      <BackLink href="/goals" label="Goals" />
      <Heading goal={goal} />

      <div className="space-y-3">
        <div className="flex items-end justify-between gap-4">
          <p className="text-2xl font-semibold tabular-nums tracking-tight">
            {goal.targetLabel}
          </p>
          {goal.percent != null ? (
            <p className="text-4xl font-semibold tabular-nums tracking-tight">
              {goal.percent}%
            </p>
          ) : null}
        </div>
        {goal.percent != null ? (
          <GoalProgressBar percent={goal.percent} />
        ) : (
          <p className="text-sm text-muted-foreground">
            No performance recorded yet
            {goal.gymName ? ` at ${goal.gymName}` : ""}.
          </p>
        )}
      </div>

      <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-2 text-sm tabular-nums">
        {goal.best ? (
          <>
            <dt className="text-muted-foreground">Best</dt>
            <dd>
              {goal.best.e1rm} lb e1RM
              <span className="block text-xs text-muted-foreground">
                from {goal.best.weightLbs} × {goal.best.reps} ·{" "}
                {goal.best.dateLabel}
              </span>
            </dd>
          </>
        ) : null}
        <dt className="text-muted-foreground">Target</dt>
        <dd>{goal.targetE1rm} lb e1RM</dd>
      </dl>

      {goal.exerciseArchived ? (
        <Alert>
          <AlertDescription>
            This exercise is archived, so new sessions won&apos;t add to this
            goal. Archive the goal when you&apos;re done with it.
          </AlertDescription>
        </Alert>
      ) : goal.gymArchived ? (
        <Alert>
          <AlertDescription>
            {goal.gymName} is archived. This goal stays measured there; archive
            it when you&apos;re done with it.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-2 border-t border-border pt-3">
        <p className="text-xs text-muted-foreground">
          {goal.gymName
            ? `Only sessions at ${goal.gymName} count toward this goal.`
            : "Best session across all gyms."}{" "}
          Epley estimate, same as the trend.
        </p>
        <Link href={historyHref(goal)} className="text-sm text-primary">
          Exercise history ›
        </Link>
      </div>

      <ThumbAction>
        <ArchiveGoalButton
          goalId={goal.goalId}
          exerciseName={goal.exerciseName}
          targetLabel={goal.targetLabel}
        />
      </ThumbAction>
    </>
  );
}

/** Thumb-reach action bar on phones (at the bottom edge); inline at md+. */
function ThumbAction({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-(--tabbar-space) z-10 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0">
      {children}
    </div>
  );
}

function ArchivedGoal({
  goal,
}: {
  goal: Extract<GoalDetailDto, { kind: "archived" }>;
}) {
  return (
    <>
      <BackLink href="/goals/history" label="Goal history" />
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
      <div className="space-y-1">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-lg font-semibold">
            {goal.exerciseName}
            {goal.exerciseArchived ? (
              <span className="font-normal text-muted-foreground">
                {" "}
                (archived)
              </span>
            ) : null}
          </h1>
          {/* Shareable Progress Cards (Pitch 28 R1, design §16.2): reached
              goals only, a compact button beside the title. */}
          {goal.outcome === "completed" ? (
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link
                href={`/cards/goal/${goal.goalId}`}
                aria-description={CARD_COPY.shareAchievementHint}
              >
                <Share aria-hidden className="size-4" />
                {CARD_COPY.shareAchievement}
              </Link>
            </Button>
          ) : null}
        </div>
        {goal.gymName ? (
          <p className="text-sm text-muted-foreground">
            {goal.gymName}
            {goal.gymArchived ? " (archived)" : ""}
          </p>
        ) : null}
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
          {goal.outcome === "completed" ? (
            <>
              <CircleCheck aria-hidden className="size-4" /> Reached{" "}
              {goal.archivedLabel}
            </>
          ) : (
            <>
              <Archive aria-hidden className="size-4" /> Archived{" "}
              {goal.archivedLabel}
            </>
          )}
        </p>
      </div>
      <p className="text-2xl font-semibold tabular-nums tracking-tight">
        {goal.targetLabel}
      </p>
      <p className="text-sm text-muted-foreground">Set {goal.createdLabel}</p>
      <div className="border-t border-border pt-3">
        <Link href={historyHref(goal)} className="text-sm text-primary">
          Exercise history ›
        </Link>
      </div>

      {goal.newGoalHref && !goal.unacknowledged ? (
        <ThumbAction>
          <Button asChild className="h-11 w-full md:w-auto">
            <Link href={goal.newGoalHref}>Set a new goal</Link>
          </Button>
        </ThumbAction>
      ) : null}
    </>
  );
}
