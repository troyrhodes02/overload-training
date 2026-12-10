import { notFound, redirect } from "next/navigation";
import { listActiveGyms } from "@/lib/gyms/queries";
import { getWorkoutView } from "@/lib/views/workout";
import { WorkoutRunner } from "@/components/logging/workout-runner";
import type { CardProgression } from "@/components/logging/exercise-card";
import { requireAccount } from "@/lib/data/account";
import { checkPlan, logViewFailure } from "@/lib/entitlements/plan-check";
import {
  CallsFailedLine,
  PlanCheckFailed,
} from "@/components/billing/plan-check-failed";

export const metadata = { title: "Workout · Overload" };

export default async function WorkoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ loggedSessionId: string }>;
  /** Pitch 25: `?exercise=` opens the card just added to a Wing-It workout. */
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const account = await requireAccount();
  const { loggedSessionId } = await params;
  const { exercise } = await searchParams;
  // The one workout composition (Pitch 21c): the workout plus each card's
  // gated call, with the entitlement resolved once.
  // Overload 2.0 A6 (spec §8.2; RD-A6-7, RD-A6-10): Free logging never waits
  // on a plan check or a Pro read. When the plan can't be checked, or the
  // calls read fails after it resolved, the workout is read without calls
  // (the shipped skip-progression read) and one line sits under the header.
  const plan = await checkPlan(account, { route: "workout" });
  const withoutCalls = () =>
    getWorkoutView(account, loggedSessionId, { skipProgression: true });
  let view: Awaited<ReturnType<typeof getWorkoutView>>;
  let line: "plan" | "calls" | null = null;
  if (plan.status === "unknown") {
    view = await withoutCalls();
    line = "plan";
  } else {
    try {
      view = await getWorkoutView(account, loggedSessionId, {
        skipProgressionWhenComplete: true,
        entitlement: plan.entitlement,
      });
    } catch (error) {
      logViewFailure("calls", "workout", error);
      // A failure here is a Free read, and still reaches the error page.
      view = await withoutCalls();
      line = "calls";
    }
  }
  if (!view) notFound();
  const { workout } = view;
  // A finished workout is a historical record: never offer set entry or a
  // swap on it (OVE-129 / audit F-T1). Its sets are corrected from history.
  if (workout.status === "complete")
    redirect(`/history/${workout.loggedSessionId}`);

  // Derived per-occurrence progression for each card (OVE-28). Computed on read;
  // nothing is stored. Scheduled-deload weeks suppress the reactive tag here too.
  const byExercise = new Map(
    view.progression.map((p) => [p.loggedExerciseId, p.progression]),
  );
  const progression: Record<string, CardProgression> = Object.fromEntries(
    workout.exercises.map((e) => {
      const occ = byExercise.get(e.loggedExerciseId);
      const value: CardProgression = {
        tag: occ?.tag ?? null,
        recommendation: occ?.recommendation ?? null,
        // The gated qualifier (null on Free): only the call's help sheet reads it.
        rirEffect: occ?.rirEffect ?? null,
        scheduledDeloadWeek: occ?.scheduledDeloadWeek ?? false,
        historyHref: occ?.historyHref ?? null,
        locked: occ?.locked != null,
        // Pitch 21g: the server's gated number (null on Free) and its
        // not-enough-history line, as the iPhone card shows them.
        suggestion: occ?.suggestion ?? null,
        insufficientNote: occ?.insufficientNote ?? null,
      };
      return [e.loggedExerciseId, value] as const;
    }),
  );

  const gyms = await listActiveGyms(account);

  return (
    <WorkoutRunner
      // Pitch 25: remount on `?exercise=`, so the card just added opens (the
      // router otherwise keeps the runner's earlier card index).
      key={typeof exercise === "string" ? exercise : "runner"}
      workout={workout}
      activeGyms={gyms.map((g) => ({ id: g.id, name: g.name }))}
      progression={progression}
      initialExerciseId={typeof exercise === "string" ? exercise : null}
      // A Wing-It workout has no calls on any plan, so it needs no line.
      notice={
        workout.kind === "wing_it" ? null : line === "plan" ? (
          <PlanCheckFailed />
        ) : line === "calls" ? (
          <CallsFailedLine />
        ) : null
      }
    />
  );
}
