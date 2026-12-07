import { Stack, useLocalSearchParams } from "expo-router";
import { CORRECTION_COPY } from "@overload/shared/logging/corrections";
import { ChangeExerciseScreen } from "../../../workout/ChangeExerciseScreen";

/** Change exercise (OVE-319): a modal over the workout. */
export default function ChangeExerciseRoute() {
  const { loggedSessionId, loggedExerciseId } = useLocalSearchParams<{
    loggedSessionId: string;
    loggedExerciseId: string;
  }>();
  return (
    <>
      <Stack.Screen options={{ title: CORRECTION_COPY.pickerTitle }} />
      <ChangeExerciseScreen
        loggedSessionId={String(loggedSessionId)}
        loggedExerciseId={String(loggedExerciseId)}
      />
    </>
  );
}
