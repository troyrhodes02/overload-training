import { Stack } from "expo-router";
import type { stackScreenOptions } from "../ui/stackOptions";
import { usePendingShare } from "../sharing/use-pending-share";

/** Where a signed-in lifter lands: the Today tab. */
export const SIGNED_IN_HOME = "/today";
/** Where a signed-out lifter lands: Welcome, `(auth)/index`. */
export const SIGNED_OUT_HOME = "/";

/**
 * The root navigator once the gate machine has decided "signed in" or
 * "signed out" (spec §5). Stack.Protected keeps the two groups apart, and each
 * group names where a guarded-out URL goes.
 *
 * The redirect targets are explicit because Expo Router's default is the
 * first unguarded group's own path. For `(tabs)` that is `/(tabs)`, which has
 * no index route, so after sign-in (or a cold launch at `/` with a saved
 * session) the app showed "Unmatched Route" at `/`.
 */
/**
 * The workout screen's back gestures (OVE-339): off. On iOS 26 the system's
 * swipe-back works from anywhere on the screen and took every rightward
 * swipe, so swiping to the previous exercise left the workout. The card
 * swipe owns horizontal gestures; Back is the header's back button.
 */
export const WORKOUT_GESTURES = {
  gestureEnabled: false,
  fullScreenGestureEnabled: false,
} as const;

export function RootNavigator({
  signedIn,
  background,
  headerOptions = {},
}: {
  signedIn: boolean;
  background: string;
  /** The themed native header (the root layout passes stackScreenOptions). */
  headerOptions?: ReturnType<typeof stackScreenOptions>;
}) {
  // Pitch 27: a share link opened signed out opens after sign-in.
  usePendingShare(signedIn);
  // The workout and its summary sit on this stack, over the tabs (Pitch 21e
  // RD-6), with the standard native header and back to the opening tab.
  const workoutHeader = { ...headerOptions, headerShown: true };
  // A modal slides up over the screen that opened it, which stays mounted
  // underneath, and carries its own Cancel and confirming action in its
  // header, where the keyboard can never cover them (Pitch 21f RD-13).
  const modalHeader = {
    ...workoutHeader,
    presentation: "modal" as const,
    headerBackVisible: false,
  };
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: background },
      }}
    >
      <Stack.Protected guard={signedIn} redirectTo={SIGNED_OUT_HOME}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="workout/[loggedSessionId]/index"
          // No swipe-back over the card swipe (OVE-339).
          options={{ ...workoutHeader, ...WORKOUT_GESTURES }}
        />
        <Stack.Screen
          name="workout/[loggedSessionId]/summary"
          // Done returns; there is no going back into a finished workout.
          options={{
            ...workoutHeader,
            headerBackVisible: false,
            gestureEnabled: false,
          }}
        />
        {/* Pitch 21f (RD-13): a modal over the workout, with header actions. */}
        <Stack.Screen
          name="workout/[loggedSessionId]/swap"
          options={modalHeader}
        />
        {/* OVE-320: Edit workout. Full screen, and no swipe to dismiss, so a
            gesture can never discard the draft (RD-24). */}
        <Stack.Screen
          name="workout/[loggedSessionId]/edit"
          options={{
            ...modalHeader,
            presentation: "fullScreenModal",
            gestureEnabled: false,
          }}
        />
        {/* OVE-319: change the exercise of a card with logged sets. */}
        <Stack.Screen
          name="workout/[loggedSessionId]/change"
          options={modalHeader}
        />
        {/* Pitch 25: add an exercise to a Wing-It workout, a modal. */}
        <Stack.Screen
          name="workout/[loggedSessionId]/add"
          options={modalHeader}
        />
        <Stack.Screen
          name="workout/[loggedSessionId]/edit-set"
          options={modalHeader}
        />
        <Stack.Screen name="cardio" options={modalHeader} />
        {/* Pitch 21h: a new exercise, a modal with header actions. */}
        <Stack.Screen name="exercise-new" options={modalHeader} />
        <Stack.Screen name="gym-new" options={modalHeader} />
        {/* Overload 2.0 A4b: the plan builder's forms, root modals (RD-11). */}
        <Stack.Screen name="plan-new" options={modalHeader} />
        <Stack.Screen name="plan-details" options={modalHeader} />
        <Stack.Screen name="plan-session-new" options={modalHeader} />
        <Stack.Screen name="plan-day" options={modalHeader} />
        <Stack.Screen name="plan-rename" options={modalHeader} />
        <Stack.Screen name="plan-exercise-pick" options={modalHeader} />
        <Stack.Screen name="plan-exercise" options={modalHeader} />
        <Stack.Screen name="plan-cardio" options={modalHeader} />
        {/* Overload 2.0 A4: Plan → Change this week, the shipped week
            controls in a sheet (RD-A4-12). */}
        <Stack.Screen name="plan-this-week" options={modalHeader} />
        {/* Pitch 21i: G5 Set goal, one form for every entry point. */}
        <Stack.Screen name="goal-new" options={modalHeader} />
        {/* Pitch 21j: A6 Send feedback, from More and Get help. */}
        <Stack.Screen name="feedback" options={modalHeader} />
        {/* Pitch 27: share a workout (a modal), and a shared workout with its
            two imports, pushed over the tabs (the deep link lands here). */}
        <Stack.Screen name="share-workout" options={modalHeader} />
        <Stack.Screen name="share/[code]/index" options={workoutHeader} />
        <Stack.Screen name="share/[code]/plan" options={workoutHeader} />
        <Stack.Screen name="share/[code]/workout" options={workoutHeader} />
        {/* Pitch 27B: Send in Overload (a modal over the share modal), and
            one invitation with its imports, pushed over the tabs. */}
        <Stack.Screen name="share-send" options={modalHeader} />
        {/* Pitch 28: a progress card (a modal; the set flow picks a set first). */}
        {/* Pitch 28 R4 (RD-66): the card composer covers the screen, so no
            sheet can be dragged, bounced, or swiped away while a photo is
            pinched and moved. Cancel in its header closes it. */}
        <Stack.Screen
          name="progress-card"
          options={{ ...modalHeader, presentation: "fullScreenModal" }}
        />
        <Stack.Screen name="invitation/[id]/index" options={workoutHeader} />
        <Stack.Screen name="invitation/[id]/plan" options={workoutHeader} />
        <Stack.Screen name="invitation/[id]/workout" options={workoutHeader} />
        {/* Pitch 21h (RD-13): an exercise's detail over the workout. */}
        <Stack.Screen name="exercise/[exerciseId]" options={workoutHeader} />
        {/* Pitch 21i: an exercise's history over the workout (RD-12). */}
        <Stack.Screen
          name="exercise-history/[exerciseId]"
          options={workoutHeader}
        />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn} redirectTo={SIGNED_IN_HOME}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
