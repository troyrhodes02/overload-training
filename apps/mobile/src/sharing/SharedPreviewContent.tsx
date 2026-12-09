import { useState } from "react";
import { AccessibilityInfo, View } from "react-native";
import { router } from "expo-router";
import { muscleGroupLabel } from "@overload/shared/exercises/taxonomy";
import { dayName } from "@overload/shared/plan/calendar";
import {
  SHARE_COPY,
  SHARE_KIND_LABEL,
  sharedRowLabel,
  sharedSchemeLine,
} from "@overload/shared/sharing/copy";
import type {
  SharedExerciseDto,
  SharePreviewDto,
} from "@overload/shared/contracts/sharing";
import type { AddSharedBlockResponseDto } from "@overload/shared/contracts/social";
import { PLAN_LIBRARY_COPY } from "@overload/shared/plan/library";
import { ApiError } from "../api/errors";
import { blockHref } from "../plan/PlanLibraryScreen";
import { useIntentKey } from "../api/idempotency";
import { useAddSharedBlock, type ShareTarget } from "../api/sharing";
import { useAcceptInvitation } from "../api/social";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { StateView } from "../ui/StateView";
import { Chip } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { changeFailureMessage } from "../workout/messages";
import {
  invitationPlanHref,
  invitationRecordHref,
  sharedPlanHref,
  sharedRecordHref,
} from "./share-model";

type Live = Extract<SharePreviewDto, { status: "live" }>;

function exerciseRow(e: SharedExerciseDto) {
  return (
    <ListRow
      key={e.position}
      title={e.name}
      subtitle={[
        muscleGroupLabel(e.primaryMuscle),
        e.custom ? "Custom" : null,
        e.available ? null : "Not available",
      ]
        .filter(Boolean)
        .join(" · ")}
      value={sharedSchemeLine(e)}
      accessibilityHint={sharedRowLabel(e)}
    />
  );
}

/**
 * What someone sent, by link (27A M3) or directly (27B N8): the kind in
 * words, the exercises in order (or, for a block, each day's workout and its
 * exercises, then planned cardio), and ONE explicit next step for its kind.
 * Seeing it writes nothing. A block is added right here as a new draft.
 */
