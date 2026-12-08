import {
  readWeight,
  REPS_STEP_LABEL,
  stepChipLabel,
  stepReps,
  stepSpoken,
  stepSuggestionLine,
  stepWeight,
  weightSteps,
} from "@overload/shared/logging/increments";
import {
  exerciseRing,
  exerciseState,
  exerciseStatusLabel,
  logSetSpoken,
  logSetValue,
  prefillHint,
  targetLine,
  upNextDetail,
  summaryHeader,
  upNextIndex,
  endOfWorkout,
  unfinishedExercises,
  workoutActions,
} from "@overload/shared/logging/workout-nav";
import type { ExerciseCardDto } from "@overload/shared/contracts/logging";

const row = (n: number, saved: boolean, extra = false) => ({
  setNumber: n,
  loggedSetId: saved ? `s${n}` : null,
  weightLbs: saved ? 185 : null,
  reps: saved ? 8 : null,
  rir: null,
  saved,
  extra,
});

const card = (over: Partial<ExerciseCardDto> = {}): ExerciseCardDto => ({
  loggedExerciseId: "le",
  performedExerciseName: "Bench",
  plannedExerciseName: "Bench",
  performedExerciseId: "e",
  plannedPrimaryMuscle: "chest",
  swapped: false,
  performedArchived: false,
  isGymVariable: false,
  requiresExternalWeight: true,
  gymName: null,
  plannedSets: 3,
  plannedRepRange: { min: 6, max: 8 },
  suggestedWeightLbs: 185,
  workingWeightFromBaseline: false,
  previousPerformance: null,
  referencePerformance: null,
  weightContext: "trusted",
  skipped: false,
  sets: [row(1, false), row(2, false), row(3, false)],
  ...over,
});

describe("editor steps (OD-13, RD-A3-12)", () => {
  it("suits the equipment, with a default for an older server", () => {
    expect(weightSteps("barbell")).toEqual({
      options: [2.5, 5, 10],
      suggested: 5,
    });
    expect(weightSteps("machine").suggested).toBe(10);
    expect(weightSteps("plate_loaded").options).toEqual([5, 10, 25]);
    expect(weightSteps(undefined)).toEqual(weightSteps("barbell"));
    expect(stepSuggestionLine("barbell")).toBe("Barbell: 5 lb suggested");
    // OVE-340: the chip shows the number; the field names the unit.
    expect(stepChipLabel(2.5)).toBe("± 2.5");
    expect(stepChipLabel(5)).toBe("± 5");
    expect(stepChipLabel(10)).toBe("± 10");
    expect(stepSpoken(5)).toBe("5 pounds");
    expect(REPS_STEP_LABEL).toBe("± 1");
  });

  it("steps the weight by one step, never to 0, keeping two decimals", () => {
    expect(stepWeight("185", 2.5, 1)).toBe(187.5);
    expect(stepWeight("187.5", 2.5, -1)).toBe(185);
    expect(stepWeight("0.1", 0.2, 1)).toBe(0.3);
    expect(stepWeight("5", 5, -1)).toBeNull();
    expect(stepWeight("", 5, 1)).toBe(5);
    expect(stepWeight("", 5, -1)).toBeNull();
    expect(stepWeight("9999", 5, 1)).toBeNull();
    expect(stepWeight("182,5", 2.5, 1)).toBe(185);
    expect(readWeight("abc")).toBeNull();
  });

  it("reps are never offered: + on empty starts where the lifter asked", () => {
    expect(stepReps("", 1, 6)).toBe(6);
    expect(stepReps("", -1, 6)).toBeNull();
    expect(stepReps("8", 1)).toBe(9);
    expect(stepReps("1", -1)).toBeNull();
    expect(stepReps("x", 1)).toBeNull();
  });
});

