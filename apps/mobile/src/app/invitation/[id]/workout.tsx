import { useLocalSearchParams } from "expo-router";
import { RecordSharedScreen } from "../../../sharing/RecordSharedScreen";

/** Pitch 27B: Record my workout, from a direct invitation (27A M4b). */
export default function InvitationRecordRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RecordSharedScreen invitationId={String(id ?? "")} />;
}
