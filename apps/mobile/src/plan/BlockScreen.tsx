import { useRef, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  Pressable,
  ScrollView,
  View,
  type ScrollViewInstance,
} from "react-native";
import { PullRefresh } from "../ui/PullRefresh";
import { router, Stack } from "expo-router";
import type {
  MesocycleWeekDto,
  PlannedCardioDto,
  SessionSummaryDto,
} from "@overload/shared/contracts/plan";
import { icons } from "@overload/shared/design/icons";
import {
  activatedMessage,
  activationBody,
  defaultStartDate,
  PLAN_LIBRARY_COPY,
  startDateOptions,
  usedAgainMessage,
} from "@overload/shared/plan/library";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import { DAYS_OF_WEEK } from "@overload/shared/plan/calendar";
import { ApiError } from "../api/errors";
import { useIntentKey } from "../api/idempotency";
import {
  LIBRARY_KEYS,
  useActivateBlock,
  useArchiveBlock,
  useDuplicateBlock,
  useLibraryBlock,
} from "../api/library";
import { useSetSessionDay } from "../api/plan-builder";
import { useRefetchWhenFocused } from "../api/training";
import { shareWorkoutHref } from "../sharing/share-model";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { ChipGroup } from "../ui/ChipGroup";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Chip, Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { changeFailureMessage } from "../workout/messages";
import {
  BUILDER_COPY,
  BUILDER_HREF,
  cardioText,
  finishLine,
  isEditable,
  namedWeekdayOffer,
  saveFailure,
  toFinish,
  type FinishItem,
} from "./builder-model";
import { LockLine, MoreButton, SectionCount } from "./builder-ui";
import { HelpButton } from "../help/HelpButton";
import { blockMetaLines, STATUS_LABEL } from "./library-model";
import { blockHref } from "./PlanLibraryScreen";
import { exerciseCountLabel, sessionHref } from "./plan-model";
import { useSessionActions } from "./session-actions";

function failureText(error: unknown, doing: string): string {
  return error instanceof ApiError && error.code !== "internal_error"
    ? error.message
    : changeFailureMessage(error, doing);
}

/**
 * L2/B1 Block (Pitch 27C design §3.8; Overload 2.0 A4b design B1): one
 * block's whole structure, any status, its lifecycle actions, and (draft or
 * active) the builder: Details, To finish, the week with each session's menu
 * and + Session on a rest day, planned cardio, and Not on the schedule.
 * Activation always names the block it replaces and changes nothing until
 * confirmed (RD-7). On the active block nothing offers moving a session off
 * its day, and nothing replaces a session (A4b RD-2, RD-23). An archived
 * block is read-only.
 */
export function BlockScreen({ mesocycleId }: { mesocycleId: string }) {
  const { colors, spacing } = useTheme();
  const query = useLibraryBlock(mesocycleId);
  useRefetchWhenFocused(LIBRARY_KEYS.block(mesocycleId));
  const d = query.data;
  const scroll = useRef<ScrollViewInstance>(null);

  return (
    <>
      <Stack.Screen options={{ title: d?.block.name ?? "Block" }} />
      <ScrollView
        ref={scroll}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}
      >
        {!d ? (
          query.isError ? (
            query.error.status === 404 ? (
              <StateView
                icon="list.bullet.rectangle"
                title={PLAN_LIBRARY_COPY.notFound}
                action={{
                  label: PLAN_LIBRARY_COPY.title,
                  onPress: () => router.replace("/plan/library"),
                }}
              />
            ) : (
              <LoadErrorState
                error={query.error}
                subject="This block"
                request="GET /mesocycles/{id}"
                onRetry={() => void query.refetch()}
                retrying={query.isFetching}
              />
            )
          ) : (
            <View style={{ gap: spacing.lg }}>
              <SkeletonCard rows={3} />
              <SkeletonCard rows={7} />
            </View>
          )
        ) : (
          <BlockBody
            block={d.block}
            today={d.today}
            scrollTo={(y) => scroll.current?.scrollTo({ y, animated: false })}
          />
        )}
      </ScrollView>
    </>
  );
}

