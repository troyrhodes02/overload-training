import { useLocalSearchParams } from "expo-router";
import { NewExerciseScreen } from "../library/NewExerciseScreen";

/** L2 New exercise (Pitch 21h design §6, §15): a modal over the library. */
export default function NewExerciseRoute() {
  const { name, from } = useLocalSearchParams<{
    name?: string;
    /** "plan": opened from the plan's exercise picker (A4b X1). */
    from?: string;
  }>();
  return (
    <NewExerciseScreen
      initialName={typeof name === "string" ? name : ""}
      forPlan={from === "plan"}
    />
  );
}
