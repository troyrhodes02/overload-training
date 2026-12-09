/**
 * The numbers Help prints (Overload 2.0 A5, spec §8.2; RD-A5-3, RD-A5-46,
 * RD-A5-47). Article text never types a rule number or a step size: it names
 * a {{placeholder}}, filled here from the constant the engine, the stepper or
 * the plan rules use, so Help can never disagree with them. A test renders
 * every article and fails on an unknown placeholder or a typed number
 * (`literalNumberProblems`).
 *
 * Pure: no I/O, no environment.
 */
import { TRIAL_DURATION_DAYS } from "../billing/plans";
import type { EquipmentValue } from "../exercises/taxonomy";
import {
  REPS_STEP_LABEL,
  formatStep,
  weightSteps,
  type WeightSteps,
} from "../logging/increments";
import { DEFAULT_DELOAD_EVERY_WEEKS } from "../plan/validation";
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
} from "../progression/config";
import type { HelpText } from "./types";

/** Every placeholder an article may name. */
export const HELP_VALUE_NAMES = [
  "minSessions",
  "progressSessions",
  "deloadSessions",
  "stallWindow",
  "progressIncrementLb",
  "deloadWeekPercent",
  "loadStepLb",
  "rirAtLimit",
  "rirToSpare",
  "defaultDeloadEvery",
  "trialDays",
  "progressSessionsInARow",
  "deloadSessionsInARow",
  "barStepLb",
  "barStepOptionsLb",
  "dumbbellStepLb",
  "machineStepLb",
  "machineStepOptionsLb",
  "plateLoadedStepLb",
  "smallLoadStepOptionsLb",
  "repsStep",
  "e1rmFormula",
] as const;

export type HelpValueName = (typeof HELP_VALUE_NAMES)[number];

export type HelpValues = Readonly<Record<HelpValueName, string>>;

/** Where each value comes from; a test double swaps one to prove the link. */
export type HelpValueSources = {
  minSessions: number;
  progressSessions: number;
  deloadSessions: number;
  stallWindow: number;
  progressIncrementLbs: number;
  scheduledDeloadFactor: number;
  loadStepLbs: number;
  rirAtLimit: number;
  rirToSpare: number;
  defaultDeloadEvery: number;
  trialDays: number;
  weightSteps: (equipment: EquipmentValue) => WeightSteps;
  formatStep: (step: number) => string;
  repsStepLabel: string;
};

export const HELP_VALUE_SOURCES: HelpValueSources = {
  minSessions: MIN_QUALIFYING_SESSIONS,
  progressSessions: PROGRESS_CONSECUTIVE_SESSIONS,
  deloadSessions: DELOAD_CONSECUTIVE_SESSIONS,
  stallWindow: STALL_WINDOW_SESSIONS,
  progressIncrementLbs: PROGRESS_INCREMENT_LBS,
  scheduledDeloadFactor: SCHEDULED_DELOAD_FACTOR,
  loadStepLbs: LOAD_STEP_LBS,
  rirAtLimit: RIR_AT_LIMIT,
  rirToSpare: RIR_TO_SPARE_MIN,
  defaultDeloadEvery: DEFAULT_DELOAD_EVERY_WEEKS,
  trialDays: TRIAL_DURATION_DAYS,
  weightSteps,
  formatStep,
  repsStepLabel: REPS_STEP_LABEL,
};

/**
 * The Epley formula in words, kept beside `estimateOneRepMax`
 * (progression/e1rm.ts); a test evaluates these words against it for reps 2
 * to 12. A single rep is the weight itself (RD-A5-49), which the article
 * says in its own sentence.
 */
export const E1RM_FORMULA_WORDS = "weight × (1 + reps ÷ 30)";

const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
] as const;

/**
 * A run of sessions as a rule sentence says it (RD-A5-47, RD-A5-66): 1 →
 * "one session", 2 to 10 → "two sessions in a row", above 10 → "11 sessions
 * in a row". The unit is part of the words, so "in {{deloadSessionsInARow}}"
 * can never read as a count of sets.
 */
export function sessionsInARow(n: number): string {
  if (n === 1) return "one session";
  const count = n >= 2 && n <= 10 ? NUMBER_WORDS[n] : String(n);
  return `${count} sessions in a row`;
}

