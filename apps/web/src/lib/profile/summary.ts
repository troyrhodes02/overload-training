import "server-only";
import type { Account } from "@/lib/data/account";
import { countFriends } from "@/lib/data/social-access";
import { listLoggedExercises } from "@/lib/progression/logged-exercise-list";
import {
  achievementsOf,
  blockFinishedOn,
} from "@overload/shared/profile/achievements";
import { selectHighlights } from "@overload/shared/profile/highlights";
import {
  isoDateInZone,
  toIsoDate,
  todayIso,
} from "@overload/shared/plan/calendar";
import type { ProfileSummaryDto } from "@overload/shared/contracts/profile";

export type { ProfileSummaryDto } from "@overload/shared/contracts/profile";

/**
 * Overload 2.0 B — your own profile's summary (spec §8.1; RD-B-1, RD-B-4,
 * RD-B-6, RD-B-41, RD-B-43). Owner-only and computed on every read: the
 * counts, the achievements, finished workouts per block and the Highlights
 * come from the acting account's own rows through its scoped client, and the
 * Friends count from `countFriends`, the one social-access read, which
 * returns a number only. Nothing is stored or cached, and nothing is written.
 *
 * It resolves no entitlement and reads no Pro value: Highlights come from the
 * History → Exercises list read WITHOUT calls (A6 RD-A6-45), so the answer is
 * the same on every plan state, including a plan check that fails.
 */
export async function getProfileSummary(
  account: Account,
): Promise<ProfileSummaryDto> {
  const [finished, goals, blocks, list, friends] = await Promise.all([
    // Finished workouts in training order: scheduledFor, then completedAt,
    // then id (RD-B-9). Planned and Wing-It alike; no cardio, no in-progress.
    account.db.loggedSession.findMany({
      where: { status: "complete" },
      select: { id: true, scheduledFor: true, mesocycleId: true },
      orderBy: [{ scheduledFor: "asc" }, { completedAt: "asc" }, { id: "asc" }],
    }),
    // Goals reached: completion is stored and never reverts (§6.2), and is
    // dated by archivedAt (the database requires it on every archived goal).
    // The count and the goal achievements are this one set (RD-B-65). No
    // deletedAt filter: history never hides an archived exercise.
    account.db.goal.findMany({
      where: {
        status: "archived",
        archiveReason: "completed",
        archivedAt: { not: null },
      },
      select: {
        id: true,
        targetWeightLbs: true,
        targetReps: true,
        archivedAt: true,
        exercise: { select: { name: true } },
        gym: { select: { name: true } },
      },
    }),
    // Blocks that can be finished: started (a start date) and not a draft.
    account.db.mesocycle.findMany({
      where: {
        status: { in: ["active", "archived"] },
        startDate: { not: null },
      },
      select: {
        id: true,
        name: true,
        status: true,
        startDate: true,
        lengthWeeks: true,
      },
    }),
    listLoggedExercises(account, { calls: false }),
    countFriends(account),
  ]);

  const today = todayIso(account.timeZone);
  const workouts = finished.map((w) => ({
    id: w.id,
    dateIso: toIsoDate(w.scheduledFor),
    mesocycleId: w.mesocycleId,
  }));

  const blockWorkouts: Record<string, number> = {};
  const datesByBlock = new Map<string, string[]>();
  for (const w of workouts) {
    if (w.mesocycleId === null) continue; // Wing-It belongs to no block
    blockWorkouts[w.mesocycleId] = (blockWorkouts[w.mesocycleId] ?? 0) + 1;
    const dates = datesByBlock.get(w.mesocycleId);
    if (dates) dates.push(w.dateIso);
    else datesByBlock.set(w.mesocycleId, [w.dateIso]);
  }

  const blocksFinished = blocks.flatMap((b) => {
    const dateIso = blockFinishedOn(
      {
        status: b.status,
        startDate: b.startDate ? toIsoDate(b.startDate) : null,
        lengthWeeks: b.lengthWeeks,
      },
      datesByBlock.get(b.id) ?? [],
      today,
    );
    return dateIso ? [{ mesocycleId: b.id, blockName: b.name, dateIso }] : [];
  });

  // A goal's achievement is dated by archivedAt in the account's time zone.
  const goalsReached = goals.flatMap((g) =>
    g.archivedAt
      ? [
          {
            goalId: g.id,
            exerciseName: g.exercise.name,
            gymName: g.gym?.name ?? null,
            targetWeightLbs: Number(g.targetWeightLbs),
            targetReps: g.targetReps,
            dateIso: isoDateInZone(g.archivedAt, account.timeZone),
          },
        ]
      : [],
  );

  return {
    counts: {
      workouts: workouts.length,
      friends,
      goalsReached: goalsReached.length,
    },
    achievements: achievementsOf({
      finished: workouts.map(({ id, dateIso }) => ({ id, dateIso })),
      goalsReached,
      blocksFinished,
    }),
    blockWorkouts,
    highlights: selectHighlights(list.exercises),
  };
}
