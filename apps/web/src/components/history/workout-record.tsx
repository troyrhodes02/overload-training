import Link from "next/link";
import { ChevronLeft, ChevronRight, ImageIcon, PencilLine } from "lucide-react";
import type { LoggedWorkoutDetailDto } from "@overload/shared/contracts/logging";
import { EDIT_COPY } from "@overload/shared/logging/corrections";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { rirSuffix } from "@overload/shared/logging/rir";
import { formatMonthDay } from "@overload/shared/plan/calendar";
import {
  formatBestSet,
  NEW_BEST_COPY,
} from "@overload/shared/progression/logged-exercise-list";
import { formatLoad } from "@overload/shared/progression/history-format";
import { Button } from "@/components/ui/button";
import { LayeredCard } from "@/components/layered/card";
import { NewBestTag } from "@/components/layered/new-best-tag";
import { Tag } from "@/components/layered/tag";
import { EditSetDialog } from "@/components/logging/edit-set-dialog";
import { EditPlannedSetsDialog } from "@/components/logging/edit-planned-sets-dialog";
import { WorkoutShareMenu } from "@/components/sharing/workout-share-menu";
import { AddedTag } from "@/components/workout/added-tag";
import { cn } from "@/lib/utils";

/**
 * What follows an exercise's name on the record. A Wing-It exercise has no
 * plan, so it is never "(as planned)" or "(swapped from …)" (OVE-317).
 */
function exerciseQualifier(ex: {
  openEnded?: boolean;
  swapped: boolean;
  plannedName: string;
}): string | null {
  // An added exercise (A3b) is open-ended too; its tag sits above the name.
  if (ex.openEnded) return null;
  return ex.swapped ? `(swapped from ${ex.plannedName})` : "(as planned)";
}

/**
 * One workout as recorded (A4 design.md §6 H4): the session name, date and
 * gym, Edit workout and Share, then one Layered card per exercise. Its name
 * opens the exercise page; a set opens its edit dialog; an exercise that set
 * a new best set carries the tag, the best it beat, and "Make a progress
 * card" for that set (RD-A4-22). Free: no call is shown here.
 * `pane` lays it out as the desktop detail beside the weeks (RD-A4-25).
 */
