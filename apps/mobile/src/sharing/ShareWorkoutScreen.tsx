import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  ScrollView,
  Share,
  View,
} from "react-native";
import { Stack } from "expo-router";
import {
  formatShareCode,
  spokenShareCode,
} from "@overload/shared/sharing/code";
import {
  SHARE_COPY,
  SHARE_KIND_LABEL,
  shareExplanation,
  shareSheetMessage,
  shareSummaryLine,
} from "@overload/shared/sharing/copy";
import type { WorkoutShareKindValue } from "@overload/shared/enums";
import type { ShareDto } from "@overload/shared/contracts/sharing";
import { useRevokeShare, useShareWorkout } from "../api/sharing";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Chip, Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import { changeFailureMessage } from "../workout/messages";
import { headerActions } from "../ui/stackOptions";

/**
 * M1 Share workout (Pitch 27 design §15): a modal. Opening it creates the
 * link (or returns the live one, refreshed: a repeat is harmless), then the
 * system share sheet sends it — Copy is in the sheet, and the code is
 * selectable text. Stop sharing asks first and never touches copies taken.
 */
export function ShareWorkoutScreen({
  kind,
  id,
}: {
  kind: WorkoutShareKindValue;
  id: string;
}) {
  const { spacing, colors } = useTheme();
  const close = useModalClose();
  const create = useShareWorkout();
  const revoke = useRevokeShare();
  const [share, setShare] = useState<ShareDto | null>(null);
  const [stopped, setStopped] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const started = useRef(false);

  function run() {
    setFailure(null);
    create
      .mutateAsync(
        kind === "template"
          ? { kind, sessionId: id }
          : { kind, loggedSessionId: id },
      )
      .then((r) => setShare(r.share))
      .catch((error: unknown) => {
        void haptic.warning();
        setFailure(changeFailureMessage(error, "create a link"));
      });
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function send(s: ShareDto) {
    try {
      await Share.share({
        message: shareSheetMessage(s.url, formatShareCode(s.code)),
      });
    } catch {
      setFailure("Couldn't open the share sheet. Copy the code instead.");
    }
  }

  function confirmStop(s: ShareDto) {
    Alert.alert(SHARE_COPY.stopConfirmTitle, SHARE_COPY.stopConfirmBody, [
      { text: SHARE_COPY.keep, style: "cancel" },
      {
        text: SHARE_COPY.stop,
        style: "destructive",
        onPress: () => {
          revoke
            .mutateAsync({ shareId: s.id })
            .then(() => {
              void haptic.light();
              setStopped(true);
              AccessibilityInfo.announceForAccessibility(SHARE_COPY.stopped);
            })
            .catch((error: unknown) => {
              void haptic.warning();
              setFailure(changeFailureMessage(error, "stop sharing"));
            });
        },
      },
    ]);
  }

  const header = (
    <Stack.Screen
      options={{
        title: "Share workout",
        ...headerActions({
          left: (
            <Button
              label={SHARE_COPY.done}
              variant="text"
              accessibilityHint="Closes this screen"
              onPress={close}
            />
          ),
        }),
      }}
    />
  );

  if (!share) {
    return (
      <>
        {header}
        <ScrollView
          style={{ backgroundColor: colors.background }}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        >
          {failure ? (
            <StateView
              icon="link"
              title={SHARE_COPY.createFailed}
              message={failure}
              action={{
                label: "Try again",
                onPress: run,
                loading: create.isPending,
              }}
            />
          ) : (
            <SkeletonCard rows={3} />
          )}
        </ScrollView>
      </>
    );
  }

  const code = formatShareCode(share.code);
  return (
    <>
      {header}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <View style={{ gap: spacing.xs, alignItems: "flex-start" }}>
          <Chip label={SHARE_KIND_LABEL[share.kind]} />
          <Text size="xl" weight="semibold" accessibilityRole="header">
            {share.title}
          </Text>
          <Text size="sm" tone="muted">
            {shareSummaryLine(share.kind, share.exerciseCount)}
          </Text>
        </View>
        <Surface>
          <View style={{ padding: spacing.md }}>
            <Text size="sm">{shareExplanation(share.kind)}</Text>
          </View>
        </Surface>
        {stopped ? (
          <Banner tone="info" message={SHARE_COPY.stopped} />
        ) : (
          <>
            <View style={{ gap: spacing.xs }}>
              <Text size="xs" tone="muted" weight="medium">
                {SHARE_COPY.codeLabel.toUpperCase()}
              </Text>
              <Text
                size="lg"
                weight="medium"
                selectable
                accessibilityLabel={`${SHARE_COPY.codeLabel} ${spokenShareCode(share.code)}`}
                style={{ fontFamily: "Menlo", letterSpacing: 1 }}
              >
                {code}
              </Text>
            </View>
            <Button
              label={SHARE_COPY.shareLink}
              size="lg"
              accessibilityHint="Opens the share sheet to send or copy the link"
              onPress={() => void send(share)}
            />
            <Button
              label={SHARE_COPY.stop}
              variant="destructive-text"
              loading={revoke.isPending}
              onPress={() => confirmStop(share)}
            />
          </>
        )}
        {failure ? <Banner message={failure} /> : null}
      </ScrollView>
    </>
  );
}
