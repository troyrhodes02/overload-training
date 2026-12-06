import { useLocalSearchParams } from "expo-router";
import { EditWorkoutScreen } from "../../../workout/EditWorkoutScreen";

/** Edit workout (OVE-320): a full-screen modal over a finished workout. */
export default function EditWorkoutRoute() {
  const { loggedSessionId } = useLocalSearchParams<{
    loggedSessionId: string;
  }>();
  return <EditWorkoutScreen loggedSessionId={String(loggedSessionId)} />;
}
