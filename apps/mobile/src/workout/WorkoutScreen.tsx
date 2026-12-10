import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  View,
  type ScrollViewInstance,
} from "react-native";
import { Stack, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { WorkoutDto } from "@overload/shared/contracts/logging";
import { icons } from "@overload/shared/design/icons";
import type { CallHelpInput } from "@overload/shared/help/contextual";
import { formatRepTarget } from "@overload/shared/plan/rep-target";
import { formatPlanDate } from "@overload/shared/plan/calendar";
import { weightSteps } from "@overload/shared/logging/increments";
import {
  endOfWorkout,
  exercisePositionLabel,
  exerciseState,
  upNextDetail,
  upNextIndex,
} from "@overload/shared/logging/workout-nav";
import { ApiError } from "../api/errors";
import {
  useChangeGym,
  useCompleteWorkout,
  useFetchGyms,
  TRAINING_KEYS,
  useInsightReadState,
  useWorkout,
  useWorkoutInsights,
} from "../api/training";
import { pickGymFromSheet } from "../today/useStartWorkout";
import { HelpSheetHost } from "../help/HelpSheetHost";
import { DeloadWeekBanner } from "../insights/DeloadWeekBanner";
import { useReduceMotion } from "../ui/useReduceMotion";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { SkeletonCard } from "../ui/Skeleton";
import { LoadErrorState } from "../ui/LoadErrorState";
import { StateView } from "../ui/StateView";
import { Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import {
  canFinish,
  initialExerciseIndex,
  isOpenEnded,
  isWingIt,
  unfinishedExercises,
  visibleExercises,
} from "./card-model";
import {
  ADDED_EXERCISE_COPY,
  WING_IT_COPY,
} from "@overload/shared/logging/wing-it";
import { AllExercisesSheet } from "./AllExercisesSheet";
import { useCardSwipe } from "./card-swipe";
import {
  ExerciseCard,
  type DraftStore,
  type LogSetState,
} from "./ExerciseCard";
import { callForCard, insightFor } from "./insight-model";
import { useKeepAboveKeyboard } from "./keep-above-keyboard";
import { changeFailureMessage } from "./messages";
import { addExerciseHref, loggedWorkoutHref, summaryHref } from "./routes";
import {
  clearCardFocus,
  peekCardFocus,
  subscribeCardFocus,
} from "./focus-request";
import { headerActions } from "../ui/stackOptions";
import { finishConfirmation as sharedFinishConfirmation } from "@overload/shared/logging/corrections";

/**
 * The finish confirmation (design F1; OVE-318 RD-10): every Finish asks
 * first, with the web runner's rule and the shared words. Unfinished
 * exercises are listed when there are any.
 */
export function finishConfirmation(workout: WorkoutDto): {
  title: string;
  message: string;
  cancel: string;
  confirm: string;
} {
  const c = sharedFinishConfirmation(unfinishedExercises(workout));
  return {
    title: c.title,
    message: c.message,
    cancel: c.cancel,
    confirm: c.confirm,
  };
}

export function finishFailureMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "network") {
      return "Couldn't finish — Overload needs a connection. Your sets are saved.";
    }
    if (error.temporary) {
      return "Couldn't finish — Overload isn't responding. Your sets are saved.";
    }
    return error.message;
  }
  return "Couldn't finish. Your sets are saved.";
}

/**
 * The header's second line (design §9.1): the gym and the date ("Downtown
 * Gym · Sat, Nov 14"), with "a past day" when logging an earlier date. The
 * workout read carries no start time, so the date stands in (RD-A3-14).
 */
export function workoutSubtitle(
  workout: Pick<WorkoutDto, "gymName" | "scheduledFor" | "isHistoricalDate">,
): string {
  const date = workout.isHistoricalDate
    ? `${formatPlanDate(workout.scheduledFor)} · a past day`
    : formatPlanDate(workout.scheduledFor);
  return [workout.gymName, date].filter(Boolean).join(" · ");
}

