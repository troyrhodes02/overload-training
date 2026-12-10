import { useMemo, useState, type ReactElement } from "react";
import { FlatList, Pressable, ScrollView, TextInput, View } from "react-native";
import {
  MUSCLE_GROUP_LABELS,
  type MuscleGroupValue,
} from "@overload/shared/exercises/taxonomy";
import { PickerChip } from "../ui/PickerChip";
import { tabRowRole } from "../ui/tab-roles";
import { StateView, type StateAction } from "../ui/StateView";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { fontFamily, inputTextSize } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import { filterCandidates } from "./SwapScreen";

export type ExerciseChoice = { id: string; name: string; isFavorite: boolean };

/**
 * The exercise picker's body (Workout Corrections & Recovery, design §15):
 * muscle chips, a search box, and the list — the Swap picker's look. Used by
 * Change exercise in a workout and by Edit workout's sheets. It writes
 * nothing; `onChoose` decides what a tap does.
 */
export function ExerciseChoiceList<C extends ExerciseChoice>({
  intro,
  chips,
  selected,
  onSelectMuscle,
  chipLabel = (m) => MUSCLE_GROUP_LABELS[m as MuscleGroupValue] ?? m,
  candidates,
  onChoose,
  disabled,
  dimmed,
  emptyGroup,
  hint,
  footer,
  detail,
  unavailable,
  noMatch,
}: {
  intro: ReactElement;
  /** Chip values, in order (a muscle group, or "all"). */
  chips: readonly string[];
  selected: string;
  onSelectMuscle: (m: string) => void;
  chipLabel?: (m: string) => string;
  candidates: readonly C[];
  onChoose: (c: C) => void;
  disabled?: boolean;
  /** The last group's list, shown while the next one loads. */
  dimmed?: boolean;
  /** Said when the group has no candidates at all. */
  emptyGroup: { title: string; message?: string };
  /** VoiceOver hint for a row. */
  hint: string;
  footer?: ReactElement | null;
  /** A second line under the name ("Chest · Barbell"; the plan picker). */
  detail?: (c: C) => string | null;
  /**
   * Why a row can't be chosen ("In this session"), or null. Such a row reads
   * in `textSecondary` with the reason under its name and is disabled; it is
   * never faded with opacity (A4b RD-31).
   */
  unavailable?: (c: C) => string | null;
  /** What a search with no match offers (default: Clear search). */
  noMatch?: (
    search: string,
    clear: () => void,
  ) => { title: string; action: StateAction };
}) {
  const { colors, radius, spacing } = useTheme();
  const [search, setSearch] = useState("");
  const shown = useMemo(
    () => filterCandidates(candidates, search) as C[],
    [candidates, search],
  );

  const header = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
      {intro}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        accessibilityRole={tabRowRole()}
        accessibilityLabel="Muscle group"
        contentContainerStyle={{ gap: spacing.sm }}
      >
        {chips.map((m) => (
          <PickerChip
            key={m}
            label={chipLabel(m)}
            selected={m === selected}
            disabled={disabled}
            onPress={() => onSelectMuscle(m)}
          />
        ))}
      </ScrollView>
      {candidates.length > 0 ? (
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search exercises"
          placeholderTextColor={colors.mutedForeground}
          accessibilityLabel="Search exercises"
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          returnKeyType="search"
          style={{
            minHeight: 44,
            borderRadius: radius.lg,
            backgroundColor: colors.secondary,
            paddingHorizontal: spacing.md,
            color: colors.foreground,
            fontFamily: fontFamily.regular,
            ...inputTextSize("base"),
          }}
        />
      ) : null}
      {footer}
    </View>
  );

  const custom = noMatch?.(search.trim(), () => setSearch(""));
  const empty =
    candidates.length === 0 ? (
      <StateView title={emptyGroup.title} message={emptyGroup.message} />
    ) : custom ? (
      <StateView title={custom.title} action={custom.action} />
    ) : (
      <StateView
        title={`No exercises match “${search.trim()}”.`}
        action={{ label: "Clear search", onPress: () => setSearch("") }}
      />
    );

  return (
    <FlatList
      data={shown}
      keyExtractor={(c) => c.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg }}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      renderItem={({ item, index }) => {
        const reason = unavailable?.(item) ?? null;
        const sub = reason ?? detail?.(item) ?? null;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.name}${item.isFavorite ? ", favorite" : ""}${reason ? `, ${reason.toLowerCase()}, unavailable` : ""}`}
            accessibilityHint={reason ? undefined : hint}
            accessibilityState={reason ? { disabled: true } : undefined}
            disabled={disabled || dimmed || reason !== null}
            onPress={() => onChoose(item)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              minHeight: 56,
              paddingHorizontal: spacing.lg,
              backgroundColor: pressed ? colors.muted : colors.card,
              borderColor: colors.border,
              borderLeftWidth: 1,
              borderRightWidth: 1,
              borderTopWidth: 1,
              borderBottomWidth: index === shown.length - 1 ? 1 : 0,
              borderTopLeftRadius: index === 0 ? radius.xl : 0,
              borderTopRightRadius: index === 0 ? radius.xl : 0,
              borderBottomLeftRadius:
                index === shown.length - 1 ? radius.xl : 0,
              borderBottomRightRadius:
                index === shown.length - 1 ? radius.xl : 0,
              opacity: dimmed ? 0.5 : 1,
            })}
          >
            <View style={{ width: 16 }}>
              {item.isFavorite ? (
                <Symbol
                  name="star.fill"
                  size={14}
                  color={colors.mutedForeground}
                />
              ) : null}
            </View>
            <View
              style={{
                flex: 1,
                gap: spacing.xxs,
                paddingVertical: sub ? spacing.sm : 0,
              }}
            >
              <Text style={reason ? { color: colors.textSecondary } : null}>
                {item.name}
              </Text>
              {sub ? (
                <Text size="sm" tone="muted">
                  {sub}
                </Text>
              ) : null}
            </View>
          </Pressable>
        );
      }}
    />
  );
}
