import type {
  MesocycleWeekDto,
  PlannedCardioDto,
  PlannedExerciseDto,
  SessionSummaryDto,
} from "@overload/shared/contracts/plan";
import type {
  AddPlannedExerciseRequest,
  CreateBlockRequest,
  PlannedCardioRequest,
  PlannedExercisePrescriptionRequest,
  UpdateBlockDetailsRequest,
} from "@overload/shared/contracts/requests";
import type { MesocycleStatusValue } from "@overload/shared/enums";
import { parseCardioEntry } from "@overload/shared/cardio/validation";
import { PLAN_BUILDER_COPY } from "@overload/shared/plan/builder-copy";
import { DAYS_OF_WEEK, dayName } from "@overload/shared/plan/calendar";
import { activationBlockers } from "@overload/shared/plan/library";
import {
  PRESET_STRUCTURES,
  SPLIT_TYPE_LABELS,
  type SplitTypeValue,
} from "@overload/shared/plan/presets";
import {
  readinessIssueMessage,
  type ReadinessIssue,
} from "@overload/shared/plan/readiness";
import {
  formatPrescription,
  repModeFor,
  submittedReps,
  type RepMode,
} from "@overload/shared/plan/rep-target";
import {
  DEFAULT_DELOAD_EVERY_WEEKS,
  DEFAULT_LENGTH_WEEKS,
  parseMesocycleDetails,
  parsePlannedExercise,
  parseSplitType,
  type Parsed,
} from "@overload/shared/plan/validation";
import { weekdaysFromNames } from "@overload/shared/plan/weekday-names";
import { ApiError } from "../api/errors";

/**
 * Overload 2.0 A4b — the native plan builder's pure rules and words (spec
 * §12 "Pure models"). Every rule here only decides what the phone OFFERS:
 * the server refuses the same things again, in the web's words. Nothing here
 * picks an exercise or a number for the lifter: every set and rep is typed.
 */

/** The noun the phone uses in the shared builder sentences (RD-13). */
export const NOUN = "block" as const;

export const BUILDER_COPY = {
  saveFailed: "Couldn't save. Your entries are still here.",
  draftFootnote:
    "A draft can be saved incomplete. It won't activate until its checklist is clear.",
  presetsNote: "Presets add named, empty sessions.",
  emptyWeek: "No sessions yet. Add one to a day.",
  emptySession: "No exercises yet. Add the first one.",
  staleOrder: "This session changed. Showing the latest.",
  cardioFootnote:
    "Changes the plan only. Cardio you've logged stays as recorded.",
  cardioRemoveTitle: "Remove this cardio from the plan?",
  cardioRemoveBody:
    "It comes off the plan from now on. Cardio you've already logged stays.",
  archivedSlot: "Replace or remove it.",
  inSession: "In this session",
  removeExerciseBody: "Workouts you've logged keep it.",
  noFavorites:
    "No favorites yet. Star exercises in the library to keep them here.",
  notOnSchedule: "Not on the schedule",
  newBlock: "New block",
  editBlock: "Edit block",
  addCardio: "Add cardio",
} as const;

export const isEditable = (status: MesocycleStatusValue): boolean =>
  status !== "archived";

/**
 * Change day is offered only on a draft: an active block's sessions can't
 * move off their days (OVE-138, RD-2). The server refuses it either way.
 */
export const canChangeDay = (status: MesocycleStatusValue): boolean =>
  status === "draft";

/**
 * Replace onto an occupied day is offered only on a draft, behind an alert
 * that names both sessions. The active block never offers it (RD-2, RD-23).
 */
export const offersReplace = (status: MesocycleStatusValue): boolean =>
  status === "draft";

export type SessionAction = "rename" | "changeDay" | "duplicate" | "remove";

