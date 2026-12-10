import { useState } from "react";
import { Animated, LayoutAnimation, Pressable, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { icons } from "@overload/shared/design/icons";
import { motion, reducedMotion } from "@overload/shared/design/motion";
import {
  INVITATION_COPY,
  invitationVisible,
  nativeTourDueOrActive,
} from "@overload/shared/help/invitation";
import { INVITATION_TOUR } from "@overload/shared/tour/tours";
import { useApi } from "../api/ApiProvider";
import { recordTourOutcome } from "../api/account";
import { QUERY_KEYS, useAppConfig, useMe } from "../api/queries";
import { HelpActionButton } from "../help/HelpActionButton";
import { useTour } from "../tour/TourProvider";
import { useReduceMotion } from "../tour/TourOverlay";
import { Surface } from "../ui/Surface";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";

/**
 * INV1 "Overload 2.0 is here" on iPhone (Overload 2.0 A5, spec §5.3, §6.2,
 * §7.6; design §14, §25; `p3h-invite-*`): on Today, above the block card,
 * when `GET /me` says the account is eligible (`tour.overload2Invitation`;
 * a missing field, from an older server, means no). Drawn only while
 * `invitationVisible` holds: never over a workout in progress, a pending
 * What's New (`me.whatsNew`), or a running tour, nor while the first-run
 * tour is due AND the server has the automatic tour on (RD-A5-42). Showing
 * it writes nothing.
 *
 * Take the tour starts "What moved in Overload 2.0" from Today; that run's
 * own outcome spends the invitation. Not now and ✕ send the shipped
 * `PUT /me/tour/outcome` with `skipped` (no new endpoint, RD-A5-12), close
 * the card (a height collapse, a fade with Reduce Motion) and refetch `me`.
 * A failed write is silent: the card is gone for this visit and returns
 * next time. No price or purchase words (no purchase flow in the app).
 */
export function InvitationCard({
  workoutInProgress,
}: {
  workoutInProgress: boolean;
}) {
  const { colors, controlHeight, radius, spacing } = useTheme();
  const api = useApi();
  const queryClient = useQueryClient();
  const me = useMe(true);
  const config = useAppConfig();
  const tour = useTour();
  const reduceMotion = useReduceMotion();
  const [answer, setAnswer] = useState<"none" | "closing" | "gone">("none");
  // One animated value per card (Reduce Motion's fade).
  const [opacity] = useState(() => new Animated.Value(1));

  const visible = invitationVisible({
    eligible: me.data?.tour.overload2Invitation === true,
    workoutInProgress,
    tourDueOrActive: nativeTourDueOrActive({
      tourActive: tour.active,
      meAutoStart: me.data?.tour.autoStart === true,
      configAutoStart: config.data?.tourAutoStart === true,
    }),
    whatsNewPending: (me.data?.whatsNew ?? null) !== null,
  });
  if (!visible || answer === "gone") return null;

  const decline = () => {
    if (answer !== "none") return;
    if (reduceMotion) {
      setAnswer("closing");
      Animated.timing(opacity, {
        toValue: 0,
        duration: reducedMotion.crossfadeMs,
        useNativeDriver: true,
      }).start(() => setAnswer("gone"));
    } else {
      LayoutAnimation.configureNext({
        duration: motion.exit.durationMs,
        update: { type: "easeIn" },
        delete: { type: "easeIn", property: "opacity" },
      });
      setAnswer("gone");
    }
    recordTourOutcome(api, "skipped").then(
      () => void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.me }),
      () => undefined, // silent: it returns next time (design §14)
    );
  };
  const takeTour = () => {
    if (answer !== "none") return;
    // From Today's root; refused (with the tour's own words) over a screen.
    if (tour.start("manual", INVITATION_TOUR, { from: "today" })) {
      setAnswer("gone");
    }
  };

  return (
    <Animated.View
      testID="overload2-invitation"
      style={{ opacity }}
      pointerEvents={answer === "none" ? "auto" : "none"}
    >
      <Surface style={{ flexDirection: "row", gap: spacing.md }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: colors.surfaceRaised,
            borderWidth: 1,
            borderColor: colors.edge,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Symbol
            name={icons.whatsNew.sf as never}
            size={18}
            color={colors.textSecondary}
          />
        </View>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text variant="headline" accessibilityRole="header">
            {INVITATION_COPY.title}
          </Text>
          <Text variant="callout" style={{ color: colors.textSecondary }}>
            {INVITATION_COPY.caption}
          </Text>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: spacing.xs,
              marginTop: spacing.sm,
            }}
          >
            <HelpActionButton
              kind="tinted"
              symbol={icons.start.sf}
              label={INVITATION_COPY.takeTour}
              onPress={takeTour}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={INVITATION_COPY.notNow}
              onPress={decline}
              hitSlop={4}
              style={({ pressed }) => ({
                minHeight: controlHeight.touchMin,
                paddingHorizontal: spacing.sm,
                borderRadius: radius.full,
                justifyContent: "center",
                backgroundColor: pressed ? colors.surfaceRaised : "transparent",
              })}
            >
              <Text
                variant="bodyStrong"
                style={{ color: colors.textSecondary }}
              >
                {INVITATION_COPY.notNow}
              </Text>
            </Pressable>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={INVITATION_COPY.dismiss}
          onPress={decline}
          style={({ pressed }) => ({
            width: controlHeight.touchMin,
            height: controlHeight.touchMin,
            marginTop: -spacing.sm,
            marginRight: -spacing.sm,
            borderRadius: radius.full,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: pressed ? colors.surfaceRaised : "transparent",
          })}
        >
          <Symbol
            name={icons.close.sf as never}
            size={18}
            color={colors.textSecondary}
          />
        </Pressable>
      </Surface>
    </Animated.View>
  );
}
