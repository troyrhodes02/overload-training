import { useLocalSearchParams } from "expo-router";
import { normalizeShareCode } from "@overload/shared/sharing/code";
import { RecordSharedScreen } from "../../../sharing/RecordSharedScreen";

/** Pitch 27 M4b: Record my workout. */
export default function RecordSharedRoute() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return (
    <RecordSharedScreen code={normalizeShareCode(String(code ?? "")) ?? ""} />
  );
}
