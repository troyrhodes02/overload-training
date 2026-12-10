import { useEffect, useRef, useState, type RefObject } from "react";
import {
  Alert,
  Animated,
  InputAccessoryView,
  Keyboard,
  Pressable,
  TextInput,
  View,
  type HostInstance,
  type TextInputInstance,
} from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import type {
  ExerciseCardDto,
  WorkoutDto,
} from "@overload/shared/contracts/logging";
import { icons } from "@overload/shared/design/icons";
import type { CallHelpInput } from "@overload/shared/help/contextual";
import { checkLoggedReps } from "@overload/shared/logging/reps";
import { rirSpoken } from "@overload/shared/logging/rir";
import { formatWeight } from "@overload/shared/logging/set-entry";
import { weightGuidance } from "@overload/shared/logging/weight-guidance";
import { checkWeightLbs } from "@overload/shared/logging/weight";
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
  targetLine,
  type WorkoutActionKey,
} from "@overload/shared/logging/workout-nav";
import { ApiError } from "../api/errors";
import {
  invalidateTraining,
  useEditPlannedSets,
  useLogSet,
  useSetSkipped,
} from "../api/training";
import { announce, useAnnounce } from "../ui/announce";
import { setNumeralStyle, useLargeText } from "../ui/dynamic-type";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { Ring } from "../ui/Ring";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { Surface } from "../ui/Surface";
import { AddedTag } from "./AddedTag";
import { HelpButton } from "../help/HelpButton";
import { InsightBlock } from "../insights/InsightBlock";
import type { InsightView } from "./insight-model";
import { fontFamily, roleStyle, tint } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import type { CardSwipe } from "./card-swipe";
import { ExerciseActionsRow } from "./ExerciseActionsRow";
import { fewerSetsConfirmation, showMoreActions } from "./exercise-actions";
import { RirPicker } from "./RirPicker";
import { StepChip } from "./StepChip";
import { loggedSetAnnouncement, setValueLabel, setValueSpoken } from "./labels";
import { changeFailureMessage, needsRefresh } from "./messages";
import {
  addExerciseHref,
  changeExerciseHref,
  editSetHref,
  exerciseAboutHref,
  swapHref,
} from "./routes";
import {
  cardActiveSet,
  cardContext,
  cardMode,
  cardOffer,
  isOpenEnded,
  nextExtraSetNumber,
  parseRepsText,
  parseWeightText,
  savedWorkingSets,
} from "./card-model";

/**
 * One keypad bar per input, with an id unique to that input (OVE-213). React
 * Native's InputAccessoryView attaches its bar to the FIRST text input in the
 * window with its nativeID, once, when the bar mounts. A shared id left reps
 * and every later set's inputs with no bar, so Log set sat under the keyboard.
 * Each bar now mounts beside its own input, inside the set's keyed row.
 */
export function keypadBarId(
  loggedExerciseId: string,
  setNumber: number,
  field: "weight" | "reps",
): string {
  return `overload-set-entry-${loggedExerciseId}-${setNumber}-${field}`;
}

/**
 * The keypad bar's optional left action (Next on weight). The bar never
 * saves a set: Log set is its own pinned button (Pitch 25 OVE-274).
 */
type BarAction = { label: string; onPress: () => void };

/** `rir` null: not chosen, so nothing is sent and none is recorded (never 0). */
type Draft = { weight: string | null; reps: string; rir: number | null };

/**
 * Typed values the screen keeps per exercise while the workout is open, so
 * swiping or jumping away and back never loses them. Never stored.
 */
export type DraftStore = Map<string, Record<number, Draft>>;
const EMPTY: Draft = { weight: null, reps: "", rir: null };
type FieldError = { field: "weight" | "reps"; message: string };

/** The message for a save that never reached a server answer (RD-9). */
export function saveFailureMessage(error: ApiError): string {
  return changeFailureMessage(error, "save", "Your numbers are still here.");
}

/**
 * What the pinned Log set button shows for the card's current set (Overload
 * 2.0 A3 workout design §9.7). Null when the card has nothing to log: the
 * screen then shows its forward action instead.
 */
export type LogSetState = {
  setNumber: number;
  /** "185 × 8" once the editor holds a readable weight and reps, else null. */
  value: string | null;
  /** The value spoken after the label: "185 pounds for 8 reps". */
  spokenValue: string | null;
  saving: boolean;
  disabled: boolean;
};

/**
 * W1's logging card (Pitch 21e design §6, §15), in the Overload 2.0 Layered
 * workout design (A3 workout design §9.3–§9.5): the title, target and set
 * ring, the call panel, Last time, the set rows with the inline editor for the
 * current set, and the four actions under the card. A row turns logged only
 * when the server's 200 puts it in the workout (the cache merge in useLogSet),
 * so a failed save can never look saved. The weight box holds the offer
 * (cardOffer) until the lifter types or steps; reps are never offered. Drafts
 * live only in this component. Log set is the screen's pinned button: the
 * card reports its state with `onLogSetChange` and puts its save behind
 * `logSetRef`.
 */
