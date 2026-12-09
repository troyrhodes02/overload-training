import { useState } from "react";
import { shareWorkoutHref } from "../sharing/share-model";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import { icons } from "@overload/shared/design/icons";
import { ActivityIndicator, Pressable, View } from "react-native";
import { router } from "expo-router";
import type {
  PlanBlockDto,
  PlanOverviewDto,
} from "@overload/shared/contracts/plan";
import { RESOURCE_KEYS, usePlan } from "../api/resources";
import {
  libraryCountsLine,
  PLAN_LIBRARY_COPY,
} from "@overload/shared/plan/library";
import { useRefetchWhenFocused } from "../api/training";
import { dateColumn } from "../history/HistoryScreen";
import { Banner } from "../ui/Banner";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { HeaderCapsule } from "../ui/HeaderCapsule";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SectionHeader } from "../ui/ScreenHeader";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Chip, Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { TabScreen } from "../ui/TabScreen";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import {
  attentionLine,
  cadenceLine,
  dateRangeLine,
  dayRow,
  exerciseCountLabel,
  noPlanMessage,
  positionLine,
  sessionHref,
  sessionRows,
  splitLine,
  stepper,
  type DayRow,
} from "./plan-model";
import { BUILDER_COPY, BUILDER_HREF } from "./builder-model";
import { blockHref } from "./PlanLibraryScreen";

/**
 * P1 Plan (Pitch 21h design §6, §15): the active block, one dated week of the
 * effective schedule (the server's: account time zone, shifts applied), and
 * the block's sessions. Nothing here writes, starts, or skips. Overload 2.0
 * A4b (RD-19, RD-20): an Edit block capsule in the title row opens the
 * active block's editor (B1), and with no block at all the action is New
 * block (N1); the web hand-offs are gone.
 */
export function PlanScreen() {
  const { spacing } = useTheme();
  const [week, setWeek] = useState<number | null>(null);
  const query = usePlan(week);
  useRefetchWhenFocused(RESOURCE_KEYS.plan(week));
  const data = query.data;

  const body = (() => {
    if (!data) {
      return query.isError ? (
        <LoadErrorState
          error={query.error}
          subject={week ? "That week" : "Your plan"}
          request={week ? `GET /plan?week=${week}` : "GET /plan"}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
          secondaryAction={
            week
              ? { label: "Back to this week", onPress: () => setWeek(null) }
              : undefined
          }
        />
      ) : (
        <View style={{ gap: spacing.xl }}>
          <SkeletonCard rows={4} />
          <SkeletonCard rows={7} />
        </View>
      );
    }
    if (!data.block) return <NoPlan data={data} />;
    const moving = query.isPlaceholderData && query.isFetching;
    return (
      <ActivePlan
        block={data.block}
        moving={moving}
        refreshFailed={query.isError}
        onWeek={(to) => setWeek(to)}
      />
    );
  })();

  return (
    <TabScreen
      eyebrow="Your training block"
      title="Plan"
      tourAnchor="plan-header"
      onRefresh={() => query.refetch()}
      trailing={
        data?.block ? (
          <HeaderCapsule
            icon={icons.edit.sf}
            label={BUILDER_COPY.editBlock}
            hint="Opens this block to change its sessions, exercises, and details"
            onPress={() => router.push(blockHref(data.block?.summary.id ?? ""))}
          />
        ) : null
      }
    >
      {body}
      {/* Overload 2.0 A2 (design.md §6): Exercises and Gyms live here. */}
      <TrainingResources />
      {/* OVE-341: Plan Library near the bottom, under the resources. */}
      {data ? <LibraryRow data={data} /> : null}
    </TabScreen>
  );
}

/**
 * Plan → Training resources (Overload 2.0 A2, design.md §6; `p3p-plan-*`):
 * the exercise library and gyms, in the Plan stack. Plan Library has its own
 * row below, so it isn't repeated.
 */
function TrainingResources() {
  return (
    <GroupedList header="Training resources">
      <ListRow
        title="Exercises"
        subtitle="The library, your own exercises, and each one's history"
        accessory="chevron"
        tourAnchor="plan-exercises"
        onPress={() => router.push("/plan/exercises")}
      />
      <ListRow
        title="Gyms"
        subtitle="Where you train, and machine weights per gym"
        accessory="chevron"
        tourAnchor="plan-gyms"
        onPress={() => router.push("/plan/gyms")}
      />
    </GroupedList>
  );
}

/**
 * Pitch 27C (design §3.6, RD-21): the way into the Plan Library, from the
 * counts GET /plan already carries.
 */
function LibraryRow({ data }: { data: PlanOverviewDto }) {
  const counts = libraryCountsLine(
    data.otherBlocks.drafts,
    data.otherBlocks.previous,
  );
  return (
    <GroupedList>
      <ListRow
        title={PLAN_LIBRARY_COPY.title}
        subtitle={counts ?? "Drafts, earlier blocks, and blocks from friends"}
        accessory="chevron"
        accessibilityHint="Opens every block you've kept"
        onPress={() => router.push("/plan/library")}
      />
    </GroupedList>
  );
}

