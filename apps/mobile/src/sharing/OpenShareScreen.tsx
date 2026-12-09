import { useState } from "react";
import { ScrollView } from "react-native";
import { Stack, router } from "expo-router";
import { parseShareInput } from "@overload/shared/sharing/code";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { Text } from "../ui/Text";
import { TextField } from "../ui/TextField";
import { useTheme } from "../ui/ThemeProvider";
import { sharedWorkoutHref } from "./share-model";

/**
 * Open a shared workout (Pitch 27 design §15): paste a link from any client,
 * or type the code. The shared rule parses it; the server resolves it.
 */
export function OpenShareScreen() {
  const { colors, spacing } = useTheme();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function open() {
    const code = parseShareInput(value);
    if (!code) {
      void haptic.warning();
      setError(SHARE_COPY.openInvalid);
      return;
    }
    router.push(sharedWorkoutHref(code));
  }

  return (
    <>
      <Stack.Screen options={{ title: SHARE_COPY.openTitle }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <Text variant="callout" tone="muted">
          {SHARE_COPY.openHelp}
        </Text>
        <TextField
          label={SHARE_COPY.openField}
          value={value}
          autoCapitalize="characters"
          autoCorrect={false}
          spellCheck={false}
          returnKeyType="go"
          error={error}
          onSubmitEditing={open}
          onChangeText={(t) => {
            setValue(t);
            setError(null);
          }}
        />
        <Button label={SHARE_COPY.open} size="lg" onPress={open} />
      </ScrollView>
    </>
  );
}
