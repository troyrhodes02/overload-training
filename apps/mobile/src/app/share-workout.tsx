import { useLocalSearchParams } from "expo-router";
import { ShareWorkoutScreen } from "../sharing/ShareWorkoutScreen";

/** Pitch 27 M1: share a planned session (template) or a finished workout (structure). */
export default function ShareWorkoutRoute() {
  const { kind, id } = useLocalSearchParams<{ kind?: string; id?: string }>();
  return (
    <ShareWorkoutScreen
      kind={kind === "structure" ? "structure" : "template"}
      id={String(id ?? "")}
    />
  );
}
