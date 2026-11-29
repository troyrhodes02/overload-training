import { RefreshControl, ScrollView, View } from "react-native";
import { router, Stack } from "expo-router";
import type { MesocycleSummaryDto } from "@overload/shared/contracts/plan";
import { PLAN_LIBRARY_COPY } from "@overload/shared/plan/library";
import { LIBRARY_KEYS, usePlanLibrary } from "../api/library";
import { useRefetchWhenFocused } from "../api/training";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { libraryRowLabel, libraryRowMeta } from "./library-model";

export function blockHref(id: string): string {
  return `/plan/block/${encodeURIComponent(id)}`;
}

function Row({ m }: { m: MesocycleSummaryDto }) {
  return (
    <ListRow
      title={m.name}
      subtitle={libraryRowMeta(m) || undefined}
      accessory="chevron"
      accessibilityLabel={libraryRowLabel(m)}
      accessibilityHint="Opens this block"
      onPress={() => router.push(blockHref(m.id))}
    />
  );
}

/**
 * L1 Plan Library (Pitch 27C design §3.7): every block the lifter keeps,
 * grouped Active, Drafts, Archived. Reading it changes nothing; each row
 * opens the block, where its actions live.
 */
export function PlanLibraryScreen() {
  const { colors, spacing } = useTheme();
  const query = usePlanLibrary();
  useRefetchWhenFocused(LIBRARY_KEYS.list);
  const d = query.data;
  const empty =
    d && !d.active && d.drafts.length === 0 && d.archived.length === 0;

  return (
    <>
      <Stack.Screen options={{ title: PLAN_LIBRARY_COPY.title }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.mutedForeground}
          />
        }
      >
        <Text size="sm" tone="muted">
          {PLAN_LIBRARY_COPY.intro}
        </Text>
        {!d ? (
          query.isError ? (
            <LoadErrorState
              error={query.error}
              subject="Your Plan Library"
              request="GET /mesocycles"
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ) : (
            <View style={{ gap: spacing.lg }}>
              <SkeletonCard rows={1} />
              <SkeletonCard rows={3} />
            </View>
          )
        ) : empty ? (
          <StateView
            icon="list.bullet.rectangle"
            title="No blocks yet"
            message={PLAN_LIBRARY_COPY.empty}
          />
        ) : (
          <>
            <GroupedList header={PLAN_LIBRARY_COPY.active}>
              {d.active ? (
                <Row m={d.active} />
              ) : (
                <ListRow title={PLAN_LIBRARY_COPY.nothingActive} />
              )}
            </GroupedList>
            {d.drafts.length > 0 ? (
              <View style={{ gap: spacing.xs }}>
                <GroupedList header={PLAN_LIBRARY_COPY.drafts}>
                  {d.drafts.map((m) => (
                    <Row key={m.id} m={m} />
                  ))}
                </GroupedList>
                <Text
                  size="xs"
                  tone="muted"
                  style={{ paddingHorizontal: spacing.xs }}
                >
                  {PLAN_LIBRARY_COPY.draftsHelp}
                </Text>
              </View>
            ) : null}
            {d.archived.length > 0 ? (
              <View style={{ gap: spacing.xs }}>
                <GroupedList header={PLAN_LIBRARY_COPY.archived}>
                  {d.archived.map((m) => (
                    <Row key={m.id} m={m} />
                  ))}
                </GroupedList>
                <Text
                  size="xs"
                  tone="muted"
                  style={{ paddingHorizontal: spacing.xs }}
                >
                  {PLAN_LIBRARY_COPY.archivedHelp}
                </Text>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </>
  );
}
