import { useLocalSearchParams } from "expo-router";
import { SessionScreen } from "../../../../plan/SessionScreen";

/** P2/S1 Session (Pitch 21h design §6; A4b design S1): pushed from Plan or B1. */
export default function PlanSessionRoute() {
  const { sessionId, mesocycleId, slot } = useLocalSearchParams<{
    sessionId: string;
    mesocycleId?: string;
    /** A4b: B1's To finish opens this slot's Sets & reps. */
    slot?: string;
  }>();
  return (
    <SessionScreen
      mesocycleId={String(mesocycleId ?? "")}
      sessionId={String(sessionId)}
      exerciseHref={(id) => `/plan/exercise/${encodeURIComponent(id)}`}
      openSlot={slot ? String(slot) : undefined}
    />
  );
}
