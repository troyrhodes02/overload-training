import { useLocalSearchParams } from "expo-router";
import { PlanExercisePickerScreen } from "../plan/PlanExercisePickerScreen";

/** A4b X1 Exercise picker: add to a session, or replace one slot's exercise. */
export default function PlanExercisePickRoute() {
  const { mesocycleId, sessionId, replace } = useLocalSearchParams<{
    mesocycleId?: string;
    sessionId?: string;
    replace?: string;
  }>();
  return (
    <PlanExercisePickerScreen
      mesocycleId={String(mesocycleId ?? "")}
      sessionId={String(sessionId ?? "")}
      replaceSlotId={replace ? String(replace) : undefined}
    />
  );
}