function BlockBody({
  block,
  today,
  scrollTo,
}: {
  block: MesocycleWeekDto;
  today: string;
  scrollTo: (y: number) => void;
}) {
  const { spacing } = useTheme();
  const editable = isEditable(block.status);
  const finish = toFinish(block);
  const weekY = useRef(0);
  const menu = useSessionActions({
    mesocycleId: block.id,
    status: block.status,
    where: "row",
  });
  const open = (sessionId: string) =>
    router.push(sessionHref(block.id, sessionId));
  const sessionCount =
    block.week.filter(Boolean).length + block.unscheduled.length;

  function openFix(item: FinishItem) {
    const t = item.target;
    if (t.kind === "details") router.push(BUILDER_HREF.details(block.id));
    else if (t.kind === "week") scrollTo(weekY.current);
    else if (t.kind === "session") open(t.sessionId);
    else
      router.push(
        `${sessionHref(block.id, t.sessionId)}&slot=${encodeURIComponent(t.slotId)}`,
      );
  }

  return (
    <>
      <Surface
        style={{ gap: spacing.xs, paddingBottom: editable ? 0 : undefined }}
      >
        <View
          accessible
          accessibilityLabel={[
            block.name,
            STATUS_LABEL[block.status],
            ...blockMetaLines(block),
            PLAN_LIBRARY_COPY.stateNote[block.status],
          ].join(", ")}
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
              {block.name}
            </Text>
            <Chip
              label={STATUS_LABEL[block.status]}
              tone={block.status === "active" ? "primary" : "muted"}
            />
          </View>
          {blockMetaLines(block).map((line) => (
            <Text key={line} size="sm" tone="muted">
              {line}
            </Text>
          ))}
          <Text size="sm">{PLAN_LIBRARY_COPY.stateNote[block.status]}</Text>
        </View>
        {editable ? (
          <DetailsRow
            onPress={() => router.push(BUILDER_HREF.details(block.id))}
          />
        ) : null}
      </Surface>

      {block.status === "active" ? <LockLine /> : null}

      {menu.failure ? <Banner message={menu.failure} /> : null}

      {finish.length > 0 ? (
        <View style={{ gap: spacing.xs + 2 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <SectionCount title="To finish" count={finish.length} />
            </View>
            {/* Overload 2.0 A5 CX3: what each item to finish asks for. */}
            <View style={{ marginVertical: -spacing.sm }}>
              <HelpButton context="plan.toFinish" place="page" />
            </View>
          </View>
          <GroupedList>
            {finish.map((item) => (
              <ListRow
                key={item.key}
                title={item.message}
                tone="attention"
                accessory="chevron"
                accessibilityLabel={`${item.message} Opens the fix.`}
                onPress={() => openFix(item)}
              />
            ))}
          </GroupedList>
        </View>
      ) : null}

      <NamedWeekdays block={block} />

      <View
        onLayout={(e) => {
          weekY.current = e.nativeEvent.layout.y;
        }}
        style={{ gap: spacing.xs + 2 }}
      >
        <SectionCount title="Week" />
        {sessionCount === 0 && editable ? (
          <Text
            size="sm"
            tone="muted"
            style={{ paddingHorizontal: spacing.xs }}
          >
            {BUILDER_COPY.emptyWeek}
          </Text>
        ) : null}
        <GroupedList>
          {DAYS_OF_WEEK.map((d, i) => (
            <DayRow
              key={d.day}
              day={d.day}
              session={block.week[i] ?? null}
              cardio={block.cardio[i] ?? null}
              editable={editable}
              onOpen={open}
              onMenu={(s) => menu.open(s)}
              onAdd={() =>
                router.push(BUILDER_HREF.addSession(block.id, d.day))
              }
              onCardio={(c) =>
                router.push(BUILDER_HREF.cardio(block.id, { cardioId: c.id }))
              }
            />
          ))}
        </GroupedList>
        {editable ? (
          <View style={{ alignItems: "flex-start", paddingTop: spacing.xs }}>
            <Button
              label={BUILDER_COPY.addCardio}
              variant="secondary"
              accessibilityHint="Plans cardio on a day of the week"
              onPress={() =>
                router.push(BUILDER_HREF.cardio(block.id, { day: null }))
              }
            />
          </View>
        ) : null}
      </View>

      {block.unscheduled.length > 0 ? (
        <GroupedList header={BUILDER_COPY.notOnSchedule}>
          {block.unscheduled.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              label={null}
              editable={editable}
              onOpen={open}
              onMenu={(s) => menu.open(s)}
            />
          ))}
        </GroupedList>
      ) : null}

      <Actions block={block} today={today} blockers={finish.length} />
    </>
  );
}

