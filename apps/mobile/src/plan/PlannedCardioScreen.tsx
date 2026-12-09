import { useRef, useState } from "react";
import { AccessibilityInfo, ActionSheetIOS, Alert, View } from "react-native";
import type { MesocycleWeekDto } from "@overload/shared/contracts/plan";
import { CARDIO_TYPE_SUGGESTIONS } from "@overload/shared/cardio/validation";
import { DAYS_OF_WEEK } from "@overload/shared/plan/calendar";
import { useIntentKey, useIntentKeys } from "../api/idempotency";
import { useLibraryBlock } from "../api/library";
import {
  useAddPlannedCardio,
  useRemovePlannedCardio,
  useUpdatePlannedCardio,
} from "../api/plan-builder";
import { Banner } from "../ui/Banner";
import { ChipGroup } from "../ui/ChipGroup";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { StateView } from "../ui/StateView";
import { Text } from "../ui/Text";
import { TextField } from "../ui/TextField";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import {
  BUILDER_COPY,
  cardioForm,
  cardioRequest,
  dayLabel,
  fieldErrors,
  sameCardio,
  saveFailure,
  type CardioForm,
} from "./builder-model";
import {
  ChoiceRow,
  confirmDiscard,
  FormScroll,
  ModalHeader,
  ModalLoad,
  NumberField,
} from "./builder-ui";

type Field = keyof CardioForm;
const FIELDS: readonly Field[] = ["dayOfWeek", "type", "durationMin"];

/**
 * PC1 Planned cardio (A4b design PC1): a day (one item per day; days that
 * already have cardio are disabled), the activity with the shared
 * activity chips (Cardio Logging), and minutes. Every write is keyed (E13–E15). It changes the
 * plan only: cardio already logged stays as recorded.
 */
export function PlannedCardioScreen({
  mesocycleId,
  cardioId,
  day,
}: {
  mesocycleId: string;
  cardioId?: string;
  day: number | null;
}) {
  const close = useModalClose();
  const query = useLibraryBlock(mesocycleId);
  const title = cardioId ? "Cardio" : BUILDER_COPY.addCardio;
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
  const block = query.data.block;
  const existing = cardioId
    ? (block.cardio.find((c) => c?.id === cardioId) ?? null)
    : null;
  if ((cardioId && !existing) || block.status === "archived") {
    return (
      <>
        <ModalHeader title={title} onCancel={close} />
        <FormScroll>
          <StateView
            icon="list.bullet.rectangle"
            title="This cardio isn't in your plan anymore"
            action={{ label: "Close", onPress: close }}
          />
        </FormScroll>
      </>
    );
  }
  return (
    <CardioEditor
      title={title}
      block={block}
      existing={existing}
      day={day}
      close={close}
    />
  );
}