describe("workout navigation words (A3 workout design §9)", () => {
  it("states and the All exercises column", () => {
    expect(exerciseState(card())).toBe("todo");
    const part = card({ sets: [row(1, true), row(2, false), row(3, false)] });
    expect(exerciseState(part)).toBe("in_progress");
    expect(exerciseStatusLabel(part)).toBe("1 of 3 sets");
    const done = card({ sets: [row(1, true), row(2, true), row(3, true)] });
    expect(exerciseStatusLabel(done)).toBe("Done");
    expect(exerciseStatusLabel(card({ skipped: true }))).toBe("Not done");
    expect(exerciseStatusLabel(card({ performedArchived: true }))).toBe(
      "Needs a substitute",
    );
    expect(
      exerciseStatusLabel(card({ openEnded: true, sets: [row(1, true)] })),
    ).toBe("1 set logged");
  });

  it("the ring counts working sets, not extras, and none for Wing-It", () => {
    const c = card({
      sets: [row(1, true), row(2, true), row(3, true), row(4, true, true)],
    });
    expect(exerciseRing(c)).toMatchObject({
      done: 3,
      of: "of 3",
      ariaLabel: "3 of 3 sets logged",
    });
    expect(exerciseRing(card({ openEnded: true }))).toBeNull();
    expect(targetLine(card())).toBe("3 × 6–8");
  });

  it("once nothing ahead is left, the note names only the other exercises to log (OVE-340)", () => {
    const done = card({ sets: [row(1, true), row(2, true), row(3, true)] });
    const named = (n: string, over = {}) =>
      card({ performedExerciseName: n, ...over });
    // Something ahead still to log, or a Wing-It workout: no note.
    expect(endOfWorkout([card(), card()], 0, false)).toBeNull();
    expect(endOfWorkout([card(), done], 1, true)).toBeNull();
    expect(endOfWorkout([], 0, false)).toBeNull();
    expect(endOfWorkout([done, done], 1, false)).toEqual({
      title: "End of workout",
      message: "Everything is logged. Finish when you're ready.",
      unfinished: 0,
    });
    // The card on screen isn't listed (review #1): a one-exercise workout,
    // or the last card reached in order, has nothing to go back to.
    expect(endOfWorkout([card()], 0, false)).toEqual({
      title: "End of workout",
      message: "This is the last one to log. Finish when you're done.",
      unfinished: 0,
    });
    expect(endOfWorkout([done, named("Row")], 1, false)?.unfinished).toBe(0);
    expect(endOfWorkout([named("Squat"), done], 1, false)?.message).toBe(
      "1 other exercise still has sets to log: Squat. Go back from All exercises, or finish when you're ready.",
    );
    expect(
      endOfWorkout(
        [named("Squat"), named("Lunge"), named("Calf Raise")],
        2,
        false,
      ),
    ).toEqual({
      title: "End of workout",
      message:
        "2 other exercises still have sets to log: Squat and Lunge. Go back from All exercises, or finish when you're ready.",
      unfinished: 2,
    });
    // A middle card whose later exercises are done (review #2): the forward
    // action is Finish, so the note says what is still open earlier.
    expect(
      endOfWorkout([named("Squat"), named("Lunge"), done], 1, false),
    ).toMatchObject({
      message:
        "1 other exercise still has sets to log: Squat. Go back from All exercises, or finish when you're ready.",
      unfinished: 1,
    });
    // An exercise marked not done isn't "still to log".
    expect(
      endOfWorkout([named("Squat", { skipped: true }), done], 1, false)
        ?.unfinished,
    ).toBe(0);
  });

  it("the note and the finish confirmation count the same exercises (OVE-340 review #3)", () => {
    // Archived with no sets: the confirmation lists it, so the note does too.
    const archived = card({
      performedExerciseName: "Pec Deck",
      performedArchived: true,
    });
    const done = card({ sets: [row(1, true), row(2, true), row(3, true)] });
    expect(unfinishedExercises([archived, done]).map((e) => e.name)).toEqual([
      "Pec Deck",
    ]);
    expect(endOfWorkout([archived, done], 1, false)?.unfinished).toBe(1);
    // Open-ended: one set saved is enough; none is listed.
    const open = (n: number) =>
      card({
        openEnded: true,
        sets: Array.from({ length: n }, (_, i) => row(i + 1, true)),
      });
    expect(unfinishedExercises([open(1), open(0)]).map((e) => e.index)).toEqual(
      [1],
    );
  });

  it("Up next: the next exercise after this one with sets to log, never wrapping (OVE-340)", () => {
    const done = card({ sets: [row(1, true), row(2, true), row(3, true)] });
    expect(upNextIndex([card(), done, card()], 0)).toBe(2);
    // The last card never points back to exercise 1.
    expect(upNextIndex([card(), done, card()], 2)).toBeNull();
    expect(upNextIndex([card(), done, done], 1)).toBeNull();
    expect(upNextIndex([done, done], 0)).toBeNull();
    expect(upNextDetail(card())).toBe("3 × 6–8 · 185 lb last time");
    expect(upNextDetail(card({ isGymVariable: true }))).toBe(
      "3 × 6–8 · 185 lb here",
    );
    expect(upNextDetail(card({ weightContext: "reference_only" }))).toBe(
      "3 × 6–8",
    );
  });

  it("the editor hint and the Log set words", () => {
    expect(
      prefillHint(
        { weightLbs: 185, source: { kind: "previous_set", setNumber: 1 } },
        false,
      ),
    ).toBe("Pre-filled from set 1");
    expect(
      prefillHint(
        {
          weightLbs: 185,
          source: { kind: "working_weight", fromBaseline: false },
        },
        false,
      ),
    ).toBe("Pre-filled from last time");
    expect(prefillHint(null, false)).toBeNull();
    expect(logSetValue(185, "8", true)).toBe("185 × 8");
    expect(logSetValue(185, "", true)).toBeNull();
    expect(logSetValue(null, "12", false)).toBe("12 reps");
    expect(logSetSpoken(2, 185, "8", true)).toBe(
      "Log set 2, 185 pounds for 8 reps",
    );
    expect(logSetSpoken(2, null, "", true)).toBe("Log set 2");
  });
});

