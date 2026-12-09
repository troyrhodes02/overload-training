import { useLocalSearchParams } from "expo-router";
import { SetsRepsScreen } from "../plan/SetsRepsScreen";

/**
 * A4b E1 Sets & reps: a slot's (`slot`), or a new one for the exercise just
 * chosen in the picker (`exerciseId`, with its name and detail to show).
 */
export default function PlanExerciseRoute() {
  const { mesocycleId, sessionId, slot, exerciseId, name, detail } =
    useLocalSearchParams<{
      mesocycleId?: string;
      sessionId?: string;
      slot?: string;
      exerciseId?: string;
      name?: string;
      detail?: string;
    }>();
  return (
    <SetsRepsScreen
      mesocycleId={String(mesocycleId ?? "")}
      sessionId={String(sessionId ?? "")}
      target={
        slot
          ? { kind: "edit", slotId: String(slot) }
          : {
              kind: "add",
              exerciseId: String(exerciseId ?? ""),
              name: String(name ?? "Exercise"),
              detail: detail ? String(detail) : null,
            }
      }
    />
  );
}
