import { useRef, useState } from "react";
import { Alert, View } from "react-native";
import { Stack } from "expo-router";
import type { MuscleGroupValue } from "@overload/shared/exercises/taxonomy";
import {
  CORRECTION_COPY,
  changeExerciseConfirmation,
} from "@overload/shared/logging/corrections";
import { useCorrectExercise, useCorrectionCandidates } from "../api/training";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { Text } from "../ui/Text";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import { HelpButton } from "../help/HelpButton";
import { headerActions } from "../ui/stackOptions";
import { ExerciseChoiceList, type ExerciseChoice } from "./ExerciseChoiceList";
import { changeFailureMessage } from "./messages";
import { muscleChips } from "./SwapScreen";

/**
 * Change exercise (OVE-319, design §15): a modal over the workout for a card
 * whose sets are already logged. Choosing an exercise asks first (RD-8, the
 * owner's decision): the system alert names both exercises and how many sets
 * move, and says they stay as logged. Only "Change exercise" saves; Cancel
 * (in the alert or the header) sends nothing. The modal closes only on the
 * server's answer.
 */
export function ChangeExerciseScreen({
  loggedSessionId,
  loggedExerciseId,
}: {
  loggedSessionId: string;
  loggedExerciseId: string;
}) {
  const { spacing } = useTheme();
  const [muscle, setMuscle] = useState<MuscleGroupValue | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const query = useCorrectionCandidates(loggedExerciseId, muscle);
  const correct = useCorrectExercise();
  const saving = useRef(false);
  const close = useModalClose();
  const context = query.data;

  async function save(exerciseId: string) {
    // A synchronous guard: a second tap before the re-render sends nothing.
    if (saving.current) return;
    saving.current = true;
    setFailure(null);
    try {
      await correct.mutateAsync({
        loggedSessionId,
        loggedExerciseId,
        exerciseId,
      });
      void haptic.light();
      close();
    } catch (error) {
      void haptic.warning();
      setFailure(changeFailureMessage(error, "change the exercise"));
    } finally {
      saving.current = false;
    }
  }

  function choose(c: ExerciseChoice) {
    if (!context) return;
    // Nothing logged yet: nothing moves, so nothing to confirm.
    if (context.loggedSetCount === 0) return void save(c.id);
    const ask = changeExerciseConfirmation({
      from: context.currentExerciseName,
      to: c.name,
      sets: context.loggedSetCount,
    });
    Alert.alert(ask.title, ask.message, [
      { text: ask.cancel, style: "cancel" },
      { text: ask.confirm, onPress: () => void save(c.id) },
    ]);
  }

  const header = (
    <Stack.Screen
      options={{
        title: CORRECTION_COPY.pickerTitle,
        ...headerActions({
          left: (
            <Button
              label="Cancel"
              variant="text"
              accessibilityHint="Closes without changing the workout"
              onPress={close}
            />
          ),
          // A5 CX3: what this picker does, over the picker.
          right: <HelpButton context="workout.correct" place="workout" />,
        }),
      }}
    />
  );

  if (!context) {
    return (
      <>
        {header}
        <View style={{ padding: spacing.lg, gap: spacing.lg }}>
          {query.isError ? (
            <LoadErrorState
              error={query.error}
              subject="The exercise list"
              request={`GET /logged-exercises/${loggedExerciseId}/correction-candidates`}
              byId
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ) : (
            <SkeletonCard rows={6} />
          )}
        </View>
      </>
    );
  }

  return (
    <>
      {header}
      <ExerciseChoiceList
        intro={
          <View style={{ gap: spacing.xxs }}>
            <Text weight="medium">
              {CORRECTION_COPY.instead(context.currentExerciseName)}
            </Text>
            {context.loggedSetCount > 0 ? (
              <Text size="sm" tone="muted">
                {CORRECTION_COPY.moves(context.loggedSetCount)}
              </Text>
            ) : null}
          </View>
        }
        chips={muscleChips(context.currentMuscle)}
        selected={muscle ?? context.selectedMuscle}
        onSelectMuscle={(m) => {
          setFailure(null);
          setMuscle(
            m === context.currentMuscle ? null : (m as MuscleGroupValue),
          );
        }}
        candidates={context.candidates}
        onChoose={choose}
        disabled={correct.isPending}
        dimmed={query.isPlaceholderData}
        emptyGroup={{
          title: CORRECTION_COPY.noMatches,
        }}
        hint="Asks before moving the logged sets to this exercise"
        footer={failure ? <Banner message={failure} /> : null}
      />
    </>
  );
}