export function ExerciseCard({
  card,
  workout,
  position,
  onPlannedSetsDone,
  activeRowRef,
  onActiveRowLayout,
  onKeyboardDismissed,
  insight,
  step,
  onStepChange,
  onLogSetChange,
  logSetRef,
  swipe,
  navigation,
  draftStore,
}: {
  card: ExerciseCardDto;
  workout: WorkoutDto;
  position: { index: number; total: number };
  /** Called when a saved set leaves nothing to log on this card. */
  onPlannedSetsDone?: () => void;
  /** The active set's row, which the screen keeps above the keyboard. */
  activeRowRef?: React.Ref<HostInstance>;
  /** The active row moved or changed size (a set saved, an error showed). */
  onActiveRowLayout?: () => void;
  /** The card put the keyboard away after a save (OVE-274). */
  onKeyboardDismissed?: () => void;
  /**
   * This card's call (Pitch 21g), shown only while the card is loggable. The
   * card never reads it for input: the weight box keeps its own offer.
   */
  insight?: {
    view: InsightView;
    expanded: boolean;
    onToggle: () => void;
    onRetry: () => void;
    /**
     * The CURRENT call's kind and suggested load (OVE-229), only while a call
     * is shown; null otherwise (loading, failed, locked, Free), so a stale or
     * withheld number can never be offered.
     */
    guidance?: { callKind: string; suggestedLbs: number | null } | null;
    /**
     * Overload 2.0 A5 CX1: the shown call as the help sheet explains it,
     * built from the gated call the server returned; null with no call.
     */
    help?: CallHelpInput | null;
  };
  /** The weight step for − and + (RD-A3-13: chosen per exercise, kept by the screen). */
  step?: number;
  onStepChange?: (step: number) => void;
  /** The pinned Log set's state for this card, or null with nothing to log. */
  onLogSetChange?: (state: LogSetState | null) => void;
  /** The pinned Log set calls this to save the current set. */
  logSetRef?: RefObject<(() => void) | null>;
  /** The card body's swipe (design §9.2). */
  swipe?: CardSwipe;
  /** VoiceOver's Previous and Next exercise actions (design §9.2). */
  navigation?: {
    previous: (() => void) | null;
    next: (() => void) | null;
  };
  /** Keeps this card's typed values while the lifter is on another card. */
  draftStore?: DraftStore;
}) {
  const { colors, radius, spacing } = useTheme();
  const large = useLargeText();
  const client = useQueryClient();
  const logSet = useLogSet();
  const setSkipped = useSetSkipped();
  const editPlanned = useEditPlannedSets();
  const [drafts, setDrafts] = useState<Record<number, Draft>>(
    () => draftStore?.get(card.loggedExerciseId) ?? {},
  );
  useEffect(() => {
    draftStore?.set(card.loggedExerciseId, drafts);
  }, [draftStore, card.loggedExerciseId, drafts]);
  /** The extra set the lifter asked for with Add set (Pitch 21f RD-11). */
  const [extraRow, setExtraRow] = useState<number | null>(null);
  /** Add set was just pressed: its new row takes focus once it has inputs. */
  const focusExtra = useRef(false);
  /** A swap, skip, or undo that failed or was refused (Pitch 21f). */
  const [changeError, setChangeError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<FieldError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // iOS ignores the live regions: each message is spoken as it appears (A6).
  useAnnounce(changeError);
  useAnnounce(fieldError?.message);
  useAnnounce(notice);
  /** The weight field has focus: the hint reads "Type a weight". */
  const [typingWeight, setTypingWeight] = useState(false);
  const weightRef = useRef<TextInputInstance>(null);
  const repsRef = useRef<TextInputInstance>(null);
  /** The set whose confirmed save closes the keyboard (OVE-274). */
  const focusAfter = useRef<number | null>(null);

  const mode = cardMode(card);
  const needsWeight = card.requiresExternalWeight;
  const weightStep = step ?? 5;
  // Pending only until the server's record holds that set number.
  const pendingExtra =
    extraRow !== null && !card.sets.some((s) => s.setNumber === extraRow)
      ? extraRow
      : null;
  const active = mode === "log" ? cardActiveSet(card, pendingExtra) : null;
  const rows =
    pendingExtra !== null
      ? [
          ...card.sets,
          {
            setNumber: pendingExtra,
            loggedSetId: null,
            weightLbs: null,
            reps: null,
            rir: null,
            saved: false,
            extra: true,
          },
        ]
      : card.sets;
  const offer = cardOffer(card);
  const draft = active !== null ? (drafts[active] ?? EMPTY) : EMPTY;
  const weightText =
    draft.weight ?? (offer ? formatWeight(offer.weightLbs) : "");
  // How the box relates to the call (Pitch 21g OVE-229; the web card uses
  // the same rule): "last time's weight, not adjusted" under a change call,
  // and the server's number as a one-tap choice for the unsaved box.
  const guidance = weightGuidance({
    offer,
    typed: draft.weight,
    callKind: insight?.guidance?.callKind ?? null,
    suggestedLbs: insight?.guidance?.suggestedLbs ?? null,
    externalLoad: needsWeight,
    anySaved: card.sets.some((s) => s.saved),
  });
  const showCaption =
    needsWeight && draft.weight === null && guidance.caption !== null;
  const saving = logSet.isPending;
  /** The exercise itself is changing: nothing else on the card may be sent. */
  const changing = setSkipped.isPending || editPlanned.isPending;
  const context = cardContext(card, workout);
  const ring = exerciseRing(card);
  // The first unlogged row after the current one reads "Next".
  const nextRow =
    active === null
      ? null
      : (rows.find((r) => !r.saved && r.setNumber > active)?.setNumber ?? null);

  // The pinned Log set (design §9.7): what it shows for this card.
  const weightNow = needsWeight ? readWeight(weightText) : null;
  const value =
    active !== null ? logSetValue(weightNow, draft.reps, needsWeight) : null;
  const spokenValue =
    active !== null && value
      ? logSetSpoken(active, weightNow, draft.reps, needsWeight).replace(
          `Log set ${active}, `,
          "",
        )
      : null;
  useEffect(() => {
    onLogSetChange?.(
      active === null
        ? null
        : {
            setNumber: active,
            value,
            spokenValue,
            saving,
            disabled: changing,
          },
    );
  }, [onLogSetChange, active, value, spokenValue, saving, changing]);
  useEffect(
    () => () => {
      onLogSetChange?.(null);
    },
    [onLogSetChange],
  );

  // After the lifter's own save, once the card SHOWS that set confirmed: the
  // keyboard closes and nothing is focused (Pitch 25 OVE-274). The next set
  // is ready on the card (its row is already there), but the lifter chooses
  // when to type — resting, scrolling, or moving to another exercise first.
  // After the last planned set the card hands over to Next/Finish.
  useEffect(() => {
    const n = focusAfter.current;
    if (n === null || saving) return;
    if (!card.sets.some((x) => x.setNumber === n && x.saved)) return;
    focusAfter.current = null;
    onKeyboardDismissed?.();
    Keyboard.dismiss();
    if (active === null) onPlannedSetsDone?.();
  }, [card.sets, saving, active, onPlannedSetsDone, onKeyboardDismissed]);

  // Add set: the new extra row's weight is offered ("same as set N"), so
  // focus goes to reps; with nothing to offer, to weight.
  useEffect(() => {
    if (!focusExtra.current || pendingExtra === null) return;
    if (active !== pendingExtra) return;
    focusExtra.current = false;
    const target = needsWeight && weightText === "" ? weightRef : repsRef;
    target.current?.focus();
  }, [pendingExtra, active, needsWeight, weightText]);

  function addExtraSet() {
    const next = nextExtraSetNumber(card);
    if (next === null) return;
    setNotice(null);
    focusExtra.current = true;
    setExtraRow(next);
  }

  function setDraft(n: number, patch: Partial<Draft>) {
    setDrafts((d) => ({ ...d, [n]: { ...(d[n] ?? EMPTY), ...patch } }));
  }

  function fail(error: FieldError) {
    setFieldError(error);
    void haptic.warning();
    (error.field === "weight" ? weightRef : repsRef).current?.focus();
  }

  function openSwap() {
    // Never while a set is on its way: the server allows a swap only before
    // the first set, and a swap that overtook a stalled save would leave that
    // set recorded against the substitute (review finding 2).
    if (saving || changing) return;
    Keyboard.dismiss();
    setChangeError(null);
    router.push(swapHref(workout.loggedSessionId, card.loggedExerciseId));
  }

  /**
   * Change exercise (OVE-319): the picker asks before the logged sets move.
   * Never while a set is on its way, so the set lands before the change.
   */
  function openChange() {
    if (saving || changing) return;
    Keyboard.dismiss();
    setChangeError(null);
    router.push(
      changeExerciseHref(workout.loggedSessionId, card.loggedExerciseId),
    );
  }

  /** Mark not done, or undo that. The card changes only on the server's 200. */
  async function markSkipped(skipped: boolean) {
    if (changing || saving) return;
    setChangeError(null);
    try {
      await setSkipped.mutateAsync({
        loggedSessionId: workout.loggedSessionId,
        loggedExerciseId: card.loggedExerciseId,
        skipped,
      });
      void haptic.light();
    } catch (error) {
      void haptic.warning();
      setChangeError(changeFailureMessage(error, "update this exercise"));
      // Refused because the workout moved on elsewhere: show its real state.
      if (needsRefresh(error)) {
        void invalidateTraining(client, workout.loggedSessionId);
      }
    }
  }

  /** The actions row (design §9.5, RD-A3-15). */
  function onAction(key: WorkoutActionKey) {
    if (saving || changing) return;
    if (key === "swap") openSwap();
    else if (key === "correct") openChange();
    // Didn't do, and on a Wing-It exercise with no sets "Remove": the same
    // "not done" mark (Pitch 25 RD-23 hides a removed Wing-It exercise).
    else if (key === "didntDo") void markSkipped(true);
    else if (key === "addExercise") {
      Keyboard.dismiss();
      router.push(addExerciseHref(workout.loggedSessionId));
    }
  }

  /** More: the rarer things to do to this exercise (RD-A3-15). */
  async function openMore() {
    if (saving || changing) return;
    // Never open a sheet over a half-covered screen.
    Keyboard.dismiss();
    const action = await showMoreActions(card, workout);
    if (action === "details")
      router.push(exerciseAboutHref(card.performedExerciseId));
    else if (action === "fewer_sets") askFewerSets();
  }

  /**
   * Count the sets already logged as this workout's plan (design P1, RD-12).
   * The one change here that can't be undone, so it asks first. The server
   * lowers this occurrence only and removes no set.
   */
  function askFewerSets() {
    const ask = fewerSetsConfirmation({
      name: card.performedExerciseName,
      plannedSets: card.plannedSets,
      savedWorkingSets: savedWorkingSets(card),
    });
    if (!ask) return;
    Alert.alert(ask.title, ask.message, [
      { text: "Cancel", style: "cancel" },
      {
        text: ask.confirm,
        onPress: () => void lowerPlannedSets(ask.plannedSets),
      },
    ]);
  }

  async function lowerPlannedSets(plannedSets: number) {
    if (changing || saving) return;
    setChangeError(null);
    try {
      await editPlanned.mutateAsync({
        loggedSessionId: workout.loggedSessionId,
        loggedExerciseId: card.loggedExerciseId,
        plannedSets,
      });
      void haptic.light();
    } catch (error) {
      void haptic.warning();
      setChangeError(changeFailureMessage(error, "change the planned sets"));
      if (needsRefresh(error)) {
        void invalidateTraining(client, workout.loggedSessionId);
      }
    }
  }

  async function confirm() {
    if (active === null || saving || changing) return;
    const n = active;
    let weightLbs: number | null = null;
    if (needsWeight) {
      // The server's own rule, run first so nothing invalid is sent (RD-10).
      const checked = checkWeightLbs(parseWeightText(weightText));
      if (!checked.ok)
        return fail({ field: "weight", message: checked.message });
      weightLbs = checked.value;
    }
    const reps = checkLoggedReps(parseRepsText(draft.reps));
    if (!reps.ok) return fail({ field: "reps", message: reps.message });
    setFieldError(null);
    setNotice(null);
    focusAfter.current = n;
    try {
      await logSet.mutateAsync({
        loggedSessionId: workout.loggedSessionId,
        loggedExerciseId: card.loggedExerciseId,
        setNumber: n,
        // An untouched RIR sends no `rir`: the server stores "not recorded",
        // never 0 (Pitch 21f RD-8). A bodyweight set sends no weight.
        body: {
          ...(needsWeight ? { weightLbs } : {}),
          reps: reps.value,
          ...(draft.rir !== null ? { rir: draft.rir } : {}),
        },
      });
      setDrafts((d) => {
        const rest = { ...d };
        delete rest[n];
        return rest;
      });
      void haptic.light();
      // VoiceOver hears what was saved (A6 RD-A6-29), queued behind the
      // focus moving to the next set so neither cuts the other off
      // (RD-A6-119).
      announce(
        loggedSetAnnouncement(n, {
          weightLbs: needsWeight ? weightLbs : null,
          reps: reps.value,
        }),
      );
    } catch (error) {
      focusAfter.current = null;
      void haptic.warning();
      const e =
        error instanceof ApiError
          ? error
          : new ApiError("unavailable", "Couldn't save.");
      const details = e.details;
      if (e.code === "conflict") {
        setNotice(`Set ${n} was already logged.`);
        void invalidateTraining(client, workout.loggedSessionId);
      } else if (
        e.code === "invalid_state_transition" ||
        e.code === "not_found"
      ) {
        setNotice(e.message);
        void invalidateTraining(client, workout.loggedSessionId);
      } else if (details.weightLbs) {
        fail({ field: "weight", message: details.weightLbs });
      } else if (details.reps) {
        fail({ field: "reps", message: details.reps });
      } else if (details.rir) {
        // Not reachable from the chips (an older build): never blame reps.
        setNotice(details.rir);
      } else if (details.setNumber) {
        // The extra-set limit or order: the server's sentence, on the card.
        setNotice(e.message);
      } else {
        setNotice(saveFailureMessage(e));
      }
    }
  }

  // The pinned Log set saves through the card's own confirm (design §9.7).
  useEffect(() => {
    if (!logSetRef) return;
    logSetRef.current = () => void confirm();
  });

  /** One tap of − or + on the weight (OD-13): nothing is saved. */
  function stepWeightBy(n: number, direction: 1 | -1) {
    const next = stepWeight(weightText, weightStep, direction);
    if (next === null) return;
    setDraft(n, { weight: formatWeight(next) });
    if (fieldError?.field === "weight") setFieldError(null);
  }

  /** One tap of − or + on the reps; empty starts at the plan's bottom (RD-A3-11). */
  const repsStart = isOpenEnded(card) ? 1 : card.plannedRepRange.min;
  function stepRepsBy(n: number, direction: 1 | -1) {
    const next = stepReps(draft.reps, direction, repsStart);
    if (next === null) return;
    setDraft(n, { reps: String(next) });
    if (fieldError?.field === "reps") setFieldError(null);
  }

  const offeredRest =
    needsWeight && offer ? `${formatWeight(offer.weightLbs)} lbs × –` : "—";

  const accessibilityActions = [
    ...(navigation?.previous
      ? [{ name: "previous", label: "Previous exercise" }]
      : []),
    ...(navigation?.next ? [{ name: "next", label: "Next exercise" }] : []),
  ];

  return (
    <View style={{ gap: spacing.sm }}>
      <Animated.View
        {...swipe?.panHandlers}
        onTouchEnd={swipe?.onTouchEnd}
        onTouchCancel={swipe?.onTouchEnd}
        style={swipe?.style}
      >
        <Surface style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1, gap: spacing.xxs }}>
              {/* A3b (design §3): above the name, this workout only. */}
              {card.added ? <AddedTag /> : null}
              <Text
                variant="title2"
                tone={mode === "not_done" ? "muted" : "default"}
                accessibilityRole="header"
                accessibilityHint={`Exercise ${position.index + 1} of ${position.total}`}
                accessibilityActions={
                  accessibilityActions.length > 0
                    ? accessibilityActions
                    : undefined
                }
                onAccessibilityAction={(e) => {
                  if (e.nativeEvent.actionName === "previous")
                    navigation?.previous?.();
                  else if (e.nativeEvent.actionName === "next")
                    navigation?.next?.();
                }}
              >
                {card.performedExerciseName}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.xs,
                }}
              >
                <Text variant="callout" tone="muted" style={{ flexShrink: 1 }}>
                  {`${isOpenEnded(card) ? "" : "Target "}${targetLine(card)}${
                    needsWeight ? "" : " · bodyweight, reps only"
                  }${card.isGymVariable && card.gymName ? ` · ${card.gymName}` : ""}`}
                </Text>
                {/* A5 CX3: a machine or cable keeps its weight per gym. */}
                {card.isGymVariable && needsWeight ? (
                  <View style={{ marginVertical: -spacing.sm }}>
                    <HelpButton context="workout.gymWeight" place="workout" />
                  </View>
                ) : null}
              </View>
              {card.swapped ? (
                <Text size="xs" tone="muted">
                  Swapped from {card.plannedExerciseName}
                </Text>
              ) : null}
            </View>
            {ring && mode === "log" ? (
              <Ring
                value={ring.done / ring.planned}
                label={ring.value}
                sublabel={ring.of}
                accessibilityLabel={ring.ariaLabel}
                size={52}
              />
            ) : null}
            {mode !== "unavailable" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`More for ${card.performedExerciseName}`}
                accessibilityState={{ disabled: changing || saving }}
                disabled={changing || saving}
                hitSlop={4}
                onPress={() => void openMore()}
                style={({ pressed }) => ({
                  width: 44,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: changing || saving ? 0.5 : pressed ? 0.6 : 1,
                })}
              >
                <Symbol
                  name="ellipsis.circle"
                  size={24}
                  color={colors.mutedForeground}
                />
              </Pressable>
            ) : null}
          </View>

          {changeError ? (
            <Text
              size="sm"
              tone="destructive"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              {changeError}
            </Text>
          ) : null}

          {mode === "not_done" ? (
            <View style={{ gap: spacing.md }}>
              <Text tone="muted">
                Not done today. It won&apos;t count toward progression.
              </Text>
              <Button
                label="Undo — I'll log it"
                variant="secondary"
                loading={changing}
                onPress={() => void markSkipped(false)}
              />
            </View>
          ) : mode === "unavailable" ? (
            <View style={{ gap: spacing.xxs }}>
              <Text tone="destructive" weight="medium">
                Unavailable — choose a substitute
              </Text>
              <Text size="sm" tone="muted">
                This planned exercise was archived. Swap in a substitute to log
                it. Your plan isn&apos;t changed.
              </Text>
            </View>
          ) : (
            <>
              {insight && insight.view.kind !== "none" ? (
                <View
                  style={{
                    backgroundColor: colors.surfaceRaised,
                    borderRadius: radius.panel,
                    borderWidth: 1,
                    borderColor: colors.edge,
                    padding: spacing.md,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "flex-end",
                      gap: spacing.xs,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <InsightBlock
                        view={insight.view}
                        expanded={insight.expanded}
                        onToggle={insight.onToggle}
                        onRetry={insight.onRetry}
                      />
                    </View>
                    {/* A5 CX1: the call's "?" exists only beside the call the
                        server returned (a Free account's is withheld). */}
                    {insight.view.kind === "call" && insight.help ? (
                      <View style={{ margin: -spacing.sm }}>
                        <HelpButton
                          context="workout.call"
                          place="workout"
                          call={insight.help}
                        />
                      </View>
                    ) : null}
                  </View>
                </View>
              ) : null}

              <View style={{ gap: spacing.sm }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.xs,
                  }}
                >
                  <Symbol
                    name={icons.history.sf as never}
                    size={14}
                    color={colors.mutedForeground}
                  />
                  <Text size="sm" tone="muted" style={{ flex: 1 }}>
                    {context.line}
                  </Text>
                </View>
                {context.reference ? (
                  // Reference-only history (Prescription-Aware RD): its own
                  // panel, never a prefill, so it can't read as this
                  // workout's weight.
                  <View
                    style={{
                      backgroundColor: colors.surfaceRaised,
                      borderRadius: radius.lg,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm,
                    }}
                  >
                    <Text
                      size="sm"
                      tone="muted"
                      accessibilityLabel={context.reference.replace(
                        "For reference:",
                        "For reference,",
                      )}
                    >
                      {context.reference}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={{ gap: spacing.xs }}>
                {rows.map((s) =>
                  s.saved ? (
                    <LoggedRow
                      key={s.setNumber}
                      set={s}
                      onPress={
                        s.loggedSetId
                          ? () => {
                              Keyboard.dismiss();
                              router.push(
                                editSetHref(
                                  workout.loggedSessionId,
                                  s.loggedSetId as string,
                                  "workout",
                                ),
                              );
                            }
                          : undefined
                      }
                    />
                  ) : s.setNumber === active ? (
                    <View
                      key={s.setNumber}
                      ref={activeRowRef}
                      testID="set-editor"
                      onLayout={onActiveRowLayout}
                      // A touch that starts here never swipes the card
                      // (design-system §8.3: steppers, chip, fields).
                      onTouchStart={swipe?.markNoSwipe}
                      style={{
                        gap: spacing.sm,
                        padding: spacing.md,
                        borderRadius: radius.panel,
                        borderWidth: 1,
                        borderColor: colors.accentEdge,
                        // The accent wash and edge mark the current set, as
                        // on the web; no glow (OD-15, OVE-347).
                        backgroundColor: colors.accentSoft,
                      }}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: spacing.sm,
                        }}
                      >
                        <Text variant="label" tone="primary">
                          {`Set ${s.setNumber}${s.extra ? " · extra" : ""} · Now`}
                        </Text>
                        {(() => {
                          const hint =
                            needsWeight && typingWeight
                              ? "Type a weight"
                              : prefillHint(offer, draft.weight !== null);
                          return hint ? (
                            <Text
                              variant="caption"
                              tone="muted"
                              numberOfLines={1}
                              style={{ flexShrink: 1 }}
                            >
                              {hint}
                            </Text>
                          ) : null;
                        })()}
                      </View>
                      <View style={{ flexDirection: "row", gap: spacing.sm }}>
                        {needsWeight ? (
                          <View style={{ flex: 1, gap: spacing.sm }}>
                            <NumberField
                              ref={weightRef}
                              barId={keypadBarId(
                                card.loggedExerciseId,
                                s.setNumber,
                                "weight",
                              )}
                              barAction={{
                                label: "Next",
                                onPress: () => repsRef.current?.focus(),
                              }}
                              value={weightText}
                              unit="lb"
                              keyboardType="decimal-pad"
                              label={`Set ${s.setNumber} weight in pounds`}
                              hint={
                                showCaption
                                  ? (guidance.caption ?? undefined)
                                  : undefined
                              }
                              invalid={fieldError?.field === "weight"}
                              editable={!saving}
                              onFocusChange={setTypingWeight}
                              onChangeText={(t) => {
                                setDraft(s.setNumber, { weight: t });
                                if (fieldError?.field === "weight")
                                  setFieldError(null);
                              }}
                            />
                            <Stepper
                              decrease={{
                                label: `Decrease weight by ${stepSpoken(weightStep)}`,
                                disabled:
                                  saving ||
                                  stepWeight(weightText, weightStep, -1) ===
                                    null,
                                onPress: () => stepWeightBy(s.setNumber, -1),
                              }}
                              increase={{
                                label: `Increase weight by ${stepSpoken(weightStep)}`,
                                disabled:
                                  saving ||
                                  stepWeight(weightText, weightStep, 1) ===
                                    null,
                                onPress: () => stepWeightBy(s.setNumber, 1),
                              }}
                            >
                              <StepChip
                                equipment={card.equipmentType}
                                step={weightStep}
                                disabled={saving}
                                onChange={(next) => onStepChange?.(next)}
                              />
                            </Stepper>
                          </View>
                        ) : null}
                        <View style={{ flex: 1, gap: spacing.sm }}>
                          <NumberField
                            ref={repsRef}
                            barId={keypadBarId(
                              card.loggedExerciseId,
                              s.setNumber,
                              "reps",
                            )}
                            value={draft.reps}
                            unit="reps"
                            keyboardType="number-pad"
                            label={`Set ${s.setNumber} reps`}
                            invalid={fieldError?.field === "reps"}
                            editable={!saving}
                            onChangeText={(t) => {
                              setDraft(s.setNumber, { reps: t });
                              if (fieldError?.field === "reps")
                                setFieldError(null);
                            }}
                          />
                          <Stepper
                            decrease={{
                              label: "One rep fewer",
                              disabled:
                                saving ||
                                stepReps(draft.reps, -1, repsStart) === null,
                              onPress: () => stepRepsBy(s.setNumber, -1),
                            }}
                            increase={{
                              label: "One rep more",
                              disabled:
                                saving ||
                                stepReps(draft.reps, 1, repsStart) === null,
                              onPress: () => stepRepsBy(s.setNumber, 1),
                            }}
                          >
                            <Text
                              size="sm"
                              tone="muted"
                              accessibilityElementsHidden
                              importantForAccessibility="no"
                            >
                              {REPS_STEP_LABEL}
                            </Text>
                          </Stepper>
                        </View>
                      </View>
                      {showCaption ? (
                        <Text size="xs" tone="muted">
                          {guidance.caption}
                        </Text>
                      ) : null}
                      {guidance.use ? (
                        // The lifter's choice, never automatic: it only
                        // fills this unsaved box (no save, no focus change).
                        <View style={{ alignItems: "flex-start" }}>
                          <Button
                            label={guidance.use.label}
                            variant="text"
                            accessibilityHint="Puts the suggested weight in this set's weight box. Nothing is saved."
                            onPress={() =>
                              setDraft(s.setNumber, {
                                weight: formatWeight(guidance.use!.lbs),
                              })
                            }
                          />
                        </View>
                      ) : null}
                      {/* Optional, inside the row the screen keeps above the
                          keyboard. It never starts selected and is never
                          carried from the set before (RD-8, RD-A3-16). */}
                      <RirPicker
                        help
                        setNumber={s.setNumber}
                        value={draft.rir}
                        disabled={saving}
                        onChange={(rir) => setDraft(s.setNumber, { rir })}
                      />
                      {fieldError ? (
                        <Text
                          size="sm"
                          tone="destructive"
                          accessibilityRole="alert"
                          accessibilityLiveRegion="polite"
                        >
                          {fieldError.message}
                        </Text>
                      ) : null}
                      {notice ? (
                        // In the active row, so it stays above the keyboard
                        // with the numbers it kept (OVE-213).
                        <Text
                          size="sm"
                          tone="destructive"
                          accessibilityRole="alert"
                          accessibilityLiveRegion="polite"
                        >
                          {notice}
                        </Text>
                      ) : null}
                    </View>
                  ) : (
                    <View
                      key={s.setNumber}
                      accessible
                      accessibilityLabel={`Set ${s.setNumber}${s.extra ? ", extra" : ""}, not logged yet`}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: spacing.sm,
                        minHeight: 44,
                        paddingHorizontal: spacing.sm,
                      }}
                    >
                      <Text tone="muted" style={setNumeralStyle(large)}>
                        Set {s.setNumber}
                      </Text>
                      <Text tone="muted" style={{ flex: 1 }}>
                        {offeredRest}
                      </Text>
                      {s.setNumber === nextRow ? (
                        <Text size="sm" tone="muted">
                          Next
                        </Text>
                      ) : null}
                    </View>
                  ),
                )}
              </View>

              {notice && active === null ? (
                <Text
                  size="sm"
                  tone="destructive"
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                >
                  {notice}
                </Text>
              ) : null}

              {active === null ? (
                <View style={{ gap: spacing.xs, alignItems: "flex-start" }}>
                  <Text size="sm" tone="muted" accessibilityLiveRegion="polite">
                    All {card.plannedSets} sets logged.
                  </Text>
                  {nextExtraSetNumber(card) !== null ? (
                    // More than planned is an extra set: recorded and
                    // labelled, and the plan's count keeps its meaning (RD-11).
                    <Button
                      label="Add set"
                      variant="text"
                      disabled={changing}
                      accessibilityHint="Adds one extra set beyond the plan"
                      onPress={addExtraSet}
                    />
                  ) : null}
                </View>
              ) : null}
            </>
          )}
        </Surface>
      </Animated.View>
      <ExerciseActionsRow
        card={card}
        workout={workout}
        busy={saving || changing}
        onAction={onAction}
      />
    </View>
  );
}

