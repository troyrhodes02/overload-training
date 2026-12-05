import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from "react";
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
  CARD_TEMPLATES,
  type CardTemplate,
} from "@overload/shared/cards/content";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { haptic } from "../ui/haptics";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";

/**
 * The composer's controls (Pitch 28 R1, design §16.3, RD-37, RD-38): the
 * template pager, the chips, and the export progress.
 */

/**
 * The template pager: one page per template, each `pageWidth` wide. The
 * settled page shows `live` (the canvas, video included) over its snapshot;
 * the others show snapshots while they slide. To VoiceOver it is one
 * adjustable element: "Template, Classic, 1 of 3", then the card summary.
 * In Adjust mode (R3, RD-59) `adjust` lies over the card and takes the
 * touches, the pages don't scroll, and the pager steps aside for VoiceOver
 * so the adjustable photo or video is reachable.
 */
export function TemplatePager({
  template,
  onChange,
  pageWidth,
  card,
  snapshots,
  summary,
  disabled,
  live,
  adjust,
}: {
  template: CardTemplate;
  onChange: (template: CardTemplate) => void;
  pageWidth: number;
  card: { width: number; height: number };
  /** JPEG base64 per template (CARD_TEMPLATES order), or null while drawing. */
  snapshots: readonly string[] | null;
  summary: string;
  disabled: boolean;
  live: ReactNode;
  /** The framing surface, in Adjust mode only. */
  adjust?: ReactNode;
}) {
  const { colors, radius, spacing } = useTheme();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const index = CARD_TEMPLATES.indexOf(template);
  const [sliding, setSliding] = useState(false);

  // Keep the pager on the chosen template (VoiceOver, or a reset).
  useEffect(() => {
    scroller.current?.scrollTo({ x: index * pageWidth, animated: false });
  }, [index, pageWidth]);

  function settle(e: NativeSyntheticEvent<NativeScrollEvent>) {
    setSliding(false);
    const next = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
    const t =
      CARD_TEMPLATES[Math.max(0, Math.min(next, CARD_TEMPLATES.length - 1))];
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
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={() => setSliding(true)}
          onMomentumScrollEnd={settle}
          contentOffset={{ x: index * pageWidth, y: 0 }}
          style={{ width: pageWidth }}
        >
          {CARD_TEMPLATES.map((t, i) => (
            <View
              key={t}
              style={{
                width: pageWidth,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {snapshots?.[i] ? (
                <Image
                  testID={`card-snapshot-${t}`}
                  source={{ uri: `data:image/jpeg;base64,${snapshots[i]}` }}
                  style={{
                    width: card.width,
                    height: card.height,
                    borderRadius: radius.xl,
                  }}
                  accessibilityIgnoresInvertColors
                />
              ) : (
                <View
                  style={{
                    width: card.width,
                    height: card.height,
                    borderRadius: radius.xl,
                    backgroundColor: colors.secondary,
                  }}
                />
              )}
            </View>
          ))}
        </ScrollView>
        {/* One live canvas, fixed over the settled page: it never remounts
            when the template changes, and it hides while a page slides. */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            alignItems: "center",
            justifyContent: "center",
            opacity: sliding ? 0 : 1,
          }}
        >
          {live}
        </View>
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
                  t === template ? colors.foreground : colors.border,
              }}
            />
          ))}
        </View>
        <Text size="sm" weight="medium" testID="card-template-name">
          {name}
        </Text>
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
        backgroundColor:
          pressed && !disabled
            ? selected
              ? colors.primaryPressed
              : colors.secondaryPressed
            : selected
              ? colors.primary
              : colors.secondary,
        opacity: disabled ? 0.5 : 1,
      })}
    >
      {thumbnail ? (
        <Image
          source={{ uri: `data:image/jpeg;base64,${thumbnail}` }}
          style={{ width: 22, height: 22, borderRadius: 4 }}
          accessibilityIgnoresInvertColors
        />
      ) : null}
      {icon && !thumbnail ? (
        <Symbol
          name={icon}
          size={16}
          color={selected ? colors.primaryForeground : colors.foreground}
        />
      ) : null}
      {showCheck ? (
        <Symbol
          name="checkmark"
          size={14}
          weight="semibold"
          color={colors.primaryForeground}
        />
      ) : null}
      <Text size="sm" weight="medium" tone={selected ? "inverse" : "default"}>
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
      <Text size="sm" tone="muted" accessibilityRole="header">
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
          backgroundColor: colors.secondary,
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
      <Text size="sm" tone="muted" testID="card-video-progress">
        {CARD_COPY.making(percent)}
      </Text>
    </View>
  );
}
