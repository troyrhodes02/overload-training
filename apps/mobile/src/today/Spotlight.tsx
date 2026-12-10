import { useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Polygon,
  Polyline,
  Rect,
  Stop,
} from "react-native-svg";
import type { SpotlightDto, TodayDto } from "@overload/shared/contracts/views";
import {
  SPOTLIGHT_COPY,
  spotlightCallLine,
  spotlightFigure,
  spotlightLockedLine,
  spotlightPill,
  spotlightSourceLine,
} from "@overload/shared/progression/spotlight-display";
import { icons } from "@overload/shared/design/icons";
import { yScale } from "../exercise-history/chart-model";
import {
  exerciseHistoryHref,
  scopeFromHistoryHref,
} from "../exercise-history/history-model";
import { setHistoryView } from "../history/view-store";
import { ProgressChip } from "../insights/ProgressChip";
import { chipFor, type InsightReadState } from "../workout/insight-model";
import { spotlightView } from "./spotlight-model";
import { SectionLabel } from "../ui/SectionLabel";
import { Skeleton } from "../ui/Skeleton";
import { Chip, Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";

/**
 * Overload 2.0 A3 — the Progress Spotlight on the iPhone (design.md §10;
 * preview.spotlight.tsx; spec §15). One featured lift, chosen and filled on
 * the server from the gated reads (`GET /today`, the full read): no dots,
 * swipe or rotation (RD-A3-28). The whole card is one link, read as the
 * server's one sentence, that opens the lift's Exercise history. Every Pro
 * value is absent on Free; this screen only lays out what came.
 */

/** At accessibility text sizes the pill moves under the value (§10.5). */
export const SPOTLIGHT_STACK_SCALE = 1.35;

const SPARK_HEIGHT = 84;
const SPARK_PAD = 6;

/** The web path's scope (`?gym=`), as the app's history route takes it. */
export function spotlightScope(historyHref: string): string | null {
  return scopeFromHistoryHref(historyHref);
}

/**
 * Where the card opens: the lift's exercise page in the History stack
 * (Overload 2.0 A4 RD-A4-11), on the Spotlight's gym.
 */
export function spotlightRoute(
  s: Pick<SpotlightDto, "exerciseId" | "historyHref">,
) {
  return exerciseHistoryHref(
    "history",
    s.exerciseId,
    spotlightScope(s.historyHref),
  );
}

/** "All exercises ›": History → Exercises (A4 RD-A4-12). */
export const ALL_EXERCISES_ROUTE = "/history?view=exercises";

/** The sparkline's points in a plot `width` × SPARK_HEIGHT (no axes). */
export function sparklinePoints(values: number[], width: number) {
  const { lo, hi } = yScale(values);
  const span = hi - lo || 1;
  const n = values.length;
  return values.map((v, i) => ({
    x: SPARK_PAD + (n <= 1 ? 0 : (i * (width - SPARK_PAD * 2)) / (n - 1)),
    y: SPARK_PAD + (1 - (v - lo) / span) * (SPARK_HEIGHT - SPARK_PAD * 2),
  }));
}

function Sparkline({
  points,
}: {
  points: NonNullable<SpotlightDto["sparkline"]>;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const xy =
    width > 0
      ? sparklinePoints(
          points.map((p) => p.value),
          width,
        )
      : [];
  const line = xy.map((p) => `${p.x},${p.y}`).join(" ");
  const last = xy[xy.length - 1];
  return (
    <View
      testID="spotlight-sparkline"
      // The sentence carries its meaning (design.md §10.5).
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}
      style={{ height: SPARK_HEIGHT }}
    >
      {last ? (
        <Svg width={width} height={SPARK_HEIGHT}>
          <Polygon
            points={`${xy[0].x},${SPARK_HEIGHT} ${line} ${last.x},${SPARK_HEIGHT}`}
            fill={colors.accentSoft}
          />
          <Polyline
            points={line}
            fill="none"
            stroke={colors.primary}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {points.map((p, i) =>
            p.scheduledDeload && i < points.length - 1 ? (
              <Circle
                key={i}
                cx={xy[i].x}
                cy={xy[i].y}
                r={3.5}
                fill={colors.surface}
                stroke={colors.primary}
                strokeWidth={1.5}
              />
            ) : null,
          )}
          {/* The latest point: filled, with no halo (OD-15). */}
          <Circle cx={last.x} cy={last.y} r={4.5} fill={colors.primary} />
        </Svg>
      ) : null}
    </View>
  );
}

/** The hero card's 1-point top light: a line, never a glow (design.md §2.3). */
function TopLight() {
  const { colors } = useTheme();
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 24, right: 24, height: 1 }}
    >
      <Svg
        style={StyleSheet.absoluteFill}
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id="spotlight-top-light" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.topLight} stopOpacity={0} />
            <Stop offset="0.5" stopColor={colors.topLight} />
            <Stop offset="1" stopColor={colors.topLight} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect
          x="0"
          y="0"
          width="1"
          height="1"
          fill="url(#spotlight-top-light)"
        />
      </Svg>
    </View>
  );
}

