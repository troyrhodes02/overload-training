import { useCallback } from "react";
import { ScrollView, View } from "react-native";
import { PullRefresh } from "../ui/PullRefresh";
import { Stack, router, useFocusEffect } from "expo-router";
import { useGyms } from "../api/resources";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { LoadErrorState } from "../ui/LoadErrorState";
import { clearNotice, useNotice } from "../ui/notice-store";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { useTheme } from "../ui/ThemeProvider";
import { GYMS_FOOTNOTE, gymHref } from "./gym-model";
import { icons } from "@overload/shared/design/icons";
import { headerActions } from "../ui/stackOptions";

/**
 * G1 Gyms (Pitch 21h design §6, §15): the account's active gyms — the same
 * records the start sheet offers — with the free-text location under each
 * name (shown only here and on G2), and + to add one. Overload 2.0 A4
 * (design.md P4): Layered rows with the gyms icon tile.
 */
export function GymsScreen({ stack = "more" }: { stack?: "more" | "plan" }) {
  const { colors, spacing } = useTheme();
  const query = useGyms();
  const notice = useNotice("gyms");
  useFocusEffect(useCallback(() => () => clearNotice("gyms"), []));
  const gyms = query.data?.gyms;
  const add = () => router.push("/gym-new");

  const body = (() => {
    if (!gyms) {
      return query.isError ? (
        <LoadErrorState
          error={query.error}
          subject="Your gyms"
          request="GET /gyms"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <SkeletonCard rows={3} />
      );
    }
    if (gyms.length === 0) {
      return (
        <StateView
          icon="building.2"
          title="No gyms yet. Add the gym you train at."
          action={{ label: "Add a gym", onPress: add }}
        />
      );
    }
    return (
      <GroupedList footer={GYMS_FOOTNOTE}>
        {gyms.map((g) => (
          <ListRow
            key={g.id}
            iconTile={icons.gyms.sf}
            title={g.name}
            subtitle={g.address ?? undefined}
            accessory="chevron"
            onPress={() => router.push(gymHref(g.id, stack))}
          />
        ))}
      </GroupedList>
    );
  })();

  return (
    <>
      <Stack.Screen
        options={{
          title: "Gyms",
          ...headerActions({
            right: (
              <Button
                label="+"
                variant="text"
                accessibilityLabel="Add a gym"
                onPress={add}
              />
            ),
          }),
        }}
      />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}
      >
        {notice ? (
          <View>
            <Banner tone="info" announce message={notice.message} />
          </View>
        ) : null}
        {body}
      </ScrollView>
    </>
  );
}