/**
 * − and + around a middle control (the step chip, or "± 1"), each a
 * 44-point round button that says its step (design §9.4).
 */
function Stepper({
  decrease,
  increase,
  children,
}: {
  decrease: { label: string; disabled: boolean; onPress: () => void };
  increase: { label: string; disabled: boolean; onPress: () => void };
  children: React.ReactNode;
}) {
  const { colors, radius, spacing } = useTheme();
  const button = (b: typeof decrease, symbol: "plus" | "minus") => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={b.label}
      accessibilityState={{ disabled: b.disabled }}
      disabled={b.disabled}
      onPress={b.onPress}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? colors.surfaceInset : "transparent",
        opacity: b.disabled ? 0.4 : 1,
      })}
    >
      <Symbol
        name={symbol}
        size={18}
        color={colors.foreground}
        weight="medium"
      />
    </Pressable>
  );
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderRadius: radius.full,
        backgroundColor: colors.surfaceInset,
        paddingHorizontal: spacing.xxs,
      }}
    >
      {button(decrease, icons.decrease.sf)}
      <View style={{ flexShrink: 1, alignItems: "center" }}>{children}</View>
      {button(increase, icons.increase.sf)}
    </View>
  );
}

/**
 * A saved set: plain text from the server's record, marked Done only after
 * its 200. Pressing it opens Edit set (Pitch 21f RD-10): a correction of this
 * row's values, never a new set.
 */
