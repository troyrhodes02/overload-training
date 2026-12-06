import { useLocalSearchParams } from "expo-router";
import { ProgressCardScreen } from "../cards/ProgressCardScreen";

/**
 * Pitch 28 M2–M3: a progress card from a reached goal, a finished workout
 * (choose a set), or one set straight away (R1: Edit set's Share as card).
 */
export default function ProgressCardRoute() {
  const { kind, id } = useLocalSearchParams<{ kind?: string; id?: string }>();
  return (
    <ProgressCardScreen
      kind={kind === "goal" || kind === "set" ? kind : "workout"}
      id={String(id ?? "")}
    />
  );
}
