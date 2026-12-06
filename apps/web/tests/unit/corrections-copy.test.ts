import {
  changeExerciseConfirmation,
  EDIT_COPY,
  MAX_EXTRA_SETS,
  canAddDraftSet,
  finishConfirmation,
  parseWorkoutEdits,
  WORKOUT_EDIT_MAX_EDITS,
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

describe("parseWorkoutEdits (OVE-320)", () => {
  const set = {
    kind: "add_set",
    loggedExerciseId: "le-1",
    setNumber: 3,
    weightLbs: 185,
    reps: 8,
  };
  it("reads every known edit", () => {
    const r = parseWorkoutEdits([
      { kind: "change_exercise", loggedExerciseId: "le-1", exerciseId: "ex" },
      { kind: "edit_set", loggedSetId: "s-1", weightLbs: null, reps: 5 },
      { kind: "add_exercise", exerciseId: "ex-2" },
      { kind: "add_set", exerciseId: "ex-2", setNumber: 1, reps: 10 },
      set,
    ]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.edits).toHaveLength(5);
  });
  it.each([
    ["not a list", "x"],
    ["empty", []],
    ["unknown kind", [{ kind: "delete_set", loggedSetId: "s" }]],
    ["a set naming both targets", [{ ...set, exerciseId: "ex" }]],
    ["a string number", [{ ...set, reps: "8" }]],
    ["the same set twice", [set, set]],
    [
      "the same exercise changed twice",
      [
        { kind: "change_exercise", loggedExerciseId: "le", exerciseId: "a" },
        { kind: "change_exercise", loggedExerciseId: "le", exerciseId: "b" },
      ],
    ],
    [
      "too many",
      Array.from({ length: WORKOUT_EDIT_MAX_EDITS + 1 }, (_, i) => ({
        ...set,
        setNumber: i + 1,
      })),
    ],
  ])("refuses %s", (_, raw) => {
    expect(parseWorkoutEdits(raw)).toEqual({
      ok: false,
      message: EDIT_COPY.unreadable,
    });
  });
  it("refuses an added exercise with no set", () => {
    expect(
      parseWorkoutEdits([{ kind: "add_exercise", exerciseId: "ex" }]),
    ).toEqual({ ok: false, message: EDIT_COPY.addNeedsSet });
  });
});

describe("canAddDraftSet (review finding 3)", () => {
  it("a planned exercise stops at its plan plus the extra-set cap", () => {
    const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
    expect(canAddDraftSet(3, upTo(3 + MAX_EXTRA_SETS - 1))).toBe(true);
    expect(canAddDraftSet(3, upTo(3 + MAX_EXTRA_SETS))).toBe(false);
  });
  it("an open-ended exercise has no cap", () => {
    expect(
      canAddDraftSet(
        null,
        Array.from({ length: 40 }, (_, i) => i + 1),
      ),
    ).toBe(true);
  });
});
