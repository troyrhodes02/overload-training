"use client";

import {
  formatOpenEndedContext,
  openEndedSchemeLine,
} from "@overload/shared/logging/wing-it";
import { AddedTag } from "@/components/workout/added-tag";
import { checkLoggedReps } from "@overload/shared/logging/reps";
import { checkWeightLbs } from "@overload/shared/logging/weight";
import { formatRepTarget } from "@overload/shared/plan/rep-target";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Lock, Plus, RotateCcwClock } from "lucide-react";
import {
  readWeight,
  stepReps,
  stepSpoken,
  stepWeight,
  REPS_STEP_LABEL,
} from "@overload/shared/logging/increments";
import {
  exerciseRing,
  logSetSpoken,
  logSetValue,
  prefillHint,
  workoutActions,
  type WorkoutActionKey,
} from "@overload/shared/logging/workout-nav";
import { Button } from "@/components/ui/button";
import { LayeredCard, Panel } from "@/components/layered/card";
import { Ring } from "@/components/layered/ring";
import { CallTag } from "@/components/progression/call-tag";
import { ExerciseActions } from "@/components/workout/exercise-actions";
import { StepChip, StepperPill } from "@/components/workout/set-steppers";
import { cn } from "@/lib/utils";
import {
  logSetAction,
  setExerciseSkippedAction,
} from "@/app/(app)/log/actions";
import { EditSetDialog } from "@/components/logging/edit-set-dialog";
import { RirPicker } from "@/components/logging/rir-picker";
import type { ExerciseCardDto } from "@/lib/logging/queries";
import {
  activeSetNumber,
  formatCardContext,
  formatWeight,
  loggedRowLabel,
  offerFor,
} from "@overload/shared/logging/set-entry";
import { weightGuidance } from "@overload/shared/logging/weight-guidance";
import { rirSpoken, rirSuffix } from "@overload/shared/logging/rir";
import type {
  ProgressionTag,
  RecommendationDto,
  RirEffect,
  SuggestedLoadDto,
} from "@overload/shared/progression/types";
import { UpgradeNote } from "@/components/billing/upgrade-note";
import { HelpButton } from "@/components/help/help-button";

/**
 * Derived progression shown beside the bar (OVE-28). Display-only: the tag never
 * becomes a control and nothing here pre-fills set entry — the weight box keeps
 * offering the working weight, whatever the recommendation says. Under the
 * context line the recommendation gives today's action and its evidence
 * (Smarter & Explainable Progression, design Screen 1); in a scheduled-deload
 * week the reactive tag is suppressed and the lines speak only for the plan.
 */
export type CardProgression = {
  tag: ProgressionTag | null;
  recommendation: RecommendationDto | null;
  /**
   * Which RIR qualifier changed the call (the gated value: null on Free and
   * whenever RIR changed nothing). Read only by the call's help sheet (A5).
   */
  rirEffect?: RirEffect;
  scheduledDeloadWeek: boolean;
  /** The exercise's history page for this card's scope, once it has any. */
  historyHref: string | null;
  /** Plans, Billing: set when the Pro call was withheld (Free); renders one note. */
  locked?: boolean;
  /**
   * The server's suggested load for the call (gated: null on Free). Pitch
   * 21g OVE-229: offered as the lifter's one-tap choice for the unsaved box,
   * never applied by itself.
   */
  suggestion?: SuggestedLoadDto;
  /** The not-enough-history line (Pitch 21g; null for any call). */
  insufficientNote?: string | null;
};

/**
 * Guided per-exercise logging card (Guided Workout Logging Screen 4, refined
 * by Faster Logging UX — design doc v1.1, preview §01–§06, spec §7).
 *
 * "A box is a draft; a plain number is history": logged sets render as text
 * from the server's records only; the one ACTIVE set (the next planned one)
 * is the only row with inputs. Its weight box holds an offer — the working
 * weight for the first set, then the weight of the set just logged — that is
 * local state and is never written on its own; reps are never offered. Only a
 * Log set press (or Enter in reps) calls logSetAction, and a row turns logged
 * only once the refreshed record contains it (R4–R7, R15).
 *
 * A bodyweight exercise (requiresExternalWeight false) has no weight input at
 * all — reps only, and no weight is sent. A client island calling server
 * actions; it never touches the database.
 *
 * RIR Logging & Autoregulation (preview §01–§04): the active row also offers
 * an optional reps-in-reserve choice. It starts unselected on every set (never
 * carried, R23), is part of the draft like the numbers, and is sent with them
 * on Log set — an untouched choice sends null ("not recorded"), never 0.
 */
