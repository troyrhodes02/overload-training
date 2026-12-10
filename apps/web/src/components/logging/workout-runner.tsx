"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  ListOrdered,
} from "lucide-react";
import {
  ADDED_EXERCISE_COPY,
  WING_IT_COPY,
} from "@overload/shared/logging/wing-it";
import { weightSteps } from "@overload/shared/logging/increments";
import {
  endOfWorkout,
  exercisePositionLabel,
  exerciseState,
  upNextDetail,
  unfinishedExercises,
  upNextIndex,
} from "@overload/shared/logging/workout-nav";
import { formatPlanDate } from "@overload/shared/plan/calendar";
import {
  FINISH_COPY,
  finishConfirmation,
} from "@overload/shared/logging/corrections";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ExerciseCard,
  type CardProgression,
  type DraftStore,
} from "@/components/logging/exercise-card";
import { GymPicker, type GymOption } from "@/components/logging/gym-picker";
import { AllExercisesSheet } from "@/components/workout/all-exercises-sheet";
import { EndOfWorkout, UpNext } from "@/components/workout/exercise-actions";
import { completeWorkoutAction } from "@/app/(app)/log/actions";
import type { WorkoutDto } from "@/lib/logging/queries";
import { ScheduledDeloadBanner } from "@/components/progression/scheduled-deload-banner";
import { cn } from "@/lib/utils";

/** Swipe thresholds (design-system §8.3). */
const ENGAGE_PX = 24;
const MIN_ANGLE = Math.tan((20 * Math.PI) / 180);
const PAGE_FRACTION = 0.35;
const PAGE_VELOCITY = 0.5; // px per ms

/**
 * A press on any of these never starts a swipe (§8.3). A help sheet's scrim
 * is in a portal, but React events still bubble to the card, so it is
 * listed too (A5 PR 4 review).
 */
const NO_SWIPE =
  "[data-no-swipe],input,textarea,select,button,a,[role=radio],[role=dialog],[data-help-overlay]";

/**
 * The workout (Overload 2.0 A3 workout, design §9). One exercise card at a
 * time: a header with Back, the session and Finish; the pager with Previous,
 * Next and All exercises; swipe on the card body; ← → outside fields. Every
 * Finish asks first (OVE-318) and then opens the summary. Nothing here writes
 * except through the shipped actions. Client island.
 *
 * Faster Logging UX (R13, R16): there is no auto-advance. When a confirmed
 * set leaves the card nothing to log, focus moves to the forward action
 * (Next or Finish workout); after moving, the new card focuses its next set.
 * Nothing is focused on page load.
 */
