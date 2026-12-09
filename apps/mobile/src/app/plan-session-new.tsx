import { useLocalSearchParams } from "expo-router";
import { AddSessionScreen } from "../plan/AddSessionScreen";
import { routeDay } from "../plan/builder-model";

/** A4b A1 Add session: a root modal from B1's + Session. */
export default function PlanSessionNewRoute() {
  const { mesocycleId, day } = useLocalSearchParams<{
    mesocycleId?: string;
    day?: string;
  }>();
  return (
    <AddSessionScreen
      mesocycleId={String(mesocycleId ?? "")}
      day={routeDay(day)}
    />
  );
}
