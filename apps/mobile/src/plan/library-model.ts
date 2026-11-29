import type {
  MesocycleSummaryDto,
  MesocycleWeekDto,
  SessionSummaryDto,
} from "@overload/shared/contracts/plan";
import { dayName, formatPlanDate } from "@overload/shared/plan/calendar";
import { readinessIssueMessage } from "@overload/shared/plan/readiness";
import { activationBlockers } from "@overload/shared/plan/library";
import { dateRangeLine } from "./plan-model";

/**
 * Pitch 27C L1/L2 words (design §3.7, §3.8). Pure: everything here formats
 * what the server decided.
 */

export const STATUS_LABEL = {
  active: "Active",
  draft: "Draft",
  archived: "Archived",
} as const;

/** The one line under a library row's name. */
export function libraryRowMeta(m: MesocycleSummaryDto): string {
  if (m.status === "draft") {
    const n = draftBlockerCount(m);
    const state =
      n === 0
        ? "Ready to activate"
        : `${n} ${n === 1 ? "item" : "items"} to finish on the web`;
    return m.startDate
      ? `${state} · starts ${formatPlanDate(m.startDate)}`
      : state;
  }
  return dateRangeLine(m) ?? (m.status === "archived" ? "Never activated" : "");
}

/**
 * Review NB3 (RD-8): a missing start date is chosen while activating, so it
 * isn't an item to finish. Readiness counts it exactly once when there is no
 * start date.
 */
export function draftBlockerCount(m: MesocycleSummaryDto): number {
  return Math.max(0, m.issueCount - (m.startDate ? 0 : 1));
}

export function libraryRowLabel(m: MesocycleSummaryDto): string {
  return [m.name, STATUS_LABEL[m.status].toLowerCase(), libraryRowMeta(m)]
    .filter(Boolean)
    .join(", ");
}

export function blockMetaLines(b: MesocycleWeekDto): string[] {
  const range = dateRangeLine(b);
  return [
    range ??
      (b.startDate
        ? `Starts ${formatPlanDate(b.startDate)}`
        : "No start date yet"),
    `${b.lengthWeeks} ${b.lengthWeeks === 1 ? "week" : "weeks"} · deload every ${b.deloadEveryWeeks === 1 ? "week" : `${b.deloadEveryWeeks} weeks`}`,
    `${b.splitLabel} · ${b.sessionCount} ${b.sessionCount === 1 ? "workout" : "workouts"}`,
  ];
}

/** The block's workouts by weekday, then the unscheduled ones. */
export function blockWorkouts(b: MesocycleWeekDto): {
  scheduled: { day: string; session: SessionSummaryDto }[];
  unscheduled: SessionSummaryDto[];
} {
  return {
    scheduled: b.week.flatMap((s, i) =>
      s ? [{ day: dayName(i + 1), session: s }] : [],
    ),
    unscheduled: b.unscheduled,
  };
}

/** RD-8, RD-10: what stops activation here, said once, pointed at the web. */
export function activationBlockedLine(b: MesocycleWeekDto): string | null {
  const blockers = activationBlockers(b.readiness);
  if (blockers.length === 0) return null;
  const n = blockers.length;
  return `Finish ${n} ${n === 1 ? "item" : "items"} on the web first. ${readinessIssueMessage(blockers[0])}`;
}
