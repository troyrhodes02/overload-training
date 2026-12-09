import { Stack } from "expo-router";
import { PlanScreen } from "../../../plan/PlanScreen";

/** P1 Plan (Pitch 21h design §6, §15; Overload 2.0 A4b): the active block, with Edit block and New block. */
export default function PlanRoute() {
  return (
    <>
      <Stack.Screen options={{ title: "Plan", headerShown: false }} />
      <PlanScreen />
    </>
  );
}
