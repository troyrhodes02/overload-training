import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ImageIcon, PencilLine } from "lucide-react";
import { summaryHeader } from "@overload/shared/logging/workout-nav";
import { EDIT_COPY } from "@overload/shared/logging/corrections";
import { requireAccount } from "@/lib/data/account";
import { getLoggedWorkoutDetail } from "@/lib/logging/queries";
import { getSessionProgressionSummary } from "@/lib/progression/queries";
import { getSessionGoalSummary } from "@/lib/goals/queries";
import { checkPlan, logViewFailure } from "@/lib/entitlements/plan-check";
import {
  CallsFailedLine,
  PlanCheckFailed,
} from "@/components/billing/plan-check-failed";
import type { SessionProgressionSummaryDto } from "@/lib/progression/queries";
import { LayeredCard } from "@/components/layered/card";
import { Ring } from "@/components/layered/ring";
import { SectionLabel } from "@/components/layered/section-label";
import { CallTag } from "@/components/progression/call-tag";
import { UpgradeNote } from "@/components/billing/upgrade-note";
import { Button } from "@/components/ui/button";
import { WorkoutShareMenu } from "@/components/sharing/workout-share-menu";
import { cn } from "@/lib/utils";
import { AddedTag } from "@/components/workout/added-tag";
import { NewBestSetCard } from "@/components/history/new-best-set-card";

export const metadata = { title: "Workout complete · Overload" };

/**
 * The web workout summary (Overload 2.0 A3 workout, design §9.8; RD-A3-17;
 * the iPhone's S1, Pitch 21g). What was saved, as History records it, and,
 * for Pro, what each lift means for next time. Read only: opening it never
 * finishes the workout again or writes anything. Every read is the acting
 * account's (another account's workout is not found), and the calls are the
 * gated summary: a Free account gets the one note and no call.
 */