/** A session's menu (B1 row, S1 header): Change day only on a draft. */
export function sessionMenu(
  status: MesocycleStatusValue,
  where: "row" | "header",
): { action: SessionAction; label: string }[] {
  if (!isEditable(status)) return [];
  return [
    { action: "rename", label: "Rename" },
    ...(canChangeDay(status)
      ? [{ action: "changeDay" as const, label: "Change day" }]
      : []),
    { action: "duplicate", label: "Duplicate to…" },
    {
      action: "remove",
      label: where === "header" ? "Remove session" : "Remove",
    },
  ];
}

// ── Routes ──────────────────────────────────────────────────────────────────

const enc = encodeURIComponent;
const query = (params: Record<string, string | number | null | undefined>) =>
  Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${k}=${enc(String(v))}`)
    .join("&");

export const BUILDER_HREF = {
  newBlock: "/plan-new",
  details: (mesocycleId: string) => `/plan-details?${query({ mesocycleId })}`,
  /** A1, with the tapped rest day (or none: Not on the schedule). */
  addSession: (mesocycleId: string, day: number | null) =>
    `/plan-session-new?${query({ mesocycleId, day: day ?? "none" })}`,
  chooseDay: (
    mesocycleId: string,
    sessionId: string,
    mode: "move" | "duplicate",
  ) => `/plan-day?${query({ mesocycleId, sessionId, mode })}`,
  rename: (mesocycleId: string, sessionId: string) =>
    `/plan-rename?${query({ mesocycleId, sessionId })}`,
  /** X1: add to the session, or replace one slot's exercise. */
  pick: (mesocycleId: string, sessionId: string, replace?: string) =>
    `/plan-exercise-pick?${query({ mesocycleId, sessionId, replace })}`,
  /** E1 for a slot that exists. */
  editExercise: (mesocycleId: string, sessionId: string, slot: string) =>
    `/plan-exercise?${query({ mesocycleId, sessionId, slot })}`,
  /** E1 for an exercise just chosen in X1 (its name and detail, to show). */
  addExercise: (
    mesocycleId: string,
    sessionId: string,
    exercise: { id: string; name: string; detail: string | null },
  ) =>
    `/plan-exercise?${query({
      mesocycleId,
      sessionId,
      exerciseId: exercise.id,
      name: exercise.name,
      detail: exercise.detail,
    })}`,
  cardio: (
    mesocycleId: string,
    target: { cardioId: string } | { day: number | null },
  ) =>
    `/plan-cardio?${query({
      mesocycleId,
      ...("cardioId" in target
        ? { cardioId: target.cardioId }
        : { day: target.day }),
    })}`,
};

/** A route's `day`: "1"–"7", or anything else for no day. */
export function routeDay(raw: string | string[] | undefined): number | null {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n >= 1 && n <= 7 ? n : null;
}

// ── Readiness (B1 "To finish") ─────────────────────────────────────────────

export type IssueTarget =
  | { kind: "details" }
  | { kind: "week" }
  | { kind: "session"; sessionId: string }
  | { kind: "slot"; sessionId: string; slotId: string };

/** Where each checklist row opens its fix (design B1). */
export function issueTarget(issue: ReadinessIssue): IssueTarget {
  switch (issue.code) {
    case "name_missing":
    case "start_date_missing":
    case "length_invalid":
    case "deload_exceeds_length":
      return { kind: "details" };
    case "nothing_scheduled":
      return { kind: "week" };
    case "session_empty":
      return { kind: "session", sessionId: issue.sessionId };
    case "exercise_archived":
    case "exercise_plan_invalid":
      return {
        kind: "slot",
        sessionId: issue.sessionId,
        slotId: issue.sessionExerciseId,
      };
  }
}

export type FinishItem = {
  key: string;
  message: string;
  target: IssueTarget;
};

/**
 * The server's readiness issues minus the start date, which is chosen while
 * activating (27C RD-8), worded by the shared messages.
 */
export function toFinish(block: MesocycleWeekDto): FinishItem[] {
  if (block.status !== "draft") return [];
  return activationBlockers(block.readiness).map((issue, i) => ({
    key: `${issue.code}-${i}`,
    message: readinessIssueMessage(issue),
    target: issueTarget(issue),
  }));
}

/** Under a disabled Activate (design B1): "Finish 2 items first." */
export function finishLine(n: number): string | null {
  return n === 0 ? null : `Finish ${n} ${n === 1 ? "item" : "items"} first.`;
}

// ── Day choices (C1, A1) ───────────────────────────────────────────────────

export type DayChoiceState =
  /** Nothing there: choosing it just moves (or adds). */
  | "free"
  /** A draft's taken day: choosing it asks before replacing. */
  | "occupied"
  /** The active block's taken day: never offered (RD-23). */
  | "taken"
  /** The session's own place (Change day): marked, not choosable. */
  | "current";

export type DayChoice = {
  key: string;
  dayOfWeek: number | null;
  /** "MON", or null for Not on the schedule. */
  short: string | null;
  title: string;
  occupant: string | null;
  state: DayChoiceState;
  accessibilityLabel: string;
};

/**
 * The seven days and Not on the schedule, each with what's there now and
 * whether it can be chosen. The day picker is fed only by the block read.
 */
export function dayChoices(
  block: Pick<MesocycleWeekDto, "status" | "week" | "unscheduled">,
  opts: { mode: "move" | "duplicate" | "add"; sessionId?: string },
): DayChoice[] {
  const self = opts.mode === "move" ? opts.sessionId : undefined;
  const selfDay =
    self === undefined
      ? undefined
      : (block.week.find((s) => s?.id === self)?.dayOfWeek ?? null);
  const days: DayChoice[] = DAYS_OF_WEEK.map((d, i) => {
    const occupant = block.week[i] ?? null;
    const isSelf = self !== undefined && occupant?.id === self;
    const state: DayChoiceState = isSelf
      ? "current"
      : occupant
        ? offersReplace(block.status)
          ? "occupied"
          : "taken"
        : "free";
    const name = occupant?.name ?? null;
    const title = state === "taken" ? `Has ${name}` : (name ?? "Rest");
    const spoken =
      state === "current"
        ? `${d.long}, ${name}, current`
        : state === "taken"
          ? `${d.long}, has ${name}, unavailable`
          : name
            ? `${d.long}, ${name}`
            : `${d.long}, rest day`;
    return {
      key: String(d.day),
      dayOfWeek: d.day,
      short: d.short.toUpperCase(),
      title,
      occupant: name,
      state,
      accessibilityLabel: spoken,
    };
  });
  const noneCurrent = self !== undefined && selfDay === null;
  days.push({
    key: "none",
    dayOfWeek: null,
    short: null,
    title: BUILDER_COPY.notOnSchedule,
    occupant: null,
    state: noneCurrent ? "current" : "free",
    accessibilityLabel: noneCurrent
      ? `${BUILDER_COPY.notOnSchedule}, current`
      : BUILDER_COPY.notOnSchedule,
  });
  return days;
}

/** "Monday", or "Not on the schedule". */
export function dayLabel(day: number | null): string {
  return day === null ? BUILDER_COPY.notOnSchedule : dayName(day);
}

/** Every session of the block, scheduled first. */
export function allSessions(
  block: Pick<MesocycleWeekDto, "week" | "unscheduled">,
): SessionSummaryDto[] {
  return [
    ...block.week.filter((s): s is SessionSummaryDto => s !== null),
    ...block.unscheduled,
  ];
}

// ── Server answers ─────────────────────────────────────────────────────────

/** A day-taken `conflict` (E3, E6, E7): who holds the day. */
export function conflictOccupant(
  error: unknown,
): { occupant: string; dayOfWeek: number } | null {
  if (!(error instanceof ApiError) || error.code !== "conflict") return null;
  const occupant = error.details.occupiedBy;
  const day = Number(error.details.dayOfWeek);
  return occupant && day >= 1 && day <= 7 ? { occupant, dayOfWeek: day } : null;
}

/**
 * The server's field errors for the form's own fields, or null when the
 * failure isn't about a field (then it goes in the Banner).
 */
export function fieldErrors<K extends string>(
  error: unknown,
  keys: readonly K[],
): Partial<Record<K, string>> | null {
  if (!(error instanceof ApiError) || error.code !== "validation_error") {
    return null;
  }
  const out: Partial<Record<K, string>> = {};
  for (const k of keys) if (error.details[k]) out[k] = error.details[k];
  return Object.keys(out).length > 0 ? out : null;
}

/**
 * The Banner for a failed save: the server's own refusal when it said why,
 * else "Couldn't save. Your entries are still here." (design §7).
 */
export function saveFailure(error: unknown): string {
  if (
    error instanceof ApiError &&
    !error.temporary &&
    error.code !== "network" &&
    error.code !== "internal_error" &&
    error.code !== "signed_out"
  ) {
    return error.message;
  }
  return BUILDER_COPY.saveFailed;
}

/** A refusal that means the plan changed under the screen: re-read it. */
export function changedUnderneath(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === "conflict" ||
      error.code === "invalid_state_transition" ||
      error.code === "not_found")
  );
}

// ── N1 New block ───────────────────────────────────────────────────────────

/** Custom first (start empty), then the presets (design N1). */
export const STRUCTURE_ORDER: readonly SplitTypeValue[] = [
  "custom",
  "ppl",
  "arnold",
  "bro",
];

/** What a structure adds: named, empty sessions on their days. */
export function structurePreview(type: SplitTypeValue): string {
  const sessions = PRESET_STRUCTURES[type];
  if (sessions.length === 0) return "Start empty";
  return sessions
    .map((s) => `${DAYS_OF_WEEK[s.dayOfWeek - 1].short} ${s.name}`)
    .join(" · ");
}

export const structureLabel = (type: SplitTypeValue) => SPLIT_TYPE_LABELS[type];

export type NewBlockForm = {
  name: string;
  splitType: SplitTypeValue | null;
  lengthWeeks: string;
  deloadEveryWeeks: string;
};

/** Length and deload pre-fill 5 and 5, the web's editable defaults. */
export const NEW_BLOCK_FORM: NewBlockForm = {
  name: "",
  splitType: null,
  lengthWeeks: String(DEFAULT_LENGTH_WEEKS),
  deloadEveryWeeks: String(DEFAULT_DELOAD_EVERY_WEEKS),
};

/** The shared parsers, then the request (no start date: RD-10). */
export function newBlockRequest(
  form: NewBlockForm,
): Parsed<CreateBlockRequest> {
  const details = parseMesocycleDetails({
    name: form.name,
    startDate: null,
    lengthWeeks: form.lengthWeeks,
    deloadEveryWeeks: form.deloadEveryWeeks,
  });
  const split = parseSplitType(form.splitType);
  if (!details.ok || !split.ok) {
    return {
      ok: false,
      details: {
        ...(details.ok ? {} : details.details),
        ...(split.ok ? {} : split.details),
      },
    };
  }
  return {
    ok: true,
    value: {
      name: details.value.name,
      splitType: split.value,
      lengthWeeks: details.value.lengthWeeks,
      deloadEveryWeeks: details.value.deloadEveryWeeks,
      startDate: null,
    },
  };
}

/** A whole number typed in a field, or null (for the live deload warning). */
export function typedWhole(raw: string): number | null {
  return /^\d{1,3}$/.test(raw.trim()) ? Number(raw.trim()) : null;
}

// ── D1 Details ─────────────────────────────────────────────────────────────

export type DetailsForm = {
  name: string;
  startDate: string | null;
  lengthWeeks: string;
  deloadEveryWeeks: string;
};

export function detailsForm(block: MesocycleWeekDto): DetailsForm {
  return {
    name: block.name,
    startDate: block.startDate,
    lengthWeeks: String(block.lengthWeeks),
    deloadEveryWeeks: String(block.deloadEveryWeeks),
  };
}

export function sameDetails(a: DetailsForm, b: DetailsForm): boolean {
  return (
    a.name === b.name &&
    a.startDate === b.startDate &&
    a.lengthWeeks.trim() === b.lengthWeeks.trim() &&
    a.deloadEveryWeeks.trim() === b.deloadEveryWeeks.trim()
  );
}

/** The whole details, replaced (E2 is absolute). */
export function detailsRequest(
  form: DetailsForm,
): Parsed<UpdateBlockDetailsRequest> {
  const parsed = parseMesocycleDetails(form);
  if (!parsed.ok) return parsed;
  return { ok: true, value: parsed.value };
}

// ── E1 Sets & reps ─────────────────────────────────────────────────────────

export type PrescriptionForm = {
  plannedSets: string;
  targetRepMin: string;
  targetRepMax: string;
  mode: RepMode;
};

/** Add: every field empty, nothing suggested (D50). Edit: the slot's values. */
export function prescriptionForm(
  slot: Pick<
    PlannedExerciseDto,
    "plannedSets" | "targetRepMin" | "targetRepMax"
  > | null,
): PrescriptionForm {
  if (!slot) {
    return {
      plannedSets: "",
      targetRepMin: "",
      targetRepMax: "",
      mode: "range",
    };
  }
  return {
    plannedSets: String(slot.plannedSets),
    targetRepMin: String(slot.targetRepMin),
    targetRepMax: String(slot.targetRepMax),
    mode: repModeFor(slot.targetRepMin, slot.targetRepMax),
  };
}

/** RD-24: Add enables once every field shown has a value. */
export function prescriptionFilled(form: PrescriptionForm): boolean {
  const reps =
    form.mode === "fixed"
      ? form.targetRepMin.trim() !== ""
      : form.targetRepMin.trim() !== "" && form.targetRepMax.trim() !== "";
  return form.plannedSets.trim() !== "" && reps;
}

export function samePrescription(
  a: PrescriptionForm,
  b: PrescriptionForm,
): boolean {
  const x = submittedReps(a, a.mode);
  const y = submittedReps(b, b.mode);
  return (
    x.plannedSets.trim() === y.plannedSets.trim() &&
    x.targetRepMin.trim() === y.targetRepMin.trim() &&
    x.targetRepMax.trim() === y.targetRepMax.trim()
  );
}

/**
 * The shared parser on what the form submits (a Fixed target is both ends).
 * A backwards range is an error, never swapped (D22).
 */
export function prescriptionRequest(
  form: PrescriptionForm,
): Parsed<PlannedExercisePrescriptionRequest> {
  return parsePlannedExercise(submittedReps(form, form.mode));
}

export function addExerciseRequest(
  exerciseId: string,
  form: PrescriptionForm,
): Parsed<AddPlannedExerciseRequest> {
  const parsed = prescriptionRequest(form);
  return parsed.ok
    ? { ok: true, value: { exerciseId, ...parsed.value } }
    : parsed;
}

/** "Replace A with B?" and the kept prescription (RD-35). */
export function replaceConfirm(
  from: string,
  to: string,
  slot: Pick<
    PlannedExerciseDto,
    "plannedSets" | "targetRepMin" | "targetRepMax"
  >,
): { title: string; body: string } {
  return {
    title: `Replace ${from} with ${to}?`,
    body: `Sets and reps stay ${formatPrescription(slot)}.`,
  };
}

/** S1's row, spoken: "Barbell Bench Press, 4 sets, 6 to 8 reps". */
export function slotAccessibilityLabel(e: PlannedExerciseDto): string {
  const rx = formatPrescription(e).replace(" · ", ", ").replace("–", " to ");
  return `${e.exerciseName}, ${rx}${e.isArchived ? ", archived, replace or remove it" : ""}`;
}

/** "Chest · Barbell", or "Bodyweight · reps only". */
export function slotDetail(e: PlannedExerciseDto): string {
  return e.requiresExternalWeight
    ? `${e.primaryMuscleLabel} · ${e.equipmentLabel}`
    : "Bodyweight · reps only";
}

// ── PC1 Planned cardio ─────────────────────────────────────────────────────

export type CardioForm = {
  dayOfWeek: number | null;
  type: string;
  durationMin: string;
};

export function cardioForm(
  c: PlannedCardioDto | null,
  day: number | null,
): CardioForm {
  return c
    ? {
        dayOfWeek: c.dayOfWeek,
        type: c.type,
        durationMin: String(c.durationMin),
      }
    : { dayOfWeek: day, type: "", durationMin: "" };
}

export function sameCardio(a: CardioForm, b: CardioForm): boolean {
  return (
    a.dayOfWeek === b.dayOfWeek &&
    a.type.trim() === b.type.trim() &&
    a.durationMin.trim() === b.durationMin.trim()
  );
}

/** Cardio requires a day; type and minutes by the shared cardio parser. */
export function cardioRequest(form: CardioForm): Parsed<PlannedCardioRequest> {
  const entry = parseCardioEntry({
    type: form.type,
    durationMin: form.durationMin,
  });
  const details: Record<string, string> = entry.ok ? {} : { ...entry.details };
  if (form.dayOfWeek === null) details.dayOfWeek = "Choose a day.";
  if (!entry.ok || form.dayOfWeek === null) return { ok: false, details };
  return {
    ok: true,
    value: { dayOfWeek: form.dayOfWeek, ...entry.value },
  };
}

/** "Bike · 20 min". */
export const cardioText = (c: Pick<PlannedCardioDto, "type" | "durationMin">) =>
  `${c.type} · ${c.durationMin} min`;

// ── Named weekdays (drafts only) ───────────────────────────────────────────

/**
 * An imported draft whose unscheduled sessions are named for weekdays: offer
 * those days (only an offer; the lifter accepts). Null when there's nothing
 * to offer.
 */
export function namedWeekdayOffer(block: MesocycleWeekDto): {
  text: string;
  moves: { sessionId: string; dayOfWeek: number }[];
} | null {
  if (block.status !== "draft") return null;
  if (block.week.some((s) => s !== null)) return null;
  const moves = weekdaysFromNames(block.unscheduled);
  if (moves.length === 0) return null;
  const days = moves.map((m) => dayName(m.dayOfWeek));
  const list =
    days.length === 1
      ? days[0]
      : `${days.slice(0, -1).join(", ")} and ${days[days.length - 1]}`;
  return {
    text: `Your sessions are named for ${list}. Put them on those days?`,
    moves,
  };
}

// ── Confirmations ──────────────────────────────────────────────────────────

export function removeSessionAlert(
  name: string,
  exerciseCount: number,
): { title: string; body: string } {
  return {
    title: `Remove ${name}?`,
    body: PLAN_BUILDER_COPY.removeSessionBody(exerciseCount, NOUN),
  };
}

export function removeExerciseAlert(
  exercise: string,
  session: string,
): { title: string; body: string } {
  return {
    title: `Remove ${exercise} from ${session}?`,
    body: BUILDER_COPY.removeExerciseBody,
  };
}

/** The draft's occupied-day prompt (RD-2): names both sessions. */
export function replaceDayAlert(
  dayOfWeek: number,
  occupant: string,
): { title: string; body: string } {
  return {
    title: PLAN_BUILDER_COPY.occupiedDayTitle(dayOfWeek, occupant),
    body: PLAN_BUILDER_COPY.replaceBody(occupant, NOUN),
  };
}
