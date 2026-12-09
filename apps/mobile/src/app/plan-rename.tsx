import { useLocalSearchParams } from "expo-router";
import { RenameSessionScreen } from "../plan/RenameSessionScreen";

/** A4b R1 Rename: a root modal from a session's menu. */
export default function PlanRenameRoute() {
  const { mesocycleId, sessionId } = useLocalSearchParams<{
    mesocycleId?: string;
    sessionId?: string;
  }>();
  return (
    <RenameSessionScreen
      mesocycleId={String(mesocycleId ?? "")}
      sessionId={String(sessionId ?? "")}
    />
  );
}
