import { useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import type { SymbolViewProps } from "expo-symbols";
import {
  CARD_POSITIONS,
  CARD_TEMPLATES,
  type CardPosition,
  type CardTemplate,
} from "@overload/shared/cards/content";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { haptic } from "../ui/haptics";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";

/**
 * The composer's controls (Pitch 28 R1, design §16.3, RD-37, RD-38): the
 * template pager, the Position grid (R4), the chips, and the export
 * progress.
 */

/**
 * The template pager: one page per template, each `pageWidth` wide. R4
 * (design §18.2, RD-67): its content is `stage`, every template drawn live
 * side by side, so a swipe moves finished cards and nothing is swapped in,
 * hidden, or redrawn when it settles; a playing video keeps playing. To
 * VoiceOver it is one adjustable element: "Template, Classic, 1 of 3",
 * then the card summary. In Adjust mode (R3, RD-59) `adjust` lies over the
 * settled card and takes the touches, the pages don't scroll, and the pager
 * steps aside for VoiceOver so the adjustable photo or video is reachable.
 */
export function TemplatePager({
  template,
  onChange,
  pageWidth,
  summary,
  disabled,
  stage,
  adjust,
}: {
  template: CardTemplate;
  onChange: (template: CardTemplate) => void;
  pageWidth: number;
  summary: string;
  disabled: boolean;
  /** Every template's page, side by side (`pageWidth` each). */
  stage: ReactNode;
  /** The framing surface, in Adjust mode only. */
  adjust?: ReactNode;
}) {
  const { colors, spacing } = useTheme();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const index = CARD_TEMPLATES.indexOf(template);
  // Where the pages are: a settle that matches this needs no scroll back.
  const shown = useRef({ index, pageWidth });

  // Keep the pager on the chosen template (VoiceOver, or a reset), and on
  // it when the page width changes (review R4 #6).
  useEffect(() => {
    const s = shown.current;
    if (s.index === index && s.pageWidth === pageWidth) return;
    shown.current = { index, pageWidth };
    scroller.current?.scrollTo({ x: index * pageWidth, animated: false });
  }, [index, pageWidth]);

  function settle(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const next = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
    const i = Math.max(0, Math.min(next, CARD_TEMPLATES.length - 1));
    shown.current = { index: i, pageWidth };
    const t = CARD_TEMPLATES[i];
    if (t && t !== template) {
      void haptic.selection();
      onChange(t);
    }
  }

  const locked = disabled || Boolean(adjust);

  function step(by: 1 | -1) {
    const t = CARD_TEMPLATES[index + by];
    if (!t || locked) return;
    void haptic.selection();
    onChange(t);
  }

  const name = CARD_COPY.templates[template];
  return (
    <View style={{ gap: spacing.sm }}>
      <View
        accessible={!adjust}
        accessibilityRole={adjust ? undefined : "adjustable"}
        accessibilityLabel={`${CARD_COPY.templatePosition(name, index, CARD_TEMPLATES.length)}. ${summary}`}
        accessibilityHint={CARD_COPY.templateHint}
        accessibilityValue={{ text: name }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) =>
          step(e.nativeEvent.actionName === "increment" ? 1 : -1)
        }
        testID="card-template-pager"
      >
        <ScrollView
          ref={scroller}
          testID="card-template-scroll"
          horizontal
          pagingEnabled
          scrollEnabled={!locked}
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={settle}
          contentOffset={{ x: index * pageWidth, y: 0 }}
          style={{ width: pageWidth }}
        >
          {stage}
        </ScrollView>
        {adjust ? (
          <View
            pointerEvents="box-none"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {adjust}
          </View>
        ) : null}
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: spacing.sm,
        }}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <View style={{ flexDirection: "row", gap: 6 }}>
          {CARD_TEMPLATES.map((t) => (
            <View
              key={t}
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor:
                  t === template ? colors.foreground : colors.edgeStrong,
              }}
            />
          ))}
        </View>
        <Text variant="bodyStrong" testID="card-template-name">
          {name}
        </Text>
      </View>
    </View>
  );
}

/**
 * The Position control (R4, design §18.4, RD-71): a 3×3 grid of 44-point
 * radio cells, each a small card with a bar where the text would sit. To
 * VoiceOver each cell is a radio button ("Top left"), in reading order.
 */
