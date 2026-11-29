import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { Stack, router } from "expo-router";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import {
  useRecordSharedWorkout,
  useTargetPreview,
  type ShareTarget,
} from "../api/sharing";
import { useAcceptInvitation } from "../api/social";
import { useIntentKey } from "../api/idempotency";
import type { RecordSharedWorkoutResponseDto } from "@overload/shared/contracts/sharing";
import { useGyms } from "../api/resources";
import { ApiError } from "../api/errors";
import { askAboutBlocked, blockedFrom } from "../today/useStartWingIt";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { previewState } from "./PreviewStates";
import { changeFailureMessage } from "../workout/messages";
import { workoutHref } from "../workout/routes";
import { recordDateOptions } from "./share-model";

/**
 * M4b Record my workout (Pitch 27 design §15): the date (today or a recent
 * day) and one of the lifter's own gyms, then the prepared workout opens with
 * every weight, rep, and RIR empty. Nothing is logged until the lifter logs
 * it. A workout already in progress with saved sets is named, Resume first
 * (the Wing-It pattern); a repeat answers with the same prepared workout.
 */
export function RecordSharedScreen({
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
  const record = useRecordSharedWorkout();
  const accept = useAcceptInvitation();
  const p = query.data?.status === "live" ? query.data : null;
  // The account's gyms under the start flow's key, so a gym added from here
  // (New gym) is offered at once.
  const gymsQuery = useGyms();
  const gyms = gymsQuery.data?.gyms ?? p?.options.gyms ?? [];
  const [date, setDate] = useState<string | null>(null);
  const [gymId, setGymId] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const saving = useRef(false);
  const chosenDate = date ?? p?.options.today ?? "";
  const chosenGym = gymId ?? gyms[0]?.id ?? null;
  const key = useIntentKey({ invitationId, chosenDate, chosenGym });

  async function save() {
    if (saving.current || !p || !chosenGym) return;
    saving.current = true;
    setFailure(null);
    try {
      const body = { version: p.version, date: chosenDate, gymId: chosenGym };
      const r = invitationId
        ? ((await accept.mutateAsync({
            id: invitationId,
            key,
            body,
          })) as RecordSharedWorkoutResponseDto)
        : await record.mutateAsync({ code, body });
      void haptic.light();
      router.replace(workoutHref(r.loggedSessionId));
    } catch (error) {
      void haptic.warning();
      const blocked = blockedFrom(error);
      if (blocked) {
        const choice = await askAboutBlocked(blocked.sessionName);
        if (choice === "resume")
          router.replace(workoutHref(blocked.loggedSessionId));
        return;
      }
      if (error instanceof ApiError && error.message === SHARE_COPY.changed) {
        void query.refetch();
      }
      setFailure(
        error instanceof ApiError && error.code !== "internal_error"
          ? error.message
          : changeFailureMessage(error, "prepare the workout"),
      );
    } finally {
      saving.current = false;
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: SHARE_COPY.record }} />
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
              {SHARE_COPY.recordHelp}
            </Text>
            <GroupedList header={SHARE_COPY.gym}>
              {gyms.length === 0 ? (
                <ListRow
                  title={SHARE_COPY.addGymFirst}
                  subtitle={SHARE_COPY.noGym}
                  accessory="chevron"
                  onPress={() => router.push("/gym-new?from=today")}
                />
              ) : (
                gyms.map((g) => (
                  <ListRow
                    key={g.id}
                    title={g.name}
                    accessory={chosenGym === g.id ? "check" : "none"}
                    selected={chosenGym === g.id}
                    onPress={() => setGymId(g.id)}
                  />
                ))
              )}
            </GroupedList>
            <GroupedList header={SHARE_COPY.date}>
              {recordDateOptions(p.options.today, p.options.earliestDate).map(
                (d) => (
                  <ListRow
                    key={d.iso}
                    title={d.label}
                    accessory={chosenDate === d.iso ? "check" : "none"}
                    selected={chosenDate === d.iso}
                    onPress={() => setDate(d.iso)}
                  />
                ),
              )}
            </GroupedList>
            {failure ? <Banner message={failure} /> : null}
            <View>
              <Button
                label={SHARE_COPY.record}
                size="lg"
                loading={record.isPending}
                disabled={!chosenGym}
                onPress={() => void save()}
              />
            </View>
          </>
        )}
      </ScrollView>
    </>
  );
}
