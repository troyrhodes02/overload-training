import type { DashboardDto } from "../contracts/logging";

/**
 * Whether Today shows the goals section.
 *
 * Goals R42/R43 (design Screen 7) let goals fill the dashboard only when no
 * training action was pending. Overload 2.0 (A3, the owner-approved Today
 * order: mark and date, greeting, block card, workout card, Progress, Goals,
 * Recent) shows them under the workout on every state, so a pending or
 * in-progress workout no longer hides them. A missed-day prompt still keeps
 * the screen to itself until it is answered.
 */
export type DashboardKind = DashboardDto["kind"];

export function dashboardShowsGoals(kind: DashboardKind): boolean {
  return kind !== "missed_day";
}
