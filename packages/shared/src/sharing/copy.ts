/**
 * Friends & Workout Sharing words (Pitch 27 design.md), shared so the web and
 * the iPhone say exactly the same thing. Plain, calm, and explicit about what
 * is and isn't shared (design principle 1).
 *
 * Pure: no database, framework, or server dependency.
 */
import type { WorkoutShareKindValue } from "../enums";
import { SHARE_LIFETIME_DAYS, SHARE_MAX_LIVE_PER_ACCOUNT } from "./limits";

export const SHARE_KIND_LABEL: Record<WorkoutShareKindValue, string> = {
  template: "Template",
  structure: "Structure",
  block: "Training block",
};

export const SHARE_COPY = {
  shareTemplate: "Share",
  shareStructure: "Share workout structure",
  dialogTitle: "Share this workout",
  linkLabel: "Link",
  codeLabel: "Code",
  copyLink: "Copy link",
  copyCode: "Copy code",
  copied: "Copied",
  shareLink: "Share link…",
  done: "Done",
  stop: "Stop sharing",
  keep: "Keep",
  stopConfirmTitle: "Stop sharing this link?",
  stopConfirmBody: "People who already added it keep their copy.",
  stopped:
    "This link no longer works. Anyone who already added it keeps their copy.",
  createFailed: "Couldn't create a link. Nothing was shared.",
  emptySession: "Add an exercise to share this workout.",
  previewEyebrow: "Shared workout",
  previewTemplate: "Someone shared this workout template.",
  previewStructure:
    "Someone shared the structure of a workout they did. Their numbers aren't included.",
  own: "You shared this workout.",
  addToPlan: "Add to my plan",
  addToPlanHelp:
    "Adds an independent copy to a block you choose. Nothing in your plan is replaced.",
  customNote: "Custom exercises are added to your library.",
  block: "Block",
  newBlock: "A new draft block",
  day: "Day",
  notScheduled: "Not on the schedule",
  record: "Record my workout",
  recordHelp:
    "Logs a new workout in your account with these exercises. Every weight, rep, and RIR starts empty — you enter your own.",
  date: "Date",
  gym: "Gym",
  noGym: "No gyms yet.",
  addGymFirst: "Add a gym first",
  invalid: "This link isn't valid. Check the link or code.",
  unavailable: "This shared workout is no longer available.",
  changed: "This shared workout was updated. Review it and try again.",
  exerciseUnavailable:
    "One exercise in this workout isn't available anymore, so it can't be added.",
  openTitle: "Open a shared workout",
  openHelp: "Paste the link or code someone sent you.",
  openField: "Link or code",
  open: "Open",
  openInvalid: "Enter a share link or a 20-character code.",
  // Overload 2.0 A4 (design §11): the inbox's More ways to share group, on
  // both clients (the iPhone's shipped words, now shared).
  moreWays: "More ways to share",
  openLinkOrCode: "Open a link or code",
  openLinkOrCodeHelp: "Paste a link or code someone sent you",
  linksShared: "Links you've shared",
  listTitle: "Shared workouts",
  listHelp:
    "Links you've shared. Anyone with a link can add their own copy until it expires or you stop sharing.",
  listEmpty: "You haven't shared any workouts.",
  addedNotice: (block: string) => `Added to ${block}.`,
  capReached: `You have ${SHARE_MAX_LIVE_PER_ACCOUNT} shared links. Stop sharing one to share another.`,
  // Pitch 27B: the three share actions (design W4/N9) and blocks.
  sendInOverload: "Send in Overload",
  shareVia: "Share via…",
  linkCopied: "Link copied",
  messageCopied: "Message copied",
  copyFailed: "Couldn't copy. Use Share via… instead.",
  stopSharingHelp:
    "Stops this link from working. Copies people already added stay theirs.",
  shareBlock: "Share block",
  blockDialogTitle: "Share this block",
  previewBlock:
    "Someone shared a training block: its days, workouts, exercises, sets, and rep ranges. Their numbers aren't included.",
  addBlock: "Add block to my plan",
  addBlockHelp: "Adds a new draft block. Your current block isn't changed.",
  blockAdded: (name: string) => `Added ${name} as a draft block.`,
  openBlock: "Open the block",
  emptyBlock: "Add a workout with exercises to share this block.",
  notScheduledDay: "Not on the schedule",
  cardioLine: (type: string, minutes: number) =>
    `Cardio · ${type} · ${minutes} min`,
} as const;

