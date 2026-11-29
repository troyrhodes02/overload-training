import { useLocalSearchParams } from "expo-router";
import { AddSharedScreen } from "../../../sharing/AddSharedScreen";

/** Pitch 27B: Add to my plan, from a direct invitation (27A M4a). */
export default function InvitationPlanRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AddSharedScreen invitationId={String(id ?? "")} />;
}