function NoPlan({ data }: { data: PlanOverviewDto }) {
  return (
    <StateView
      icon="list.bullet.rectangle"
      title="No active plan"
      message={noPlanMessage(data.otherBlocks)}
      action={
        data.otherBlocks.drafts > 0
          ? {
              label: "Open Plan Library",
              onPress: () => router.push("/plan/library"),
            }
          : {
              label: BUILDER_COPY.newBlock,
              onPress: () => router.push(BUILDER_HREF.newBlock),
            }
      }
    />
  );
}

function ActivePlan({
  block,
  moving,
  refreshFailed,
  onWeek,
}: {
  block: PlanBlockDto;
  moving: boolean;
  refreshFailed: boolean;
  onWeek: (week: number) => void;
}) {
  const { spacing } = useTheme();
  const { summary } = block;
  const range = dateRangeLine(summary);
  const attention = attentionLine(summary);
  const sessions = sessionRows(block);
  const open = (sessionId: string) =>
    router.push(sessionHref(summary.id, sessionId));

  return (
    <View style={{ gap: spacing.xl }}>
      {/* OVE-341: the block card, then This Week directly under it. Share
          is a compact action inside the card, not a row of its own. */}
      <Surface style={{ gap: spacing.xs }}>
        <View
          accessible
          accessibilityLabel={[
            summary.name,
            "active",
            range,
            positionLine(block),
            cadenceLine(block),
            splitLine(summary),
            attention,
          ]
            .filter(Boolean)
            .join(", ")}
          style={{ gap: spacing.xs }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: spacing.sm,
            }}
          >
            <Text size="lg" weight="semibold" style={{ flex: 1 }}>
              {summary.name}
            </Text>
            <Chip label="Active" tone="primary" />
          </View>
          {range ? (
            <Text size="sm" tone="muted">
              {range}
            </Text>
          ) : null}
          <Text weight="medium">{positionLine(block)}</Text>
          <Text size="sm" tone="muted">
            {cadenceLine(block)}
          </Text>
          <Text size="sm" tone="muted">
            {splitLine(summary)}
          </Text>
          {attention ? (
            <Text size="sm" tone="muted">
              {attention}
            </Text>
          ) : null}
        </View>
        {/* Pitch 27B (RD-7, RD-33): share the whole block — Send in
            Overload, Copy link, or Share via… on the share screen. */}
        <ShareBlockAction
          onPress={() => router.push(shareWorkoutHref("block", summary.id))}
        />
      </Surface>

      <View style={{ gap: spacing.sm }}>
        <WeekHeader block={block} loading={moving} onWeek={onWeek} />
        {refreshFailed ? (
          <Banner message="Couldn't load that week. Pull to try again." />
        ) : null}
        <View style={{ opacity: moving ? 0.5 : 1 }}>
          <Surface padded={false}>
            {block.week.days.map((day, i) => (
              <DayRowView
                key={day.dateIso}
                row={dayRow(day)}
                first={i === 0}
                onOpen={open}
              />
            ))}
          </Surface>
        </View>
      </View>

      <View style={{ gap: spacing.sm }}>
        {sessions.scheduled.length > 0 ? (
          <GroupedList header="Sessions">
            {sessions.scheduled.map(({ day, session }) => (
              <ListRow
                key={session.id}
                title={`${day} · ${session.name}`}
                value={String(session.exerciseCount)}
                accessory="chevron"
                accessibilityHint={`Opens ${session.name}, ${exerciseCountLabel(session.exerciseCount)}`}
                onPress={() => open(session.id)}
              />
            ))}
          </GroupedList>
        ) : null}
        {sessions.unscheduled.length > 0 ? (
          <GroupedList header="Not on the schedule">
            {sessions.unscheduled.map((session) => (
              <ListRow
                key={session.id}
                title={session.name}
                value={String(session.exerciseCount)}
                accessory="chevron"
                onPress={() => open(session.id)}
              />
            ))}
          </GroupedList>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Share block inside the block card (OVE-341): an icon and a word, at the
 * card's trailing edge, with a 44 pt target and the full name spoken.
 */
function ShareBlockAction({ onPress }: { onPress: () => void }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
      <Pressable
        testID="share-block"
        accessibilityRole="button"
        accessibilityLabel={SHARE_COPY.shareBlock}
        accessibilityHint="Send this block to someone, or share a link"
        onPress={onPress}
        hitSlop={4}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.xs,
          minHeight: 44,
          paddingHorizontal: spacing.xs,
          marginRight: -spacing.xs,
          marginBottom: -spacing.sm,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Symbol
          name={icons.share.sf}
          size={15}
          color={colors.primaryText}
          weight="medium"
        />
        <Text size="sm" weight="medium" style={{ color: colors.primaryText }}>
          Share
        </Text>
      </Pressable>
    </View>
  );
}

function WeekHeader({
  block,
  loading,
  onWeek,
}: {
  block: PlanBlockDto;
  loading: boolean;
  onWeek: (week: number) => void;
}) {
  const { colors, radius, spacing, controlHeight } = useTheme();
  const { prev, next } = stepper(block);
  const arrow = (direction: "prev" | "next", target: number | null) => {
    const disabled = target === null || loading;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          target === null
            ? direction === "prev"
              ? "Previous week"
              : "Next week"
            : `${direction === "prev" ? "Previous" : "Next"} week, week ${target}`
        }
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => target !== null && onWeek(target)}
        style={({ pressed }) => ({
          width: controlHeight.touchMin,
          height: controlHeight.touchMin,
          borderRadius: radius.lg,
          backgroundColor: colors.secondary,
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        })}
      >
        <Symbol
          name={direction === "prev" ? "chevron.left" : "chevron.right"}
          size={16}
          color={colors.foreground}
          weight="semibold"
        />
      </Pressable>
    );
  };
  const w = block.week;
  return (
    <View style={{ gap: spacing.xs }}>
      <SectionHeader title={w.isCurrentWeek ? "This week" : "Week"} />
      <Surface
        padded={false}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          padding: spacing.xs + 2,
        }}
      >
        {arrow("prev", prev)}
        <View style={{ flex: 1, alignItems: "center", gap: spacing.xxs }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.xs,
            }}
          >
            <Text weight="semibold" accessibilityRole="header">
              {`Week ${w.weekNumber}`}
            </Text>
            {loading ? (
              <ActivityIndicator size="small" color={colors.mutedForeground} />
            ) : null}
          </View>
          <Text size="xs" tone="muted" align="center">
            {w.scheduledDeloadWeek
              ? `${w.rangeLabel} · Deload week`
              : w.rangeLabel}
          </Text>
        </View>
        {arrow("next", next)}
      </Surface>
    </View>
  );
}

