import {
  HELP_ARTICLES,
  numberGuardedTexts,
} from "@overload/shared/help/catalog";
import {
  E1RM_FORMULA_WORDS,
  HELP_VALUES,
  HELP_VALUE_NAMES,
  HELP_VALUE_SOURCES,
  buildHelpValues,
  deloadCadenceSegments,
  helpPlaceholders,
  literalNumberProblems,
  ordinal,
  plainHelpText,
  renderHelpText,
  sessionsInARow,
} from "@overload/shared/help/values";
import { TRIAL_DURATION_DAYS } from "@overload/shared/billing/plans";
import {
  REPS_STEP_LABEL,
  formatStep,
  weightSteps,
} from "@overload/shared/logging/increments";
import { DEFAULT_DELOAD_EVERY_WEEKS } from "@overload/shared/plan/validation";
import {
  DELOAD_CONSECUTIVE_SESSIONS,
  LOAD_STEP_LBS,
  MIN_QUALIFYING_SESSIONS,
  PROGRESS_CONSECUTIVE_SESSIONS,
  PROGRESS_INCREMENT_LBS,
  RIR_AT_LIMIT,
  RIR_TO_SPARE_MIN,
  SCHEDULED_DELOAD_FACTOR,
  STALL_WINDOW_SESSIONS,
} from "@overload/shared/progression/config";
import { estimateOneRepMax } from "@overload/shared/progression/e1rm";

/**
 * Overload 2.0 A5 (spec §8.2, §15 `help-values.test.ts`; RD-A5-3, RD-A5-46,
 * RD-A5-47, RD-A5-49): every number Help prints comes from the constant the
 * engine, the stepper or the plan rules use, and no article types one.
 */

const list = (e: Parameters<typeof weightSteps>[0]) => {
  const parts = weightSteps(e).options.map(formatStep);
  return `${parts.slice(0, -1).join(", ")} or ${parts[parts.length - 1]}`;
};

describe("placeholders equal their sources", () => {
  it("names exactly the spec's placeholders", () => {
    expect([...HELP_VALUE_NAMES].sort()).toEqual(
      Object.keys(HELP_VALUES).sort(),
    );
    expect(HELP_VALUE_NAMES).toHaveLength(22);
  });

  it.each<[string, string]>([
    ["minSessions", String(MIN_QUALIFYING_SESSIONS)],
    ["progressSessions", String(PROGRESS_CONSECUTIVE_SESSIONS)],
    ["deloadSessions", String(DELOAD_CONSECUTIVE_SESSIONS)],
    ["stallWindow", String(STALL_WINDOW_SESSIONS)],
    ["progressIncrementLb", String(PROGRESS_INCREMENT_LBS)],
    ["deloadWeekPercent", String(Math.round(SCHEDULED_DELOAD_FACTOR * 100))],
    ["loadStepLb", String(LOAD_STEP_LBS)],
    ["rirAtLimit", String(RIR_AT_LIMIT)],
    ["rirToSpare", String(RIR_TO_SPARE_MIN)],
    ["defaultDeloadEvery", String(DEFAULT_DELOAD_EVERY_WEEKS)],
    ["trialDays", String(TRIAL_DURATION_DAYS)],
    ["progressSessionsInARow", sessionsInARow(PROGRESS_CONSECUTIVE_SESSIONS)],
    ["deloadSessionsInARow", sessionsInARow(DELOAD_CONSECUTIVE_SESSIONS)],
    ["barStepLb", formatStep(weightSteps("barbell").suggested)],
    ["barStepOptionsLb", list("barbell")],
    ["dumbbellStepLb", formatStep(weightSteps("dumbbell").suggested)],
    ["machineStepLb", formatStep(weightSteps("machine").suggested)],
    ["machineStepOptionsLb", list("machine")],
    ["plateLoadedStepLb", formatStep(weightSteps("plate_loaded").suggested)],
    ["smallLoadStepOptionsLb", list("band")],
    ["repsStep", REPS_STEP_LABEL],
    ["e1rmFormula", E1RM_FORMULA_WORDS],
  ])("%s", (name, expected) => {
    expect(HELP_VALUES[name as keyof typeof HELP_VALUES]).toBe(expected);
  });

  it("the bar, EZ bar and cable share a step list", () => {
    expect(weightSteps("ez_bar")).toEqual(weightSteps("barbell"));
    expect(weightSteps("cable")).toEqual(weightSteps("barbell"));
  });

  it("changing a constant in a test double changes the rendered text", () => {
    const values = buildHelpValues({
      ...HELP_VALUE_SOURCES,
      progressSessions: 3,
      progressIncrementLbs: 7.5,
      scheduledDeloadFactor: 0.85,
      weightSteps: () => ({ options: [1, 2], suggested: 2 }),
      formatStep: (s) => `${s}!`,
    });
    expect(values.progressSessionsInARow).toBe("three sessions in a row");
    expect(values.progressIncrementLb).toBe("7.5");
    expect(values.deloadWeekPercent).toBe("85");
    expect(values.barStepLb).toBe("2!");
    expect(values.machineStepOptionsLb).toBe("1! or 2!");
    const a = HELP_ARTICLES.find((x) => x.id === "step-sizes")!;
    const texts = a.body.flatMap((b) =>
      b.type === "callout" ? [b.text] : b.type === "p" ? [b.text] : [],
    );
    const real = texts.map((t) => plainHelpText(t)).join(" ");
    const swapped = texts.map((t) => plainHelpText(t, values)).join(" ");
    expect(real).toContain(`+${PROGRESS_INCREMENT_LBS} lb`);
    expect(swapped).toContain("+7.5 lb");
    expect(swapped).toContain("1! or 2! lb");
  });
});