/** The pinned bar's forward action once the card has nothing to log (§9.7). */
export function forwardAction(
  exercises: WorkoutDto["exercises"],
  index: number,
  wingIt: boolean,
): { kind: "next"; index: number; label: string } | { kind: "finish" } {
  const n = wingIt ? null : upNextIndex(exercises, index);
  if (n !== null) {
    return {
      kind: "next",
      index: n,
      label: `Next: ${exercises[n].performedExerciseName}`,
    };
  }
  return { kind: "finish" };
}

/**
 * W1 Workout (Pitch 21e design §6, §15; RD-7, RD-13), in the Overload 2.0
 * Layered workout design (A3 workout design §9): the header with Finish, the
 * pager ("Exercise n of N", dots, All exercises), one exercise card at a time
 * (swipe on the card body; Previous and Next as VoiceOver actions), Up next,
 * and Log set pinned at the bottom. It opens on the first unfinished
 * exercise. Finish runs the server's completion rule; the alert first lists
 * what is unfinished, exactly as the web runner does.
 */
export function WorkoutScreen({
  loggedSessionId,
}: {
  loggedSessionId: string;
}) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const query = useWorkout(loggedSessionId);
  const complete = useCompleteWorkout();
  const [index, setIndex] = useState<number | null>(null);
  const [finishError, setFinishError] = useState<string | null>(null);
  const changeGym = useChangeGym();
  const fetchGyms = useFetchGyms();
  const [gymNote, setGymNote] = useState<{
    tone: "error" | "info";
    message: string;
  } | null>(null);
  const choosingGym = useRef(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const finishing = useRef(false);
  /** The weight step each exercise uses this time (RD-A3-13; never stored). */
  const [steps, setSteps] = useState<Record<string, number>>({});
  // Typed values per exercise while the workout is open (never stored).
  const [draftStore] = useState<DraftStore>(() => new Map());
  /** The current card's Log set (design §9.7), reported by the card. */
  const [logState, setLogState] = useState<LogSetState | null>(null);
  const logSetRef = useRef<(() => void) | null>(null);
  const [allOpen, setAllOpen] = useState(false);
  /** The pinned bar's height, so the active set stays above it too. */
  const [barHeight, setBarHeight] = useState(0);
  // The active set stays above the keyboard and its keypad bar (OVE-213),
  // and above the pinned Log set.
  const {
    row: activeRowRef,
    content: contentRef,
    reveal: revealActiveRow,
    forget: forgetKeyboard,
  } = useKeepAboveKeyboard(scroll, spacing.md + barHeight);

  const workout = query.data?.workout;
  // The cards' calls (Pitch 21g RD-1, RD-2): a separate read of the gated
  // workout, only while it's in progress. Logging never waits for it.
  const insights = useWorkoutInsights(loggedSessionId, {
    enabled: workout?.status === "in_progress",
  });
  const insightRead = useInsightReadState(
    insights,
    TRAINING_KEYS.workoutInsights(loggedSessionId),
  );
  /** Which cards show their evidence, by occurrence; kept across cards. */
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  // Open on the first unfinished card once, when the workout first loads
  // (state adjusted during render, so there is no auto-advance afterwards).
  if (workout && index === null) setIndex(initialExerciseIndex(workout));
  // A Wing-It workout (Pitch 25 review #1): the card the Add exercise picker
  // chose — added, restored, or already there — is shown once it is listed.
  const focusId = useSyncExternalStore(subscribeCardFocus, () =>
    peekCardFocus(loggedSessionId),
  );
  // Applied during render, like the index above; the request itself is
  // cleared after the commit (it is outside React).
  const focusAt =
    focusId && workout
      ? visibleExercises(workout).findIndex(
          (e) => e.loggedExerciseId === focusId,
        )
      : -1;
  const [appliedFocus, setAppliedFocus] = useState<string | null>(null);
  if (focusId && focusAt >= 0 && appliedFocus !== focusId) {
    setAppliedFocus(focusId);
    setIndex(focusAt);
  } else if (!focusId && appliedFocus !== null) {
    setAppliedFocus(null);
  }
  useEffect(() => {
    if (focusId && appliedFocus === focusId) clearCardFocus(loggedSessionId);
  }, [focusId, appliedFocus, loggedSessionId]);

  const scrollTop = useCallback(
    () => scroll.current?.scrollTo({ y: 0, animated: false }),
    [],
  );

  const exercises = workout ? visibleExercises(workout) : [];
  const i = Math.min(index ?? 0, Math.max(0, exercises.length - 1));
  const go = useCallback(
    (to: number) => {
      setIndex(Math.min(exercises.length - 1, Math.max(0, to)));
      scrollTop();
    },
    [exercises.length, scrollTop],
  );
  const swipe = useCardSwipe({
    canPrevious: i > 0,
    canNext: i < exercises.length - 1,
    go: (direction) => {
      void haptic.selection();
      go(i + direction);
    },
    reduceMotion,
  });

  if (!workout) {
    return (
      <Frame>
        {query.isError ? (
          <LoadErrorState
            error={query.error}
            subject="This workout"
            request={`GET /workouts/${loggedSessionId}`}
            byId
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
            secondaryAction={{ label: "Back", onPress: () => router.back() }}
          />
        ) : (
          <SkeletonCard rows={5} />
        )}
      </Frame>
    );
  }

  // Finished by THIS screen: it is already on its way to the summary, so it
  // keeps showing the workout instead of flashing "finished" as it leaves.
  if (workout.status === "complete" && !complete.isSuccess) {
    return (
      <Frame title={workout.sessionName}>
        <StateView
          icon="checkmark.circle"
          title="This workout is finished."
          message="Its sets are in History."
          action={{
            label: "View workout",
            onPress: () => router.replace(loggedWorkoutHref(loggedSessionId)),
          }}
        />
      </Frame>
    );
  }

  const wingIt = isWingIt(workout);
  const current = exercises[i];
  // The current card's call, only while it is shown as current (OVE-229).
  const currentCall = current
    ? callForCard(insights.data?.progression, current.loggedExerciseId)
    : undefined;
  const currentView = current ? insightFor(insightRead, currentCall) : null;
  const currentGuidance =
    currentView?.kind === "call" && currentCall?.recommendation
      ? {
          callKind: currentCall.recommendation.kind,
          suggestedLbs: currentCall.suggestion?.lbs ?? null,
        }
      : null;
  // A5 CX1: the help sheet explains the call exactly as the card shows it,
  // from the gated call the server returned (none on Free: no "?").
  const currentHelp: CallHelpInput | null =
    current && currentView?.kind === "call" && currentCall?.recommendation
      ? {
          recommendation: currentCall.recommendation,
          tag: currentCall.tag,
          rirEffect: currentCall.rirEffect ?? null,
          repTarget: isOpenEnded(current)
            ? null
            : formatRepTarget(
                current.plannedRepRange.min,
                current.plannedRepRange.max,
              ),
          when: "today",
          externalLoad: current.requiresExternalWeight,
        }
      : null;
  const finishable = canFinish(workout);
  const upNext = wingIt ? null : upNextIndex(exercises, i);
  const end = endOfWorkout(exercises, i, wingIt);
  const forward = forwardAction(exercises, i, wingIt);

  async function finish() {
    // A synchronous guard: a second tap before the re-render sends nothing.
    if (finishing.current) return;
    finishing.current = true;
    setFinishError(null);
    try {
      await complete.mutateAsync(loggedSessionId);
      void haptic.success();
      router.replace(summaryHref(loggedSessionId));
    } catch (error) {
      void haptic.warning();
      setFinishError(finishFailureMessage(error));
    } finally {
      finishing.current = false;
    }
  }

  /**
   * Change where this workout is logged (Pitch 21f RD-5): the same sheet Start
   * uses, only while the server says the gym isn't locked. The workout is read
   * again afterwards, so every machine and cable card shows that gym's history.
   */
  async function chooseGym() {
    if (choosingGym.current || !workout) return;
    choosingGym.current = true;
    Keyboard.dismiss();
    setGymNote(null);
    try {
      const { gyms } = await fetchGyms();
      // No gym yet (a planned workout started before 9x): one gym is the
      // choice, with nothing to ask.
      if (!workout.gymName && gyms.length === 1) {
        await changeGym.mutateAsync({ loggedSessionId, gymId: gyms[0]!.id });
        void haptic.light();
        return;
      }
      if (gyms.length <= 1) {
        setGymNote({
          tone: "info",
          message: "This is your only gym. Add another on the web.",
        });
        return;
      }
      const picked = await pickGymFromSheet(
        gyms.map((g) =>
          g.name === workout.gymName ? `${g.name} (current)` : g.name,
        ),
      );
      const gym = picked === null ? null : gyms[picked];
      if (!gym) return;
      await changeGym.mutateAsync({ loggedSessionId, gymId: gym.id });
      void haptic.light();
    } catch (error) {
      void haptic.warning();
      setGymNote({
        tone: "error",
        message: changeFailureMessage(error, "change the gym"),
      });
      // Refused (a set was logged meanwhile): show the workout as it is.
      void query.refetch();
    } finally {
      choosingGym.current = false;
    }
  }

  /**
   * Every Finish asks first (OVE-318). From All exercises the alert is shown
   * over the open sheet and the sheet closes only once it is answered: an
   * alert raised while a page sheet is dismissing is dismissed with it on iOS.
   */
  function requestFinish(fromSheet = false) {
    if (!finishable || complete.isPending || !workout) return;
    const confirm = finishConfirmation(workout);
    Alert.alert(confirm.title, confirm.message, [
      { text: confirm.cancel, style: "cancel" },
      {
        text: confirm.confirm,
        onPress: () => {
          if (fromSheet) setAllOpen(false);
          void finish();
        },
      },
    ]);
  }

  const subtitle = workoutSubtitle(workout);
  const stepFor = (card: WorkoutDto["exercises"][number]) =>
    steps[card.loggedExerciseId] ?? weightSteps(card.equipmentType).suggested;

  return (
    // The card's "?" open their sheets here, beside the screen and outside
    // the card's swipe responder (RD-A5-113).
    <HelpSheetHost>
      <Stack.Screen
        options={{
          title: workout.sessionName,
          headerTitle: () => (
            <View style={{ alignItems: "center" }}>
              <Text variant="headline" numberOfLines={1}>
                {workout.sessionName}
              </Text>
              {subtitle ? (
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          ),
          ...headerActions({
            right: (
              <Button
                label="Finish"
                variant="text"
                disabled={!finishable || complete.isPending}
                onPress={() => requestFinish()}
              />
            ),
          }),
        }}
      />
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1, backgroundColor: colors.background }}
      >
        <ScrollView
          ref={scroll}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          style={{ flex: 1, backgroundColor: colors.background }}
        >
          {/* Measured to find the scroll offset (OVE-213). */}
          <View
            ref={contentRef}
            style={{ padding: spacing.lg, gap: spacing.md }}
          >
            {/* The server says this workout's date is in a scheduled-deload
                week (Pitch 21g RD-11); every plan sees it. */}
            {workout.scheduledDeloadWeek ? (
              <DeloadWeekBanner help="workout" />
            ) : null}
            {exercises.length > 0 ? (
              <Pager
                exercises={exercises}
                index={i}
                onAll={() => {
                  Keyboard.dismiss();
                  setAllOpen(true);
                }}
              />
            ) : null}
            {!workout.gymLocked && (workout.gymName || !wingIt) ? (
              // Before the first set only: after it the server locks the
              // gym, and the gym stays in the header. A planned workout
              // started before 9x with no exercises has no gym yet; choosing
              // one lets it take an added exercise (RD-A3b-10).
              <View style={{ alignItems: "flex-start" }}>
                <Button
                  label={workout.gymName ? "Change gym" : "Choose gym"}
                  variant="text"
                  loading={changeGym.isPending}
                  accessibilityHint={
                    workout.gymName
                      ? `This workout is at ${workout.gymName}. You can change it until the first set is logged.`
                      : "This workout has no gym yet. Choose one before adding an exercise."
                  }
                  onPress={() => void chooseGym()}
                />
              </View>
            ) : null}
            {gymNote ? (
              <Banner tone={gymNote.tone} message={gymNote.message} />
            ) : null}
            {current ? (
              <ExerciseCard
                // Keyed by occurrence, so a draft never leaks to another card.
                key={current.loggedExerciseId}
                card={current}
                workout={workout}
                position={{ index: i, total: exercises.length }}
                activeRowRef={activeRowRef}
                draftStore={draftStore}
                onActiveRowLayout={revealActiveRow}
                onKeyboardDismissed={forgetKeyboard}
                step={stepFor(current)}
                onStepChange={(step) =>
                  setSteps((s) => ({ ...s, [current.loggedExerciseId]: step }))
                }
                onLogSetChange={setLogState}
                logSetRef={logSetRef}
                swipe={swipe}
                navigation={{
                  previous: i > 0 ? () => go(i - 1) : null,
                  next: i < exercises.length - 1 ? () => go(i + 1) : null,
                }}
                insight={{
                  view: currentView ?? { kind: "none" },
                  guidance: currentGuidance,
                  help: currentHelp,
                  expanded: expanded[current.loggedExerciseId] === true,
                  onToggle: () =>
                    setExpanded((e) => ({
                      ...e,
                      [current.loggedExerciseId]: !e[current.loggedExerciseId],
                    })),
                  onRetry: () => void insights.refetch(),
                }}
              />
            ) : wingIt ? (
              <StateView
                icon="plus.circle"
                title={WING_IT_COPY.emptyTitle}
                message={WING_IT_COPY.emptyMessage}
                action={{
                  label: WING_IT_COPY.addExercise,
                  onPress: () => router.push(addExerciseHref(loggedSessionId)),
                }}
              />
            ) : (
              // A3b: a planned session with no exercises takes one for this
              // workout only (RD-A3b-10 keeps its gym on the workout).
              <StateView
                icon="plus.circle"
                title="No exercises in this workout."
                message={ADDED_EXERCISE_COPY.pickerNote}
                action={
                  workout.status === "in_progress"
                    ? {
                        label: WING_IT_COPY.addExercise,
                        onPress: () =>
                          router.push(addExerciseHref(loggedSessionId)),
                      }
                    : undefined
                }
              />
            )}
            {upNext !== null ? (
              <UpNext card={exercises[upNext]} onPress={() => go(upNext)} />
            ) : null}
            {end ? (
              <EndOfWorkout
                title={end.title}
                message={end.message}
                onAllExercises={
                  end.unfinished > 0
                    ? () => {
                        // As the Pager's All exercises: the keyboard first.
                        Keyboard.dismiss();
                        setAllOpen(true);
                      }
                    : undefined
                }
              />
            ) : null}
            {finishError ? <Banner message={finishError} /> : null}
          </View>
        </ScrollView>
        {current ? (
          <View
            testID="log-set-bar"
            onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}
            style={{
              paddingHorizontal: spacing.lg,
              paddingTop: spacing.sm,
              paddingBottom: Math.max(insets.bottom, spacing.md),
              backgroundColor: colors.background,
            }}
          >
            {logState ? (
              <Button
                label={
                  logState.saving
                    ? "Saving…"
                    : logState.value
                      ? `Log set ${logState.setNumber}  |  ${logState.value}`
                      : `Log set ${logState.setNumber}`
                }
                accessibilityLabel={
                  logState.saving
                    ? `Saving set ${logState.setNumber}`
                    : `Log set ${logState.setNumber}`
                }
                accessibilityValue={
                  logState.spokenValue && !logState.saving
                    ? { text: logState.spokenValue }
                    : undefined
                }
                loading={logState.saving}
                disabled={logState.disabled}
                onPress={() => logSetRef.current?.()}
              />
            ) : forward.kind === "next" ? (
              <Button
                // One line at any length or text size: the name truncates
                // and VoiceOver still reads it whole (OVE-213).
                label={forward.label}
                numberOfLines={1}
                onPress={() => go(forward.index)}
              />
            ) : (
              <Button
                label="Finish workout"
                disabled={!finishable}
                loading={complete.isPending}
                onPress={() => requestFinish()}
              />
            )}
          </View>
        ) : null}
      </KeyboardAvoidingView>
      <AllExercisesSheet
        visible={allOpen}
        exercises={exercises}
        index={i}
        finishable={finishable && !complete.isPending}
        onClose={() => setAllOpen(false)}
        onJump={(to) => {
          setAllOpen(false);
          go(to);
        }}
        onAdd={() => {
          setAllOpen(false);
          router.push(addExerciseHref(loggedSessionId));
        }}
        onFinish={() => requestFinish(true)}
      />
    </HelpSheetHost>
  );
}