/** "2.5, 5 or 10": a step list as a sentence says it. */
export function joinOptions(
  options: readonly number[],
  format: (step: number) => string,
): string {
  const parts = options.map(format);
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} or ${parts[parts.length - 1]}`;
}

/** Every placeholder's text, from `sources` (the real constants by default). */
export function buildHelpValues(
  sources: HelpValueSources = HELP_VALUE_SOURCES,
): HelpValues {
  const step = (e: EquipmentValue) =>
    sources.formatStep(sources.weightSteps(e).suggested);
  const options = (e: EquipmentValue) =>
    joinOptions(sources.weightSteps(e).options, sources.formatStep);
  return {
    minSessions: String(sources.minSessions),
    progressSessions: String(sources.progressSessions),
    deloadSessions: String(sources.deloadSessions),
    stallWindow: String(sources.stallWindow),
    progressIncrementLb: String(sources.progressIncrementLbs),
    deloadWeekPercent: String(Math.round(sources.scheduledDeloadFactor * 100)),
    loadStepLb: String(sources.loadStepLbs),
    rirAtLimit: String(sources.rirAtLimit),
    rirToSpare: String(sources.rirToSpare),
    defaultDeloadEvery: String(sources.defaultDeloadEvery),
    trialDays: String(sources.trialDays),
    progressSessionsInARow: sessionsInARow(sources.progressSessions),
    deloadSessionsInARow: sessionsInARow(sources.deloadSessions),
    barStepLb: step("barbell"),
    barStepOptionsLb: options("barbell"),
    dumbbellStepLb: step("dumbbell"),
    machineStepLb: step("machine"),
    machineStepOptionsLb: options("machine"),
    plateLoadedStepLb: step("plate_loaded"),
    smallLoadStepOptionsLb: options("band"),
    repsStep: sources.repsStepLabel,
    e1rmFormula: E1RM_FORMULA_WORDS,
  };
}

/** The values every client renders with. */
export const HELP_VALUES: HelpValues = buildHelpValues();

const PLACEHOLDER = /\{\{([A-Za-z0-9]+)\}\}/g;

function isValueName(name: string): name is HelpValueName {
  return (HELP_VALUE_NAMES as readonly string[]).includes(name);
}

/** The placeholder names in `text`, known or not, in order. */
export function helpPlaceholders(text: HelpText): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((m) => m[1]);
}

/** A run of inline text: bold is the only mark. */
export type HelpSegment = { text: string; bold: boolean };

function fill(text: string, values: HelpValues): string {
  return text.replace(PLACEHOLDER, (whole, name: string) =>
    isValueName(name) ? values[name] : whole,
  );
}

/**
 * `text` as segments: **bold** runs marked, every known placeholder filled.
 * An unknown placeholder stays as written, so it shows (and the catalogue
 * test fails on it) rather than vanishing.
 */
export function renderHelpText(
  text: HelpText,
  values: HelpValues = HELP_VALUES,
): HelpSegment[] {
  const out: HelpSegment[] = [];
  text.split("**").forEach((part, i) => {
    if (part === "") return;
    out.push({ text: fill(part, values), bold: i % 2 === 1 });
  });
  return out;
}

/** `text` as plain words: placeholders filled, bold marks dropped. */
export function plainHelpText(
  text: HelpText,
  values: HelpValues = HELP_VALUES,
): string {
  return renderHelpText(text, values)
    .map((s) => s.text)
    .join("");
}

/** "1st", "2nd", "3rd", "5th", "11th": the deload cadence as words say it. */
export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/**
 * The deload callout's personal fact (spec §8.7, RD-A5-21): "Every **5th**
 * week of **Strength Block 2** lightens every lift.", from the active block
 * the client already shows. Segments, so a block name is never parsed as
 * markup. Signed in only; the public web renders the callout's general text.
 */
export function deloadCadenceSegments(fact: {
  everyWeeks: number;
  blockName: string;
}): HelpSegment[] {
  return [
    { text: "Every ", bold: false },
    { text: ordinal(fact.everyWeeks), bold: true },
    { text: " week of ", bold: false },
    { text: fact.blockName, bold: true },
    { text: " lightens every lift.", bold: false },
  ];
}

const NUMBER_WORD =
  "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|" +
  "thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|" +
  "twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred";
const ORDINAL_WORD =
  "second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth";
const RULE_NOUN =
  "sessions?|weeks?|days?|workouts?|sets?|reps?|times?|lbs?|pounds?|percent|in a row|running";

/**
 * The literal-number guard (spec §8.2, RD-A5-46, RD-A5-67): what article
 * source text may not contain outside a placeholder. Each entry names the
 * rule it breaks.
 */
const LITERAL_NUMBER_RULES: readonly { name: string; re: RegExp }[] = [
  {
    name: "a number before a rule noun",
    re: new RegExp(`\\b\\d+\\s+(\\S+\\s+)?(${RULE_NOUN})\\b`, "i"),
  },
  { name: "a typed week number", re: /\bweek\s+\d/i },
  { name: "a typed RIR", re: /\bRIR\s+(of\s+)?\d/i },
  { name: "a typed length", re: /\b\d+-(days?|lbs?|weeks?)\b/i },
  { name: "a typed increment", re: /\+\s?\d+(\.\d+)?\s?lb\b/i },
  { name: "a typed percentage", re: /\b\d+\s?(%|percent\b)/i },
  { name: "a typed cadence", re: /\bevery\s+\d+(st|nd|rd|th)\b/i },
  { name: "a typed weight", re: /\b\d+(\.\d+)?\s?(lb|lbs|pounds?|kg)\b/i },
  { name: "a decimal number", re: /\b\d+\.\d+\b/ },
  { name: "a count word", re: /\b(twice|thrice)\b/i },
  {
    name: "once as a count",
    re: /\bonce\s+(in a row|running|a week|per|every)\b/i,
  },
  {
    name: "a number word before a rule noun",
    re: new RegExp(`\\b(${NUMBER_WORD})\\s+(\\S+\\s+)?(${RULE_NOUN})\\b`, "i"),
  },
  {
    name: "an ordinal after every",
    re: new RegExp(`\\bevery\\s+(${ORDINAL_WORD})\\b`, "i"),
  },
];

/**
 * The rules `text` breaks, judged on the source with every placeholder taken
 * out (a placeholder is how a number gets in). Empty when it is clean.
 */
export function literalNumberProblems(text: string): string[] {
  // "Overload 2.0" is the product's name, not a number a rule uses.
  const source = text
    .replace(PLACEHOLDER, "X")
    .replace(/\*\*/g, "")
    .replace(/\bOverload 2\.0\b/gi, "Overload");
  return LITERAL_NUMBER_RULES.filter((r) => r.re.test(source)).map(
    (r) => r.name,
  );
}