function RecordTag() {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.xs,
        minHeight: spacing.xl,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.full,
        backgroundColor: colors.recordFill,
      }}
    >
      <Symbol
        name={icons.newBestSet.sf}
        size={12}
        color={colors.recordText}
        weight="semibold"
      />
      <Text size="sm" weight="semibold" style={{ color: colors.recordText }}>
        {SPOTLIGHT_COPY.newBest}
      </Text>
    </View>
  );
}

/**
 * The card's pressed state, the design system's (overload-design-system:
 * `surfaceInset` is pressed states): the face turns `surfaceInset`; nothing
 * fades.
 */
export function spotlightPressedFace(
  pressed: boolean,
  colors: { surfaceInset: string },
): { backgroundColor: string } | null {
  return pressed ? { backgroundColor: colors.surfaceInset } : null;
}

export function SpotlightCard({ spotlight }: { spotlight: SpotlightDto }) {
  const s = spotlight;
  const { colors, spacing, radius } = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= SPOTLIGHT_STACK_SCALE;
  const figure = spotlightFigure(s);
  const pill = spotlightPill(s);
  const call = spotlightCallLine(s);
  return (
    <Pressable
      testID="spotlight-card"
      accessibilityRole="link"
      accessibilityLabel={s.accessibilityLabel}
      onPress={() => router.push(spotlightRoute(s))}
    >
      {({ pressed }) => (
        <Surface
          testID="spotlight-surface"
          style={[{ gap: spacing.sm }, spotlightPressedFace(pressed, colors)]}
        >
          <TopLight />
          <View
            style={{
              flexDirection: stacked ? "column" : "row",
              justifyContent: "space-between",
              gap: stacked ? spacing.xxs : spacing.md,
            }}
          >
            <Text variant="label" tone="muted">
              {SPOTLIGHT_COPY.label}
            </Text>
            <Text variant="caption" tone="muted">
              {spotlightSourceLine(s)}
            </Text>
          </View>
          {s.state === "new_best" ? <RecordTag /> : null}
          <Text variant="title2" numberOfLines={stacked ? undefined : 2}>
            {s.exerciseName}
          </Text>

          {s.state === "insufficient" ? (
            <Text variant="body" tone="muted">
              {SPOTLIGHT_COPY.insufficient}
            </Text>
          ) : null}

          {figure ? (
            <View
              style={{
                flexDirection: stacked ? "column" : "row",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: stacked ? spacing.sm : spacing.md,
              }}
            >
              <View style={{ gap: spacing.xxs, flexShrink: 1 }}>
                <Text variant="display" testID="spotlight-figure">
                  {figure.big}
                  {figure.unit ? (
                    <Text variant="body" tone="muted">
                      {` ${figure.unit}`}
                    </Text>
                  ) : null}
                </Text>
                <Text variant="caption" tone="muted">
                  {figure.caption}
                </Text>
                {figure.previous ? (
                  <Text variant="caption" tone="muted">
                    {figure.previous}
                  </Text>
                ) : null}
              </View>
              {pill ? (
                <View
                  testID="spotlight-pill"
                  style={{ marginTop: stacked ? 0 : spacing.sm }}
                >
                  <Chip
                    label={pill.text}
                    tone={
                      pill.tone === "up"
                        ? "progress"
                        : pill.tone === "down"
                          ? "deload"
                          : "muted"
                    }
                  />
                </View>
              ) : null}
            </View>
          ) : null}

          {s.sparkline && s.sparkline.length >= 2 ? (
            <Sparkline points={s.sparkline} />
          ) : null}

          {call ? (
            <View testID="spotlight-call" style={{ gap: spacing.xs }}>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: spacing.sm,
                }}
              >
                <ProgressChip chip={chipFor(call.tag)} />
                <Text variant="headline">{call.action}</Text>
              </View>
              {call.reason ? (
                <Text variant="callout" tone="muted">
                  {call.reason}
                </Text>
              ) : null}
            </View>
          ) : null}

          {s.locked ? (
            <View
              testID="spotlight-locked"
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: spacing.sm,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: colors.edge,
                backgroundColor: colors.surfaceRaised,
              }}
            >
              <Symbol
                name={icons.proNote.sf}
                size={15}
                color={colors.accentText}
              />
              <Text variant="callout" tone="muted" style={{ flex: 1 }}>
                {spotlightLockedLine(s)}
              </Text>
            </View>
          ) : null}

          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: colors.edge,
              paddingTop: spacing.sm,
              minHeight: 34,
              alignItems: "flex-end",
              justifyContent: "center",
            }}
          >
            <Text variant="bodyStrong" tone="primary">
              {`${SPOTLIGHT_COPY.footer} ›`}
            </Text>
          </View>
        </Surface>
      )}
    </Pressable>
  );
}