type Draft = { weight: string | null; reps: string; rir: number | null };

/**
 * Typed values the runner keeps per exercise while the workout is open, so
 * moving away (swipe, Up next, ← →) and back never loses them. Never stored.
 */
export type DraftStore = Map<string, Record<number, Draft>>;
const EMPTY_DRAFT: Draft = { weight: null, reps: "", rir: null };
type FieldError = { message: string; field: "weight" | "reps" };
/** Where focus should go once the next render shows the confirmed set (R13). */
type FocusIntent =
  | { kind: "none" }
  | { kind: "mount" }
  | { kind: "after-log"; setNumber: number };

/**
 * The inline set editor's weight and reps frame (Overload 2.0 A6,
 * RD-A6-101): the field's own 1 px underline, which thickens to a 2 px
 * `accentText` underline while the field has focus, instead of the global
 * outline box. `accentText` holds 3:1 on the current set's accent wash
 * (4.91:1 at a dark card's top, 5.79:1 in light), where `primary` falls to
 * 2.78:1. `pb` drops by the extra pixel so nothing moves. Forced colors
 * drop the colour, so there the label draws the usual outline in
 * `Highlight`.
 */
const SET_FIELD_FRAME =
  "flex items-baseline justify-center gap-1 border-b border-edge-strong pb-1 focus-within:border-b-2 focus-within:border-accent-text focus-within:pb-[3px] forced-colors:has-[:focus-visible]:outline-2 forced-colors:has-[:focus-visible]:outline-offset-2 forced-colors:has-[:focus-visible]:outline-[Highlight]";