function CardioEditor({
  title,
  block,
  existing,
  day,
  close,
}: {
  title: string;
  block: MesocycleWeekDto;
  existing: MesocycleWeekDto["cardio"][number];
  day: number | null;
  close: () => void;
}) {
  const { spacing } = useTheme();
  const add = useAddPlannedCardio();
  const update = useUpdatePlannedCardio();
  const remove = useRemovePlannedCardio();
  const removeKeys = useIntentKeys();
  // Set once: a refetch never wipes what was typed.
  const [initial] = useState<CardioForm>(() => cardioForm(existing, day));
  const [form, setForm] = useState<CardioForm>(initial);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const saving = useRef(false);
  const key = useIntentKey({ id: existing?.id ?? null, form });
  const dirty = !sameCardio(form, initial);
  const pending = add.isPending || update.isPending || remove.isPending;

  function set<K extends Field>(k: K, v: CardioForm[K]) {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  }

  function chooseDay() {
    const taken = (d: number) => {
      const c = block.cardio[d - 1];
      return c !== null && c !== undefined && c.id !== existing?.id;
    };
    const labels = DAYS_OF_WEEK.map((d) =>
      taken(d.day)
        ? `${d.long} · has ${block.cardio[d.day - 1]?.type ?? "cardio"}`
        : d.long,
    );
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: "Day",
        options: [...labels, "Cancel"],
        cancelButtonIndex: labels.length,
        // One cardio item per day: a day that has one isn't offered.
        disabledButtonIndices: DAYS_OF_WEEK.map((d, i) =>
          taken(d.day) ? i : -1,
        ).filter((i) => i >= 0),
      },
      (i) => {
        const d = DAYS_OF_WEEK[i];
        if (!d || taken(d.day)) return;
        void haptic.selection();
        set("dayOfWeek", d.day);
      },
    );
  }

  async function save() {
    if (saving.current) return;
    const parsed = cardioRequest(form);
    if (!parsed.ok) {
      setErrors(parsed.details as Partial<Record<Field, string>>);
      void haptic.warning();
      return;
    }
    saving.current = true;
    setFailure(null);
    try {
      if (existing) {
        await update.mutateAsync({
          key,
          mesocycleId: block.id,
          cardioId: existing.id,
          body: parsed.value,
        });
      } else {
        await add.mutateAsync({
          key,
          mesocycleId: block.id,
          body: parsed.value,
        });
      }
      void haptic.success();
      AccessibilityInfo.announceForAccessibility(
        existing ? "Saved" : "Cardio added",
      );
      close();
    } catch (error) {
      void haptic.warning();
      const fields = fieldErrors(error, FIELDS);
      if (fields) setErrors(fields);
      else setFailure(saveFailure(error));
    } finally {
      saving.current = false;
    }
  }

  function confirmRemove() {
    if (!existing) return;
    Alert.alert(BUILDER_COPY.cardioRemoveTitle, BUILDER_COPY.cardioRemoveBody, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove from plan",
        onPress: () => {
          setFailure(null);
          const intent = `remove:${existing.id}`;
          remove
            .mutateAsync({
              key: removeKeys.keyFor(intent),
              mesocycleId: block.id,
              cardioId: existing.id,
            })
            .then(() => {
              removeKeys.done(intent);
              void haptic.success();
              AccessibilityInfo.announceForAccessibility("Cardio removed");
              close();
            })
            .catch((error: unknown) => {
              void haptic.warning();
              setFailure(saveFailure(error));
            });
        },
      },
    ]);
  }

  const typedActivity = CARDIO_TYPE_SUGGESTIONS.find(
    (s) => s.toLowerCase() === form.type.trim().toLowerCase(),
  );

  return (
    <>
      <ModalHeader
        title={title}
        onCancel={() => confirmDiscard(dirty, close)}
        confirm={{
          label: existing ? "Save" : "Add",
          disabled: !dirty || pending,
          loading: add.isPending || update.isPending,
          onPress: () => void save(),
        }}
      />
      <FormScroll>
        {failure ? <Banner message={failure} /> : null}
        <ChoiceRow
          label="Day"
          value={
            form.dayOfWeek === null ? "Choose a day" : dayLabel(form.dayOfWeek)
          }
          error={errors.dayOfWeek}
          onPress={chooseDay}
        />
        <View style={{ gap: spacing.sm }}>
          <TextField
            label="Activity"
            value={form.type}
            autoCapitalize="sentences"
            returnKeyType="done"
            error={errors.type ?? null}
            onChangeText={(t) => set("type", t)}
          />
          <ChipGroup
            label="Common activities"
            options={CARDIO_TYPE_SUGGESTIONS.map((s) => ({
              value: s,
              label: s,
            }))}
            selected={typedActivity ? [typedActivity] : []}
            onToggle={(s) => {
              void haptic.selection();
              set("type", s);
            }}
          />
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            gap: spacing.sm,
          }}
        >
          <View style={{ width: 160 }}>
            <NumberField
              label="Minutes"
              value={form.durationMin}
              error={errors.durationMin}
              onChangeText={(t) => set("durationMin", t)}
            />
          </View>
          <Text
            tone="muted"
            style={{ paddingBottom: errors.durationMin ? 34 : 12 }}
          >
            min
          </Text>
        </View>
        {existing ? (
          <>
            <Text
              size="sm"
              tone="muted"
              style={{ paddingHorizontal: spacing.xs }}
            >
              {BUILDER_COPY.cardioFootnote}
            </Text>
            <GroupedList>
              <ListRow
                title="Remove from plan"
                tone="primary"
                onPress={confirmRemove}
              />
            </GroupedList>
          </>
        ) : null}
      </FormScroll>
    </>
  );
}
