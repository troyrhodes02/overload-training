import type { PlanBlockDto } from "../contracts/plan";
import { formatPlanDate } from "./calendar";

/**
 * The active block's lines, one wording for the phone's Plan and the web's
 * (OVE-341). Pure: the server decided the position and the deload weeks.
 */

/** "Week 3 of 6", "Week 5 of 6 · Deload week", "Starts Mon, Dec 1", "Ended Sun, Nov 30". */
export function positionLine(block: PlanBlockDto): string {
  const p = block.position;
  if (p.kind === "upcoming") return `Starts ${formatPlanDate(p.startsOn)}`;
  if (p.kind === "ended") return `Ended ${formatPlanDate(p.endedOn)}`;
  const base = `Week ${p.week} of ${block.summary.lengthWeeks}`;
  return p.scheduledDeloadWeek ? `${base} · Deload week` : base;
}

/** "Deload every 5 weeks · week 5", or "No deload week in this block". */
export function cadenceLine(block: PlanBlockDto): string {
  const n = block.summary.deloadEveryWeeks;
  if (block.deloadWeeks.length === 0) return "No deload week in this block";
  const every = `Deload every ${n} ${n === 1 ? "week" : "weeks"}`;
  const weeks = block.deloadWeeks;
  return `${every} · ${weeks.length === 1 ? "week" : "weeks"} ${weeks.join(", ")}`;
}
