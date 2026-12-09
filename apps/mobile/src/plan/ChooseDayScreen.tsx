import { useState } from "react";
import { AccessibilityInfo, Alert, Pressable, View } from "react-native";
import type { MesocycleWeekDto } from "@overload/shared/contracts/plan";
import { PLAN_BUILDER_COPY } from "@overload/shared/plan/builder-copy";
import { useIntentKeys } from "../api/idempotency";
import { useLibraryBlock } from "../api/library";
import { useDuplicateSession, useSetSessionDay } from "../api/plan-builder";
import { Banner } from "../ui/Banner";
import { GroupedList } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { StateView } from "../ui/StateView";
import { Text } from "../ui/Text";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import {
  allSessions,
  conflictOccupant,
  dayChoices,
  dayLabel,
  offersReplace,
  replaceDayAlert,
  saveFailure,
  type DayChoice,
} from "./builder-model";
import { FormScroll, LockLine, ModalHeader, ModalLoad } from "./builder-ui";

export type ChooseDayMode = "move" | "duplicate";

/**
 * C1 Choose a day (A4b design C1): Change day (drafts only) and Duplicate
 * to…. A free day just saves. On a draft an occupied day asks first, naming
 * both sessions, and only an explicit Replace sends `replace: true`. On the
 * active block a taken day is disabled ("Has …"), and if a race still
 * answers `conflict` the server's lock words show with no Replace (RD-23).
 */
export function ChooseDayScreen({
  mesocycleId,
  sessionId,
  mode,
}: {
  mesocycleId: string;
  sessionId: string;
  mode: ChooseDayMode;
}) {
  const close = useModalClose();
  const query = useLibraryBlock(mesocycleId);
  const title = mode === "move" ? "Change day" : "Duplicate to";
  if (!query.data) {
    return (
      <ModalLoad
        title={title}
        error={query.error}
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
        onCancel={close}
      />
    );
  }
  return (
    <DayChooser
      title={title}
      block={query.data.block}
      sessionId={sessionId}
      mode={mode}
      close={close}
    />
  );
}

function DayChooser({
  title,
  block,
  sessionId,
  mode,
  close,
}: {
  title: string;
  block: MesocycleWeekDto;
  sessionId: string;
  mode: ChooseDayMode;
  close: () => void;
}) {
  const { spacing } = useTheme();
  const setDay = useSetSessionDay();
  const duplicate = useDuplicateSession();
  const keys = useIntentKeys();
  const [failure, setFailure] = useState<string | null>(null);
  const session = allSessions(block).find((s) => s.id === sessionId);
  const active = block.status === "active";
  const pending = setDay.isPending || duplicate.isPending;

  if (!session || block.status === "archived") {
    return (
      <>
        <ModalHeader title={title} onCancel={close} />
        <FormScroll>
          <StateView
            icon="list.bullet.rectangle"
            title="This session isn't in your plan anymore"
            action={{ label: "Close", onPress: close }}
          />
        </FormScroll>
      </>
    );
  }
  // RD-2: an active block's session never moves off its day.
  if (mode === "move" && active) {
    return (
      <>
        <ModalHeader title={title} onCancel={close} />
        <FormScroll>
          <LockLine text={PLAN_BUILDER_COPY.activeDayLocked} />
        </FormScroll>
      </>
    );
  }

  const choices = dayChoices(block, { mode, sessionId });
  const name = session.name;

  async function send(day: number | null, replace: boolean) {
    setFailure(null);
    const intent = `${mode}:${day ?? "none"}:${replace}`;
    try {
      if (mode === "move") {
        await setDay.mutateAsync({
          mesocycleId: block.id,
          sessionId,
          body: { dayOfWeek: day, replace },
        });
      } else {
        await duplicate.mutateAsync({
          key: keys.keyFor(intent),
          mesocycleId: block.id,
          sessionId,
          body: { dayOfWeek: day, replace },
        });
      }
      keys.done(intent);
      void haptic.success();
      AccessibilityInfo.announceForAccessibility(
        mode === "move"
          ? `${name} moved to ${dayLabel(day)}`
          : `Copy of ${name} added to ${dayLabel(day)}`,
      );
      close();
    } catch (error) {
      void haptic.warning();
      const taken = conflictOccupant(error);
      if (taken && !replace && offersReplace(block.status)) {
        askReplace(taken.dayOfWeek, taken.occupant);
      } else if (taken && !offersReplace(block.status)) {
        // RD-23: never Replace on the active block; the days refresh.
        setFailure(
          PLAN_BUILDER_COPY.activeDayTaken(taken.dayOfWeek, taken.occupant),
        );
      } else {
        setFailure(saveFailure(error));
      }
    }
  }

  function askReplace(day: number, occupant: string) {
    const { title: t, body } = replaceDayAlert(day, occupant);
    Alert.alert(t, body, [
      { text: "Cancel", style: "cancel" },
      { text: "Replace", onPress: () => void send(day, true) },
    ]);
  }

  function choose(c: DayChoice) {
    if (pending) return;
    if (c.state === "current" || c.state === "taken") return;
    void haptic.selection();
    if (c.state === "occupied" && c.dayOfWeek !== null && c.occupant) {
      askReplace(c.dayOfWeek, c.occupant);
      return;
    }
    void send(c.dayOfWeek, false);
  }

  const intro =
    mode === "move"
      ? `Choose a day for ${name}.`
      : active
        ? `Choose a free day for the copy of ${name}.`
        : `Choose a day for the copy of ${name}.`;

  return (
    <>
      <ModalHeader title={title} onCancel={close} />
      <FormScroll>
        {failure ? <Banner message={failure} /> : null}
        <View style={{ gap: spacing.sm, paddingHorizontal: spacing.xs }}>
          {active ? <LockLine /> : null}
          <Text size="sm" tone="muted">
            {intro}
          </Text>
        </View>
        <DayChoiceList choices={choices} disabled={pending} onChoose={choose} />
      </FormScroll>
    </>
  );
}

/** The seven days and Not on the schedule (C1). */
export function DayChoiceList({
  choices,
  disabled,
  onChoose,
}: {
  choices: DayChoice[];
  disabled: boolean;
  onChoose: (c: DayChoice) => void;
}) {
  const { colors, spacing } = useTheme();
  return (
    <GroupedList>
      {choices.map((c) => {
        const inert = c.state === "current" || c.state === "taken";
        return (
          <Pressable
            key={c.key}
            accessibilityRole="button"
            accessibilityLabel={c.accessibilityLabel}
            accessibilityState={{ disabled: inert || disabled }}
            disabled={inert || disabled}
            onPress={() => onChoose(c)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              minHeight: 52,
              paddingHorizontal: spacing.lg,
              gap: spacing.sm,
              backgroundColor:
                pressed && !inert ? colors.secondaryPressed : "transparent",
            })}
          >
            <View
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
              }}
            >
              {c.short ? (
                <Text
                  variant="label"
                  style={{
                    width: 40,
                    color: inert ? colors.textSecondary : colors.foreground,
                  }}
                >
                  {c.short}
                </Text>
              ) : null}
              <Text
                style={{
                  flex: 1,
                  // Unavailable rows and rest days are secondary text, never
                  // faded (RD-31).
                  color:
                    inert || (c.short && !c.occupant)
                      ? colors.textSecondary
                      : colors.foreground,
                }}
              >
                {c.title}
              </Text>
            </View>
            {c.state === "current" ? (
              <Text size="sm" tone="muted">
                Current
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </GroupedList>
  );
}
