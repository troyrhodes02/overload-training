import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { Stack, router } from "expo-router";
import { SOCIAL_COPY, personLabel } from "@overload/shared/social/copy";
import { ApiError } from "../api/errors";
import { useTargetPreview } from "../api/sharing";
import { useDeclineInvitation, useInvitation } from "../api/social";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { StateView } from "../ui/StateView";
import { useTheme } from "../ui/ThemeProvider";
import { previewState } from "../sharing/PreviewStates";
import { SharedPreviewContent } from "../sharing/SharedPreviewContent";

const STATE_LINE = {
  accepted: SOCIAL_COPY.invitationAdded,
  declined: SOCIAL_COPY.invitationDeclined,
  withdrawn: SOCIAL_COPY.invitationWithdrawn,
  unavailable: SOCIAL_COPY.invitationUnavailable,
} as const;

/**
 * N8 Invitation (Pitch 27B design §4): what someone sent this account, with
 * who sent it, and one next step for its kind (Add to my plan, Record my
 * workout, or Add block to my plan), then a quiet Decline. Seeing it writes
 * nothing; anyone else gets the neutral unavailable state.
 */
export function InvitationScreen({ id }: { id: string }) {
  const { colors, spacing } = useTheme();
  const inv = useInvitation(id);
  const preview = useTargetPreview({ invitationId: id });
  const decline = useDeclineInvitation();
  const [failure, setFailure] = useState<string | null>(null);
  const status = inv.data?.status;
  const p = preview.data?.status === "live" ? preview.data : null;

  function confirmDecline() {
    Alert.alert(SOCIAL_COPY.declineTitle, undefined, [
      { text: "Keep", style: "cancel" },
      {
        text: SOCIAL_COPY.decline,
        style: "destructive",
        onPress: () => {
          decline
            .mutateAsync({ id })
            .then(() => {
              void haptic.light();
              router.back();
            })
            .catch((e: unknown) => {
              void haptic.warning();
              setFailure(
                e instanceof ApiError
                  ? e.message
                  : "Couldn't decline it. Try again.",
              );
            });
        },
      },
    ]);
  }

  const body = (() => {
    if (status && status !== "pending") {
      return (
        <StateView
          icon="tray"
          title={STATE_LINE[status]}
          action={{
            label: SOCIAL_COPY.sharedWithMe,
            onPress: () => router.replace("/more/shared-with-me"),
          }}
        />
      );
    }
    const state = previewState({ invitationId: id }, preview);
    if (state || !p) return state;
    return (
      <>
        <SharedPreviewContent
          target={{ invitationId: id }}
          p={p}
          fromLine={
            inv.data
              ? SOCIAL_COPY.fromLine(personLabel(inv.data.from))
              : undefined
          }
        />
        {failure ? <Banner message={failure} /> : null}
        <View style={{ alignItems: "flex-start" }}>
          <Button
            label={SOCIAL_COPY.decline}
            variant="text"
            disabled={decline.isPending}
            onPress={confirmDecline}
          />
        </View>
      </>
    );
  })();

  return (
    <>
      <Stack.Screen options={{ title: SOCIAL_COPY.sharedWithMe }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        {body}
      </ScrollView>
    </>
  );
}
