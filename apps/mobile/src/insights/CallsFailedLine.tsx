import { View } from "react-native";
import { PLAN_CHECK_COPY } from "@overload/shared/entitlements/copy";
import { Button } from "../ui/Button";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";

/**
 * The calls-failed line (Overload 2.0 A6 design §4 and §7; spec §6.2, §6.3;
 * RD-A6-13, RD-A6-42): the shipped iPhone `InsightBlock` error's form, one
 * muted sentence and a 44-point Retry text button, for a gated read whose
 * latest fetch failed or is waiting for a connection. It stands where the
 * calls or the Pro note would be, so a cached call, tag or note is never shown
 * as current. The words are the shared `PLAN_CHECK_COPY` lines; none names a
 * plan. Retry re-runs the read and changes nothing on the server.
 */
export function CallsFailedLine({
  message,
  onRetry,
  retrying = false,
  testID = "calls-failed",
}: {
  message: string;
  onRetry: () => void;
  retrying?: boolean;
  testID?: string;
}) {
  const { spacing } = useTheme();
  return (
    <View
      testID={testID}
      style={{
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        columnGap: spacing.sm,
      }}
    >
      <Text variant="callout" tone="muted" style={{ flexShrink: 1 }}>
        {message}
      </Text>
      <Button
        label={retrying ? PLAN_CHECK_COPY.retrying : PLAN_CHECK_COPY.retry}
        variant="text"
        disabled={retrying}
        onPress={onRetry}
      />
    </View>
  );
}
