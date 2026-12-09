import type { Prisma } from "@prisma/client";
import { toIsoDate } from "@overload/shared/plan/calendar";
import type { WorkingSet } from "@overload/shared/progression/engine";
import {
  performanceWeek,
  splitWorkingSets,
  type StrengthPerformance,
} from "@overload/shared/progression/history";

/**
 * The strength facts of one logged exercise, as every strength read takes
 * them: its date (the occurrence's `scheduledFor`), effective week and
 * scheduled-deload flag, gym, and working and extra sets. One mapping for the
 * engine's rows (`gatherRows`), the open-ended rows (`gatherOpenEndedRows`)
 * and the Today Spotlight's new-best flags, so they can never read the same
 * sets differently (OVE-352 review). Pure: the caller reads the row through
 * the account-scoped client; nothing here computes a call or a Pro value.
 */
export type LoggedExerciseFacts = {
  id: string;
  gymId: string | null;
  /** The copied plan's set count; null for an open-ended exercise. */
  plannedSets: number | null;
  /** In set-number order. */
  sets: {
    setNumber: number;
    weightLbs: Prisma.Decimal | null;
    reps: number;
    rir: number | null;
  }[];
  loggedSession: {
    scheduledFor: Date;
    mesocycle: { startDate: Date | null; deloadEveryWeeks: number } | null;
  };
};

export function strengthFactsOf(le: LoggedExerciseFacts): {
  week: number;
  perf: StrengthPerformance;
  extraSets: WorkingSet[];
} {
  const dateIso = toIsoDate(le.loggedSession.scheduledFor);
  const meso = le.loggedSession.mesocycle;
  const { week, scheduledDeload } = performanceWeek(
    meso
      ? {
          startDateIso: meso.startDate ? toIsoDate(meso.startDate) : null,
          deloadEveryWeeks: meso.deloadEveryWeeks,
        }
      : null,
    dateIso,
    { openEnded: le.plannedSets === null },
  );
  const { workingSets, extraSets } = splitWorkingSets(
    le.sets.map((s) => ({
      setNumber: s.setNumber,
      weightLbs: s.weightLbs === null ? null : Number(s.weightLbs),
      reps: s.reps,
      rir: s.rir,
    })),
    le.plannedSets,
  );
  return {
    week,
    perf: {
      loggedExerciseId: le.id,
      dateIso,
      scheduledDeload,
      gymId: le.gymId,
      workingSets,
    },
    extraSets,
  };
}
