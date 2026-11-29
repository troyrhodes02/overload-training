import { useRef, useState } from "react";
import { AccessibilityInfo, ScrollView, View } from "react-native";
import { Stack, router } from "expo-router";
import { dayName } from "@overload/shared/plan/calendar";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import {
  useAddSharedToPlan,
  useTargetPreview,
  type ShareTarget,
} from "../api/sharing";
import { useAcceptInvitation } from "../api/social";
import type { AddSharedToPlanResponseDto } from "@overload/shared/contracts/sharing";
import { ApiError } from "../api/errors";
import { useIntentKey } from "../api/idempotency";
import { sessionHref } from "../plan/plan-model";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { previewState } from "./PreviewStates";
import { changeFailureMessage } from "../workout/messages";

const NEW_BLOCK = "new";

/**
 * M4a Add to my plan (Pitch 27 design §15): a block (or a new draft block)
 * and a day — "Not on the schedule" first; an occupied day is shown with its
 * session and can't be chosen, so nothing is ever replaced. One save intent
 * is one Idempotency-Key, so a retry answers with the first copy.
 */
export function AddSharedScreen({
  code = "",
  invitationId,
}: {
  code?: string;
  /** Pitch 27B: accept a direct invitation instead of a link. */
  invitationId?: string;
}) {
  const { colors, spacing } = useTheme();
  const target: ShareTarget = invitationId ? { invitationId } : { code };
  const query = useTargetPreview(target);
  const add = useAddSharedToPlan();
  const accept = useAcceptInvitation();
  const p = query.data?.status === "live" ? query.data : null;
  const blocks = p?.options.blocks ?? [];
  const [blockId, setBlockId] = useState<string | null>(null);
  const [day, setDay] = useState<number | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const saving = useRef(false);
  const chosenBlock = blockId ?? blocks[0]?.id ?? NEW_BLOCK;
  const block = blocks.find((b) => b.id === chosenBlock) ?? null;
  const body = {
    version: p?.version ?? "",
    mesocycleId: chosenBlock === NEW_BLOCK ? null : chosenBlock,
    dayOfWeek: day,
  };
  const key = useIntentKey({ code, invitationId, ...body });

  async function save() {
    if (saving.current || !p) return;
    saving.current = true;
    setFailure(null);
    try {
      const r = invitationId
        ? ((await accept.mutateAsync({
            id: invitationId,
            key,
            body,
          })) as AddSharedToPlanResponseDto)
        : await add.mutateAsync({ code, key, body });
      void haptic.light();
      const name =
        block?.name ?? (r.createdMesocycle ? "a new draft block" : "your plan");
      AccessibilityInfo.announceForAccessibility(SHARE_COPY.addedNotice(name));
      router.replace(sessionHref(r.mesocycleId, r.sessionId));
    } catch (error) {
      void haptic.warning();
      if (error instanceof ApiError && error.message === SHARE_COPY.changed) {
        void query.refetch();
      }
      setFailure(
        error instanceof ApiError && error.code !== "internal_error"
          ? error.message
          : changeFailureMessage(error, "add the workout"),
      );
    } finally {
      saving.current = false;
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: SHARE_COPY.addToPlan }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        {!p ? (
          previewState(target, query)
        ) : (
          <>
            <Text size="sm" tone="muted">
              {SHARE_COPY.addToPlanHelp}
              {p.exercises.some((e) => e.custom)
                ? ` ${SHARE_COPY.customNote}`
                : ""}
            </Text>
            <GroupedList header={SHARE_COPY.block}>
              {blocks.map((b) => (
                <ListRow
                  key={b.id}
                  title={b.name}
                  subtitle={b.status === "active" ? "Active" : "Draft"}
                  accessory={chosenBlock === b.id ? "check" : "none"}
                  selected={chosenBlock === b.id}
                  onPress={() => {
                    setBlockId(b.id);
                    setDay(null);
                  }}
                />
              ))}
              <ListRow
                title={SHARE_COPY.newBlock}
                subtitle="Finish and start it on the web"
                accessory={chosenBlock === NEW_BLOCK ? "check" : "none"}
                selected={chosenBlock === NEW_BLOCK}
                onPress={() => {
                  setBlockId(NEW_BLOCK);
                  setDay(null);
                }}
              />
            </GroupedList>
            <GroupedList header={SHARE_COPY.day}>
              <ListRow
                title={SHARE_COPY.notScheduled}
                accessory={day === null ? "check" : "none"}
                selected={day === null}
                onPress={() => setDay(null)}
              />
              {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                const occupiedBy =
                  block?.days.find((x) => x.dayOfWeek === d)?.occupiedBy ??
                  null;
                return (
                  <ListRow
                    key={d}
                    title={dayName(d)}
                    subtitle={occupiedBy ? `Has ${occupiedBy}` : undefined}
                    accessory={day === d ? "check" : "none"}
                    selected={day === d}
                    onPress={occupiedBy ? undefined : () => setDay(d)}
                  />
                );
              })}
            </GroupedList>
            {failure ? <Banner message={failure} /> : null}
            <View>
              <Button
                label={SHARE_COPY.addToPlan}
                size="lg"
                loading={add.isPending || accept.isPending}
                onPress={() => void save()}
              />
            </View>
          </>
        )}
      </ScrollView>
    </>
  );
}