/**
 * Where the lifter is (design §9.2): one dot per exercise (the current one a
 * wider accent pill, finished ones accent) — decoration, hidden from
 * VoiceOver — then "Exercise n of N", and All exercises on the right.
 */
function Pager({
  exercises,
  index,
  onAll,
}: {
  exercises: WorkoutDto["exercises"];
  index: number;
  onAll: () => void;
}) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.sm,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          flexShrink: 1,
        }}
      >
        {exercises.length > 1 ? (
          <View
            testID="exercise-dots"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
          >
            {exercises.map((e, n) => {
              const finished = exerciseState(e) === "done";
              return (
                <View
                  key={e.loggedExerciseId}
                  style={{
                    width: n === index ? 18 : 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor:
                      n === index || finished
                        ? colors.primary
                        : colors.edgeStrong,
                  }}
                />
              );
            })}
          </View>
        ) : null}
        <Text variant="label" tone="muted" numberOfLines={1}>
          {exercisePositionLabel(index, exercises.length)}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="All exercises"
        hitSlop={8}
        onPress={onAll}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.xs,
          minHeight: 44,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Symbol
          name={icons.allExercises.sf as never}
          size={16}
          color={colors.foreground}
        />
        <Text variant="callout">All exercises</Text>
      </Pressable>
    </View>
  );
}

