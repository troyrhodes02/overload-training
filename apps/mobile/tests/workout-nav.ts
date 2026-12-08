/**
 * Moving around the Overload 2.0 workout screen in tests (A3 workout design
 * §9.2, §9.6): Previous and Next are VoiceOver actions on the card's title,
 * and Finish workout lives in All exercises (and on the pinned bar once
 * nothing is left to log).
 */
import { act, fireEvent, screen } from "@testing-library/react-native";

/** The current card's title, which carries the Previous/Next actions. */
export function cardTitle() {
  const title = screen
    .getAllByRole("header")
    .find((h) => Array.isArray(h.props.accessibilityActions));
  if (!title) throw new Error("No exercise card title with actions");
  return title;
}

async function cardAction(actionName: "previous" | "next") {
  const title = cardTitle();
  const names = (title.props.accessibilityActions as { name: string }[]).map(
    (a) => a.name,
  );
  if (!names.includes(actionName))
    throw new Error(`The card has no ${actionName} action`);
  await act(async () => {
    fireEvent(title, "accessibilityAction", { nativeEvent: { actionName } });
  });
}

/** VoiceOver's "Previous exercise". */
export const goPrevious = () => cardAction("previous");
/** VoiceOver's "Next exercise". */
export const goNext = () => cardAction("next");

/** Open All exercises. */
export async function openAllExercises() {
  await fireEvent.press(screen.getByRole("button", { name: "All exercises" }));
}

/** Finish workout from All exercises (it asks first, as everywhere). */
export async function finishFromAllExercises() {
  await openAllExercises();
  await fireEvent.press(screen.getByRole("button", { name: "Finish workout" }));
}

/** Close All exercises without choosing anything. */
export async function closeAllExercises() {
  await fireEvent.press(
    screen.getByRole("button", { name: "Close All exercises" }),
  );
}
