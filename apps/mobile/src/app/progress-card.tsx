import { useLocalSearchParams } from "expo-router";
import { ProgressCardScreen } from "../cards/ProgressCardScreen";

/** Pitch 28 M2–M3: a progress card from a reached goal or a finished workout's set. */
export default function ProgressCardRoute() {
  const { kind, id } = useLocalSearchParams<{ kind?: string; id?: string }>();
  return (
    <ProgressCardScreen
      kind={kind === "goal" ? "goal" : "workout"}
      id={String(id ?? "")}
    />
  );
}