describe("the four actions (RD-A3-10, RD-A3-15)", () => {
  const live = { wingIt: false, inProgress: true };
  const state = (a: ReturnType<typeof workoutActions>) =>
    a.map((x) => `${x.key}:${x.enabled ? "on" : "off"}`);

  it("before the first set: Swap and Didn't do; after one: Correct; Add exercise always (A3b)", () => {
    expect(state(workoutActions(card(), live))).toEqual([
      "swap:on",
      "correct:off",
      "didntDo:on",
      "addExercise:on",
    ]);
    const logged = card({ sets: [row(1, true), row(2, false)] });
    const a = workoutActions(logged, live);
    expect(state(a)).toEqual([
      "swap:off",
      "correct:on",
      "didntDo:off",
      "addExercise:on",
    ]);
    expect(a[0].reason).toMatch(/Use Correct/);
  });

  it("Wing-It: no swap, Remove, and Add exercise", () => {
    const a = workoutActions(card({ openEnded: true, sets: [row(1, false)] }), {
      wingIt: true,
      inProgress: true,
    });
    expect(state(a)).toEqual([
      "swap:off",
      "correct:off",
      "didntDo:on",
      "addExercise:on",
    ]);
    expect(a[2].label).toBe("Remove");
  });

  it("an exercise added to a planned workout: Remove, no Swap (with its reason), Add exercise (A3b)", () => {
    const a = workoutActions(
      card({ openEnded: true, added: true, sets: [row(1, false)] }),
      live,
    );
    expect(state(a)).toEqual([
      "swap:off",
      "correct:off",
      "didntDo:on",
      "addExercise:on",
    ]);
    expect(a[0].reason).toBe("Remove it and add the one you're doing instead.");
    expect([a[2].label, a[2].spoken]).toEqual([
      "Remove",
      "Remove from workout",
    ]);
  });

  it("a marked exercise can still be swapped; a finished workout offers nothing", () => {
    expect(state(workoutActions(card({ skipped: true }), live))).toEqual([
      "swap:on",
      "correct:off",
      "didntDo:off",
      "addExercise:on",
    ]);
    expect(
      workoutActions(card(), { wingIt: false, inProgress: false }).every(
        (x) => !x.enabled,
      ),
    ).toBe(true);
  });
});

describe("the summary header (design §9.8)", () => {
  it("counts working sets over the planned sets of exercises done", () => {
    const h = summaryHeader({
      sessionName: "Upper B",
      dateLabel: "Thu, Dec 10",
      gymName: "Northside",
      exercises: [
        {
          plannedSets: 3,
          skipped: false,
          sets: [
            { extra: false },
            { extra: false },
            { extra: false },
            { extra: true },
          ],
        },
        { plannedSets: 3, skipped: true, sets: [] },
        {
          plannedSets: 2,
          openEnded: true,
          skipped: false,
          sets: [{ extra: false }, { extra: false }],
        },
      ],
    });
    expect(h.title).toBe("Upper B complete");
    expect(h.meta).toBe("Northside · Thu, Dec 10 · 6 sets");
    expect(h.ring).toMatchObject({
      done: 5,
      planned: 5,
      ariaLabel: "5 of 5 sets logged",
    });
  });
});