function LoggedRow({
  set,
  onPress,
}: {
  set: ExerciseCardDto["sets"][number];
  onPress?: () => void;
}) {
  const { colors, radius, spacing } = useTheme();
  const large = useLargeText();
  const shown = { ...set, reps: set.reps ?? 0 };
  const rir = rirSpoken(set.rir);
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`Set ${set.setNumber}${set.extra ? ", extra" : ""}, ${setValueSpoken(shown)}${rir ? `, ${rir}` : ""}, logged`}
      accessibilityHint={onPress ? "Opens this set to correct it" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        minHeight: 44,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.lg,
        backgroundColor: pressed ? tint(colors.primary, 0.1) : "transparent",
      })}
    >
      <Text tone="muted" style={setNumeralStyle(large)}>
        Set {set.setNumber}
      </Text>
      <Text weight="medium" style={{ flex: 1 }}>
        {setValueLabel(shown)}
      </Text>
      <Symbol
        name="checkmark"
        size={14}
        color={colors.primaryText}
        weight="semibold"
      />
      <Text size="sm" tone="primary">
        Done
      </Text>
    </Pressable>
  );
}

type NumberFieldProps = {
  /** This input's own keypad bar id (OVE-213) and its optional left action. */
  barId: string;
  barAction?: BarAction;
  value: string;
  unit: string;
  keyboardType: "decimal-pad" | "number-pad";
  label: string;
  hint?: string;
  invalid: boolean;
  editable: boolean;
  onChangeText: (t: string) => void;
  onFocusChange?: (focused: boolean) => void;
  ref?: React.RefObject<TextInputInstance | null>;
};