/**
 * Up next (design §9.5): the next exercise with sets still to log, its target
 * and trusted weight, and a chevron. Tapping goes to it.
 */
function UpNext({
  card,
  onPress,
}: {
  card: WorkoutDto["exercises"][number];
  onPress: () => void;
}) {
  const { colors, spacing } = useTheme();
  const detail = upNextDetail(card);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Up next, ${card.performedExerciseName}, ${detail}`}
      accessibilityHint="Opens this exercise"
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      <Surface
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          paddingVertical: spacing.md,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="label" tone="muted">
            Up next
          </Text>
          <Text variant="bodyStrong" numberOfLines={1}>
            {card.performedExerciseName}
          </Text>
        </View>
        <Text
          variant="caption"
          tone="muted"
          numberOfLines={2}
          style={{ flexShrink: 1, textAlign: "right" }}
        >
          {detail}
        </Text>
        <Symbol name="chevron.right" size={14} color={colors.mutedForeground} />
      </Surface>
    </Pressable>
  );
}

/**
 * The end-of-workout note (OVE-340), where Up next would be: it
 * never wraps back to exercise 1, says what is still to log, and leaves
 * finishing to the pinned Finish workout (with its confirmation).
 */
function EndOfWorkout({
  title,
  message,
  onAllExercises,
}: {
  title: string;
  message: string;
  onAllExercises?: () => void;
}) {
  const { spacing } = useTheme();
  return (
    <Surface testID="end-of-workout" style={{ gap: spacing.sm }}>
      <View accessible style={{ gap: 2 }}>
        <Text variant="label" tone="muted">
          {title}
        </Text>
        <Text>{message}</Text>
      </View>
      {onAllExercises ? (
        <Button
          label="Go back to an exercise"
          variant="secondary"
          size="md"
          accessibilityHint="Opens All exercises"
          onPress={onAllExercises}
        />
      ) : null}
    </Surface>
  );
}

function Frame({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const { colors, spacing } = useTheme();
  return (
    <>
      {title ? <Stack.Screen options={{ title }} /> : null}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        {children}
      </ScrollView>
    </>
  );
}
