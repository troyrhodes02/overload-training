import { useLocalSearchParams } from "expo-router";
import { ExerciseScreen } from "../../../../library/ExerciseScreen";

/**
 * About this exercise in the History stack (Overload 2.0 A4): the exercise
 * page's ABOUT row, so it stays in History.
 */
export default function HistoryExerciseRoute() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  return (
    <ExerciseScreen
      exerciseId={String(exerciseId)}
      context="browse"
      stack="history"
    />
  );
}
