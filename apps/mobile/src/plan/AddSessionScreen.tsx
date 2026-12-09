import { useRef, useState } from "react";
import { AccessibilityInfo, ActionSheetIOS, Alert } from "react-native";
import { router } from "expo-router";
import type { MesocycleWeekDto } from "@overload/shared/contracts/plan";
import { PLAN_BUILDER_COPY } from "@overload/shared/plan/builder-copy";
import { parseName } from "@overload/shared/plan/validation";
import { useIntentKeys } from "../api/idempotency";
import { useLibraryBlock } from "../api/library";
import { useAddSession } from "../api/plan-builder";
import { Banner } from "../ui/Banner";
import { haptic } from "../ui/haptics";
import { Text } from "../ui/Text";
import { TextField } from "../ui/TextField";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import {
  conflictOccupant,
  dayChoices,
  dayLabel,
  fieldErrors,
  offersReplace,
  replaceDayAlert,
  saveFailure,
} from "./builder-model";
import {
  ChoiceRow,
  confirmDiscard,
  FormScroll,
  ModalHeader,
  ModalLoad,
} from "./builder-ui";
import { sessionHref } from "./plan-model";

const TITLE = "Add session";

/**
 * A1 Add session (A4b design A1): a name and a day, preset to the tapped
 * rest day. A draft's occupied day asks before replacing (only an explicit
 * Replace sends `replace: true`); the active block never offers a taken day,
 * and a race answers with the lock words in a Banner, keeping the name
 * (RD-23). On the active block it counts from today. E3 is keyed per intent.
 */
export function AddSessionScreen({
  mesocycleId,
  day,
}: {
  mesocycleId: string;
  day: number | null;
}) {
  const close = useModalClose();
  const query = useLibraryBlock(mesocycleId);
  if (!query.data) {
    return (
      <ModalLoad
        title={TITLE}
        error={query.error}
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
        onCancel={close}
      />
    );
  }
  return (
    <AddSessionForm block={query.data.block} initialDay={day} close={close} />
  );
}

function AddSessionForm({
  block,
  initialDay,
  close,
}: {
  block: MesocycleWeekDto;
  initialDay: number | null;
  close: () => void;
}) {
  const { spacing } = useTheme();
  const add = useAddSession();
  const keys = useIntentKeys();
  const [name, setName] = useState("");
  const [day, setDay] = useState<number | null>(initialDay);
  const [nameError, setNameError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const saving = useRef(false);
  const active = block.status === "active";
  const choices = dayChoices(block, { mode: "add" });

  function chooseDay() {
    const labels = choices.map((c) =>
      c.dayOfWeek === null
        ? c.title
        : `${dayLabel(c.dayOfWeek)} · ${c.state === "taken" ? c.title : (c.occupant ?? "Rest")}`,
    );
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: "Day",
        message: active ? PLAN_BUILDER_COPY.activeLockLine : undefined,
        options: [...labels, "Cancel"],
        cancelButtonIndex: labels.length,
        // RD-23: the active block's taken days are never offered.
        disabledButtonIndices: choices
          .map((c, i) => (c.state === "taken" ? i : -1))
          .filter((i) => i >= 0),
      },
      (i) => {
        const c = choices[i];
        if (!c || c.state === "taken") return;
        void haptic.selection();
        setFailure(null);
        setDay(c.dayOfWeek);
      },
    );
  }

  async function send(replace: boolean) {
    if (saving.current) return;
    const details: Record<string, string> = {};
    const trimmed = parseName(name, details);
    if (details.name) {
      setNameError(details.name);
      void haptic.warning();
      return;
    }
    saving.current = true;
    setFailure(null);
    const intent = JSON.stringify({ n: trimmed, d: day, replace });
    try {
      const created = await add.mutateAsync({
        key: keys.keyFor(intent),
        mesocycleId: block.id,
        body: { name: trimmed, dayOfWeek: day, replace },
      });
      keys.done(intent);
      void haptic.success();
      AccessibilityInfo.announceForAccessibility("Session added");
      close();
      router.push(sessionHref(block.id, created.id));
    } catch (error) {
      void haptic.warning();
      const taken = conflictOccupant(error);
      if (taken && !replace && offersReplace(block.status)) {
        askReplace(taken.dayOfWeek, taken.occupant);
      } else if (taken) {
        setFailure(
          PLAN_BUILDER_COPY.activeDayTaken(taken.dayOfWeek, taken.occupant),
        );
      } else {
        const fields = fieldErrors(error, ["name"] as const);
        if (fields?.name) setNameError(fields.name);
        else setFailure(saveFailure(error));
      }
    } finally {
      saving.current = false;
    }
  }

  function askReplace(d: number, occupant: string) {
    const { title, body } = replaceDayAlert(d, occupant);
    Alert.alert(title, body, [
      { text: "Cancel", style: "cancel" },
      { text: "Replace", onPress: () => void send(true) },
    ]);
  }

  function submit() {
    const chosen = choices.find((c) => c.dayOfWeek === day);
    if (chosen?.state === "occupied" && day !== null && chosen.occupant) {
      // A draft's occupied day: ask first, naming both sessions (RD-2).
      const details: Record<string, string> = {};
      parseName(name, details);
      if (details.name) {
        setNameError(details.name);
        void haptic.warning();
        return;
      }
      askReplace(day, chosen.occupant);
      return;
    }
    if (chosen?.state === "taken" && day !== null && chosen.occupant) {
      setFailure(PLAN_BUILDER_COPY.activeDayTaken(day, chosen.occupant));
      void haptic.warning();
      return;
    }
    void send(false);
  }

  return (
    <>
      <ModalHeader
        title={TITLE}
        onCancel={() => confirmDiscard(name.trim() !== "", close)}
        confirm={{
          label: "Add",
          disabled: name.trim() === "",
          loading: add.isPending,
          hint: "Adds this session to the block",
          onPress: submit,
        }}
      />
      <FormScroll>
        {failure ? <Banner message={failure} /> : null}
        <TextField
          label="Name"
          value={name}
          placeholder="e.g. Upper A"
          autoCapitalize="words"
          autoCorrect={false}
          autoFocus
          returnKeyType="done"
          error={nameError}
          onChangeText={(t) => {
            setName(t);
            setNameError(null);
          }}
        />
        <ChoiceRow label="Day" value={dayLabel(day)} onPress={chooseDay} />
        {active ? (
          <Text
            size="sm"
            tone="muted"
            style={{ paddingHorizontal: spacing.xs }}
          >
            {PLAN_BUILDER_COPY.activeAddNote}
          </Text>
        ) : null}
      </FormScroll>
    </>
  );
}
