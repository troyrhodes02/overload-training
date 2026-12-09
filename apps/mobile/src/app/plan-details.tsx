import { useLocalSearchParams } from "expo-router";
import { DetailsScreen } from "../plan/DetailsScreen";

/** A4b D1 Details: a root modal from B1. */
export default function PlanDetailsRoute() {
  const { mesocycleId } = useLocalSearchParams<{ mesocycleId?: string }>();
  return <DetailsScreen mesocycleId={String(mesocycleId ?? "")} />;
}