function SpotlightSkeleton() {
  const { spacing } = useTheme();
  return (
    <Surface
      testID="spotlight-skeleton"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={SPOTLIGHT_COPY.loading}
      style={{ gap: spacing.md }}
    >
      <Skeleton width="40%" height={12} />
      <Skeleton width="60%" height={22} />
      <Skeleton width="35%" height={44} />
      <Skeleton width="100%" height={SPARK_HEIGHT} />
      <Skeleton width="70%" />
    </Surface>
  );
}

function SpotlightFailed({ onRetry }: { onRetry: () => void }) {
  const { spacing } = useTheme();
  return (
    <Surface
      testID="spotlight-failed"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        paddingVertical: spacing.xs,
        paddingRight: spacing.sm,
        minHeight: 56,
      }}
    >
      <Text variant="body" style={{ flex: 1 }}>
        {SPOTLIGHT_COPY.failed}
      </Text>
      <Pressable
        accessibilityRole="button"
        // Told apart from the calls line's Retry on Today (A6 RD-A6-79).
        accessibilityHint={SPOTLIGHT_COPY.retryHint}
        onPress={onRetry}
        style={{
          minHeight: 44,
          minWidth: 44,
          paddingHorizontal: spacing.md,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text variant="bodyStrong" tone="primary">
          {SPOTLIGHT_COPY.retry}
        </Text>
      </Pressable>
    </Surface>
  );
}

/**
 * Today's Progress section (design.md §10.1): its label with "All exercises",
 * then the card. Absent with no finished workout (the core read's Recent is
 * empty, or the full read says null). While the full read loads, a skeleton;
 * when it failed, or answered without the field, one line with Retry
 * (RD-A3-31, RD-A3-36). The rest of Today never waits on it.
 *
 * Overload 2.0 A6 (RD-A6-41): what shows comes from `spotlightView`, on the
 * same read state Today's calls use, so a failed or paused refresh shows the
 * failed line and never the cached card, value, call or lock line.
 */
export function TodayProgress({
  view,
  read,
  full,
}: {
  /** The core read (Recent says whether anything was ever finished). */
  view: TodayDto;
  /** The full read's state (`useInsightReadState`, as Today's calls use). */
  read: InsightReadState;
  /** The full `GET /today` (the insight read). */
  full: {
    data: TodayDto | undefined;
    refetch: () => unknown;
  };
}) {
  const { spacing } = useTheme();
  if ((view.recent ?? []).length === 0) return null;
  const shown = spotlightView(read, full.data);
  if (shown.kind === "none") return null;
  const body =
    shown.kind === "card" ? (
      <SpotlightCard spotlight={shown.spotlight} />
    ) : shown.kind === "failed" ? (
      <SpotlightFailed onRetry={() => void full.refetch()} />
    ) : (
      <SpotlightSkeleton />
    );
  return (
    <View testID="today-progress" style={{ gap: spacing.sm }}>
      <SectionLabel
        action={{
          label: `${SPOTLIGHT_COPY.allExercises} ›`,
          onPress: () => {
            setHistoryView("exercises");
            router.push(ALL_EXERCISES_ROUTE);
          },
        }}
      >
        {SPOTLIGHT_COPY.section}
      </SectionLabel>
      {body}
    </View>
  );
}
