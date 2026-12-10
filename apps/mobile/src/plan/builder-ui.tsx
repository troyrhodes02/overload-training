import { useId, useState, type ReactNode, type Ref } from "react";
import {
  Alert,
  InputAccessoryView,
  Keyboard,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { router, Stack } from "expo-router";
import type { MesocycleWeekDto } from "@overload/shared/contracts/plan";
import { PLAN_LIBRARY_COPY } from "@overload/shared/plan/library";
import { icons } from "@overload/shared/design/icons";
import { PLAN_BUILDER_COPY } from "@overload/shared/plan/builder-copy";
import { ApiError } from "../api/errors";
import { HelpButton } from "../help/HelpButton";
import { Button } from "../ui/Button";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { TextField, type TextInputHandle } from "../ui/TextField";
import { headerActions } from "../ui/stackOptions";
import { tint } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";

/**
 * Overload 2.0 A4b — the plan builder's small native pieces (design §10):
 * the lock line, the 44-point row menu and reorder buttons, the form header,
 * the number field with its keypad bar, and the discard prompt. Styled only
 * from tokens; icons only from the shared map.
 */

/**
 * The active block's one lock line (design B1, RD-34), with the `private`
 * (lock) icon. Read once.
 */
export function LockLine({
  text = PLAN_BUILDER_COPY.activeLockLine,
}: {
  text?: string;
}) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        gap: spacing.xs,
        alignItems: "center",
        paddingLeft: spacing.xs,
      }}
    >
      <View
        accessible
        accessibilityLabel={text}
        style={{
          flex: 1,
          flexDirection: "row",
          gap: spacing.sm,
          alignItems: "flex-start",
        }}
      >
        <View style={{ paddingTop: 2 }}>
          <Symbol
            name={icons.private.sf as never}
            size={14}
            color={colors.textSecondary}
          />
        </View>
        <Text size="sm" tone="muted" style={{ flex: 1 }}>
          {text}
        </Text>
      </View>
      {/* Overload 2.0 A5 CX3: what's fixed on the active block, and why. */}
      <View style={{ marginVertical: -spacing.sm }}>
        <HelpButton context="plan.lockLine" place="page" />
      </View>
    </View>
  );
}

/** The row and header menu (moreActions, ellipsis.circle), 44 × 44 (RD-32). */
export function MoreButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors, controlHeight, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: controlHeight.touchMin,
        height: controlHeight.touchMin,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: radius.lg,
        backgroundColor:
          pressed && !disabled ? tint(colors.primaryText, 0.08) : "transparent",
        // An icon button keeps its quieter disabled fade (OD-15).
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <Symbol
        name={icons.moreActions.sf as never}
        size={22}
        color={colors.primaryText}
      />
    </Pressable>
  );
}

/** Move up / Move down in reorder mode (moveUp, moveDown), 44 × 44. */
export function MoveButton({
  direction,
  name,
  disabled,
  onPress,
}: {
  direction: "up" | "down";
  name: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const { colors, controlHeight } = useTheme();
  const icon = direction === "up" ? icons.moveUp.sf : icons.moveDown.sf;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Move ${name} ${direction}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        width: controlHeight.touchMin,
        height: controlHeight.touchMin,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor:
          pressed && !disabled ? colors.surfaceInset : colors.surfaceRaised,
        // A small control keeps its quieter disabled fade (OD-15).
        opacity: disabled ? 0.4 : 1,
      })}
    >
      <Symbol name={icon as never} size={18} color={colors.primaryText} />
    </Pressable>
  );
}

/**
 * A root-stack modal's header (RD-11): Cancel on the left, the confirming
 * action on the right, where the keyboard can never cover them.
 */
export function ModalHeader({
  title,
  onCancel,
  confirm,
}: {
  title: string;
  onCancel: () => void;
  confirm?: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
    loading?: boolean;
    hint?: string;
  };
}) {
  return (
    <Stack.Screen
      options={{
        title,
        ...headerActions({
          left: (
            <Button
              label="Cancel"
              variant="text"
              accessibilityHint="Closes without saving"
              onPress={onCancel}
            />
          ),
          right: confirm ? (
            <Button
              label={confirm.label}
              variant="text"
              disabled={confirm.disabled}
              loading={confirm.loading}
              accessibilityHint={confirm.hint}
              onPress={confirm.onPress}
            />
          ) : null,
        }),
      }}
    />
  );
}

/**
 * Cancel with something typed asks first (design §6); with nothing typed it
 * just closes.
 */
export function confirmDiscard(dirty: boolean, close: () => void): void {
  if (!dirty) {
    close();
    return;
  }
  Alert.alert("Discard changes?", undefined, [
    { text: "Keep editing", style: "cancel" },
    { text: "Discard", style: "destructive", onPress: close },
  ]);
}

/**
 * Whether the lifter is typing in any of a form's fields (A6 RD-A6-121):
 * spread `bind(name)` on each field. The deload warning waits for this to
 * turn false before VoiceOver hears it, so it is never spoken mid-typing.
 */
export function useTyping(): {
  typing: boolean;
  bind: (name: string) => { onFocus: () => void; onBlur: () => void };
} {
  const [fields, setFields] = useState<ReadonlySet<string>>(() => new Set());
  return {
    typing: fields.size > 0,
    bind: (name) => ({
      onFocus: () => setFields((f) => new Set(f).add(name)),
      onBlur: () =>
        setFields((f) => {
          const next = new Set(f);
          next.delete(name);
          return next;
        }),
    }),
  };
}

