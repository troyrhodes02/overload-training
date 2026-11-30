import { useLocalSearchParams } from "expo-router";
import { ShareWorkoutScreen } from "../sharing/ShareWorkoutScreen";

/** Pitch 27 M1: share a planned session (template), a finished workout (structure), or (27B) a whole block. */
export default function ShareWorkoutRoute() {
  const { kind, id } = useLocalSearchParams<{ kind?: string; id?: string }>();
  return (
    <ShareWorkoutScreen
      kind={kind === "structure" || kind === "block" ? kind : "template"}
      id={String(id ?? "")}
    />
  );
}
