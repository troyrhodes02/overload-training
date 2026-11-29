import { useLocalSearchParams } from "expo-router";
import { PersonScreen } from "../../../../social/PersonScreen";
import { usernameParam } from "@overload/shared/social/validate";

/** Pitch 27B N4: a person's profile, pushed on the More stack. */
export default function Route() {
  const { username } = useLocalSearchParams<{ username: string }>();
  return (
    <PersonScreen username={usernameParam(String(username ?? "")) ?? ""} />
  );
}
