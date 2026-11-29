import { ScrollView, View } from "react-native";
import { Stack, router } from "expo-router";
import { muscleGroupLabel } from "@overload/shared/exercises/taxonomy";
import {
  SHARE_COPY,
  SHARE_KIND_LABEL,
  sharedRowLabel,
  sharedSchemeLine,
} from "@overload/shared/sharing/copy";
import { useSharePreview } from "../api/sharing";
import { ApiError } from "../api/errors";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Chip } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { sharedPlanHref, sharedRecordHref } from "./share-model";

/**
 * M3 Shared workout (Pitch 27 design §15): what someone sent — the kind in
 * words, the exercises in order with their sets (and rep ranges for a
 * template) — and ONE explicit next step for its kind. Opening it writes
 * nothing. An unknown code and an unavailable share say so plainly.
 */
export function SharedWorkoutScreen({ code }: { code: string }) {
  const { colors, spacing } = useTheme();
  const query = useSharePreview(code);
  const p = query.data;
  const invalid =
    code === "" ||
    (query.error instanceof ApiError && query.error.code === "not_found");

  const body = (() => {
    if (invalid || p?.status === "unavailable") {
      return (
        <StateView
          icon="link"
          title={invalid ? SHARE_COPY.invalid : SHARE_COPY.unavailable}
          action={{
            label: SHARE_COPY.openTitle,
            onPress: () => router.replace("/more/open-share"),
          }}
        />
      );
    }
    if (!p) {
      return query.isError ? (
        <LoadErrorState
          error={query.error}
          subject="This shared workout"
          request={`GET /shared/${code}`}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <SkeletonCard rows={5} />
      );
    }
    const blocked = p.exercises.some((e) => !e.available);
    return (
      <>
        <View style={{ gap: spacing.xs, alignItems: "flex-start" }}>
          <Text size="xs" tone="muted" weight="medium">
            {SHARE_COPY.previewEyebrow.toUpperCase()}
          </Text>
          <Text size="xl" weight="semibold" accessibilityRole="header">
            {p.title}
          </Text>
          <Chip label={SHARE_KIND_LABEL[p.kind]} />
          <Text size="sm" tone="muted">
            {p.kind === "template"
              ? SHARE_COPY.previewTemplate
              : SHARE_COPY.previewStructure}
          </Text>
          {p.isOwn ? (
            <Text size="sm" tone="muted">
              {SHARE_COPY.own}
            </Text>
          ) : null}
        </View>
        <GroupedList header="Exercises">
          {p.exercises.map((e) => (
            <ListRow
              key={e.position}
              title={e.name}
              subtitle={[
                muscleGroupLabel(e.primaryMuscle),
                e.custom ? "Custom" : null,
                e.available ? null : "Not available",
              ]
                .filter(Boolean)
                .join(" · ")}
              value={sharedSchemeLine(e)}
              accessibilityHint={sharedRowLabel(e)}
            />
          ))}
        </GroupedList>
        <View style={{ gap: spacing.sm }}>
          <Text size="sm" tone="muted">
            {blocked
              ? SHARE_COPY.exerciseUnavailable
              : p.kind === "template"
                ? SHARE_COPY.addToPlanHelp
                : SHARE_COPY.recordHelp}
          </Text>
          <Button
            label={
              p.kind === "template" ? SHARE_COPY.addToPlan : SHARE_COPY.record
            }
            size="lg"
            disabled={blocked}
            onPress={() =>
              router.push(
                p.kind === "template"
                  ? sharedPlanHref(code)
                  : sharedRecordHref(code),
              )
            }
          />
        </View>
      </>
    );
  })();

  return (
    <>
      <Stack.Screen options={{ title: "Shared workout" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        {body}
      </ScrollView>
    </>
  );
}