/** One calendar day: date column, its sessions and cardio, or Rest. */
function DayRowView({
  row,
  first,
  onOpen,
}: {
  row: DayRow;
  first: boolean;
  onOpen: (sessionId: string) => void;
}) {
  const { colors, spacing } = useTheme();
  const col = dateColumn(row.dateIso);
  const sessionLines = row.lines.filter((l) => l.sessionId !== null);
  // One session: the whole row opens it. Two (a shift put them on one day):
  // each session line is its own button (review #4).
  const several = sessionLines.length > 1;
  const target = several ? null : (sessionLines[0]?.sessionId ?? null);
  const content = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        minHeight: 56,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.border,
      }}
    >
      <View style={{ width: 40, alignItems: "center" }}>
        <Text
          size="xs"
          weight="medium"
          tone={row.isToday ? "primary" : "muted"}
          style={{ letterSpacing: 0.6 }}
        >
          {col.weekday}
        </Text>
        <Text
          size="lg"
          weight="semibold"
          tone={row.isToday ? "primary" : "default"}
        >
          {col.day}
        </Text>
        {row.isToday ? (
          <Text size="xs" weight="medium" tone="primary">
            Today
          </Text>
        ) : null}
      </View>
      <View style={{ flex: 1, gap: spacing.xs }}>
        {row.rest ? <Text tone="muted">Rest</Text> : null}
        {row.lines.map((line) => (
          <Pressable
            key={line.key}
            disabled={!(several && line.sessionId)}
            accessible={several && line.sessionId !== null}
            accessibilityRole={several && line.sessionId ? "button" : undefined}
            accessibilityLabel={
              several && line.sessionId
                ? `${line.title}, ${line.chip?.label ?? ""}, ${row.accessibilityLabel}`
                : undefined
            }
            accessibilityHint={
              several && line.sessionId ? "Opens this session" : undefined
            }
            onPress={() => line.sessionId && onOpen(line.sessionId)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              flexWrap: "wrap",
              minHeight: several && line.sessionId ? 44 : undefined,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text
              weight={line.kind === "session" ? "medium" : "regular"}
              size={line.kind === "session" ? "base" : "sm"}
              tone={line.kind === "session" ? "default" : "muted"}
              style={{ flexShrink: 1 }}
            >
              {line.title}
            </Text>
            {line.chip ? (
              <Chip label={line.chip.label} tone={line.chip.tone} />
            ) : null}
          </Pressable>
        ))}
      </View>
      {target ? (
        <Symbol name="chevron.right" size={13} color={colors.mutedForeground} />
      ) : null}
    </View>
  );
  return target ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={row.accessibilityLabel}
      accessibilityHint="Opens this session"
      onPress={() => onOpen(target)}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      {content}
    </Pressable>
  ) : (
    <View
      accessible={!several}
      accessibilityLabel={several ? undefined : row.accessibilityLabel}
    >
      {content}
    </View>
  );
}
