/**
 * Pitch 27C — the Plan Library's words and pure rules, shared by the web and
 * the iPhone (design §1). Import and Activate are never merged: importing
 * always says draft, and activating always names the block it replaces.
 *
 * Pure module: no Prisma import.
 */
import { addDays, formatPlanDate } from "./calendar";
import type { Readiness, ReadinessIssue } from "./readiness";

export const PLAN_LIBRARY_COPY = {
  title: "Plan Library",
  intro:
    "Every block you've kept. Only the active block drives your schedule. Activating another always asks first.",
  active: "Active",
  drafts: "Drafts",
  archived: "Archived",
  draftsHelp: "Saved, not started. Yours, copies, and blocks from friends.",
  archivedHelp:
    "Earlier and retired blocks. Open one to see what it held, or use it again as a new draft.",
  nothingActive: "Nothing is active. Activate a draft to start training it.",
  // A4b (design L1): the iPhone builds blocks too.
  empty: "No blocks yet. Build one, or add one a friend shares with you.",
  confirmTitle: "Activate this training block?",
  keep: "Keep current plan",
  activateNew: "Activate new block",
  activate: "Activate",
  starts: "Starts",
  addedTitle: "Added to your Plan Library",
  addedBody:
    "The imported block was saved as a draft. Your current training plan hasn't changed.",
  viewLibrary: "View in Plan Library",
  activateNow: "Activate now",
  duplicate: "Duplicate",
  duplicated: "Saved a copy as a draft.",
  useAgain: "Use again as a draft",
  archiveDraft: "Archive draft",
  archiveDraftTitle: "Archive this draft?",
  archiveDraftBody:
    "It moves to Archived. You can still open it and use it again.",
  archivedDraft: "Draft archived. It's under Archived.",
  stateNote: {
    draft: "Draft · not on your schedule until you activate it.",
    active: "Active · this block drives Today and your schedule.",
    archived:
      "Archived · read-only. Your logged workouts from it stay in History.",
  },
  notFound: "This block isn't available.",
} as const;

/** The confirmation's body, by whether another block is active (RD-7). */
export function activationBody(input: {
  next: string;
  current: string | null;
  startDate: string | null;
}): string[] {
  if (input.current) {
    return [
      `You're currently training with ${input.current}.`,
      `Activating ${input.next} will move your current block to Archived.`,
      "Your completed workouts and training history will remain intact.",
    ];
  }
  return [
    input.startDate
      ? `${input.next} becomes your current plan, starting ${formatPlanDate(input.startDate)}.`
      : `${input.next} becomes your current plan.`,
  ];
}

/** "Upper/Lower is active." plus where the previous block went. */
export function activatedMessage(next: string, current: string | null): string {
  return current
    ? `${next} is active. ${current} is in Archived.`
    : `${next} is active.`;
}

export function usedAgainMessage(name: string): string {
  return `Saved a new draft from ${name}. Pick a start date when you activate it.`;
}

/**
 * RD-8: what still stops activation once a start date is chosen in the
 * confirmation. A missing start date alone never blocks it.
 */
export function activationBlockers(readiness: Readiness): ReadinessIssue[] {
  return readiness.issues.filter((i) => i.code !== "start_date_missing");
}

export type StartDateOption = { iso: string; label: string };

/**
 * RD-3: the iPhone's start-date choices: today, tomorrow, and the next five
 * dates, plus the draft's own date when it is later than that. A past date
 * is never offered.
 */
export function startDateOptions(
  today: string,
  draftStart: string | null,
): StartDateOption[] {
  const options: StartDateOption[] = Array.from({ length: 7 }, (_, i) => {
    const iso = addDays(today, i);
    return {
      iso,
      label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : formatPlanDate(iso),
    };
  });
  if (draftStart && draftStart > options[options.length - 1].iso) {
    options.push({ iso: draftStart, label: formatPlanDate(draftStart) });
  }
  return options;
}

/** The default choice: the draft's own date when it isn't past, else today. */
export function defaultStartDate(
  today: string,
  draftStart: string | null,
): string {
  return draftStart && draftStart >= today ? draftStart : today;
}

/** "1 draft · 2 archived", or null when the library holds only the active block. */
export function libraryCountsLine(
  drafts: number,
  archived: number,
): string | null {
  const parts: string[] = [];
  if (drafts > 0) parts.push(`${drafts} ${drafts === 1 ? "draft" : "drafts"}`);
  if (archived > 0) parts.push(`${archived} archived`);
  return parts.length > 0 ? parts.join(" · ") : null;
}
