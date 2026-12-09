import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  ScrollView,
  Share,
  View,
} from "react-native";
import { Stack, router } from "expo-router";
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
import { copyText } from "./clipboard";
import { shareSendHref } from "./share-model";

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
  const { spacing, colors, radius } = useTheme();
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
          : kind === "structure"
            ? { kind, loggedSessionId: id }
            : { kind, mesocycleId: id },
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

  const [copied, setCopied] = useState(false);

  /** Share via…: the system sheet with the three-line message (RD-35). */
  async function shareVia(s: ShareDto) {
    try {
      await Share.share({
        message: shareSheetMessage(s.url, formatShareCode(s.code), s.kind),
      });
    } catch {
      setFailure("Couldn't open the share sheet. Use Copy link instead.");
    }
  }

  /** Copy link: the URL only, announced, and shown for a moment (RD-34). */
  function copyLink(s: ShareDto) {
    if (!copyText(s.url)) {
      setFailure(SHARE_COPY.copyFailed);
      return;
    }
    void haptic.light();
    setCopied(true);
    AccessibilityInfo.announceForAccessibility(SHARE_COPY.linkCopied);
    setTimeout(() => setCopied(false), 2000);
  }

  function confirmStop(s: ShareDto) {
    Alert.alert(SHARE_COPY.stopConfirmTitle, SHARE_COPY.stopSharingHelp, [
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
        title: kind === "block" ? SHARE_COPY.blockDialogTitle : "Share workout",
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
          <Text variant="title2" accessibilityRole="header">
            {share.title}
          </Text>
          <Text variant="caption" tone="muted">
            {share.kind === "block"
              ? `${share.exerciseCount} exercises across the block`
              : shareSummaryLine(share.kind, share.exerciseCount)}
          </Text>
        </View>
        <Surface>
          <Text variant="callout" tone="muted">
            {shareExplanation(share.kind)}
          </Text>
        </Surface>
        {stopped ? (
          <Banner tone="info" message={SHARE_COPY.stopped} />
        ) : (
          <>
            {/* A4 design §11: the code in a monospaced raised panel. */}
            <View
              style={{
                gap: spacing.xs,
                paddingHorizontal: spacing.md + 2,
                paddingVertical: spacing.md,
                borderRadius: radius.control,
                backgroundColor: colors.surfaceRaised,
              }}
            >
              <Text
                variant="label"
                tone="muted"
                style={{ textTransform: "uppercase" }}
              >
                {SHARE_COPY.codeLabel}
              </Text>
              <Text
                variant="bodyStrong"
                selectable
                accessibilityLabel={`${SHARE_COPY.codeLabel} ${spokenShareCode(share.code)}`}
                style={{ fontFamily: "Menlo", letterSpacing: 1.2 }}
              >
                {code}
              </Text>
            </View>
            <View style={{ gap: spacing.sm }}>
              <Button
                label={SHARE_COPY.sendInOverload}
                size="lg"
                accessibilityHint="Choose someone on Overload to send it to"
                onPress={() =>
                  router.push(shareSendHref(share.kind, id, share.title))
                }
              />
              <Button
                label={copied ? SHARE_COPY.linkCopied : SHARE_COPY.copyLink}
                variant="secondary"
                accessibilityHint="Copies only the link"
                onPress={() => copyLink(share)}
              />
              <Button
                label={SHARE_COPY.shareVia}
                variant="secondary"
                accessibilityHint="Opens the share sheet"
                onPress={() => void shareVia(share)}
              />
            </View>
            <View style={{ gap: spacing.xxs, alignItems: "center" }}>
              <Button
                label={SHARE_COPY.stop}
                variant="destructive-text"
                loading={revoke.isPending}
                onPress={() => confirmStop(share)}
              />
              <Text
                variant="caption"
                tone="muted"
                style={{ textAlign: "center" }}
              >
                {SHARE_COPY.stopSharingHelp}
              </Text>
            </View>
          </>
        )}
        {failure ? <Banner message={failure} /> : null}
      </ScrollView>
    </>
  );
}
