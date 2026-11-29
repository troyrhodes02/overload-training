import { useLocalSearchParams } from "expo-router";
import { normalizeShareCode } from "@overload/shared/sharing/code";
import { SharedWorkoutScreen } from "../../../sharing/SharedWorkoutScreen";

/**
 * Pitch 27 M3. Also the deep link `overload-dev://share/<code>` (staging) and
 * `overload://share/<code>` (Production): a file route on the app's existing
 * scheme, so no native configuration (and no new build) is needed.
 */
export default function SharedWorkoutRoute() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return (
    <SharedWorkoutScreen code={normalizeShareCode(String(code ?? "")) ?? ""} />
  );
}