export function PositionGrid({
  value,
  onChange,
  disabled,
}: {
  value: CardPosition;
  onChange: (position: CardPosition) => void;
  disabled?: boolean;
}) {
  const { colors, spacing, controlHeight } = useTheme();
  const cell = controlHeight.touchMin;
  return (
    <View style={{ gap: spacing.xs }} testID="card-position">
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          width: cell * 3 + 8,
        }}
      >
        <Text
          variant="label"
          tone="muted"
          style={{ textTransform: "uppercase" }}
          accessibilityRole="header"
        >
          {CARD_COPY.position.label}
        </Text>
        <Text
          variant="caption"
          tone="muted"
          testID="card-position-name"
          importantForAccessibility="no"
          accessibilityElementsHidden
        >
          {CARD_COPY.position.names[value]}
        </Text>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={CARD_COPY.position.label}
        accessibilityHint={CARD_COPY.position.hint}
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          width: cell * 3 + 8,
          gap: 4,
        }}
      >
        {CARD_POSITIONS.map((p) => {
          const selected = p === value;
          const [row, col] = p.split("-") as [string, string];
          return (
            <Pressable
              key={p}
              accessibilityRole="radio"
              accessibilityLabel={CARD_COPY.position.names[p]}
              accessibilityState={{ selected, disabled: !!disabled }}
              disabled={disabled}
              testID={`card-position-${p}`}
              onPress={() => {
                // Tapping the shown default chooses it, so it holds across
                // templates too (review R4 #8).
                if (!selected) void haptic.selection();
                onChange(p);
              }}
              style={({ pressed }) => ({
                width: cell,
                height: cell,
                borderRadius: 10,
                borderWidth: selected ? 0 : 1,
                borderColor: colors.edge,
                padding: 7,
                justifyContent:
                  row === "top"
                    ? "flex-start"
                    : row === "middle"
                      ? "center"
                      : "flex-end",
                alignItems:
                  col === "left"
                    ? "flex-start"
                    : col === "center"
                      ? "center"
                      : "flex-end",
                // Layered (A4 design §10): the raised cell, the accent fill
                // when chosen; disabled turns inset, never a fade.
                backgroundColor: selected
                  ? disabled
                    ? colors.surfaceInset
                    : colors.primary
                  : pressed || disabled
                    ? colors.surfaceInset
                    : colors.surfaceRaised,
              })}
            >
              <View
                style={{
                  width: 16,
                  height: 6,
                  borderRadius: 2,
                  backgroundColor:
                    selected && !disabled
                      ? colors.primaryForeground
                      : colors.textSecondary,
                }}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A pill: 44 points tall, with an optional icon or thumbnail. */
export function Chip({
  label,
  accessibilityLabel,
  selected,
  role,
  onPress,
  disabled,
  icon,
  thumbnail,
  hint,
  testID,
}: {
  label: string;
  accessibilityLabel?: string;
  selected: boolean;
  /** "radio" for the background, "switch" for a detail (RD-38), "button"
   *  for an action (R3: Adjust). */
  role: "radio" | "switch" | "button";
  onPress: () => void;
  disabled?: boolean;
  icon?: SymbolViewProps["name"];
  /** A small photo (JPEG base64) for the media chip. */
  thumbnail?: string | null;
  hint?: string;
  testID?: string;
}) {
  const { colors, spacing, controlHeight } = useTheme();
  const showCheck = role === "switch" && selected;
  // Layered (A4 design §10): a raised pill with an edge; chosen is the
  // accent wash and edge with accent text (no glow, OD-15); disabled keeps
  // its shape with secondary text, never a fade.
  const on = selected && !disabled;
  const ink = disabled
    ? colors.textSecondary
    : on
      ? colors.accentText
      : colors.foreground;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={hint}
      accessibilityState={
        role === "switch"
          ? { checked: selected, disabled: !!disabled }
          : role === "button"
            ? { disabled: !!disabled }
            : { selected, disabled: !!disabled }
      }
      disabled={disabled}
      testID={testID}
      onPress={() => {
        void haptic.selection();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: controlHeight.touchMin,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        paddingHorizontal: spacing.md,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: on ? colors.accentEdge : colors.edge,
        backgroundColor: on
          ? colors.accentSoft
          : pressed && !disabled
            ? colors.surfaceInset
            : colors.surfaceRaised,
      })}
    >
      {thumbnail ? (
        <Image
          source={{ uri: `data:image/jpeg;base64,${thumbnail}` }}
          style={{ width: 22, height: 22, borderRadius: 4 }}
          accessibilityIgnoresInvertColors
        />
      ) : null}
      {icon && !thumbnail ? <Symbol name={icon} size={16} color={ink} /> : null}
      {showCheck ? (
        <Symbol name="checkmark" size={14} weight="semibold" color={ink} />
      ) : null}
      <Text variant="bodyStrong" style={{ color: ink }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ChipRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <Text
        variant="label"
        tone="muted"
        style={{ textTransform: "uppercase" }}
        accessibilityRole="header"
      >
        {label}
      </Text>
      <View
        accessibilityLabel={label}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}
      >
        {children}
      </View>
    </View>
  );
}

/** "Making your video… 68%" with a bar; announced at 25 % steps. */
export function ExportProgress({ fraction }: { fraction: number }) {
  const { colors, spacing } = useTheme();
  const percent = Math.round(fraction * 100);
  return (
    <View style={{ flex: 1, gap: spacing.xxs }}>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        style={{
          height: 6,
          borderRadius: 3,
          backgroundColor: colors.surfaceRaised,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: `${percent}%`,
            height: 6,
            backgroundColor: colors.primary,
          }}
        />
      </View>
      <Text variant="caption" tone="muted" testID="card-video-progress">
        {CARD_COPY.making(percent)}
      </Text>
    </View>
  );
}
