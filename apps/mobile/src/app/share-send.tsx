import { useLocalSearchParams } from "expo-router";
import { SendInOverloadScreen } from "../social/SendInOverloadScreen";

/** Pitch 27B N6: Send in Overload (a modal over the share screen). */
export default function ShareSendRoute() {
  const { kind, id, title } = useLocalSearchParams<{
    kind?: string;
    id?: string;
    title?: string;
  }>();
  return (
    <SendInOverloadScreen
      kind={kind === "structure" || kind === "block" ? kind : "template"}
      id={String(id ?? "")}
      title={String(title ?? "this workout")}
    />
  );
}
