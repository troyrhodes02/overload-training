import { useLocalSearchParams } from "expo-router";
import { ChooseDayScreen } from "../plan/ChooseDayScreen";

/** A4b C1 Choose a day: Change day and Duplicate to…, a root modal. */
export default function PlanDayRoute() {
  const { mesocycleId, sessionId, mode } = useLocalSearchParams<{
    mesocycleId?: string;
    sessionId?: string;
    mode?: string;
  }>();
  return (
    <ChooseDayScreen
      mesocycleId={String(mesocycleId ?? "")}
      sessionId={String(sessionId ?? "")}
      mode={mode === "move" ? "move" : "duplicate"}
    />
  );
}
