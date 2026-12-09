import type { Ref } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { HELP_COPY } from "@overload/shared/help/copy";
import { Symbol } from "../ui/Symbol";
import type { TextInputHandle } from "../ui/TextField";
import { fontFamily, inputTextSize } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import { HELP_QUERY_MAX, helpSymbol } from "./help-model";

/**
 * Help's search field (design §6, `p3h-help-*`, `p3h-helpSearch-*`): a raised
 * field with the search glyph, "Search help or ask a question", and a
 * 44-point Clear once there is text. The keyboard's Search key dismisses the
 * keyboard; results already follow every keystroke. The field grows with the
 * text size and never clips (no fixed line height on a single-line input).
 */
export function HelpSearchField({
  value,
  onChangeText,
  onClear,
  inputRef,
}: {
  value: string;
  onChangeText: (v: string) => void;
  onClear: () => void;
  inputRef?: Ref<TextInputHandle>;
}) {
  const theme = useTheme();
  const { colors, controlHeight, radius, spacing } = theme;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        minHeight: controlHeight.lg,
        borderRadius: radius.control,
        borderWidth: 1,
        borderColor: value ? colors.accentEdge : colors.edgeStrong,
        backgroundColor: colors.surfaceRaised,
        paddingLeft: spacing.md + 2,
      }}
    >
      <Symbol
        name={helpSymbol("search") as never}
        size={17}
        color={colors.textSecondary}
      />
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={HELP_COPY.searchPlaceholder}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={HELP_COPY.searchLabel}
        accessibilityRole="search"
        autoCorrect={false}
        autoCapitalize="none"
        spellCheck={false}
        maxLength={HELP_QUERY_MAX}
        returnKeyType="search"
        onSubmitEditing={() => Keyboard.dismiss()}
        keyboardAppearance={theme.scheme}
        selectionColor={colors.primary}
        style={{
          flex: 1,
          minHeight: controlHeight.lg,
          paddingVertical: spacing.sm,
          color: colors.foreground,
          fontFamily: fontFamily.regular,
          ...inputTextSize("base"),
        }}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          onPress={onClear}
          style={{
            width: controlHeight.touchMin,
            minHeight: controlHeight.touchMin,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Symbol
            name={helpSymbol("close") as never}
            size={14}
            color={colors.textSecondary}
          />
        </Pressable>
      ) : (
        <View style={{ width: spacing.md }} />
      )}
    </View>
  );
}
