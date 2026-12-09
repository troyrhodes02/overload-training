import { useLocalSearchParams } from "expo-router";
import { PlannedCardioScreen } from "../plan/PlannedCardioScreen";
import { routeDay } from "../plan/builder-model";

/** A4b PC1 Planned cardio: add (`day`) or edit (`cardioId`), a root modal. */
export default function PlanCardioRoute() {
  const { mesocycleId, cardioId, day } = useLocalSearchParams<{
    mesocycleId?: string;
    cardioId?: string;
    day?: string;
  }>();
  return (
    <PlannedCardioScreen
      mesocycleId={String(mesocycleId ?? "")}
      cardioId={cardioId ? String(cardioId) : undefined}
      day={routeDay(day)}
    />
  );
}
