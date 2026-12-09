import { useLocalSearchParams } from "expo-router";
import { ExerciseHistoryScreen } from "../../../../exercise-history/ExerciseHistoryScreen";

/**
 * The exercise page in the History stack (Overload 2.0 A4 spec §8.2,
 * RD-A4-11): opened from History → Exercises and the Today Spotlight, so it
 * stays in History and its sessions open the workout record here.
 */
export default function HistoryExerciseHistoryRoute() {
  const { exerciseId, scope } = useLocalSearchParams<{
    exerciseId: string;
    scope?: string;
  }>();
  return (
    <ExerciseHistoryScreen
      exerciseId={String(exerciseId)}
      initialScope={typeof scope === "string" && scope ? scope : null}
      stack="history"
    />
  );
}