function DetailsRow({ onPress }: { onPress: () => void }) {
  const { colors, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Details: name, start date, length and deload"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        minHeight: 48,
        marginTop: spacing.sm,
        marginHorizontal: -spacing.lg,
        paddingHorizontal: spacing.lg,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        backgroundColor: pressed ? colors.secondaryPressed : "transparent",
      })}
    >
      <Text style={{ flex: 1 }}>Details</Text>
      <Symbol name="chevron.right" size={14} color={colors.mutedForeground} />
    </Pressable>
  );
}

/** One weekday (design B1): a session with its menu, or Rest and + Session. */
function DayRow({
  day,
  session,
  cardio,
  editable,
  onOpen,
  onMenu,
  onAdd,
  onCardio,
}: {
  day: number;
  session: SessionSummaryDto | null;
  cardio: PlannedCardioDto | null;
  editable: boolean;
  onOpen: (id: string) => void;
  onMenu: (s: SessionSummaryDto) => void;
  onAdd: () => void;
  onCardio: (c: PlannedCardioDto) => void;
}) {
  const { colors, spacing } = useTheme();
  const d = DAYS_OF_WEEK[day - 1];
  return (
    <View>
      {session ? (
        <SessionRow
          session={session}
          label={d.short.toUpperCase()}
          spokenDay={d.long}
          editable={editable}
          onOpen={onOpen}
          onMenu={onMenu}
        />
      ) : (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            minHeight: 60,
            paddingLeft: spacing.lg,
            paddingRight: spacing.sm,
            gap: spacing.sm,
          }}
        >
          <View
            accessible
            accessibilityLabel={`${d.long}, rest day`}
            style={{ flex: 1, flexDirection: "row", gap: spacing.sm }}
          >
            <DayLabel text={d.short.toUpperCase()} />
            <Text tone="muted">Rest</Text>
          </View>
          {editable ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Add a session on ${d.long}`}
              onPress={onAdd}
              hitSlop={4}
              style={{
                minHeight: 44,
                paddingHorizontal: spacing.md,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.xxs,
              }}
            >
              <Symbol
                name={icons.add.sf as never}
                size={14}
                color={colors.primaryText}
              />
              <Text weight="medium" style={{ color: colors.primaryText }}>
                Session
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
      {cardio ? (
        <Pressable
          accessibilityRole={editable ? "button" : undefined}
          accessibilityLabel={`${d.long} planned cardio, ${cardioText(cardio)}`}
          disabled={!editable}
          onPress={() => onCardio(cardio)}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            minHeight: 44,
            paddingLeft: spacing.lg + 36 + spacing.sm,
            paddingRight: spacing.md,
            paddingBottom: spacing.xs,
            backgroundColor:
              pressed && editable ? colors.secondaryPressed : "transparent",
          })}
        >
          <Text size="sm" tone="muted" style={{ flex: 1 }}>
            {`Cardio · ${cardioText(cardio)}`}
          </Text>
          {editable ? (
            <Symbol
              name="chevron.right"
              size={12}
              color={colors.mutedForeground}
            />
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}

function DayLabel({ text }: { text: string }) {
  return (
    <Text variant="label" tone="muted" style={{ width: 36 }}>
      {text}
    </Text>
  );
}

/** A session row: name, count, the attention "N archived" tag, ⋯ and ›. */
function SessionRow({
  session,
  label,
  spokenDay,
  editable,
  onOpen,
  onMenu,
}: {
  session: SessionSummaryDto;
  label: string | null;
  spokenDay?: string;
  editable: boolean;
  onOpen: (id: string) => void;
  onMenu: (s: SessionSummaryDto) => void;
}) {
  const { colors, spacing } = useTheme();
  const count = exerciseCountLabel(session.exerciseCount);
  const archived =
    session.archivedCount > 0 ? `${session.archivedCount} archived` : null;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        minHeight: 60,
        paddingRight: spacing.xs,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[spokenDay, session.name, count, archived]
          .filter(Boolean)
          .join(", ")}
        accessibilityHint="Opens its exercises, sets, and rep ranges"
        onPress={() => onOpen(session.id)}
        style={({ pressed }) => ({
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          minHeight: 60,
          paddingVertical: spacing.sm,
          paddingLeft: spacing.lg,
          backgroundColor: pressed ? colors.secondaryPressed : "transparent",
        })}
      >
        {label ? <DayLabel text={label} /> : null}
        <View style={{ flex: 1, gap: 2 }}>
          <Text weight="medium">{session.name}</Text>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: spacing.sm,
            }}
          >
            <Text size="sm" tone="muted">
              {count}
            </Text>
            {archived ? <Chip label={archived} tone="attention" /> : null}
          </View>
        </View>
      </Pressable>
      {editable ? (
        <MoreButton
          label={`More actions for ${session.name}`}
          onPress={() => onMenu(session)}
        />
      ) : null}
      <Pressable
        accessible={false}
        importantForAccessibility="no"
        onPress={() => onOpen(session.id)}
        style={{
          paddingHorizontal: spacing.xs,
          minHeight: 44,
          justifyContent: "center",
        }}
      >
        <Symbol name="chevron.right" size={14} color={colors.mutedForeground} />
      </Pressable>
    </View>
  );
}

/**
 * Drafts only, from imported plans (design B1): sessions named for weekdays
 * are offered those days. Each day is set in turn (never replacing), and the
 * first refusal stops it and shows.
 */
function NamedWeekdays({ block }: { block: MesocycleWeekDto }) {
  const { spacing } = useTheme();
  const setDay = useSetSessionDay();
  const [failure, setFailure] = useState<string | null>(null);
  const offer = namedWeekdayOffer(block);
  if (!offer) return null;

  async function apply() {
    if (!offer) return;
    setFailure(null);
    for (const move of offer.moves) {
      try {
        await setDay.mutateAsync({
          mesocycleId: block.id,
          sessionId: move.sessionId,
          body: { dayOfWeek: move.dayOfWeek, replace: false },
        });
      } catch (error) {
        void haptic.warning();
        setFailure(saveFailure(error));
        return;
      }
    }
    void haptic.success();
    AccessibilityInfo.announceForAccessibility("Days set");
  }

  return (
    <Surface style={{ gap: spacing.sm }}>
      <Text size="sm">{offer.text}</Text>
      {failure ? <Banner message={failure} /> : null}
      <View style={{ alignItems: "flex-start" }}>
        <Button
          label="Use those days"
          variant="secondary"
          loading={setDay.isPending}
          disabled={setDay.isPending}
          onPress={() => void apply()}
        />
      </View>
    </Surface>
  );
}

function Actions({
  block,
  today,
  blockers,
}: {
  block: MesocycleWeekDto;
  today: string;
  blockers: number;
}) {
  const { spacing } = useTheme();
  const activate = useActivateBlock();
  const duplicate = useDuplicateBlock();
  const archive = useArchiveBlock();
  const [chosen, setChosen] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // Review NB1: one key per copy intent; a finished copy starts a new one,
  // so Duplicate again (after coming back) makes a second draft.
  const [copies, setCopies] = useState(0);
  const start = chosen ?? defaultStartDate(today, block.startDate);
  const expectedActiveId = block.activeOther?.id ?? null;
  const activateKey = useIntentKey({ a: block.id, expectedActiveId, start });
  const duplicateKey = useIntentKey({ d: block.id, copies });
  const archiveKey = useIntentKey({ x: block.id });
  const blocked = finishLine(blockers);
  const busy = activate.isPending || duplicate.isPending || archive.isPending;

  async function runActivate() {
    setFailure(null);
    try {
      await activate.mutateAsync({
        id: block.id,
        key: activateKey,
        expectedActiveId,
        startDate: start,
      });
      void haptic.success();
      AccessibilityInfo.announceForAccessibility(
        activatedMessage(block.name, block.activeOther?.name ?? null),
      );
      router.replace("/plan/library");
    } catch (error) {
      void haptic.warning();
      setFailure(failureText(error, "activate the block"));
    }
  }

  function onActivate() {
    if (!block.activeOther) {
      // RD-7: nothing is replaced, so the explicit button is the confirmation.
      void runActivate();
      return;
    }
    Alert.alert(
      PLAN_LIBRARY_COPY.confirmTitle,
      activationBody({
        next: block.name,
        current: block.activeOther.name,
        startDate: start,
      }).join("\n\n"),
      [
        { text: PLAN_LIBRARY_COPY.keep, style: "cancel" },
        {
          text: PLAN_LIBRARY_COPY.activateNew,
          onPress: () => void runActivate(),
        },
      ],
    );
  }

  async function runDuplicate() {
    setFailure(null);
    try {
      const r = await duplicate.mutateAsync({
        id: block.id,
        key: duplicateKey,
      });
      setCopies((n) => n + 1);
      void haptic.success();
      AccessibilityInfo.announceForAccessibility(
        block.status === "archived"
          ? usedAgainMessage(block.name)
          : PLAN_LIBRARY_COPY.duplicated,
      );
      router.push(blockHref(r.id));
    } catch (error) {
      void haptic.warning();
      setFailure(failureText(error, "make the copy"));
    }
  }

  function onArchive() {
    Alert.alert(
      PLAN_LIBRARY_COPY.archiveDraftTitle,
      PLAN_LIBRARY_COPY.archiveDraftBody,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: PLAN_LIBRARY_COPY.archiveDraft,
          style: "destructive",
          onPress: () => {
            setFailure(null);
            archive
              .mutateAsync({ id: block.id, key: archiveKey })
              .then(() => {
                void haptic.light();
                AccessibilityInfo.announceForAccessibility(
                  PLAN_LIBRARY_COPY.archivedDraft,
                );
                router.replace("/plan/library");
              })
              .catch((error: unknown) => {
                void haptic.warning();
                setFailure(failureText(error, "archive the draft"));
              });
          },
        },
      ],
    );
  }

  const share = (
    <Button
      label={SHARE_COPY.shareBlock}
      variant="secondary"
      accessibilityHint="Send this block to someone, or share a link"
      onPress={() => router.push(shareWorkoutHref("block", block.id))}
      style={{ flex: 1 }}
    />
  );
  const duplicateButton = (
    <Button
      label={PLAN_LIBRARY_COPY.duplicate}
      variant="secondary"
      disabled={busy}
      loading={duplicate.isPending}
      onPress={() => void runDuplicate()}
      style={{ flex: 1 }}
    />
  );
  // Duplicate and Share block side by side (design B1).
  const pair = (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      {duplicateButton}
      {share}
    </View>
  );

  return (
    <View style={{ gap: spacing.md }}>
      {failure ? <Banner message={failure} /> : null}
      {block.status === "draft" ? (
        <>
          {blocked ? null : (
            <View style={{ gap: spacing.xs }}>
              <Text size="sm" weight="medium">
                {PLAN_LIBRARY_COPY.starts}
              </Text>
              <ChipGroup
                label={PLAN_LIBRARY_COPY.starts}
                layout="row"
                options={startDateOptions(today, block.startDate).map((o) => ({
                  value: o.iso,
                  label: o.label,
                }))}
                selected={[start]}
                onToggle={(iso) => setChosen(iso)}
                disabled={busy}
              />
            </View>
          )}
          <Button
            label={PLAN_LIBRARY_COPY.activate}
            size="lg"
            accessibilityLabel={`${PLAN_LIBRARY_COPY.activate} ${block.name}`}
            accessibilityHint={blocked ?? undefined}
            disabled={blocked !== null || busy}
            loading={activate.isPending}
            onPress={onActivate}
          />
          {blocked ? (
            <Text size="sm" tone="muted" style={{ textAlign: "center" }}>
              {blocked}
            </Text>
          ) : null}
          {pair}
          <View style={{ alignItems: "flex-start" }}>
            <Button
              label={PLAN_LIBRARY_COPY.archiveDraft}
              variant="destructive-text"
              disabled={busy}
              onPress={onArchive}
            />
          </View>
        </>
      ) : block.status === "archived" ? (
        <>
          <Button
            label={PLAN_LIBRARY_COPY.useAgain}
            size="lg"
            disabled={busy}
            loading={duplicate.isPending}
            onPress={() => void runDuplicate()}
          />
          {share}
        </>
      ) : (
        pair
      )}
    </View>
  );
}
