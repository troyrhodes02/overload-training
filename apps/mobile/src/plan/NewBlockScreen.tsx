import { useRef, useState } from "react";
import { AccessibilityInfo, Pressable, View } from "react-native";
import { router } from "expo-router";
import { deloadCadenceMessage } from "@overload/shared/plan/validation";
import type { SplitTypeValue } from "@overload/shared/plan/presets";
import { useIntentKey } from "../api/idempotency";
import { useCreateBlock } from "../api/plan-builder";
import { Banner } from "../ui/Banner";
import { haptic } from "../ui/haptics";
import { Text } from "../ui/Text";
import { TextField, type TextInputHandle } from "../ui/TextField";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import { useAnnounce } from "../ui/announce";
import {
  BUILDER_COPY,
  fieldErrors,
  NEW_BLOCK_FORM,
  newBlockRequest,
  saveFailure,
  STRUCTURE_ORDER,
  structureLabel,
  structurePreview,
  typedWhole,
  type NewBlockForm,
} from "./builder-model";
import {
  confirmDiscard,
  FormScroll,
  ModalHeader,
  NumberField,
  SectionCount,
  useTyping,
} from "./builder-ui";
import { blockHref } from "./PlanLibraryScreen";

type Field = keyof NewBlockForm;
const FIELDS: readonly Field[] = [
  "name",
  "splitType",
  "lengthWeeks",
  "deloadEveryWeeks",
];

/**
 * N1 New block (A4b design N1): a name, a structure (Custom, or a preset's
 * named, empty sessions), length and deload. No start date: it is chosen
 * when activating (27C RD-8) or in Details. Create stays disabled until a
 * structure is chosen; the shared parsers check it, and the same intent key
 * answers a retry with the first draft (E1, keyed).
 */
export function NewBlockScreen() {
  const { spacing } = useTheme();
  const close = useModalClose();
  const create = useCreateBlock();
  const [form, setForm] = useState<NewBlockForm>(NEW_BLOCK_FORM);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const key = useIntentKey(form);
  const saving = useRef(false);
  const lengthRef = useRef<TextInputHandle>(null);
  const cadence = useTyping();
  const deloadRef = useRef<TextInputHandle>(null);
  const dirty =
    form.name !== NEW_BLOCK_FORM.name ||
    form.splitType !== null ||
    form.lengthWeeks !== NEW_BLOCK_FORM.lengthWeeks ||
    form.deloadEveryWeeks !== NEW_BLOCK_FORM.deloadEveryWeeks;
  const length = typedWhole(form.lengthWeeks);
  const deload = typedWhole(form.deloadEveryWeeks);
  const warning =
    length !== null && deload !== null
      ? deloadCadenceMessage(deload, length)
      : null;

  function set<K extends Field>(k: K, v: NewBlockForm[K]) {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  }

  async function submit() {
    if (saving.current) return;
    const parsed = newBlockRequest(form);
    if (!parsed.ok) {
      setErrors(parsed.details as Partial<Record<Field, string>>);
      void haptic.warning();
      return;
    }
    saving.current = true;
    setFailure(null);
    try {
      const created = await create.mutateAsync({ key, body: parsed.value });
      void haptic.success();
      AccessibilityInfo.announceForAccessibility("Draft created");
      close();
      router.push(blockHref(created.id));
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
        title={BUILDER_COPY.newBlock}
        onCancel={() => confirmDiscard(dirty, close)}
        confirm={{
          label: "Create",
          disabled: form.splitType === null,
          loading: create.isPending,
          hint: "Creates this block as a draft",
          onPress: () => void submit(),
        }}
      />
      <FormScroll>
        {failure ? <Banner message={failure} /> : null}
        <TextField
          label="Name"
          value={form.name}
          placeholder="e.g. Upper / Lower"
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
          error={errors.name ?? null}
          onChangeText={(t) => set("name", t)}
        />
        <View style={{ gap: spacing.xs + 2 }}>
          <SectionCount title="Structure" />
          <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
            {STRUCTURE_ORDER.map((type) => (
              <StructureRow
                key={type}
                type={type}
                selected={form.splitType === type}
                onPress={() => {
                  void haptic.selection();
                  set("splitType", type);
                }}
              />
            ))}
          </View>
          {errors.splitType ? (
            <Text size="sm" tone="destructive">
              {errors.splitType}
            </Text>
          ) : null}
          <Text
            size="sm"
            tone="muted"
            style={{ paddingHorizontal: spacing.xs }}
          >
            {BUILDER_COPY.presetsNote}
          </Text>
        </View>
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
        {warning ? (
          <AttentionText text={warning} typing={cadence.typing} />
        ) : null}
      </FormScroll>
    </>
  );
}

/** How long the deload warning must stay put before it is spoken (ms). */
export const WARNING_SETTLE_MS = 1000;

/**
 * The non-blocking deload warning (RD-22: `attention` text, no glyph). iOS
 * ignores the live region, so VoiceOver hears it (A6 RD-A6-121), but never
 * while the lifter is `typing` in the length or deload field: once neither
 * is focused and the words have stayed the same for a second, it is spoken
 * once. The second covers moving from one field to the other.
 */
export function AttentionText({
  text,
  typing,
}: {
  text: string;
  typing: boolean;
}) {
  const { colors, spacing } = useTheme();
  useAnnounce(text, { when: !typing, settleMs: WARNING_SETTLE_MS });
  return (
    <Text
      size="sm"
      accessibilityLiveRegion="polite"
      style={{ color: colors.attention, paddingHorizontal: spacing.xs }}
    >
      {text}
    </Text>
  );
}

/** One structure choice: a radio row, selected in accentSoft (RD-31). */
function StructureRow({
  type,
  selected,
  onPress,
}: {
  type: SplitTypeValue;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, radius, spacing } = useTheme();
  const preview = structurePreview(type);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${structureLabel(type)}, ${preview}`}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "flex-start",
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: selected ? colors.accentEdge : colors.border,
        backgroundColor: selected
          ? colors.accentSoft
          : pressed
            ? colors.secondaryPressed
            : colors.card,
      })}
    >
      <View
        style={{
          width: 22,
          height: 22,
          marginTop: 1,
          borderRadius: 11,
          borderWidth: 2,
          borderColor: selected ? colors.primaryText : colors.input,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {selected ? (
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: colors.primaryText,
            }}
          />
        ) : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text weight="medium">{structureLabel(type)}</Text>
        <Text size="sm" tone="muted">
          {preview}
        </Text>
      </View>
    </Pressable>
  );
}