export default async function WorkoutSummaryPage({
  params,
}: {
  params: Promise<{ loggedSessionId: string }>;
}) {
  const account = await requireAccount();
  const { loggedSessionId } = await params;
  // Overload 2.0 A6 (spec §8.2; RD-A6-7, RD-A6-10): the plan is checked
  // with the record. When it can't be, the gated summary is never read; when
  // the summary read fails after it resolved, the page renders without
  // calls. Sets, new bests and goals show either way, with one line in the
  // calls' place.
  const [detail, plan] = await Promise.all([
    getLoggedWorkoutDetail(account, loggedSessionId),
    checkPlan(account, { route: "summary" }),
  ]);
  if (!detail) notFound();
  // Still open: it is continued in the workout, not summarized.
  if (detail.finished === false) redirect(`/log/${detail.loggedSessionId}`);
  // A Wing-It workout has no calls on any plan (RD-A6-60): no gated read,
  // and no line, whatever the plan check said (RD-A6-67).
  const wingIt = detail.kind === "wing_it";
  const [read, goals] = await Promise.all([
    plan.status === "resolved" && !wingIt
      ? getSessionProgressionSummary(account, detail.loggedSessionId, {
          entitlement: plan.entitlement,
        }).then(
          (s): { ok: true; summary: SessionProgressionSummaryDto | null } => ({
            ok: true,
            summary: s,
          }),
          (error: unknown): { ok: false } => {
            logViewFailure("calls", "summary", error);
            return { ok: false };
          },
        )
      : null,
    getSessionGoalSummary(account, detail.loggedSessionId),
  ]);
  const summary = read?.ok ? read.summary : null;
  const line: "plan" | "calls" | null = wingIt
    ? null
    : plan.status === "unknown"
      ? "plan"
      : read?.ok
        ? null
        : "calls";
  const lineEl =
    line === "plan" ? (
      <PlanCheckFailed />
    ) : line === "calls" ? (
      <CallsFailedLine />
    ) : null;
  const header = summaryHeader(detail);
  const hasSets = detail.exercises.some((e) => e.sets.length > 0);
  // A4 (design §10, RD-A4-22): each lift that set a new best set, on the
  // records' rule (the record's optional `newBestSet`; absent from an older
  // server or an unfinished workout, so nothing shows then).
  const newBests = detail.exercises.flatMap((e) =>
    e.newBestSet ? [{ exercise: e, best: e.newBestSet }] : [],
  );

  // Pair each recorded exercise with its next-time call: in order AND by
  // performed exercise, so a mismatch shows no call, never another lift's.
  const calls =
    summary && !summary.scheduledDeloadWeek && !summary.locked
      ? summary.exercises
      : [];
  const rows = detail.exercises
    .filter((e) => e.sets.length > 0)
    .map((e, i) => {
      const c = calls[i];
      return {
        exercise: e,
        call: c && c.performedExerciseId === e.exerciseId ? c : null,
      };
    });

  return (
    <section aria-labelledby="summary-title" className="space-y-5">
      <div className="flex justify-end">
        <Button asChild variant="secondary" className="rounded-full px-5">
          <Link href="/">Done</Link>
        </Button>
      </div>
      <div className="flex items-center gap-4">
        <Ring
          value={
            header.ring.planned > 0 ? header.ring.done / header.ring.planned : 0
          }
          label={header.ring.value}
          sublabel={header.ring.of}
          ariaLabel={header.ring.ariaLabel}
          size={88}
        />
        <div className="min-w-0">
          <h1
            id="summary-title"
            className="text-[28px] leading-[34px] font-semibold tracking-[-0.02em]"
          >
            {header.title}
          </h1>
          <p className="text-[15px] text-text-secondary tabular-nums">
            {header.meta}
          </p>
        </div>
      </div>

      {newBests.length > 0 ? (
        <div
          className={cn("grid gap-3", newBests.length > 1 && "md:grid-cols-2")}
        >
          {newBests.map(({ exercise: e, best }) => (
            <NewBestSetCard
              key={e.loggedExerciseId}
              exerciseName={e.performedName}
              best={best}
              referenceIso={detail.dateIso}
              cardHref={`/cards/set/${best.loggedSetId}`}
            />
          ))}
        </div>
      ) : null}

      {hasSets ? (
        <div className="space-y-2">
          <SectionLabel>Next time</SectionLabel>
          {lineEl ? (
            lineEl
          ) : summary?.locked ? (
            <UpgradeNote
              surface="day-complete"
              message="What to do next time on each lift, and why, is part of Pro."
            />
          ) : summary?.scheduledDeloadWeek ? (
            <p className="text-[15px] text-text-secondary">
              Deload week — recovery, not a verdict.
            </p>
          ) : null}
          <LayeredCard className="divide-y divide-edge p-0">
            {rows.map(({ exercise: e, call }) => (
              <div key={e.loggedExerciseId} className="space-y-1 px-4 py-3">
                {/* A3b (design §5): added to this workout only. */}
                {e.added ? <AddedTag /> : null}
                <p className="text-[15px] font-medium">
                  <Link
                    href={e.historyHref}
                    className="underline-offset-4 hover:underline"
                  >
                    {e.performedName}
                  </Link>
                </p>
                {call?.recommendation ? (
                  <>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <CallTag tag={call.tag} />
                      <span
                        className={cn(
                          "text-[15px] tabular-nums",
                          call.recommendation.tone === "strong"
                            ? "font-semibold"
                            : "text-text-secondary",
                        )}
                      >
                        {call.recommendation.action}
                      </span>
                    </p>
                    <p className="text-[13px] text-text-secondary tabular-nums">
                      {call.recommendation.evidence}
                    </p>
                  </>
                ) : (
                  <p className="text-[13px] text-text-secondary tabular-nums">
                    {e.sets.length} {e.sets.length === 1 ? "set" : "sets"}
                  </p>
                )}
              </div>
            ))}
          </LayeredCard>
        </div>
      ) : (
        lineEl
      )}

      {goals.length > 0 ? (
        <div className="space-y-2">
          <SectionLabel>Goals</SectionLabel>
          <LayeredCard className="divide-y divide-edge p-0">
            {goals.map((g) => (
              <div
                key={g.goalId}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium">
                    {g.exerciseName}
                  </span>
                  <span className="block text-[13px] text-text-secondary">
                    {g.targetLabel}
                  </span>
                </span>
                <span className="shrink-0 text-[15px] font-medium tabular-nums">
                  {g.kind === "reached"
                    ? "Goal reached"
                    : g.percentBefore != null &&
                        g.percentAfter != null &&
                        g.percentBefore !== g.percentAfter
                      ? `${g.percentBefore}% → ${g.percentAfter}%`
                      : g.percentAfter != null
                        ? `${g.percentAfter}%`
                        : null}
                </span>
              </div>
            ))}
          </LayeredCard>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {hasSets ? (
          <Button asChild variant="secondary">
            <Link href={`/cards/workout/${detail.loggedSessionId}`}>
              <ImageIcon aria-hidden />
              Make a progress card
            </Link>
          </Button>
        ) : null}
        <Button asChild variant="secondary">
          <Link href={`/history/${detail.loggedSessionId}/edit`}>
            <PencilLine aria-hidden />
            {EDIT_COPY.editWorkout}
          </Link>
        </Button>
        {hasSets ? (
          <WorkoutShareMenu loggedSessionId={detail.loggedSessionId} />
        ) : null}
        <Button asChild variant="quiet">
          <Link href={`/history/${detail.loggedSessionId}`}>
            View in History
          </Link>
        </Button>
      </div>
    </section>
  );
}
