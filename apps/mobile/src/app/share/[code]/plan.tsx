import { useLocalSearchParams } from "expo-router";
import { normalizeShareCode } from "@overload/shared/sharing/code";
import { AddSharedScreen } from "../../../sharing/AddSharedScreen";

/** Pitch 27 M4a: Add to my plan. */
export default function AddSharedRoute() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return (
    <AddSharedScreen code={normalizeShareCode(String(code ?? "")) ?? ""} />
  );
}
