import { ScrollView } from "react-native";
import { PullRefresh } from "../ui/PullRefresh";
import { Stack } from "expo-router";
import {
  FREE_ALWAYS,
  PLAN_LIST_HEADINGS,
} from "@overload/shared/billing/features";
import { icons } from "@overload/shared/design/icons";
import { usePlanAccess } from "../api/account";
import { Banner } from "../ui/Banner";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { LoadErrorState } from "../ui/LoadErrorState";
import { PlanCheckFailed } from "../ui/PlanCheckFailed";
import { SkeletonCard } from "../ui/Skeleton";
import { Surface } from "../ui/Surface";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { BILLING_FOOTNOTE, planSections, readUnconfirmed } from "./plan-model";

/**
 * A3 Plan & access (Pitch 21j design §6 A3, §15; RD-15), in Layered
 * (Overload 2.0 A4 design.md §9 S2, `p3e-access-*`; RD-A4-21: restyle only).
 * The YOUR PLAN card holds the plan in the web's own words from the Stripe
 * mirror, then what it includes (accent checks) and what Free always
 * includes (quiet checks), and one plain sentence about where billing lives.
 * Read-only: no price, no purchase, no link (no purchase flow in the app).
 */
export function PlanAccessScreen() {
  const { colors, spacing } = useTheme();
  const query = usePlanAccess();
  const plan = query.data;

  const body = (() => {
    if (!plan) {
      return query.isError ? (
        <LoadErrorState
          error={query.error}
          subject="Your plan"
          request="GET /me/plan"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <SkeletonCard rows={3} />
      );
    }
    // Overload 2.0 A6 (RD-A6-12): a cached plan whose latest refresh failed
    // or is paused is unknown. The plan-check line takes the place of the
    // label, the explanation and any payment-problem banner.
    const unknown = readUnconfirmed(query);
    const s = planSections(plan, { unknown });
    return (
      <>
        {/* The label sits inside the card, as on `p3e-access-*`. */}
        <Surface style={{ gap: spacing.sm }}>
          <Text
            variant="label"
            tone="muted"
            style={{ textTransform: "uppercase" }}
            accessibilityRole="header"
          >
            Your plan
          </Text>
          {unknown ? (
            <PlanCheckFailed
              retrying={query.isFetching}
              onRetry={() => void query.refetch()}
            />
          ) : (
            <>
              <Text variant="title2" accessibilityRole="header">
                {plan.label}
              </Text>
              {s.problemBanner ? <Banner message={s.problemBanner} /> : null}
              <Text variant="callout" tone="muted">
                {plan.explanation}
              </Text>
            </>
          )}
        </Surface>
        {s.proLines.length > 0 ? (
          <GroupedList header={s.proHeading}>
            {s.proLines.map((line) => (
              <ListRow
                key={line}
                title={line}
                icon={icons.included.sf as never}
              />
            ))}
          </GroupedList>
        ) : null}
        <GroupedList header={PLAN_LIST_HEADINGS.freeAlways}>
          {FREE_ALWAYS.map((line) => (
            <ListRow
              key={line}
              title={line}
              icon={icons.included.sf as never}
              iconTone="muted"
            />
          ))}
        </GroupedList>
        <Text
          variant="caption"
          tone="muted"
          style={{ paddingHorizontal: spacing.xs }}
        >
          {BILLING_FOOTNOTE}
        </Text>
      </>
    );
  })();

  return (
    <>
      <Stack.Screen options={{ title: "Plan & access" }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{
          padding: spacing.lg,
          gap: spacing.xl,
          paddingBottom: spacing.xxl,
        }}
        refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}
      >
        {body}
      </ScrollView>
    </>
  );
}
