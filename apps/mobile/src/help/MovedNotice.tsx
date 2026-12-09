import { View } from "react-native";
import { Stack, router } from "expo-router";
import { HELP_COPY } from "@overload/shared/help/copy";
import { Button } from "../ui/Button";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { HELP_HOME } from "./help-model";

/**
 * An unknown, removed or web-only guide, or an unknown topic (design §9; spec
 * §11.1; RD-A5-91): an old link never lands on an error. "This guide has
 * moved." with Go to Help & guides, which goes back to the Help home already
 * beneath it in the You stack, or replaces this screen with Help home when
 * none is (a deep link), so two Help homes never stack.
 */
export function MovedNotice() {
  const { colors, spacing } = useTheme();
  return (
    <>
      <Stack.Screen options={{ title: HELP_COPY.title }} />
      <View
        testID="help-moved"
        style={{
          flex: 1,
          padding: spacing.lg,
          gap: spacing.lg,
          backgroundColor: colors.background,
        }}
      >
        <Text variant="title1" accessibilityRole="header">
          {HELP_COPY.moved}
        </Text>
        <View style={{ alignSelf: "flex-start" }}>
          <Button
            label={HELP_COPY.goToHelp}
            onPress={() => router.dismissTo(HELP_HOME)}
          />
        </View>
      </View>
    </>
  );
}