export function WorkoutRunner({
  workout,
  activeGyms,
  progression,
  initialExerciseId,
  notice = null,
}: {
  workout: WorkoutDto;
  activeGyms: GymOption[];
  /** Derived per-occurrence progression, keyed by loggedExerciseId (OVE-28). */
  progression: Record<string, CardProgression>;
  /** Pitch 25: open on this card (the one just added to a Wing-It workout). */
  initialExerciseId?: string | null;
  /**
   * Overload 2.0 A6 (RD-A6-39): the one line under the header when the plan
   * couldn't be checked, or the calls couldn't be read. Logging is unchanged.
   */
  notice?: ReactNode;
}) {
  const router = useRouter();
  const wingIt = workout.kind === "wing_it";
  // Pitch 25: an open-ended exercise removed from the workout (marked not
  // done, nothing saved) is not a card (the server hides it too; spec RD-23).
  // Since A3b a planned workout's added exercises follow the same rule.
  const exercises = workout.exercises.filter(
    (e) => !(e.openEnded && e.skipped && !e.sets.some((s) => s.saved)),
  );
  const [rawIndex, setIndex] = useState(() => {
    const at = initialExerciseId
      ? exercises.findIndex((e) => e.loggedExerciseId === initialExerciseId)
      : -1;
    if (at >= 0) return at;
    // A Wing-It workout opens where the lifter left off: the card added last.
    if (wingIt) return Math.max(0, exercises.length - 1);
    // A planned one on the first exercise with sets still to log (RD-7).
    const open = exercises.findIndex((e) => {
      const s = exerciseState(e);
      return s === "todo" || s === "in_progress";
    });
    // Everything logged: the last card, as on iPhone (initialExerciseIndex).
    return open >= 0 ? open : Math.max(0, exercises.length - 1);
  });
  // Typed values per exercise, kept while the workout is open (never stored).
  const [draftStore] = useState<DraftStore>(() => new Map());
  // True once the lifter has moved between cards; the first card never
  // takes focus on its own (R13).
  const [navigated, setNavigated] = useState(false);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const focusPrimary = useCallback(() => primaryRef.current?.focus(), []);
  const [changingGym, setChangingGym] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  /** The chosen weight step per exercise (RD-A3-13); never stored. */
  const [steps, setSteps] = useState<Record<string, number>>({});
  const [pending, startTransition] = useTransition();
  const [drag, setDrag] = useState(0);
  const swipe = useRef<{
    id: number;
    x: number;
    y: number;
    t: number;
    engaged: boolean;
    width: number;
  } | null>(null);

  // Clamped: a removed Wing-It card can shorten the list under the index.
  const index = Math.min(rawIndex, Math.max(0, exercises.length - 1));
  const current = exercises[index];
  const canFinish = exercises.some((e) => e.sets.some((s) => s.saved));
  // The shared rule (OVE-340 review): the confirmation and the end note agree.
  const unfinished = unfinishedExercises(exercises).map(
    ({ name, done, planned }) => ({ name, done, planned }),
  );
  const upNextAt = wingIt ? null : upNextIndex(exercises, index);
  const upNext = upNextAt !== null ? exercises[upNextAt] : null;
  // OVE-340: once nothing ahead is left, the card says so instead of wrapping.
  const end = endOfWorkout(exercises, index, wingIt);

  const go = useCallback(
    (to: number, focus = true) => {
      const next = Math.min(exercises.length - 1, Math.max(0, to));
      // A swipe doesn't move focus into a field: on a phone that would raise
      // the keyboard after every swipe. Buttons and ← → do (R13).
      setNavigated(focus);
      setIndex(next);
    },
    [exercises.length],
  );

  // ← → move between exercises while focus is not in a field or a dialog
  // (design-system §9).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const el = document.activeElement;
      if (
        el instanceof HTMLElement &&
        (el.isContentEditable ||
          el.closest("input,textarea,select,[role=dialog],[role=radiogroup]"))
      )
        return;
      if (document.querySelector("[role=dialog],[role=alertdialog]")) return;
      e.preventDefault();
      go(index + (e.key === "ArrowLeft" ? -1 : 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" || exercises.length < 2) return;
    if ((e.target as HTMLElement).closest(NO_SWIPE)) return;
    swipe.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: e.timeStamp,
      engaged: false,
      width: e.currentTarget.clientWidth || 1,
    };
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.engaged) {
      // Clearly horizontal: past 24 px and more than 20° off vertical.
      if (Math.abs(dx) <= ENGAGE_PX) return;
      if (Math.abs(dx) <= Math.abs(dy) * MIN_ANGLE) {
        swipe.current = null; // vertical scroll wins
        return;
      }
      s.engaged = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    // Resist at the ends: there is nothing to page to.
    const atEdge =
      (dx > 0 && index === 0) || (dx < 0 && index === exercises.length - 1);
    setDrag(atEdge ? dx / 4 : dx);
  }

  function onPointerEnd(e: ReactPointerEvent<HTMLDivElement>) {
    const s = swipe.current;
    swipe.current = null;
    if (!s || !s.engaged || s.id !== e.pointerId) {
      setDrag(0);
      return;
    }
    const dx = e.clientX - s.x;
    const velocity = Math.abs(dx) / Math.max(1, e.timeStamp - s.t);
    setDrag(0);
    if (Math.abs(dx) > s.width * PAGE_FRACTION || velocity > PAGE_VELOCITY) {
      go(index + (dx < 0 ? 1 : -1), false);
    }
  }

  // OVE-318 (RD-10): every Finish asks first, with the shared words.
  const confirmFinish = finishConfirmation(unfinished);

  function requestFinish() {
    if (!canFinish || pending) return;
    setListOpen(false);
    setConfirming(true);
  }

  function finish() {
    setConfirming(false);
    setError(null);
    startTransition(async () => {
      const res = await completeWorkoutAction({
        loggedSessionId: workout.loggedSessionId,
      });
      // The summary (design §9.8; RD-A3-17) replaces the workout in history.
      if (res.ok) router.replace(`/log/${workout.loggedSessionId}/summary`);
      else setError(res.error.message);
    });
  }

  const subtitle = [
    workout.gymName,
    workout.isHistoricalDate
      ? `${formatPlanDate(workout.scheduledFor)} · a past day`
      : formatPlanDate(workout.scheduledFor),
  ]
    .filter(Boolean)
    .join(" · ");
  const addHref = `/log/${workout.loggedSessionId}/add`;

  const forward =
    upNext && upNextAt !== null ? (
      <Button
        ref={primaryRef}
        size="xl"
        className="w-full rounded-full"
        onClick={() => go(upNextAt)}
      >
        <span className="truncate">Next: {upNext.performedExerciseName}</span>
        <ChevronRight aria-hidden />
      </Button>
    ) : (
      <Button
        ref={primaryRef}
        size="xl"
        className="w-full rounded-full"
        disabled={!canFinish || pending}
        onClick={requestFinish}
      >
        {FINISH_COPY.finish}
      </Button>
    );

  return (
    <section aria-label="Workout" data-own-header className="space-y-3">
      <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <Link
          href="/"
          aria-label="Back to Today"
          className="layered-card grid size-11 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft aria-hidden className="size-5" />
        </Link>
        <div className="min-w-0 text-center">
          <h1 className="truncate text-[17px] leading-6 font-semibold">
            {workout.sessionName}
          </h1>
          <p className="truncate text-[13px] text-text-secondary tabular-nums">
            {subtitle}
          </p>
        </div>
        <Button
          variant="secondary"
          className="rounded-full px-4 font-semibold text-accent-text"
          disabled={!canFinish || pending}
          onClick={requestFinish}
        >
          Finish
        </Button>
      </header>

      {notice}

      {/* A planned workout started before 9x with no exercises has no gym
          yet; choosing one lets it take an added exercise (RD-A3b-10). */}
      {!workout.gymLocked && (workout.gymName || !wingIt) ? (
        <div className="flex justify-center">
          <Button
            variant="quiet"
            size="sm"
            className="h-11"
            onClick={() => setChangingGym((v) => !v)}
          >
            {workout.gymName ? "Change gym" : "Choose gym"}
          </Button>
        </div>
      ) : null}

      {changingGym && !workout.gymLocked ? (
        <div className="layered-card rounded-card p-4">
          <GymPicker
            mode="change"
            loggedSessionId={workout.loggedSessionId}
            gyms={activeGyms}
            confirmLabel="Save gym"
            onDone={() => setChangingGym(false)}
          />
        </div>
      ) : null}

      {/* Planned recovery for the whole workout, every plan (Pitch 21g
          parity, OVE-230: the iPhone's workout screen shows it too). */}
      {workout.scheduledDeloadWeek ? <ScheduledDeloadBanner /> : null}

      {exercises.length > 0 ? (
        <nav
          aria-label="Exercises"
          className="flex items-center justify-between gap-2"
        >
          <div className="flex min-w-0 items-center gap-1">
            <Button
              variant="quiet"
              size="icon"
              aria-label="Previous exercise"
              className="max-md:hidden"
              disabled={index === 0}
              onClick={() => go(index - 1)}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <span aria-hidden className="flex items-center gap-1.5">
              {exercises.map((e, n) => {
                const s = exerciseState(e);
                return (
                  <span
                    key={e.loggedExerciseId}
                    className={cn(
                      "h-1.5 rounded-full transition-[width]",
                      n === index ? "w-4.5 bg-primary" : "w-1.5",
                      n !== index &&
                        (s === "done" || s === "not_done"
                          ? "bg-primary/60"
                          : "bg-edge-strong"),
                    )}
                  />
                );
              })}
            </span>
            <span className="ml-1.5 truncate text-[12px] leading-4 font-semibold tracking-[0.06em] text-text-secondary uppercase">
              {exercisePositionLabel(index, exercises.length)}
            </span>
            <Button
              variant="quiet"
              size="icon"
              aria-label="Next exercise"
              className="max-md:hidden"
              disabled={index >= exercises.length - 1}
              onClick={() => go(index + 1)}
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
          <Button
            variant="quiet"
            className="shrink-0 px-2"
            onClick={() => setListOpen(true)}
          >
            <ListOrdered aria-hidden />
            All exercises
          </Button>
        </nav>
      ) : null}

      {wingIt && !canFinish ? (
        // Pitch 25: a Wing-It workout starts empty, so say why Finish waits.
        <p className="text-center text-[13px] text-text-secondary">
          Log at least one set before finishing.
        </p>
      ) : null}

      {current ? (
        <div
          className="touch-pan-y"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <div
            key={current.loggedExerciseId}
            style={drag ? { transform: `translateX(${drag}px)` } : undefined}
            className={cn(
              "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200",
              !drag &&
                "transition-transform duration-280 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none",
            )}
          >
            <ExerciseCard
              // Key by occurrence so draft state (typed weights/reps) never
              // leaks across exercises when moving between them.
              key={current.loggedExerciseId}
              exercise={current}
              gymLocked={workout.gymLocked}
              progression={progression[current.loggedExerciseId]}
              workoutDateIso={workout.scheduledFor}
              workoutName={workout.sessionName}
              scheduledDeloadWeek={workout.scheduledDeloadWeek}
              focusOnMount={navigated}
              draftStore={draftStore}
              onPlannedSetsDone={focusPrimary}
              wingIt={wingIt}
              links={{
                swap: `/log/${workout.loggedSessionId}/${current.loggedExerciseId}/swap`,
                // OVE-319: sets are logged, so the exercise is corrected (its
                // sets move with it, after a confirmation), never swapped.
                correct: `/log/${workout.loggedSessionId}/${current.loggedExerciseId}/change`,
                // Every workout (A3b): planned adds are this workout only.
                addExercise: addHref,
              }}
              step={
                steps[current.loggedExerciseId] ??
                weightSteps(current.equipmentType).suggested
              }
              onStepChange={(v) =>
                setSteps((m) => ({ ...m, [current.loggedExerciseId]: v }))
              }
              upNext={
                upNext && upNextAt !== null ? (
                  <UpNext
                    name={upNext.performedExerciseName}
                    detail={upNextDetail(upNext)}
                    onSelect={() => go(upNextAt)}
                  />
                ) : null
              }
              end={
                end ? (
                  <EndOfWorkout
                    title={end.title}
                    message={end.message}
                    onGoBack={
                      end.unfinished > 0 ? () => setListOpen(true) : undefined
                    }
                  />
                ) : null
              }
              forward={forward}
            />
          </div>
        </div>
      ) : wingIt ? (
        // Pitch 25 (design §6.7): a Wing-It workout starts with no exercises.
        <div className="layered-card rounded-card p-6 text-center">
          <p className="font-medium">{WING_IT_COPY.emptyTitle}</p>
          <p className="mt-1 text-[15px] text-text-secondary">
            {WING_IT_COPY.emptyMessage}
          </p>
          <Button asChild className="mt-4">
            <Link href={addHref}>
              <CirclePlus aria-hidden /> {WING_IT_COPY.addExercise}
            </Link>
          </Button>
        </div>
      ) : (
        // A3b: a planned session with no exercises takes one for this
        // workout only (RD-A3b-10 keeps its gym on the workout).
        <div className="layered-card rounded-card p-6 text-center">
          <p className="font-medium">No exercises in this workout.</p>
          <p className="mt-1 text-[15px] text-text-secondary">
            {ADDED_EXERCISE_COPY.pickerNote}
          </p>
          <Button asChild className="mt-4">
            <Link href={addHref}>
              <CirclePlus aria-hidden /> {WING_IT_COPY.addExercise}
            </Link>
          </Button>
        </div>
      )}

      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <AllExercisesSheet
        open={listOpen}
        onOpenChange={setListOpen}
        exercises={exercises}
        currentIndex={index}
        onSelect={(i) => {
          setListOpen(false);
          go(i);
        }}
        addHref={addHref}
        canFinish={canFinish && !pending}
        onFinish={requestFinish}
      />

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader className="text-left">
            <AlertDialogTitle>{confirmFinish.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmFinish.note}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {unfinished.length > 0 ? (
            <ul className="space-y-1 text-sm tabular-nums">
              {unfinished.map((e) => (
                <li key={e.name} className="flex justify-between gap-2">
                  <span>{e.name}</span>
                  <span className="text-muted-foreground">
                    {e.done === 0
                      ? "not done"
                      : `${e.done} of ${e.planned} sets`}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending} autoFocus>
              {confirmFinish.cancel}
            </AlertDialogCancel>
            <Button onClick={finish} disabled={pending}>
              {pending ? FINISH_COPY.finishing : confirmFinish.confirm}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
