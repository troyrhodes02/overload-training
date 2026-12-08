import { View } from "react-native";
import { ADDED_EXERCISE_COPY } from "@overload/shared/logging/wing-it";
import { Chip } from "../ui/Surface";

/**
 * Overload 2.0 A3b (design §3, §5): an exercise added to a planned workout,
 * for that workout only. One VoiceOver element, "Added to this workout".
 */
export function AddedTag() {
  return (
    <View
      testID="added-tag"
      accessible
      accessibilityLabel={ADDED_EXERCISE_COPY.spoken}
      style={{ alignSelf: "flex-start" }}
    >
      <Chip label={ADDED_EXERCISE_COPY.tag} tone="muted" />
    </View>
  );
}
