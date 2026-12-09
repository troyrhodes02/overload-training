import {
  Children,
  Fragment,
  isValidElement,
  type ComponentRef,
  type Ref,
} from "react";
import { TourAnchor } from "../tour/anchors";
import { Pressable, Text as RNText, View } from "react-native";
import { icons } from "@overload/shared/design/icons";
import { Surface } from "./Surface";
import { Symbol } from "./Symbol";
import { Text } from "./Text";
import { useTheme } from "./ThemeProvider";

/** The icon tile's size and the gap after it (design.md §5.1 `Row`). */
const TILE = 36;

/**
 * An iOS inset grouped list section (design §15 M1, M2), in the Layered
 * shape (Overload 2.0 design.md §5.1; A4 §8.1): the header as a section
 * label, the rows on one card, and hairline `edge` dividers inset to the
 * text (past the icon tile when a row has one).
 */
export function GroupedList({
  header,
  footer,
  headerRef,
  children,
}: {
  header?: string;
  footer?: string;
  /** The header's host text, for moving VoiceOver focus to the section. */
  headerRef?: Ref<ComponentRef<typeof RNText>>;
  children: React.ReactNode;
}) {
  const { colors, spacing } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={{ gap: spacing.xs + 2 }}>
      {header ? (
        <Text
          variant="label"
          tone="muted"
          style={{ paddingHorizontal: spacing.xs, textTransform: "uppercase" }}
          accessibilityRole="header"
          ref={headerRef}
        >
          {header}
        </Text>
      ) : null}
      <Surface padded={false}>
        {rows.map((row, i) => {
          const tiled = !!(row.props as { iconTile?: unknown }).iconTile;
          return (
            <Fragment key={row.key ?? i}>
              {i > 0 ? (
                <View
                  style={{
                    height: 1,
                    marginLeft: tiled
                      ? spacing.lg + TILE + spacing.md
                      : spacing.lg,
                    backgroundColor: colors.edge,
                  }}
                />
              ) : null}
              {row}
            </Fragment>
          );
        })}
      </Surface>
      {footer ? (
        <Text
          variant="caption"
          tone="muted"
          style={{ paddingHorizontal: spacing.lg }}
        >
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * A row's leading icon tile (design.md §5.1 `Row`; A4 §8.1): 36 points,
 * radius 10, the raised surface, the mapped SF Symbol in the secondary text
 * color (destructive text for a destructive row). Decorative.
 */
export function IconTile({
  name,
  tone = "default",
}: {
  name: string;
  tone?: "default" | "destructive";
}) {
  const { colors } = useTheme();
  return (
    <View
      testID="icon-tile"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: TILE,
        height: TILE,
        borderRadius: 10,
        backgroundColor: colors.surfaceRaised,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Symbol
        name={name as never}
        size={17}
        color={
          tone === "destructive" ? colors.destructiveText : colors.textSecondary
        }
      />
    </View>
  );
}

export type ListRowAccessory = "chevron" | "check" | "external" | "none";

/**
 * Where a row's value sits: "trailing" (the iOS default, right of the title)
 * or "below" the title, for a value that is a list and should wrap as a
 * paragraph (Pitch 21h OVE-237: the exercise's secondary muscles).
 */
export type ListRowValuePlacement = "trailing" | "below";

export function ListRow({
  title,
  subtitle,
  subtitleTone = "muted",
  value,
  accessory = "none",
  tone = "default",
  onPress,
  accessibilityHint,
  accessibilityLabel,
  selected,
  valuePlacement = "trailing",
  tourAnchor,
  icon,
  iconTone = "accent",
  iconTile,
}: {
  title: string;
  /** A second line under the title that explains this row, as in iOS Settings. */
  subtitle?: string;
  /**
   * The subtitle in `attention` (A4b: a draft's "2 items to finish"). The
   * `attention` token marks only what needs the lifter.
   */
  subtitleTone?: "muted" | "attention";
  value?: string;
  accessory?: ListRowAccessory;
  /**
   * The title's color: `primary` for a row that is an action ("Replace
   * exercise"), `attention` for a scheduling problem (A4b's To finish),
   * `destructive` for an irreversible one.
   */
  tone?: "default" | "destructive" | "primary" | "attention";
  onPress?: () => void;
  accessibilityHint?: string;
  /** Pitch 27C: overrides the spoken title/subtitle/value (e.g. to add a status). */
  accessibilityLabel?: string;
  selected?: boolean;
  valuePlacement?: ListRowValuePlacement;
  /** The tour points at this row (Pitch 21k). */
  tourAnchor?: string;
  /** A leading SF Symbol in the accent (Pitch 28 R1: Share as card). */
  icon?: React.ComponentProps<typeof Symbol>["name"];
  /**
   * The leading symbol's color: the accent, or `muted` (secondary text) for
   * a quiet mark (A4 S2: what Free always includes).
   */
  iconTone?: "accent" | "muted";
  /**
   * A leading icon tile with the mapped SF Symbol (A4 §8.1). A tiled row
   * takes the Layered row anatomy: the title in `bodyStrong`, the subtitle
   * in `caption`, at least 52 points tall.
   */
  iconTile?: string;
}) {
  const { colors, spacing, controlHeight } = useTheme();
  const label =
    accessibilityLabel ?? [title, subtitle, value].filter(Boolean).join(", ");
  const below = valuePlacement === "below";
  const tiled = !!iconTile;
  const row = (
    <View
      style={{
        minHeight: tiled ? 56 : controlHeight.touchMin,
        paddingHorizontal: spacing.lg,
        paddingVertical: tiled ? spacing.sm + 2 : spacing.md,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
      }}
    >
      {/*
        The title takes the space the value leaves (a zero basis, as before),
        and a trailing value is capped at 60% of the row and wraps at word
        boundaries inside it. Before OVE-237 the value had no cap and could
        take the whole row, crushing the title to one letter a line. The
        value never shrinks below what it measured, so a short value ("12",
        "Barbell") never breaks either, at any text size.
      */}
      {icon ? (
        <Symbol
          name={icon}
          size={18}
          color={
            iconTone === "muted" ? colors.textSecondary : colors.primaryText
          }
        />
      ) : null}
      {iconTile ? (
        <View style={{ marginRight: spacing.xs }}>
          <IconTile
            name={iconTile}
            tone={tone === "destructive" ? "destructive" : "default"}
          />
        </View>
      ) : null}
      <View testID="list-row-title" style={{ flex: 1, gap: spacing.xxs }}>
        <Text
          variant={tiled ? "bodyStrong" : undefined}
          tone={
            tone === "destructive"
              ? "destructive"
              : tone === "primary"
                ? "primary"
                : "default"
          }
          style={tone === "attention" ? { color: colors.attention } : null}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            size="sm"
            variant={tiled ? "caption" : undefined}
            tone="muted"
            style={
              subtitleTone === "attention" ? { color: colors.attention } : null
            }
          >
            {subtitle}
          </Text>
        ) : null}
        {value && below ? (
          <Text testID="list-row-value" tone="muted">
            {value}
          </Text>
        ) : null}
      </View>
      {value && !below ? (
        <Text
          testID="list-row-value"
          tone="muted"
          style={{ maxWidth: "60%", textAlign: "right" }}
        >
          {value}
        </Text>
      ) : null}
      {accessory === "chevron" ? (
        <Symbol
          name={icons.disclosure.sf as never}
          size={14}
          color={colors.mutedForeground}
        />
      ) : null}
      {accessory === "external" ? (
        <Symbol
          name={icons.external.sf as never}
          size={14}
          color={colors.mutedForeground}
        />
      ) : null}
      {accessory === "check" && selected ? (
        <Symbol
          name="checkmark"
          size={16}
          color={colors.primary}
          weight="semibold"
        />
      ) : null}
    </View>
  );
  const content = tourAnchor ? (
    <TourAnchor name={tourAnchor}>{row}</TourAnchor>
  ) : (
    row
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={selected === undefined ? undefined : { selected }}
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.muted : "transparent",
      })}
    >
      {content}
    </Pressable>
  );
}
