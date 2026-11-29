import { useLocalSearchParams } from "expo-router";
import { BlockScreen } from "../../../../plan/BlockScreen";

/** L2 Block (Pitch 27C design §3.8): pushed from the Plan Library. */
export default function PlanBlockRoute() {
  const { mesocycleId } = useLocalSearchParams<{ mesocycleId: string }>();
  return <BlockScreen mesocycleId={String(mesocycleId)} />;
}
