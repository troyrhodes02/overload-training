import {
  changeExerciseConfirmation,
  finishConfirmation,
} from "@overload/shared/logging/corrections";

/**
 * Workout Corrections & Recovery: the shared words both clients show, so the
 * web and the iPhone say the same thing (OVE-318, OVE-319 RD-8).
 */
describe("finishConfirmation (OVE-318)", () => {
  it("nothing unfinished: still asks, and says it can be corrected later", () => {
    const c = finishConfirmation([]);
    expect(c.title).toBe("Finish workout?");
    expect(c.lines).toEqual([]);
    expect(c.message).toBe("You can still correct it later from History.");
    expect([c.cancel, c.confirm]).toEqual(["Keep logging", "Finish workout"]);
  });

  it("lists unfinished exercises, then what happens to them", () => {
    const c = finishConfirmation([
      { name: "Seated Cable Row", done: 1, planned: 3 },
      { name: "Lat Pulldown", done: 0, planned: 3 },
    ]);
    expect(c.title).toBe("Finish with unfinished exercises?");
    expect(c.lines).toEqual([
      "Seated Cable Row — 1 of 3 sets",
      "Lat Pulldown — not done",
    ]);
    expect(c.message).toBe(
      "Seated Cable Row — 1 of 3 sets\nLat Pulldown — not done\n\n" +
        "Exercises with no sets are recorded as not done. Partly logged ones keep what you logged. " +
        "You can still correct it later from History.",
    );
  });
});

describe("changeExerciseConfirmation (RD-8)", () => {
  it("names both exercises and the set count, and says the sets are kept", () => {
    expect(
      changeExerciseConfirmation({
        from: "Barbell Bench Press",
        to: "Incline Dumbbell Press",
        sets: 3,
      }),
    ).toEqual({
      title: "Change Barbell Bench Press to Incline Dumbbell Press?",
      message:
        "Your 3 logged sets move to Incline Dumbbell Press. Weights, reps, RIR, and times stay exactly as logged.",
      cancel: "Cancel",
      confirm: "Change exercise",
    });
  });

  it("one set reads in the singular", () => {
    expect(
      changeExerciseConfirmation({ from: "A", to: "B", sets: 1 }).message,
    ).toContain("Your 1 logged set moves to B.");
  });
});