export function ExerciseCard({
  exercise,
  gymLocked,
  links,
  wingIt = false,
  progression,
  workoutDateIso,
  workoutName = "this workout",
  scheduledDeloadWeek = false,
  focusOnMount = false,
  onPlannedSetsDone,
  step,
  onStepChange,
  upNext,
  forward,
  end,
  draftStore,
}: {
  exercise: ExerciseCardDto;
  gymLocked: boolean;
  /**
   * Where the navigation actions go (A3 workout §9.5): Swap and Correct open
   * the shipped pickers; Add exercise opens the picker (every workout, A3b).
   */
  links?: Partial<Record<"swap" | "correct" | "addExercise", string>>;
  /** The workout is Wing-It: Add exercise joins the actions (RD-A3-10). */
  wingIt?: boolean;
  /** Derived progression for this occurrence (OVE-28); omitted → no tag/suggestion. */
  progression?: CardProgression;
  /** The workout's date: the "Last time" line adds a year only when it differs. */
  workoutDateIso?: string;
  /** Today's workout name, for "Nothing logged in {workout} …" (design Screen 1). */
  workoutName?: string;
  /** The workout falls in a scheduled-deload week. */
  scheduledDeloadWeek?: boolean;
  /** True only when the lifter moved here with Next/Previous — never on page load. */
  focusOnMount?: boolean;
  /** Called once a confirmed set leaves nothing to log, so the runner can focus Next. */
  onPlannedSetsDone?: () => void;
  /** The weight step for − and + (RD-A3-12, RD-A3-13); the runner keeps it. */
  step?: number;
  onStepChange?: (step: number) => void;
  /** Up next (design §9.5), rendered under the actions. */
  upNext?: React.ReactNode;
  /** What replaces Log set once the card has nothing to log (Next or Finish). */
  forward?: React.ReactNode;
  /** The last card's end-of-workout note (OVE-340); always shown. */
  end?: React.ReactNode;
  /** Keeps this card's typed values while the lifter is on another card. */
  draftStore?: DraftStore;
}) {
  const router = useRouter();
  const needsWeight = exercise.requiresExternalWeight;
  const [drafts, setDrafts] = useState<Record<number, Draft>>(
    () => draftStore?.get(exercise.loggedExerciseId) ?? {},
  );
  useEffect(() => {
    draftStore?.set(exercise.loggedExerciseId, drafts);
  }, [draftStore, exercise.loggedExerciseId, drafts]);
  const [errors, setErrors] = useState<Record<number, FieldError>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingSet, setPendingSet] = useState<number | null>(null);
  const [extraRow, setExtraRow] = useState<number | null>(null);
  const [skipError, setSkipError] = useState<string | null>(null);
  const [weightFocused, setWeightFocused] = useState(false);
  const [skipping, startSkip] = useTransition();
  const [, startTransition] = useTransition();
  const weightRef = useRef<HTMLInputElement>(null);
  const repsRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusIntent = useRef<FocusIntent>(
    focusOnMount ? { kind: "mount" } : { kind: "none" },
  );

  const anySaved = exercise.sets.some((s) => s.saved);
  // Pitch 25: an exercise of a Wing-It workout — no plan, sets logged as
  // they go. Its old fields (plannedSets, plannedRepRange) are only for
  // older app builds and are never shown.
  const openEnded = exercise.openEnded === true;
  const plannedDone = exercise.sets
    .filter((s) => !s.extra)
    .every((s) => s.saved);
  const pendingExtra =
    extraRow !== null && !exercise.sets.some((s) => s.setNumber === extraRow)
      ? extraRow
      : null;
  const active = activeSetNumber(
    exercise.sets,
    exercise.plannedSets,
    pendingExtra,
  );
  const offer = offerFor({
    requiresExternalWeight: needsWeight,
    sets: exercise.sets,
    workingWeightLbs: exercise.suggestedWeightLbs,
    workingWeightFromBaseline: exercise.workingWeightFromBaseline,
  });
  const draft: Draft =
    active !== null ? (drafts[active] ?? EMPTY_DRAFT) : EMPTY_DRAFT;
  // An untouched box always shows the current offer; a typed one stays theirs.
  const weightValue =
    draft.weight ?? (offer ? formatWeight(offer.weightLbs) : "");
  // How the box relates to the call (Pitch 21g OVE-229; the iPhone card
  // uses the same rule): "last time's weight, not adjusted" under a change
  // call, and the server's number as a one-tap choice for the unsaved box.
  const guidance = weightGuidance({
    offer,
    typed: active !== null ? draft.weight : null,
    callKind: progression?.recommendation?.kind ?? null,
    suggestedLbs: progression?.suggestion?.lbs ?? null,
    externalLoad: needsWeight,
    anySaved,
  });
  const showCaption =
    needsWeight && draft.weight === null && guidance.caption !== null;
  const weightStep = step ?? 5;
  const repStart = openEnded ? 1 : exercise.plannedRepRange.min;

  // Focus only ever follows the lifter's own action (R13): after a confirmed
  // set (once the refreshed record shows it), or after Next/Previous.
  useLayoutEffect(() => {
    const intent = focusIntent.current;
    if (intent.kind === "none") return;
    if (
      intent.kind === "after-log" &&
      !exercise.sets.some((s) => s.setNumber === intent.setNumber && s.saved)
    ) {
      return; // the write's refresh hasn't arrived yet
    }
    focusIntent.current = { kind: "none" };
    if (active !== null) {
      const weightEmpty = needsWeight && weightValue === "";
      (weightEmpty ? weightRef : repsRef).current?.focus();
    } else if (intent.kind === "after-log") {
      onPlannedSetsDone?.();
    } else {
      headingRef.current?.focus();
    }
  }, [active, exercise.sets, needsWeight, weightValue, onPlannedSetsDone]);

  function markSkipped(skipped: boolean) {
    setSkipError(null);
    startSkip(async () => {
      const res = await setExerciseSkippedAction({
        loggedExerciseId: exercise.loggedExerciseId,
        skipped,
      });
      if (res.ok) router.refresh();
      else setSkipError(res.error.message);
    });
  }

  // The four actions (design §9.5; RD-A3-15): their order never changes.
  const actionHrefs: Partial<Record<WorkoutActionKey, string>> = {
    swap: links?.swap,
    correct: links?.correct,
    addExercise: links?.addExercise,
  };
  const actions = (
    <ExerciseActions
      actions={workoutActions(exercise, { wingIt, inProgress: true })}
      hrefs={actionHrefs}
      onDidntDo={() => markSkipped(true)}
      pending={skipping}
    />
  );
  const skipAlert = skipError ? (
    <p role="alert" className="text-[13px] text-destructive-text">
      {skipError}
    </p>
  ) : null;
  const ring = exerciseRing(exercise);

  const header = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 space-y-0.5">
        {/* A3b (design §3): above the name, this workout only. */}
        {exercise.added ? <AddedTag className="mb-1" /> : null}
        <h2
          ref={headingRef}
          tabIndex={-1}
          className={cn(
            "text-[22px] leading-7 font-semibold tracking-[-0.01em] outline-none",
            exercise.skipped && "text-text-secondary",
          )}
        >
          {exercise.performedExerciseName}
        </h2>
        <p className="text-[15px] text-text-secondary tabular-nums">
          {openEnded ? (
            openEndedSchemeLine(exercise.sets.filter((s) => s.saved).length)
          ) : (
            <>
              Target{" "}
              <span className="font-medium text-foreground">
                {exercise.plannedSets} ×{" "}
                {formatRepTarget(
                  exercise.plannedRepRange.min,
                  exercise.plannedRepRange.max,
                )}
              </span>
            </>
          )}
          {!needsWeight ? " · bodyweight, reps only" : ""}
        </p>
        {exercise.isGymVariable && exercise.gymName ? (
          <p className="flex items-center gap-1 text-[13px] text-text-secondary">
            {exercise.gymName}
            {gymLocked ? <Lock aria-hidden className="size-3" /> : null}
          </p>
        ) : null}
        {exercise.swapped ? (
          <p className="text-[13px] text-text-secondary">
            Swapped from {exercise.plannedExerciseName}
          </p>
        ) : null}
      </div>
      {ring ? (
        <Ring
          value={ring.done / ring.planned}
          label={ring.value}
          sublabel={ring.of}
          ariaLabel={ring.ariaLabel}
          size={52}
        />
      ) : null}
    </div>
  );

  if (exercise.skipped) {
    return (
      <div className="space-y-3">
        <LayeredCard className="space-y-3 p-4 sm:p-5">
          {header}
          <p className="text-[15px] text-text-secondary">
            Not done today. It won&apos;t count toward progression.
          </p>
          <Button
            variant="secondary"
            disabled={skipping}
            onClick={() => markSkipped(false)}
          >
            Undo — I&apos;ll log it
          </Button>
          {skipAlert}
        </LayeredCard>
        {actions}
        {end}
        {forward ? <PinnedBar>{forward}</PinnedBar> : upNext}
      </div>
    );
  }

  if (exercise.performedArchived && !anySaved) {
    return (
      <div className="space-y-3">
        <LayeredCard className="space-y-3 p-4 sm:p-5">
          {header}
          <p className="text-[15px] font-medium text-destructive-text">
            Unavailable — choose a substitute
          </p>
          <p className="text-[13px] text-text-secondary">
            This planned exercise was archived. Pick a substitute to complete
            it. The plan is not changed.
          </p>
          {links?.swap ? (
            <Button asChild className="w-full">
              <Link href={links.swap}>Swap exercise</Link>
            </Button>
          ) : null}
          {skipAlert}
        </LayeredCard>
        {actions}
        {end}
        {forward ? <PinnedBar>{forward}</PinnedBar> : upNext}
      </div>
    );
  }

  // Rows: the planned sets, any logged extras, and one pending extra row.
  const rows = [
    ...exercise.sets,
    ...(pendingExtra !== null
      ? [
          {
            setNumber: pendingExtra,
            loggedSetId: null,
            weightLbs: null,
            reps: null,
            saved: false,
            extra: true,
          },
        ]
      : []),
  ];
  // This recurring workout's last time, or — when it has none — what else
  // exists, as reference only (Prescription-Aware Intelligence, Screen 1).
  // The reference never sets the weight box.
  const referenceIso =
    workoutDateIso ??
    exercise.previousPerformance?.dateIso ??
    exercise.referencePerformance?.dateIso ??
    "";
  // Open-ended (Pitch 25 RD-26): last time as reference, no rep range.
  const { line: contextLine, reference: referenceLine } = openEnded
    ? {
        line: formatOpenEndedContext({
          reference: exercise.referencePerformance,
          isGymVariable: exercise.isGymVariable,
          gymName: exercise.gymName,
          referenceIso,
        }),
        reference: null,
      }
    : formatCardContext({
        previous: exercise.previousPerformance,
        reference: exercise.referencePerformance,
        workoutName,
        plannedRepRange: exercise.plannedRepRange,
        scheduledDeloadWeek,
        isGymVariable: exercise.isGymVariable,
        gymName: exercise.gymName,
        referenceIso,
      });

  function addExtraSet() {
    const next = Math.max(...exercise.sets.map((s) => s.setNumber)) + 1;
    focusIntent.current = { kind: "mount" };
    setExtraRow(next);
  }

  function setDraft(n: number, patch: Partial<Draft>) {
    setDrafts((d) => ({
      ...d,
      [n]: { ...(d[n] ?? EMPTY_DRAFT), ...patch },
    }));
  }

  function fail(n: number, error: FieldError) {
    setErrors((e) => ({ ...e, [n]: error }));
    (error.field === "weight" ? weightRef : repsRef).current?.focus();
  }

  function confirm(n: number) {
    if (pendingSet !== null) return;
    // Read as the Log set label reads it (a comma is a decimal point), so
    // what the button says is what is sent.
    const weight = readWeight(weightValue) ?? Number.NaN;
    const reps = Number(draft.reps);
    if (needsWeight) {
      // The same rule the server applies (lib/logging/weight.ts, OVE-135).
      const checked = checkWeightLbs(weight);
      if (!checked.ok) {
        fail(n, { message: checked.message, field: "weight" });
        return;
      }
    }
    // The same rule the server applies (@overload/shared/logging/reps). An
    // empty field reads as 0 and is refused with the same message.
    const checkedReps = checkLoggedReps(draft.reps ? reps : 0);
    if (!checkedReps.ok) {
      fail(n, { message: checkedReps.message, field: "reps" });
      return;
    }
    setErrors((e) => {
      const rest = { ...e };
      delete rest[n];
      return rest;
    });
    setNotice(null);
    setPendingSet(n);
    startTransition(async () => {
      const res = await logSetAction({
        loggedExerciseId: exercise.loggedExerciseId,
        setNumber: n,
        weightLbs: needsWeight ? weight : null,
        reps,
        rir: draft.rir,
      });
      setPendingSet(null);
      if (res.ok) {
        focusIntent.current = { kind: "after-log", setNumber: n };
        router.refresh();
        return;
      }
      if (res.error.code === "conflict") {
        // Logged elsewhere: show the server's record instead of the draft.
        // The logged row is right here, so say so rather than the write
        // module's "edit it from history" (review of #76).
        setNotice(`Set ${n} was already logged. Tap it above to correct it.`);
        router.refresh();
        return;
      }
      const details = res.error.details;
      if (details?.setNumber) {
        // Not a weight or reps problem (e.g. the extra-set limit): a card notice.
        setNotice(res.error.message);
        return;
      }
      if (details?.weightLbs) {
        fail(n, { message: details.weightLbs, field: "weight" });
      } else if (details?.reps) {
        fail(n, { message: details.reps, field: "reps" });
      } else if (details?.rir) {
        // Not reachable from the chips (a stale client): a card notice, so
        // the reps field is never marked invalid for a problem not in reps.
        setNotice(details.rir);
      } else {
        fail(n, { message: res.error.message, field: "reps" });
      }
    });
  }

  const saving = active !== null && pendingSet === active;
  const weightNumber = needsWeight ? readWeight(weightValue) : null;
  const logValue = logSetValue(weightNumber, draft.reps, needsWeight);

  return (
    <div className="space-y-3">
      <LayeredCard className="space-y-3 p-4 sm:p-5">
        {header}
        {progression?.recommendation ? (
          <Panel data-call-panel className="relative space-y-1.5">
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <CallTag tag={progression.tag} />
              <span
                className={cn(
                  "text-[15px] tabular-nums",
                  progression.recommendation.tone === "strong"
                    ? "font-semibold"
                    : "text-text-secondary",
                )}
              >
                {progression.recommendation.action}
              </span>
            </p>
            <p className="pr-10 text-[13px] text-text-secondary tabular-nums">
              {progression.recommendation.evidence}
            </p>
            {/* A5 CX1: the call's "?" exists only with the call the server
                returned (a Free account's is withheld, so it has none). */}
            <HelpButton
              context="workout.call"
              className="absolute right-1 bottom-1"
              call={{
                recommendation: progression.recommendation,
                tag: progression.tag,
                rirEffect: progression.rirEffect ?? null,
                repTarget: openEnded
                  ? null
                  : formatRepTarget(
                      exercise.plannedRepRange.min,
                      exercise.plannedRepRange.max,
                    ),
                when: "today",
                externalLoad: needsWeight,
              }}
            />
          </Panel>
        ) : null}
        {/* The server's not-enough-history line (Pitch 21g parity, OVE-230:
            the iPhone card shows it). A statement about the lifter's own data,
            never a call; kept on Free. */}
        {!progression?.recommendation &&
        !progression?.locked &&
        progression?.insufficientNote ? (
          <p className="text-[13px] text-text-secondary">
            {progression.insufficientNote}
          </p>
        ) : null}
        {progression?.locked ? <UpgradeNote surface="exerciseCard" /> : null}
        <div className="flex items-start gap-1.5 text-[13px] text-text-secondary tabular-nums">
          <RotateCcwClock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <p className="min-w-0 flex-1">{contextLine}</p>
          {/* A5 CX3: a machine or cable keeps its weight per gym. */}
          {exercise.isGymVariable && needsWeight ? (
            <HelpButton context="workout.gymWeight" className="-my-3 -mr-2" />
          ) : null}
        </div>
        {referenceLine ? (
          <p className="rounded-lg bg-surface-raised px-3 py-2 text-[13px] text-text-secondary tabular-nums">
            {referenceLine}
          </p>
        ) : null}

        <div className="space-y-1 tabular-nums">
          {rows.map((s) => {
            if (s.saved && s.loggedSetId && s.reps !== null) {
              const suffix = rirSuffix(s.rir);
              return (
                <EditSetDialog
                  key={s.setNumber}
                  loggedSetId={s.loggedSetId}
                  setNumber={s.setNumber}
                  exerciseName={exercise.performedExerciseName}
                  requiresExternalWeight={needsWeight}
                  weightLbs={s.weightLbs}
                  reps={s.reps}
                  rir={s.rir}
                  trigger={
                    <button
                      type="button"
                      data-no-swipe
                      aria-label={loggedRowLabel(
                        {
                          setNumber: s.setNumber,
                          weightLbs: s.weightLbs,
                          reps: s.reps,
                        },
                        rirSpoken(s.rir),
                      )}
                      className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-surface-raised"
                    >
                      <SetLabel setNumber={s.setNumber} extra={s.extra} />
                      <span className="flex-1 text-[17px] text-foreground">
                        {s.weightLbs === null ? (
                          <>
                            {s.reps}{" "}
                            <span className="text-[13px] text-text-secondary">
                              reps
                            </span>
                          </>
                        ) : (
                          <>
                            {formatWeight(s.weightLbs)}{" "}
                            <span className="text-[13px] text-text-secondary">
                              lbs
                            </span>{" "}
                            × {s.reps}
                          </>
                        )}
                        {suffix ? (
                          <span className="text-[13px] text-text-secondary">
                            {` ${suffix}`}
                          </span>
                        ) : null}
                      </span>
                      <span className="flex items-center gap-1 text-[15px] text-accent-text">
                        <Check aria-hidden className="size-4" />
                        Done
                      </span>
                    </button>
                  }
                />
              );
            }

            if (s.setNumber !== active) {
              const later =
                offer && needsWeight ? formatWeight(offer.weightLbs) : null;
              return (
                <div
                  key={s.setNumber}
                  className="flex min-h-11 items-center gap-3 px-2 text-text-secondary"
                >
                  <SetLabel setNumber={s.setNumber} extra={s.extra} />
                  <span aria-hidden className="flex-1 text-[17px]">
                    {later ? (
                      <>
                        {later} <span className="text-[13px]">lbs</span> × –
                      </>
                    ) : (
                      "—"
                    )}
                  </span>
                  <span className="sr-only">not logged yet</span>
                  <span aria-hidden className="text-[15px]">
                    Next
                  </span>
                </div>
              );
            }

            const err = errors[s.setNumber];
            const captionId = `${exercise.loggedExerciseId}-${s.setNumber}-offer`;
            const errorId = `${exercise.loggedExerciseId}-${s.setNumber}-error`;
            const hint = weightFocused
              ? "Type a weight"
              : needsWeight
                ? prefillHint(offer, draft.weight !== null)
                : null;
            const nextWeight = (dir: 1 | -1) =>
              stepWeight(weightValue, weightStep, dir);
            const nextReps = (dir: 1 | -1) =>
              stepReps(draft.reps, dir, repStart);
            return (
              <Panel
                key={s.setNumber}
                current
                data-no-swipe
                className="my-1 space-y-3 p-3 sm:p-3.5"
              >
                <form
                  noValidate
                  aria-label={`Set ${s.setNumber}`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    confirm(s.setNumber);
                  }}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 text-[12px] leading-4">
                    <p className="font-semibold tracking-[0.06em] text-accent-text uppercase">
                      Set {s.setNumber}
                      {s.extra ? " · extra" : ""} · Now
                    </p>
                    {hint ? (
                      <p className="text-[13px] text-text-secondary">{hint}</p>
                    ) : null}
                  </div>
                  <div
                    className={cn(
                      "grid gap-2 sm:gap-3",
                      needsWeight
                        ? "grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
                        : "grid-cols-1",
                    )}
                  >
                    {needsWeight ? (
                      <div className="min-w-0 space-y-2">
                        <label className={SET_FIELD_FRAME}>
                          <input
                            ref={weightRef}
                            aria-label={`Set ${s.setNumber} weight in pounds`}
                            aria-describedby={
                              [showCaption ? captionId : "", err ? errorId : ""]
                                .filter(Boolean)
                                .join(" ") || undefined
                            }
                            aria-invalid={err?.field === "weight" || undefined}
                            inputMode="decimal"
                            enterKeyHint="next"
                            autoComplete="off"
                            className="min-w-0 bg-transparent text-center text-[44px] leading-[52px] font-semibold tracking-[-0.02em] tabular-nums outline-none aria-disabled:opacity-50"
                            // Sized to its digits, so the unit sits beside the
                            // number (design §9.4).
                            style={{
                              width: `${Math.max(2, weightValue.length) + 0.4}ch`,
                            }}
                            value={weightValue}
                            // Read-only, not disabled, while saving: disabling the
                            // focused field would blur it and drop the phone
                            // keyboard (R13; review of #76).
                            readOnly={saving}
                            aria-disabled={saving || undefined}
                            onFocus={(e) => {
                              setWeightFocused(true);
                              // An offered weight is selected, so typing replaces it.
                              const el = e.currentTarget;
                              el.select();
                              requestAnimationFrame(() => {
                                if (document.activeElement === el) el.select();
                              });
                            }}
                            onBlur={() => setWeightFocused(false)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                repsRef.current?.focus();
                              }
                            }}
                            onChange={(e) =>
                              setDraft(s.setNumber, { weight: e.target.value })
                            }
                          />
                          <span
                            aria-hidden
                            className="text-[15px] text-text-secondary"
                          >
                            lb
                          </span>
                        </label>
                        <StepperPill
                          decreaseLabel={`Decrease weight by ${stepSpoken(weightStep)}`}
                          increaseLabel={`Increase weight by ${stepSpoken(weightStep)}`}
                          canDecrease={nextWeight(-1) !== null}
                          canIncrease={nextWeight(1) !== null}
                          disabled={saving}
                          onDecrease={() => {
                            const v = nextWeight(-1);
                            if (v !== null)
                              setDraft(s.setNumber, {
                                weight: formatWeight(v),
                              });
                          }}
                          onIncrease={() => {
                            const v = nextWeight(1);
                            if (v !== null)
                              setDraft(s.setNumber, {
                                weight: formatWeight(v),
                              });
                          }}
                        >
                          <StepChip
                            equipment={exercise.equipmentType}
                            step={weightStep}
                            onChange={(v) => onStepChange?.(v)}
                            disabled={saving}
                          />
                        </StepperPill>
                      </div>
                    ) : null}
                    <div className="min-w-0 space-y-2">
                      <label className={SET_FIELD_FRAME}>
                        <input
                          ref={repsRef}
                          aria-label={`Set ${s.setNumber} reps`}
                          aria-describedby={err ? errorId : undefined}
                          aria-invalid={err?.field === "reps" || undefined}
                          inputMode="numeric"
                          pattern="[0-9]*"
                          enterKeyHint="done"
                          autoComplete="off"
                          placeholder="–"
                          className="min-w-0 bg-transparent text-center text-[44px] leading-[52px] font-semibold tracking-[-0.02em] tabular-nums outline-none placeholder:font-normal placeholder:text-text-secondary/60 aria-disabled:opacity-50"
                          style={{
                            width: `${Math.max(2, draft.reps.length) + 0.4}ch`,
                          }}
                          value={draft.reps}
                          readOnly={saving}
                          aria-disabled={saving || undefined}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              confirm(s.setNumber);
                            }
                          }}
                          onChange={(e) =>
                            setDraft(s.setNumber, { reps: e.target.value })
                          }
                        />
                        <span
                          aria-hidden
                          className="text-[15px] text-text-secondary"
                        >
                          reps
                        </span>
                      </label>
                      <StepperPill
                        decreaseLabel="One rep fewer"
                        increaseLabel="One rep more"
                        canDecrease={nextReps(-1) !== null}
                        canIncrease={nextReps(1) !== null}
                        disabled={saving}
                        onDecrease={() => {
                          const v = nextReps(-1);
                          if (v !== null)
                            setDraft(s.setNumber, { reps: String(v) });
                        }}
                        onIncrease={() => {
                          const v = nextReps(1);
                          if (v !== null)
                            setDraft(s.setNumber, { reps: String(v) });
                        }}
                      >
                        <span className="text-[13px] whitespace-nowrap text-text-secondary">
                          {REPS_STEP_LABEL}
                        </span>
                      </StepperPill>
                    </div>
                  </div>
                  {showCaption ? (
                    <p
                      id={captionId}
                      className="text-[13px] text-text-secondary"
                    >
                      {guidance.caption}
                    </p>
                  ) : null}
                  {guidance.use ? (
                    // The lifter's choice, never automatic: it fills this
                    // unsaved box only (nothing is saved, focus stays put).
                    <Button
                      type="button"
                      variant="link"
                      className="h-11 px-0.5"
                      onClick={() =>
                        setDraft(s.setNumber, {
                          weight: formatWeight(guidance.use!.lbs),
                        })
                      }
                    >
                      {guidance.use.label}
                    </Button>
                  ) : null}
                  <RirPicker
                    label={`Set ${s.setNumber} RIR (reps in reserve, optional)`}
                    value={draft.rir}
                    help
                    disabled={saving}
                    onChange={(rir) => setDraft(s.setNumber, { rir })}
                  />
                  {err ? (
                    <p
                      id={errorId}
                      role="alert"
                      className="text-[13px] text-destructive-text"
                    >
                      {err.message}
                    </p>
                  ) : null}
                </form>
              </Panel>
            );
          })}
        </div>

        {notice ? (
          <p role="alert" className="px-2 text-[13px] text-destructive-text">
            {notice}
          </p>
        ) : null}

        {/* Open-ended: every row is the next set; there is no extra set. */}
        {!openEnded && plannedDone && pendingExtra === null ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-2">
            <p className="text-[15px] text-text-secondary">
              All {exercise.plannedSets} sets logged.
            </p>
            <Button
              variant="quiet"
              size="sm"
              className="h-11"
              onClick={addExtraSet}
            >
              <Plus aria-hidden />
              Add set
            </Button>
          </div>
        ) : null}

        {progression?.historyHref ? (
          <Link
            href={progression.historyHref}
            className="inline-flex min-h-11 items-center px-2 text-[15px] text-accent-text"
          >
            View history ›
          </Link>
        ) : null}
        {skipAlert}
      </LayeredCard>

      {actions}
      {/* Up next while there is a set to log; after that the forward action
          (Next: …) names the same exercise, so it isn't said twice. */}
      {active !== null || !forward ? upNext : null}
      {end}

      {active !== null ? (
        <PinnedBar>
          <Button
            type="button"
            size="xl"
            className="w-full rounded-full"
            aria-label={
              saving
                ? `Saving set ${active}`
                : logSetSpoken(active, weightNumber, draft.reps, needsWeight)
            }
            disabled={saving}
            // Keep focus (and the phone keyboard) in the field (R13).
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => confirm(active)}
          >
            {saving ? (
              "Saving…"
            ) : (
              <>
                <Check aria-hidden />
                Log set {active}
                {logValue ? (
                  <>
                    <span
                      aria-hidden
                      className="h-5 w-px bg-primary-foreground/40"
                    />
                    <span className="tabular-nums">{logValue}</span>
                  </>
                ) : null}
              </>
            )}
          </Button>
        </PinnedBar>
      ) : forward ? (
        <PinnedBar>{forward}</PinnedBar>
      ) : null}
    </div>
  );
}

/**
 * Log set (or the forward action), pinned at the bottom of the viewport while
 * the card is on screen (design §9.7). The tab bar is hidden in a workout.
 */
function PinnedBar({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-no-swipe
      className="sticky bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 pt-1"
    >
      {children}
    </div>
  );
}

function SetLabel({ setNumber, extra }: { setNumber: number; extra: boolean }) {
  return (
    <span className="w-14 shrink-0 text-[15px] text-text-secondary">
      Set {setNumber}
      {extra ? (
        <span className="block text-[11px] leading-none">extra</span>
      ) : null}
    </span>
  );
}