export function SharedPreviewContent({
  target,
  p,
  fromLine,
}: {
  target: ShareTarget;
  p: Live;
  /** Pitch 27B: "From Sam (@sam_lifts)". */
  fromLine?: string;
}) {
  const { spacing } = useTheme();
  const blocked = p.exercises.some((e) => !e.available);
  const isInvitation = "invitationId" in target;
  const addBlock = useAddSharedBlock();
  const accept = useAcceptInvitation();
  const key = useIntentKey({ target, version: p.version });
  const [added, setAdded] = useState<AddSharedBlockResponseDto | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  async function addWholeBlock() {
    setFailure(null);
    try {
      const body = { version: p.version };
      const r =
        "invitationId" in target
          ? ((await accept.mutateAsync({
              id: target.invitationId,
              key,
              body,
            })) as AddSharedBlockResponseDto)
          : await addBlock.mutateAsync({ code: target.code, key, body });
      void haptic.success();
      AccessibilityInfo.announceForAccessibility(
        `${PLAN_LIBRARY_COPY.addedTitle}. ${PLAN_LIBRARY_COPY.addedBody}`,
      );
      setAdded(r);
    } catch (error) {
      void haptic.warning();
      setFailure(
        error instanceof ApiError && error.code !== "internal_error"
          ? error.message
          : changeFailureMessage(error, "add the block"),
      );
    }
  }

  if (added) {
    // Pitch 27C RD-20: imported as a draft; activating is a separate,
    // confirmed step in the block's own screen.
    return (
      <StateView
        icon="checkmark.circle"
        title={PLAN_LIBRARY_COPY.addedTitle}
        message={PLAN_LIBRARY_COPY.addedBody}
        action={{
          label: PLAN_LIBRARY_COPY.viewLibrary,
          onPress: () => router.replace("/plan/library"),
        }}
        secondaryAction={{
          label: PLAN_LIBRARY_COPY.activateNow,
          onPress: () => router.replace(blockHref(added.mesocycleId)),
        }}
      />
    );
  }

  return (
    <>
      <View style={{ gap: spacing.xs, alignItems: "flex-start" }}>
        {/* A4 design §11 (RD-A4-24): restyled only; exactly the snapshot. */}
        <Text
          variant="label"
          tone="muted"
          style={{ textTransform: "uppercase" }}
        >
          {SHARE_COPY.previewEyebrow}
        </Text>
        <Text variant="title2" accessibilityRole="header">
          {p.title}
        </Text>
        <Chip label={SHARE_KIND_LABEL[p.kind]} />
        {fromLine ? (
          <Text variant="caption" tone="muted">
            {fromLine}
          </Text>
        ) : null}
        <Text variant="callout" tone="muted">
          {p.kind === "template"
            ? SHARE_COPY.previewTemplate
            : p.kind === "structure"
              ? SHARE_COPY.previewStructure
              : SHARE_COPY.previewBlock}
        </Text>
        {p.isOwn ? (
          <Text variant="callout" tone="muted">
            {SHARE_COPY.own}
          </Text>
        ) : null}
      </View>
      {p.kind === "block" && p.block ? (
        <>
          <Text variant="callout" tone="muted">
            {p.block.lengthWeeks} {p.block.lengthWeeks === 1 ? "week" : "weeks"}{" "}
            · deload every{" "}
            {p.block.deloadEveryWeeks === 1
              ? "week"
              : `${p.block.deloadEveryWeeks} weeks`}
          </Text>
          {p.block.sessions.map((s, i) => (
            <GroupedList
              key={`${s.name}-${i}`}
              header={`${s.dayOfWeek ? dayName(s.dayOfWeek) : SHARE_COPY.notScheduledDay} · ${s.name}`}
            >
              {s.exercises.length > 0
                ? s.exercises.map(exerciseRow)
                : [<ListRow key="none" title="No exercises yet" />]}
            </GroupedList>
          ))}
          {p.block.cardio.length > 0 ? (
            <GroupedList header="Cardio">
              {p.block.cardio.map((c, i) => (
                <ListRow
                  key={i}
                  title={dayName(c.dayOfWeek)}
                  value={`${c.type} · ${c.durationMin} min`}
                />
              ))}
            </GroupedList>
          ) : null}
        </>
      ) : (
        <GroupedList header="Exercises">
          {p.exercises.map(exerciseRow)}
        </GroupedList>
      )}
      {failure ? <Banner message={failure} /> : null}
      <View style={{ gap: spacing.sm }}>
        <Text variant="caption" tone="muted">
          {blocked
            ? SHARE_COPY.exerciseUnavailable
            : p.kind === "template"
              ? SHARE_COPY.addToPlanHelp
              : p.kind === "structure"
                ? SHARE_COPY.recordHelp
                : `${SHARE_COPY.addBlockHelp} ${SHARE_COPY.customNote}`}
        </Text>
        <Button
          label={
            p.kind === "template"
              ? SHARE_COPY.addToPlan
              : p.kind === "structure"
                ? SHARE_COPY.record
                : SHARE_COPY.addBlock
          }
          size="lg"
          disabled={blocked}
          loading={addBlock.isPending || accept.isPending}
          onPress={() => {
            if (p.kind === "block") {
              void addWholeBlock();
              return;
            }
            const href =
              p.kind === "template"
                ? isInvitation
                  ? invitationPlanHref(target.invitationId)
                  : sharedPlanHref((target as { code: string }).code)
                : isInvitation
                  ? invitationRecordHref(target.invitationId)
                  : sharedRecordHref((target as { code: string }).code);
            router.push(href);
          }}
        />
      </View>
    </>
  );
}
