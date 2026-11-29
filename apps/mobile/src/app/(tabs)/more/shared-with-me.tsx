import { useLocalSearchParams } from "expo-router";
import { InvitationsScreen } from "../../../social/InvitationsScreen";

/** Pitch 27B N7: Shared with me / Shared by me, pushed from More. */
export default function Route() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return <InvitationsScreen initial={tab === "by" ? "by" : "with"} />;
}
