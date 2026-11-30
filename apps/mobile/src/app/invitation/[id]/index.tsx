import { useLocalSearchParams } from "expo-router";
import { InvitationScreen } from "../../../social/InvitationScreen";

/** Pitch 27B N8: one invitation addressed to this account. */
export default function InvitationRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <InvitationScreen id={String(id ?? "")} />;
}