export function WorkoutRecord({
  detail,
  backHref,
  savedNotice = false,
  pane = false,
  todayIso,
}: {
  detail: LoggedWorkoutDetailDto;
  /** The page's back link (none in the desktop pane). */
  backHref?: string;
  savedNotice?: boolean;
  pane?: boolean;
  /** For "Your best was … on Nov 19"; the date carries a year otherwise. */
  todayIso?: string;
}) {
  // Sharing (Pitch 27) and cards (Pitch 28): a finished workout with a saved
  // set; the structure carries no numbers.
  const shareable =
    detail.finished === true && detail.exercises.some((e) => e.sets.length > 0);
  // OVE-317: a workout still in progress is continued in the workout, not
  // here, so the record offers Resume (the iPhone's H2 does the same).
  const inProgress = detail.finished === false;
  const Title = pane ? "h2" : "h1";
  const ref = todayIso ?? detail.dateIso;

  return (
    <section className="grid gap-3">
      {backHref ? (
        <Link
          href={backHref}
          className="inline-flex min-h-11 items-center gap-1 self-start text-[15px] font-medium text-accent-text hover:underline"
        >
          <ChevronLeft aria-hidden className="size-4" /> History
        </Link>
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Title className="text-[22px] leading-7 font-semibold">
            {detail.sessionName}
          </Title>
          <p className="text-[13px] leading-[18px] text-text-secondary">
            {detail.dateLabel}
            {detail.gymName ? ` · ${detail.gymName}` : ""}
          </p>
          {inProgress ? (
            <p className="mt-1 text-[15px] font-semibold">In progress</p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {/* OVE-320: a finished workout is corrected in Edit workout. */}
          {detail.finished === true ? (
            <Button asChild variant="outline" className="h-11 rounded-full">
              <Link href={`/history/${detail.loggedSessionId}/edit`}>
                <PencilLine aria-hidden className="size-4" />
                {EDIT_COPY.editWorkout}
              </Link>
            </Button>
          ) : null}
          {/* One share icon (Pitch 28 R1, design §16.2). */}
          {shareable ? (
            <WorkoutShareMenu loggedSessionId={detail.loggedSessionId} />
          ) : null}
        </div>
      </div>

      {inProgress ? (
        <Button asChild size="lg" className="h-11 w-full">
          <Link href={`/log/${detail.loggedSessionId}`}>Resume workout</Link>
        </Button>
      ) : null}

      {detail.finished === true && savedNotice ? (
        <p role="status" className="text-[15px] text-text-secondary">
          {EDIT_COPY.saved}
        </p>
      ) : null}

      <div
        className={cn("grid gap-3", pane && "xl:grid-cols-2 xl:items-start")}
      >
        {detail.exercises.map((ex) => {
          const workingSets = ex.sets.filter((s) => !s.extra).length;
          // A Wing-It exercise has no plan to fall short of (Pitch 25).
          const fellShort =
            !ex.openEnded && ex.sets.length > 0 && workingSets < ex.plannedSets;
          const best = ex.newBestSet;
          const qualifier = exerciseQualifier(ex);
          return (
            <LayeredCard
              key={ex.loggedExerciseId}
              className="grid gap-1.5 px-4 pt-3.5 pb-2.5"
            >
              {best ? (
                <NewBestTag variant="card" className="self-start" />
              ) : null}
              {/* A3b (design §5): added to this workout only. */}
              {ex.added ? <AddedTag className="self-start" /> : null}
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {/* The exercise page (Exercise History R4; A4 H4). */}
                <Link
                  href={ex.historyHref}
                  className="inline-flex min-h-11 items-center gap-1 text-[17px] leading-[22px] font-semibold text-accent-text hover:underline"
                >
                  {ex.performedName}
                  <ChevronRight aria-hidden className="size-4" />
                </Link>
                {qualifier ? (
                  <span className="text-[13px] text-text-secondary">
                    {qualifier}
                  </span>
                ) : null}
                {ex.archived ? <Tag tone="neutral">Archived</Tag> : null}
              </p>
              {best ? (
                <p className="text-[13px] leading-[18px] text-text-secondary tabular-nums">
                  {NEW_BEST_COPY.previous(
                    formatBestSet(best.previousBest),
                    formatMonthDay(best.previousBest.dateIso, ref),
                  )}
                </p>
              ) : null}
              <div className="grid tabular-nums">
                {ex.sets.map((s) => (
                  <div
                    key={s.loggedSetId}
                    className="flex min-h-11 items-center justify-between gap-2 border-t border-edge"
                  >
                    <span className="text-[15px]">
                      <span className="inline-block w-14 text-text-secondary">
                        Set {s.setNumber}
                      </span>
                      {s.weightLbs === null
                        ? `${s.reps} reps`
                        : `${formatLoad(s.weightLbs)} lb × ${s.reps}`}
                      {rirSuffix(s.rir) ? (
                        <span className="text-[13px] text-text-secondary">
                          {` ${rirSuffix(s.rir)}`}
                        </span>
                      ) : null}
                      {s.extra ? (
                        <span className="text-[13px] text-text-secondary">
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
                          className="size-11 text-text-secondary"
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
                  <p className="border-t border-edge pt-2 text-[13px] text-text-secondary">
                    Not done.
                  </p>
                ) : fellShort ? (
                  <div className="flex items-start justify-between gap-3 border-t border-edge pt-2">
                    <p className="text-[13px] text-text-secondary">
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
              {best && shareable ? (
                <div className="pt-1">
                  <Button
                    asChild
                    variant="outline"
                    className="h-11 rounded-full"
                  >
                    <Link href={`/cards/set/${best.loggedSetId}?from=workout`}>
                      <ImageIcon aria-hidden className="size-4" />
                      {NEW_BEST_COPY.makeCard}
                    </Link>
                  </Button>
                </div>
              ) : null}
            </LayeredCard>
          );
        })}
      </div>

      {detail.finished === true ? (
        <p className="px-1 text-[13px] text-text-secondary">
          {EDIT_COPY.footerNote}
        </p>
      ) : null}
    </section>
  );
}
