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
import { SCHEDULE_KEYS, useThisWeek } from "../api/schedule";
import {
  CHANGE_THIS_WEEK_COPY,
  PLAN_ROOT_COPY,
  canChangeThisWeek,
  sessionMetaLine,
} from "@overload/shared/plan/plan-root";
import {
  libraryCountsLine,
  PLAN_LIBRARY_COPY,
} from "@overload/shared/plan/library";
import { useRefetchWhenFocused } from "../api/training";
import { dateColumn } from "../history/HistoryScreen";
import { TourAnchor } from "../tour/anchors";
import { Banner } from "../ui/Banner";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { HeaderCapsule } from "../ui/HeaderCapsule";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SectionLabel } from "../ui/SectionLabel";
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
  noPlanMessage,
  positionLine,
  sessionHref,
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
 * block (N1); the web hand-offs are gone. Overload 2.0 A4 (design.md P1,
 * `p3p-plan-*`; RD-A4-12, RD-A4-30): Layered rows with icon tiles, each
 * session's planned set count, Change this week (a sheet over the shipped
 * week controls), and Open a shared workout under Plan Library.
 */
export function PlanScreen() {
  const { spacing } = useTheme();
  const [week, setWeek] = useState<number | null>(null);
  const query = usePlan(week);
  useRefetchWhenFocused(RESOURCE_KEYS.plan(week));
  // Change this week (A4): the shipped week read Today uses (GET /this-week).
  const thisWeek = useThisWeek();
  useRefetchWhenFocused(SCHEDULE_KEYS.thisWeek);
  const data = query.data;
  const changeable =
    canChangeThisWeek(thisWeek.data?.week) &&
    thisWeek.data?.week?.mesocycleId === data?.block?.summary.id;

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
        changeable={changeable}
      />
    );
  })();

  return (
    <TabScreen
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
  // Overload 2.0 A5: the Plan your week and What moved tours point here.
  return (
    <TourAnchor name="plan-resources">
      <GroupedList header={PLAN_ROOT_COPY.trainingResources}>
        <ListRow
          iconTile={icons.exercises.sf}
          title={PLAN_ROOT_COPY.exercises}
          subtitle={PLAN_ROOT_COPY.exercisesSubtitle}
          accessory="chevron"
          onPress={() => router.push("/plan/exercises")}
        />
        <ListRow
          iconTile={icons.gyms.sf}
          title={PLAN_ROOT_COPY.gyms}
          subtitle={PLAN_ROOT_COPY.gymsSubtitle}
          accessory="chevron"
          onPress={() => router.push("/plan/gyms")}
        />
      </GroupedList>
    </TourAnchor>
  );
}

/**
 * Pitch 27C (design §3.6, RD-21): the way into the Plan Library, from the
 * counts GET /plan already carries. A4 (design.md P1): Open a shared workout
 * sits under it, a second way to the screen You → Shared already offers.
 */
function LibraryRow({ data }: { data: PlanOverviewDto }) {
  const counts = libraryCountsLine(
    data.otherBlocks.drafts,
    data.otherBlocks.previous,
  );
  return (
    <GroupedList header={PLAN_LIBRARY_COPY.title}>
      <ListRow
        iconTile={icons.planLibrary.sf}
        title={PLAN_LIBRARY_COPY.title}
        subtitle={counts ?? "Drafts, earlier blocks, and blocks from friends"}
        accessory="chevron"
        accessibilityHint="Opens every block you've kept"
        onPress={() => router.push("/plan/library")}
      />
      <ListRow
        iconTile={icons.openShared.sf}
        title={PLAN_ROOT_COPY.openShared}
        subtitle={PLAN_ROOT_COPY.openSharedSubtitle}
        accessory="chevron"
        accessibilityHint="Opens a workout someone shared with you"
        onPress={() => router.push("/plan/open-share")}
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
  changeable,
}: {
  block: PlanBlockDto;
  moving: boolean;
  refreshFailed: boolean;
  onWeek: (week: number) => void;
  /** Change this week shows only while a workout this week can change. */
  changeable: boolean;
}) {
  const { spacing } = useTheme();
  const { summary } = block;
  const range = dateRangeLine(summary);
  const attention = attentionLine(summary);
  // The template's index is the weekday (0 = Monday); then the sessions
  // that sit on no day.
  const rows = [
    ...block.template.flatMap((s, i) =>
      s ? [{ ...s, dayOfWeek: i + 1 }] : [],
    ),
    ...block.unscheduled,
  ];
  const open = (sessionId: string) =>
    router.push(sessionHref(summary.id, sessionId));

  return (
    <View style={{ gap: spacing.xl }}>
      {/* OVE-341: the block card, then This Week directly under it. Share
          is a compact action inside the card, not a row of its own. */}
      <TourAnchor name="plan-block">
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
              <Text variant="headline" style={{ flex: 1 }}>
                {summary.name}
              </Text>
              <Chip label="Active" tone="primary" />
            </View>
            {range ? (
              <Text variant="callout" tone="muted">
                {range}
              </Text>
            ) : null}
            <Text variant="bodyStrong">{positionLine(block)}</Text>
            <Text variant="callout" tone="muted">
              {cadenceLine(block)}
            </Text>
            <Text variant="callout" tone="muted">
              {splitLine(summary)}
            </Text>
            {attention ? (
              <Text variant="callout" tone="muted">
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
      </TourAnchor>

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

      <View style={{ gap: spacing.md }}>
        {rows.length > 0 ? (
          <GroupedList header={PLAN_ROOT_COPY.sessions}>
            {rows.map((session) => (
              <ListRow
                key={session.id}
                iconTile={icons.exercises.sf}
                title={session.name}
                subtitle={sessionMetaLine(session)}
                accessory="chevron"
                accessibilityHint={`Opens ${session.name}`}
                onPress={() => open(session.id)}
              />
            ))}
          </GroupedList>
        ) : null}
        {changeable ? (
          <GroupedList>
            <ListRow
              iconTile={icons.swapDay.sf}
              title={CHANGE_THIS_WEEK_COPY.row}
              subtitle={CHANGE_THIS_WEEK_COPY.rowSubtitle}
              accessory="chevron"
              tourAnchor="plan-change-week"
              accessibilityHint="Opens this week's days to swap or skip a workout"
              onPress={() => router.push("/plan-this-week")}
            />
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
        <Text variant="bodyStrong" style={{ color: colors.primaryText }}>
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
      <SectionLabel>{w.isCurrentWeek ? "This week" : "Week"}</SectionLabel>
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
            <Text variant="headline" accessibilityRole="header">
              {`Week ${w.weekNumber}`}
            </Text>
            {loading ? (
              <ActivityIndicator size="small" color={colors.mutedForeground} />
            ) : null}
          </View>
          <Text variant="caption" tone="muted" align="center">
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
        borderTopColor: colors.edge,
      }}
    >
      <View style={{ width: 40, alignItems: "center" }}>
        <Text variant="caption" tone={row.isToday ? "primary" : "muted"}>
          {col.weekday}
        </Text>
        <Text variant="title2" tone={row.isToday ? "primary" : "default"}>
          {col.day}
        </Text>
        {row.isToday ? (
          <Text variant="caption" tone="primary">
            Today
          </Text>
        ) : null}
      </View>
      <View style={{ flex: 1, gap: spacing.xs }}>
        {row.rest ? (
          <Text variant="body" tone="muted">
            Rest
          </Text>
        ) : null}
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
              variant={line.kind === "session" ? "bodyStrong" : "caption"}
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
        <Symbol
          name={icons.disclosure.sf as never}
          size={13}
          color={colors.mutedForeground}
        />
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
