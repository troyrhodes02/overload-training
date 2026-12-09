import type {
  ActiveGoalDto,
  GoalBestDto,
  GoalContextDto,
  GoalHistoryDto,
} from "../contracts/goals";

/**
 * Goals' shared words (Overload 2.0 A4 spec §11, design.md §8 G1–G2): the
 * GoalCard and the goal pages say the same thing on the web and the iPhone.
 * Every number is the server's (the percent, the best session's e1RM and the
 * target e1RM, all from the one `estimateOneRepMax`); nothing here estimates,
 * rounds a load or compares.
 */

export const GOALS_COPY = {
  title: "Goals",
  newGoal: "New goal",
  history: "Goal history",
  emptyTitle: "No goals yet.",
  emptyBody: "Set a weight × reps target for a lift to track it here.",
  historyEmptyTitle: "No goal history yet.",
  historyEmptyBody: "Reached and archived goals appear here.",
  unmeasured: "No performance recorded yet",
  archived: "Archived",
  reached: "Goal reached",
  setNew: "Set a new goal",
  done: "Done",
  exerciseHistory: "Exercise history",
  archiveGoal: "Archive goal",
  best: "Best",
  target: "Target",
  goalSet: "Goal set",
} as const;

/** The ring's centre: the whole percent as one string ("86%"), or "—" (never 0%). */
export function goalRingLabel(percent: number | null): string {
  return percent === null ? "—" : `${percent}%`;
}

/** The ring in words (design.md §17): "86 percent of goal". */
export function goalRingSpoken(percent: number | null): string {
  return percent === null
    ? GOALS_COPY.unmeasured
    : `${percent} percent of goal`;
}

/** The ring's arc, 0–1; an unmeasured goal draws the track only. */
export function goalRingValue(percent: number | null): number {
  return percent === null ? 0 : Math.min(100, Math.max(0, percent)) / 100;
}

/**
 * The card's third line (design.md G1): "e1RM 228 of 263 lb", with the gym
 * for a machine goal ("· Northside Strength"), or "No performance recorded
 * yet" in its place.
 */
export function goalCardMeta(
  g: Pick<ActiveGoalDto, "best" | "targetE1rm" | "gymName">,
): string {
  const measured = g.best
    ? `e1RM ${g.best.e1rm} of ${g.targetE1rm} lb`
    : GOALS_COPY.unmeasured;
  return g.gymName ? `${measured} · ${g.gymName}` : measured;
}

/** An archived exercise or gym is marked with one neutral tag, never hidden. */
export function goalContextArchived(
  g: Pick<GoalContextDto, "exerciseArchived" | "gymArchived">,
): boolean {
  return g.exerciseArchived || g.gymArchived;
}

/**
 * The whole card as one spoken sentence (design.md §17): "Goal, Barbell
 * Bench Press, 225 pounds for 5, 86 percent of goal, e1RM 228 of 263 lb".
 */
export function goalCardSentence(g: ActiveGoalDto): string {
  const parts = [
    `Goal, ${g.exerciseName}`,
    `${g.targetWeightLbs} pounds for ${g.targetReps}`,
    goalRingSpoken(g.percent),
  ];
  if (g.best) parts.push(`e1RM ${g.best.e1rm} of ${g.targetE1rm} lb`);
  if (g.gymName) parts.push(`at ${g.gymName}`);
  if (g.exerciseArchived) parts.push("exercise archived");
  if (g.gymArchived) parts.push("gym archived");
  return parts.join(", ");
}

/**
 * A goal's heading line (design.md G2): "Barbell Bench Press · Northside
 * Strength · set Nov 2".
 */
export function goalDetailLine(
  g: Pick<GoalContextDto, "exerciseName" | "gymName" | "createdLabel">,
): string {
  return [g.exerciseName, g.gymName, `set ${g.createdLabel}`]
    .filter(Boolean)
    .join(" · ");
}

/** The Best row (design.md G2): "228 lb e1RM · from 180 × 8 · Dec 3". */
export function goalBestLine(best: GoalBestDto): string {
  return `${best.e1rm} lb e1RM · from ${best.weightLbs} × ${best.reps} · ${best.dateLabel}`;
}

/** The Target row: "263 lb e1RM". */
export function goalTargetLine(targetE1rm: number): string {
  return `${targetE1rm} lb e1RM`;
}

/** "Reached Nov 3, 2026" or "Archived Nov 3, 2026". */
export function goalOutcomeLine(
  g: Pick<GoalHistoryDto, "outcome" | "archivedLabel">,
): string {
  return `${g.outcome === "completed" ? "Reached" : "Archived"} ${g.archivedLabel}`;
}

/**
 * A goal-history row (design.md G2, "Exercise · target · outcome"): the
 * title names the lift (and the gym of a machine goal), the subtitle the
 * target and outcome.
 */
export function goalHistoryRow(g: GoalHistoryDto): {
  title: string;
  subtitle: string;
} {
  return {
    title: g.gymName ? `${g.exerciseName} · ${g.gymName}` : g.exerciseName,
    subtitle: `${g.targetLabel} · ${goalOutcomeLine(g)}`,
  };
}

/** The scope footnote under an active goal's numbers (the shipped words). */
export function goalScopeFootnote(g: Pick<GoalContextDto, "gymName">): string {
  return g.gymName
    ? `Only sessions at ${g.gymName} count toward this goal. Epley estimate, same as the trend.`
    : "Best session across all gyms. Epley estimate, same as the trend.";
}
