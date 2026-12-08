import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ImageIcon, PencilLine } from "lucide-react";
import { EDIT_COPY } from "@overload/shared/logging/corrections";
import { Button } from "@/components/ui/button";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { getLoggedWorkoutDetail } from "@/lib/logging/queries";
import { EditSetDialog } from "@/components/logging/edit-set-dialog";
import { EditPlannedSetsDialog } from "@/components/logging/edit-planned-sets-dialog";
import { requireAccount } from "@/lib/data/account";
import { rirSuffix } from "@overload/shared/logging/rir";
import { historyBackHref } from "@/components/history/calendar-links";
import { WorkoutShareMenu } from "@/components/sharing/workout-share-menu";
import { AddedTag } from "@/components/workout/added-tag";

export const metadata = { title: "Workout · Overload" };

/**
 * What follows an exercise's name on the record. A Wing-It exercise has no
 * plan, so it is never "(as planned)" or "(swapped from …)" (OVE-317).
 */
function exerciseQualifier(ex: {
  openEnded?: boolean;
  swapped: boolean;
  plannedName: string;
  archived: boolean;
}): string {
  // An added exercise (A3b) is open-ended too; its tag sits above the name.
  const plan = ex.openEnded
    ? null
    : ex.swapped
      ? `(swapped from ${ex.plannedName})`
      : "(as planned)";
  return [plan, ex.archived ? "· archived" : null].filter(Boolean).join(" ");
}

export default async function LoggedWorkoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ loggedSessionId: string }>;
  searchParams: Promise<{
    from?: string;
    month?: string;
    date?: string;
    saved?: string;
  }>;
}) {
  const account = await requireAccount();
  const { loggedSessionId } = await params;
  const sp = await searchParams;
  const detail = await getLoggedWorkoutDetail(account, loggedSessionId);
  if (!detail) notFound();
  // Sharing (Pitch 27) and cards (Pitch 28): a finished workout with a saved
  // set; the structure carries no numbers.
  const shareable =
    detail.finished === true && detail.exercises.some((e) => e.sets.length > 0);
  // OVE-317: a workout still in progress is continued in the workout, not
  // here, so the record offers Resume (the iPhone's H2 does the same).
  const inProgress = detail.finished === false;

  return (
    <section className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link
            href={historyBackHref(detail.dateIso, sp)}
            className="flex items-center text-sm text-muted-foreground"
          >
            <ChevronLeft className="size-4" /> {detail.sessionName}
          </Link>
          <p className="text-sm text-muted-foreground">
            {detail.dateLabel}
            {detail.gymName ? ` · ${detail.gymName}` : ""}
          </p>
          {inProgress ? (
            <p className="text-sm font-medium">In progress</p>
          ) : null}
        </div>
        {/* One share icon (Pitch 28 R1, design §16.2). */}
        {shareable ? (
          <WorkoutShareMenu loggedSessionId={detail.loggedSessionId} />
        ) : null}
      </div>

      {inProgress ? (
        <Button asChild size="lg" className="h-11 w-full">
          <Link href={`/log/${detail.loggedSessionId}`}>Resume workout</Link>
        </Button>
      ) : null}

      {/* OVE-320: a finished workout is corrected in Edit workout. */}
      {detail.finished === true ? (
        <Button asChild variant="outline" className="h-11 w-full md:w-auto">
          <Link href={`/history/${detail.loggedSessionId}/edit`}>
            <PencilLine aria-hidden className="size-4" />
            {EDIT_COPY.editWorkout}
          </Link>
        </Button>
      ) : null}
      {detail.finished === true && sp.saved === "1" ? (
        <p role="status" className="text-sm text-muted-foreground">
          {EDIT_COPY.saved}
        </p>
      ) : null}

      {detail.exercises.map((ex, i) => {
        const workingSets = ex.sets.filter((s) => !s.extra).length;
        // A Wing-It exercise has no plan to fall short of (Pitch 25).
        const fellShort =
          !ex.openEnded && ex.sets.length > 0 && workingSets < ex.plannedSets;
        return (
          <div key={i} className="rounded-lg border border-border bg-card p-4">
            {/* A3b (design §5): added to this workout only. */}
            {ex.added ? <AddedTag className="mb-1" /> : null}
            <p className="text-sm font-medium">
              {/* The exercise's history (Exercise History & PR Intelligence R4). */}
              <Link
                href={ex.historyHref}
                className="text-primary underline-offset-4 hover:underline"
              >
                {ex.performedName}
              </Link>{" "}
              <span className="font-normal text-muted-foreground">
                {exerciseQualifier(ex)}
              </span>
            </p>
            <div className="mt-2 space-y-1 text-sm tabular-nums">
              {ex.sets.map((s) => (
                <div
                  key={s.loggedSetId}
                  className="flex items-center justify-between"
                >
                  <span>
                    Set {s.setNumber} &nbsp;{" "}
                    {s.weightLbs === null
                      ? `${s.reps} reps`
                      : `${s.weightLbs} lbs × ${s.reps}`}
                    {rirSuffix(s.rir) ? (
                      <span className="text-xs text-muted-foreground">
                        {` ${rirSuffix(s.rir)}`}
                      </span>
                    ) : null}
                    {s.extra ? (
                      <span className="text-xs text-muted-foreground">
                        {" "}
                        · extra
                      </span>
                    ) : null}
                  </span>
                  <span className="flex items-center gap-1">
                    {shareable ? (
                      <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="size-9 text-muted-foreground"
                      >
                        <Link
                          href={`/cards/set/${s.loggedSetId}?from=workout`}
                          aria-label={CARD_COPY.setRowCard(s.setNumber)}
                        >
                          <ImageIcon aria-hidden className="size-4" />
                        </Link>
                      </Button>
                    ) : null}
                    <EditSetDialog
                      loggedSetId={s.loggedSetId}
                      setNumber={s.setNumber}
                      exerciseName={ex.performedName}
                      requiresExternalWeight={ex.requiresExternalWeight}
                      weightLbs={s.weightLbs}
                      reps={s.reps}
                      rir={s.rir}
                    />
                  </span>
                </div>
              ))}
              {ex.sets.length === 0 ? (
                <p className="text-xs text-muted-foreground">Not done.</p>
              ) : fellShort ? (
                <div className="flex items-start justify-between gap-3 pt-1">
                  <p className="text-xs text-muted-foreground">
                    {workingSets} of {ex.plannedSets} planned sets — counts
                    toward your strength trend, not your progress check.
                  </p>
                  <EditPlannedSetsDialog
                    loggedExerciseId={ex.loggedExerciseId}
                    exerciseName={ex.performedName}
                    plannedSets={ex.plannedSets}
                    loggedWorkingSets={workingSets}
                  />
                </div>
              ) : null}
            </div>
          </div>
        );
      })}

      {detail.finished === true ? (
        <p className="text-xs text-muted-foreground">{EDIT_COPY.footerNote}</p>
      ) : null}
    </section>
  );
}