/** "4 workouts · 5 weeks". */
export function blockSummaryLine(block: {
  sessions: { exercises: unknown[] }[];
  lengthWeeks: number;
}): string {
  const n = block.sessions.length;
  return `${n} ${n === 1 ? "workout" : "workouts"} · ${block.lengthWeeks} ${block.lengthWeeks === 1 ? "week" : "weeks"}`;
}

/** The dialog's explanation, by kind. */
export function shareExplanation(kind: WorkoutShareKindValue): string {
  if (kind === "block")
    return `Anyone you send this to can preview the whole block and add it as their own draft block. They can't see your plan, history, or numbers. The link works for ${SHARE_LIFETIME_DAYS} days.`;
  const lead =
    kind === "structure" ? "Your weights, reps, and RIR aren't shared. " : "";
  const action =
    kind === "template" ? "add their own copy" : "log their own numbers";
  return `${lead}Anyone you send this to can preview the workout and ${action}. They can't see your plan, history, or numbers. The link works for ${SHARE_LIFETIME_DAYS} days.`;
}

/** "5 exercises · sets and rep ranges" / "4 exercises · set counts only". */
export function shareSummaryLine(
  kind: WorkoutShareKindValue,
  exerciseCount: number,
): string {
  const n = `${exerciseCount} ${exerciseCount === 1 ? "exercise" : "exercises"}`;
  return `${n} · ${kind === "template" ? "sets and rep ranges" : "set counts only"}`;
}

/** A preview row's trailing value: "3 × 6–8", "3 × 10", or "3 sets". */
export function sharedSchemeLine(e: {
  sets: number;
  repRange: { min: number; max: number } | null;
}): string {
  if (!e.repRange) return `${e.sets} ${e.sets === 1 ? "set" : "sets"}`;
  const reps =
    e.repRange.min === e.repRange.max
      ? `${e.repRange.min}`
      : `${e.repRange.min}–${e.repRange.max}`;
  return `${e.sets} × ${reps}`;
}

/** A preview row spoken: "Barbell Bench Press, 3 sets of 6 to 8 reps". */
export function sharedRowLabel(e: {
  name: string;
  sets: number;
  repRange: { min: number; max: number } | null;
  custom: boolean;
}): string {
  const sets = `${e.sets} ${e.sets === 1 ? "set" : "sets"}`;
  const reps = e.repRange
    ? e.repRange.min === e.repRange.max
      ? ` of ${e.repRange.min} reps`
      : ` of ${e.repRange.min} to ${e.repRange.max} reps`
    : "";
  return `${e.name}${e.custom ? ", custom exercise" : ""}, ${sets}${reps}`;
}

/**
 * The message Share via… carries (Pitch 27B RD-35): the intro, the link, and
 * the code on their own lines, so a messaging app shows a tappable link.
 */
export function shareSheetMessage(
  url: string,
  formattedCode: string,
  kind: WorkoutShareKindValue = "template",
): string {
  const what = kind === "block" ? "a training block" : "a workout";
  return `Here's ${what} from Overload:\n\n${url}\n\nCode: ${formattedCode}`;
}

/** "Expires Dec 28" from an ISO timestamp, in the viewer's zone. */
export function shareExpiryLine(
  expiresAtIso: string,
  timeZone?: string,
): string {
  const d = new Date(expiresAtIso);
  const label = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(timeZone ? { timeZone } : {}),
  });
  return `Expires ${label}`;
}
