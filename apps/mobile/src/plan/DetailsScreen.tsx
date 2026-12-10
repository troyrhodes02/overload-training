import { useRef, useState } from "react";
import { AccessibilityInfo, ActionSheetIOS, View } from "react-native";
import { formatPlanDate } from "@overload/shared/plan/calendar";
import { startDateOptions } from "@overload/shared/plan/library";
import { deloadCadenceMessage } from "@overload/shared/plan/validation";
import { useLibraryBlock } from "../api/library";
import { useUpdateBlockDetails } from "../api/plan-builder";
import { Banner } from "../ui/Banner";
import { haptic } from "../ui/haptics";
import { Text } from "../ui/Text";
import { TextField, type TextInputHandle } from "../ui/TextField";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import {
  BUILDER_COPY,
  detailsForm,
  detailsRequest,
  fieldErrors,
  sameDetails,
  saveFailure,
  typedWhole,
  type DetailsForm,
} from "./builder-model";
import {
  ChoiceRow,
  confirmDiscard,
  FormScroll,
  LockLine,
  ModalHeader,
  ModalLoad,
  NumberField,
  useTyping,
} from "./builder-ui";
import type { MesocycleWeekDto } from "@overload/shared/contracts/plan";
import { AttentionText } from "./NewBlockScreen";

type Field = keyof DetailsForm;
const FIELDS: readonly Field[] = [
  "name",
  "startDate",
  "lengthWeeks",
  "deloadEveryWeeks",
];
const TITLE = "Details";

/**
 * D1 Details (A4b design D1): name, start date, length, deload, sent whole
 * (E2 is absolute). On the active block the start date is read-only with
 * the lock line and is sent unchanged; the server also requires a start date
 * and a deload no longer than the block there, shown under the fields.
 */
export function DetailsScreen({ mesocycleId }: { mesocycleId: string }) {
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
    <DetailsEditor
      block={query.data.block}
      today={query.data.today}
      close={close}
    />
  );
}

function DetailsEditor({
  block,
  today,
  close,
}: {
  block: MesocycleWeekDto;
  today: string;
  close: () => void;
}) {
  const { spacing } = useTheme();
  const update = useUpdateBlockDetails();
  // Set once: a refetch never wipes what was typed.
  const [initial] = useState(() => detailsForm(block));
  const [form, setForm] = useState<DetailsForm>(initial);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const saving = useRef(false);
  const lengthRef = useRef<TextInputHandle>(null);
  const cadence = useTyping();
  const deloadRef = useRef<TextInputHandle>(null);
  const active = block.status === "active";
  const dirty = !sameDetails(form, initial);
  const length = typedWhole(form.lengthWeeks);
  const deload = typedWhole(form.deloadEveryWeeks);
  const warning =
    length !== null && deload !== null
      ? deloadCadenceMessage(deload, length)
      : null;

  function set<K extends Field>(k: K, v: DetailsForm[K]) {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  }

  function chooseStart() {
    const choices: { iso: string | null; label: string }[] = [
      { iso: null, label: "No start date" },
    ];
    const offered = startDateOptions(today, null);
    if (form.startDate && !offered.some((o) => o.iso === form.startDate)) {
      choices.push({
        iso: form.startDate,
        label: formatPlanDate(form.startDate),
      });
    }
    choices.push(...offered);
    // RD-29: an action sheet has no checkmark, so the message says the value.
    const now = form.startDate
      ? formatPlanDate(form.startDate)
      : "no start date";
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: "Start date",
        message: `Now: ${now}`,
        options: [...choices.map((c) => c.label), "Cancel"],
        cancelButtonIndex: choices.length,
      },
      (i) => {
        const c = choices[i];
        if (!c) return;
        void haptic.selection();
        set("startDate", c.iso);
      },
    );
  }

  async function save() {
    if (saving.current) return;
    const parsed = detailsRequest(form);
    if (!parsed.ok) {
      setErrors(parsed.details as Partial<Record<Field, string>>);
      void haptic.warning();
      return;
    }
    saving.current = true;
    setFailure(null);
    try {
      await update.mutateAsync({
        mesocycleId: block.id,
        body: parsed.value,
      });
      void haptic.success();
      AccessibilityInfo.announceForAccessibility("Saved");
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

  return (
    <>
      <ModalHeader
        title={TITLE}
        onCancel={() => confirmDiscard(dirty, close)}
        confirm={{
          label: "Save",
          disabled: !dirty,
          loading: update.isPending,
          hint: "Saves the block's details",
          onPress: () => void save(),
        }}
      />
      <FormScroll>
        {failure ? <Banner message={failure} /> : null}
        {active ? <LockLine /> : null}
        <TextField
          label="Name"
          value={form.name}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
          error={errors.name ?? null}
          onChangeText={(t) => set("name", t)}
        />
        <ChoiceRow
          label="Start date"
          value={
            form.startDate ? formatPlanDate(form.startDate) : "No start date"
          }
          locked={active}
          error={errors.startDate}
          onPress={chooseStart}
        />
        <View
          style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}
        >
          <NumberField
            ref={lengthRef}
            label="Length (weeks)"
            value={form.lengthWeeks}
            error={errors.lengthWeeks}
            onChangeText={(t) => set("lengthWeeks", t)}
            onNext={() => deloadRef.current?.focus()}
            {...cadence.bind("length")}
          />
          <NumberField
            ref={deloadRef}
            label="Deload every (weeks)"
            value={form.deloadEveryWeeks}
            error={errors.deloadEveryWeeks}
            onChangeText={(t) => set("deloadEveryWeeks", t)}
            onPrevious={() => lengthRef.current?.focus()}
            {...cadence.bind("deload")}
          />
        </View>
        {warning && !errors.deloadEveryWeeks ? (
          <AttentionText text={warning} typing={cadence.typing} />
        ) : null}
        {block.status === "draft" ? (
          <Text
            size="sm"
            tone="muted"
            style={{ paddingHorizontal: spacing.xs }}
          >
            {BUILDER_COPY.draftFootnote}
          </Text>
        ) : null}
      </FormScroll>
    </>
  );
}
