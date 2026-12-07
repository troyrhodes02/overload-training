import { useLocalSearchParams } from "expo-router";
import { GymScreen } from "../../../../gyms/GymScreen";

/** G2 Gym, in the Plan stack (Overload 2.0 A2). */
export default function PlanGymRoute() {
  const { gymId } = useLocalSearchParams<{ gymId: string }>();
  return <GymScreen gymId={String(gymId)} />;
}
