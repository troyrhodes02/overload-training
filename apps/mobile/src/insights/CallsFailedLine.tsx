import { View } from "react-native";
import { PLAN_CHECK_COPY } from "@overload/shared/entitlements/copy";
import { Button } from "../ui/Button";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { useAnnounce } from "../ui/announce";

/**
 * The calls-failed line (Overload 2.0 A6 design §4 and §7; spec §6.2, §6.3;
 * RD-A6-13, RD-A6-42): the shipped iPhone `InsightBlock` error's form, one
 * muted sentence and a 44-point Retry text button, for a gated read whose
 * latest fetch failed or is waiting for a connection. It stands where the
 * calls or the Pro note would be, so a cached call, tag or note is never shown
 * as current. The words are the shared `PLAN_CHECK_COPY` lines; none names a
 * plan. Retry re-runs the read and changes nothing on the server.
 *
 * Retry while the phone is offline: the read is paused, and a re-run pauses
 * again at once, so the button keeps reading "Retry" and nothing else changes
 * (TanStack does not report a paused read as fetching). That is accepted
 * (RD-A6-80): the line already says the calls couldn't load, and the read
 * resumes, and the line clears, on its own once the phone is back online.
 *
 * VoiceOver hears the line once, when it appears (A6 RD-A6-29, RD-A6-71).
 */
export function CallsFailedLine({
  message,
  onRetry,
  retrying = false,
  retryHint,
  testID = "calls-failed",
}: {
  message: string;
  onRetry: () => void;
  retrying?: boolean;
  /**
   * What Retry loads, for VoiceOver, where a screen has more than one Retry
   * (Today; RD-A6-79). Shared copy, never a purchase word.
   */
  retryHint?: string;
  testID?: string;
}) {
  const { spacing } = useTheme();
  useAnnounce(message);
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
        accessibilityHint={retryHint}
        onPress={onRetry}
      />
    </View>
  );
}