describe("sessionsInARow (RD-A5-47, RD-A5-66)", () => {
  it.each<[number, string]>([
    [1, "one session"],
    [2, "two sessions in a row"],
    [3, "three sessions in a row"],
    [10, "ten sessions in a row"],
    [11, "11 sessions in a row"],
  ])("%i → %s", (n, words) => {
    expect(sessionsInARow(n)).toBe(words);
  });
});

describe("rendering", () => {
  it("fills placeholders and marks bold runs", () => {
    expect(renderHelpText("Add **+{{progressIncrementLb}} lb** now.")).toEqual([
      { text: "Add ", bold: false },
      { text: `+${PROGRESS_INCREMENT_LBS} lb`, bold: true },
      { text: " now.", bold: false },
    ]);
  });

  it("leaves an unknown placeholder visible", () => {
    expect(plainHelpText("A {{nope}} here.")).toBe("A {{nope}} here.");
    expect(helpPlaceholders("{{a}} and {{minSessions}}")).toEqual([
      "a",
      "minSessions",
    ]);
  });

  it("the deload callout's personal fact keeps a block name as text", () => {
    expect(ordinal(5)).toBe("5th");
    expect(ordinal(1)).toBe("1st");
    expect(ordinal(12)).toBe("12th");
    expect(ordinal(22)).toBe("22nd");
    const segs = deloadCadenceSegments({
      everyWeeks: 5,
      blockName: "Strength **Block** 2",
    });
    expect(segs.map((s) => s.text).join("")).toBe(
      "Every 5th week of Strength **Block** 2 lightens every lift.",
    );
    expect(segs.filter((s) => s.bold).map((s) => s.text)).toEqual([
      "5th",
      "Strength **Block** 2",
    ]);
  });
});

describe("the literal-number guard (spec §8.2, RD-A5-46)", () => {
  it.each([
    "twice in a row",
    "after two sessions",
    "every sixth week",
    "add 2.5 lb",
    "do three sets",
    "after 2 sessions running",
    "+5 lb next time",
    "about 90% of your weight",
    "every 5th week",
    "once in a row",
    "done thrice",
    "5 lbs",
    // RD-A5-67: a digit with one word between it and its unit, a week or RIR
    // number, a hyphenated length, a percent in words, days and workouts.
    "after 2 complete sessions",
    "every 5 weeks",
    "week 5",
    "RIR 0",
    "RIR of 2",
    "a 14-day trial",
    "fourteen days",
    "90 percent",
    "ninety percent",
    "2 workouts in a row",
    "a 5-lb jump",
    "swap two days",
  ])("refuses %j", (text) => {
    expect(literalNumberProblems(text).length).toBeGreaterThan(0);
  });

  it.each([
    "Once a set is logged, Swap becomes Correct.",
    "It is about one lift only.",
    "One tap of the button.",
    "A single rep counts as the weight itself.",
    "What's new in Overload 2.0",
    "{{progressSessionsInARow}} is the signal.",
    "in {{deloadSessionsInARow}}, the call is Deload.",
    "By default it's week {{defaultDeloadEvery}}.",
    "a set at RIR {{rirAtLimit}}",
    "a {{trialDays}}-day Pro trial",
    "after {{minSessions}} complete sessions",
    "like 3 × 8–10, or a single target",
    "+{{progressIncrementLb}} lb",
    "about {{deloadWeekPercent}}% of your weight",
    "Every Nth week of your block lightens every lift.",
  ])("allows %j", (text) => {
    expect(literalNumberProblems(text)).toEqual([]);
  });

  it("no article types a rule number", () => {
    for (const a of HELP_ARTICLES) {
      for (const text of numberGuardedTexts(a)) {
        expect([a.id, text, literalNumberProblems(text)]).toEqual([
          a.id,
          text,
          [],
        ]);
      }
    }
  });
});

describe("the e1RM formula words (RD-A5-49)", () => {
  // Evaluate the words themselves, so they can never drift from the engine.
  const expression = E1RM_FORMULA_WORDS.replace(/×/g, "*").replace(/÷/g, "/");
  const fromWords = new Function("weight", "reps", `return ${expression};`) as (
    w: number,
    r: number,
  ) => number;

  it.each([45, 100, 137.5, 225, 315])(
    "agrees with the engine at %p lb",
    (w) => {
      for (let reps = 2; reps <= 12; reps++) {
        expect(fromWords(w, reps)).toBeCloseTo(estimateOneRepMax(w, reps), 9);
      }
    },
  );

  it("a single rep is the weight itself, as the article says", () => {
    for (const w of [45, 225]) expect(estimateOneRepMax(w, 1)).toBe(w);
    const a = HELP_ARTICLES.find((x) => x.id === "how-e1rm-is-estimated")!;
    const body = a.body
      .map((b) => (b.type === "p" ? plainHelpText(b.text) : ""))
      .join(" ");
    expect(body).toContain(E1RM_FORMULA_WORDS);
    expect(body).toContain("A single rep counts as the weight itself.");
  });
});
