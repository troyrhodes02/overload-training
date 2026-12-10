import { useEffect } from "react";
import { AccessibilityInfo, View } from "react-native";
import { PLAN_CHECK_COPY } from "@overload/shared/entitlements/copy";
import { Button } from "./Button";
import { Text } from "./Text";
import { useTheme } from "./ThemeProvider";

/**
 * F1 the plan-check line on the iPhone (Overload 2.0 A6 design §4, §7, §13;
 * spec §9.1; RD-A6-7, RD-A6-8, RD-A6-37): what a page says when the read that
 * carries the plan failed or is waiting for a connection. It names no plan:
 * no label, no "Free", no lock, no Pro note, never a purchase word, because
 * nothing about the plan is known. The contract's Note (`surfaceRaised`, a
 * 1-point `edgeStrong` edge), no icon, the shared title and body, and a
 * secondary 44-point Retry that re-runs the read (`refetch()`), reading
 * "Retrying…" and disabled while it runs. VoiceOver hears the title once,
 * when the line appears.
 *
 * Retry while the phone is offline: the read is paused, and a re-run pauses
 * again at once with no "Retrying…" (TanStack does not report a paused read
 * as fetching). That is accepted (RD-A6-80): the line already says the plan
 * couldn't be checked, and the read resumes on its own once back online.
 */
export function PlanCheckFailed({
  onRetry,
  retrying = false,
}: {
  onRetry: () => void;
  retrying?: boolean;
}) {
  const { colors, radius, spacing } = useTheme();
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(PLAN_CHECK_COPY.title);
  }, []);
  return (
    <View
      testID="plan-check-failed"
      style={{
        alignItems: "flex-start",
        gap: spacing.sm + 2,
        padding: spacing.md + 2,
        // No 14-point radius token exists on iPhone (tokens.ts is a
        // fingerprint input): the shipped iPhone Pro note's `panel` (RD-A6-69).
        borderRadius: radius.panel,
        borderWidth: 1,
        borderColor: colors.edgeStrong,
        backgroundColor: colors.surfaceRaised,
      }}
    >
      <View style={{ gap: spacing.xxs, alignSelf: "stretch" }}>
        <Text variant="bodyStrong">{PLAN_CHECK_COPY.title}</Text>
        <Text variant="callout" tone="muted">
          {PLAN_CHECK_COPY.body}
        </Text>
      </View>
      <Button
        label={retrying ? PLAN_CHECK_COPY.retrying : PLAN_CHECK_COPY.retry}
        variant="secondary"
        size="md"
        disabled={retrying}
        onPress={onRetry}
      />
    </View>
  );
}