/**
 * The editor's number (design §9.4): the `display` numeral with its unit over
 * an underline, a real text field (tapping selects the value, so typing
 * replaces it).
 */
function NumberField({
  barId,
  barAction,
  value,
  unit,
  keyboardType,
  label,
  hint,
  invalid,
  editable,
  onChangeText,
  onFocusChange,
  ref,
}: NumberFieldProps) {
  const { colors, radius, spacing } = useTheme();
  const [hasFocus, setHasFocus] = useState(false);
  const display = roleStyle("display");
  return (
    <>
      <Pressable
        onPress={() => ref?.current?.focus()}
        accessible={false}
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          justifyContent: "center",
          minHeight: 64,
          paddingHorizontal: spacing.sm,
          borderRadius: radius.lg,
          borderWidth: hasFocus || invalid ? 2 : 0,
          borderBottomWidth: hasFocus || invalid ? 2 : 1,
          borderColor: invalid
            ? colors.destructive
            : hasFocus
              ? colors.ring
              : colors.inputEdge,
          backgroundColor: hasFocus ? colors.surface : "transparent",
          gap: spacing.xs,
        }}
      >
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          inputAccessoryViewID={barId}
          editable={editable}
          selectTextOnFocus
          accessibilityLabel={label}
          accessibilityHint={hint}
          accessibilityState={{ disabled: !editable }}
          onFocus={() => {
            setHasFocus(true);
            onFocusChange?.(true);
          }}
          onBlur={() => {
            setHasFocus(false);
            onFocusChange?.(false);
          }}
          placeholder="–"
          placeholderTextColor={colors.mutedForeground}
          style={{
            minWidth: 48,
            maxWidth: "80%",
            textAlign: "center",
            fontSize: display.fontSize,
            lineHeight: display.lineHeight,
            letterSpacing: display.letterSpacing,
            fontFamily: fontFamily.medium,
            fontVariant: ["tabular-nums"],
            color: colors.foreground,
            paddingVertical: 0,
          }}
        />
        <Text size="sm" tone="muted">
          {unit}
        </Text>
      </Pressable>
      {/* After its input, so the bar finds it when both mount (OVE-213). */}
      <InputAccessoryView
        nativeID={barId}
        // The bar shows in the keyboard, but React Native also leaves an empty
        // placeholder view here, absolutely positioned over the inputs. A
        // RECYCLED placeholder comes back unhidden (its layout reset forces
        // hidden = NO after updateProps hid it) and swallowed taps meant for
        // the inputs, so after moving between exercises a field wouldn't focus
        // (OVE-214). With pointerEvents "none" its hit test returns nil. The
        // bar's own buttons live in the keyboard, outside the placeholder.
        style={{ pointerEvents: "none" }}
      >
        <KeypadBar action={barAction} />
      </InputAccessoryView>
    </>
  );
}

/**
 * The bar above the keypad (design §8). Done, on the right where the thumb
 * goes to put the keyboard away, only hides it and keeps the draft (OVE-214);
 * it never saves a set — Log set is its own pinned button (Pitch 25 OVE-274:
 * a "Log set" here was tapped to dismiss and saved by accident). On weight,
 * Next on the left moves to reps.
 */
function KeypadBar({ action }: { action?: BarAction }) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.xs,
        backgroundColor: colors.card,
        borderTopWidth: 1,
        borderTopColor: colors.border,
      }}
    >
      {action ? (
        <Button label={action.label} variant="text" onPress={action.onPress} />
      ) : (
        <View />
      )}
      <Button
        label="Done"
        variant="text"
        accessibilityHint="Hides the keyboard. Your numbers stay; Log set saves the set."
        onPress={() => Keyboard.dismiss()}
      />
    </View>
  );
}