/**
 * A whole-number field on the number pad with a keypad bar: Previous and
 * Next move between the form's number fields, Done puts the keyboard away
 * (design E1). One bar per field, mounted after its input (OVE-213).
 */
export function NumberField({
  label,
  value,
  onChangeText,
  error,
  placeholder,
  editable = true,
  onPrevious,
  onNext,
  onFocus,
  onBlur,
  ref,
  testID,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string | null;
  placeholder?: string;
  editable?: boolean;
  onPrevious?: () => void;
  onNext?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  ref?: Ref<TextInputHandle>;
  testID?: string;
}) {
  const barId = `plan-number-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <View style={{ flexGrow: 1, flexBasis: 120 }}>
      <TextField
        ref={ref}
        testID={testID}
        label={label}
        value={value}
        onChangeText={(t) => onChangeText(t.replace(/[^0-9]/g, ""))}
        keyboardType="number-pad"
        inputAccessoryViewID={barId}
        placeholder={placeholder}
        editable={editable}
        error={error ?? null}
        maxLength={3}
        selectTextOnFocus
        onFocus={onFocus}
        onBlur={onBlur}
      />
      <InputAccessoryView
        nativeID={barId}
        // React Native leaves a placeholder view here; it must never take taps
        // meant for the fields (OVE-214).
        style={{ pointerEvents: "none" }}
      >
        <KeypadBar onPrevious={onPrevious} onNext={onNext} />
      </InputAccessoryView>
    </View>
  );
}

function KeypadBar({
  onPrevious,
  onNext,
}: {
  onPrevious?: () => void;
  onNext?: () => void;
}) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.xs,
        backgroundColor: colors.card,
        borderTopWidth: 1,
        borderTopColor: colors.border,
      }}
    >
      <Button
        label="Previous"
        variant="text"
        disabled={!onPrevious}
        onPress={() => onPrevious?.()}
      />
      <Button
        label="Next"
        variant="text"
        disabled={!onNext}
        onPress={() => onNext?.()}
      />
      <View style={{ flex: 1 }} />
      <Button label="Done" variant="text" onPress={() => Keyboard.dismiss()} />
    </View>
  );
}

/** A section's uppercase label with an optional count on the right. */
export function SectionCount({
  title,
  count,
}: {
  title: string;
  count?: number;
}) {
  const { spacing } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={count === undefined ? title : `${title}, ${count}`}
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: spacing.xs,
      }}
    >
      <Text variant="label" tone="muted">
        {title}
      </Text>
      {count !== undefined ? (
        <Text variant="label" tone="muted">
          {String(count)}
        </Text>
      ) : null}
    </View>
  );
}

/** A form modal's body: scrolls, keeps fields above the keyboard. */
export function FormScroll({ children }: { children: ReactNode }) {
  const { colors, spacing } = useTheme();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
    >
      {children}
    </ScrollView>
  );
}

/**
 * A modal's loading, failed-load and not-found states (design §5) while the
 * block it edits is read. Not found leads back to the Plan Library.
 */
export function ModalLoad({
  title,
  error,
  retrying,
  onRetry,
  onCancel,
  subject = "This block",
  request = "GET /mesocycles/{id}",
}: {
  title: string;
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
  onCancel: () => void;
  subject?: string;
  request?: string;
}) {
  return (
    <>
      <ModalHeader title={title} onCancel={onCancel} />
      <FormScroll>
        {error === null || error === undefined ? (
          <SkeletonCard rows={4} />
        ) : error instanceof ApiError && error.code === "not_found" ? (
          <StateView
            icon="list.bullet.rectangle"
            title={PLAN_LIBRARY_COPY.notFound}
            action={{
              label: PLAN_LIBRARY_COPY.title,
              onPress: () => {
                onCancel();
                router.navigate("/plan/library");
              },
            }}
          />
        ) : (
          <LoadErrorState
            error={error}
            subject={subject}
            request={request}
            byId
            onRetry={onRetry}
            retrying={retrying}
          />
        )}
      </FormScroll>
    </>
  );
}

/** A labelled list row that opens a choice (Day, Start date). */
export function ChoiceRow({
  label,
  value,
  onPress,
  disabled,
  locked,
  error,
}: {
  label: string;
  value: string;
  onPress: () => void;
  disabled?: boolean;
  /** Read-only on the active block, with the lock icon. */
  locked?: boolean;
  error?: string | null;
}) {
  const { colors, radius, spacing } = useTheme();
  const inert = disabled || locked;
  return (
    <View style={{ gap: 6 }}>
      <Text size="sm" weight="medium">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}${locked ? ", locked" : ""}`}
        accessibilityHint={error ?? undefined}
        accessibilityState={{ disabled: !!inert }}
        disabled={inert}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: 48,
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          paddingHorizontal: spacing.md,
          borderRadius: radius.lg,
          borderWidth: error ? 2 : 1,
          borderColor: error ? colors.destructive : colors.input,
          backgroundColor:
            pressed && !inert ? colors.secondaryPressed : colors.card,
        })}
      >
        <Text
          style={{
            flex: 1,
            color: locked ? colors.textSecondary : colors.foreground,
          }}
        >
          {value}
        </Text>
        <Symbol
          name={(locked ? icons.private.sf : "chevron.right") as never}
          size={14}
          color={colors.mutedForeground}
        />
      </Pressable>
      {error ? (
        <Text size="sm" tone="destructive">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** The block a builder modal edits, or null while it loads. */
export type BlockRead = { block: MesocycleWeekDto; today: string } | undefined;
