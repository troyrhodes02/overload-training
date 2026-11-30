import type { Account } from "@/lib/data/account";
import { createGym } from "@/lib/gyms/gyms";
import { resolveMissedDay } from "@/lib/logging/missed-days";
import { activateMesocycle } from "@/lib/plan/mesocycles";
import {
  rescheduleWorkout,
  skipUpcomingWorkout,
} from "@/lib/logging/schedule-adjustments";
import { startOrResumeWorkout } from "@/lib/logging/sessions";
import { addDays, isoWeekday, todayIso } from "@overload/shared/plan/calendar";
import { defaultAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import { outcomeCode, overlapWrites } from "./support/overlap";
import {
  createActiveTestMesocycle,
  createReadyDraft,
  createTestExercise,
  createTestSession,
  createTestSessionExercise,
} from "./support/plan-factories";

/**
 * A workout start and a skip, missed-day answer, or move of the SAME planned
 * day run one after the other (post-TestFlight cleanup; the release record's
 * "skip/start race").
 *
 * Each case holds one write's transaction open and sends the other, so the
 * order is fixed rather than left to timing. Before the fix:
 *   - a start that waited for a skip read the week as it was BEFORE the skip
 *     committed (its lock and its read were one statement, with one
 *     snapshot), so the day ended up both skipped and trained;
 *   - a missed-day answer took no lock at all, so it and a "log it late"
 *     start of the same day both succeeded in either order.
 * Now the second write waits, then sees the first and is refused.
 */

const p = () => getTestPrisma();
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

let account: Account;
let today: string;

beforeEach(async () => {
  account = await defaultAccount();
  today = todayIso(account.timeZone);
});

/**
 * An active block starting `startOffset` days from today, with one session per
 * entry on the weekday of today + offset, built in one sitting so every
 * occurrence counts.
 */
async function plan(
  startOffset: number,
  sessions: Record<string, number>,
): Promise<{
  mesocycleId: string;
  gymId: string;
  s: Record<string, { sessionId: string; scheduledFor: string }>;
}> {
  const meso = await createActiveTestMesocycle({
    startDate: d(addDays(today, startOffset)),
    lengthWeeks: 4,
    deloadEveryWeeks: 4,
  });
  const exercise = await createTestExercise({ equipmentType: "barbell" });
  const s: Record<string, { sessionId: string; scheduledFor: string }> = {};
  for (const [name, offset] of Object.entries(sessions)) {
    const scheduledFor = addDays(today, offset);
    const session = await createTestSession(meso.id, {
      name,
      dayOfWeek: isoWeekday(scheduledFor),
    });
    await createTestSessionExercise(session.id, exercise.id, {
      plannedSets: 1,
    });
    s[name] = { sessionId: session.id, scheduledFor };
  }
  const gymId = (await createGym(account, { name: "Home" })).id;
  return { mesocycleId: meso.id, gymId, s };
}

async function counts(mesocycleId: string) {
  return {
    resolutions: await p().missedDayResolution.count({
      where: { mesocycleId },
    }),
    workouts: await p().loggedSession.count({ where: { mesocycleId } }),
  };
}

describe("skip ahead and start the same workout", () => {
  it("a start sent while the skip is saving waits, then is refused", async () => {
    const w = await plan(0, { Pull: 0 });
    const r = await overlapWrites(
      account,
      (tx) =>
        skipUpcomingWorkout(
          account,
          { mesocycleId: w.mesocycleId, ...w.s.Pull },
          tx,
        ),
      () => startOrResumeWorkout(account, { ...w.s.Pull, gymId: w.gymId }),
    );
    expect([r.waited, r.settledWhileOpen, outcomeCode(r)]).toEqual([
      true,
      false,
      "invalid_state_transition",
    ]);
    expect(await counts(w.mesocycleId)).toEqual({
      resolutions: 1,
      workouts: 0,
    });
  });

  it("a skip sent while the start is saving waits, then is refused", async () => {
    const w = await plan(0, { Pull: 0 });
    const r = await overlapWrites(
      account,
      (tx) =>
        startOrResumeWorkout(account, { ...w.s.Pull, gymId: w.gymId }, tx),
      () =>
        skipUpcomingWorkout(account, {
          mesocycleId: w.mesocycleId,
          ...w.s.Pull,
        }),
    );
    expect([r.waited, r.settledWhileOpen, outcomeCode(r)]).toEqual([
      true,
      false,
      "invalid_state_transition",
    ]);
    expect(await counts(w.mesocycleId)).toEqual({
      resolutions: 0,
      workouts: 1,
    });
  });
});

describe("move and start the same workout", () => {
  it("a start sent while today's workout moves to tomorrow waits, then is refused", async () => {
    const w = await plan(0, { Pull: 0 });
    const r = await overlapWrites(
      account,
      (tx) =>
        rescheduleWorkout(
          account,
          {
            mesocycleId: w.mesocycleId,
            ...w.s.Pull,
            from: today,
            to: addDays(today, 1),
            occupant: null,
          },
          tx,
        ),
      () => startOrResumeWorkout(account, { ...w.s.Pull, gymId: w.gymId }),
    );
    // The workout now waits for tomorrow, so today's start is refused.
    expect([r.waited, r.settledWhileOpen, outcomeCode(r)]).toEqual([
      true,
      false,
      "validation_error",
    ]);
    expect((await counts(w.mesocycleId)).workouts).toBe(0);
  });
});

describe("answer a missed day and log it late", () => {
  it("a late start sent while the day is being skipped waits, then is refused", async () => {
    const w = await plan(-1, { Pull: -1 });
    const r = await overlapWrites(
      account,
      (tx) =>
        resolveMissedDay(
          account,
          {
            mesocycleId: w.mesocycleId,
            missedOn: w.s.Pull.scheduledFor,
            outcome: "skipped",
          },
          tx,
        ),
      () => startOrResumeWorkout(account, { ...w.s.Pull, gymId: w.gymId }),
    );
    expect([r.waited, r.settledWhileOpen, outcomeCode(r)]).toEqual([
      true,
      false,
      "invalid_state_transition",
    ]);
    expect(await counts(w.mesocycleId)).toEqual({
      resolutions: 1,
      workouts: 0,
    });
  });

  it("a skip sent while the late workout is starting waits, then is refused", async () => {
    const w = await plan(-1, { Pull: -1 });
    const r = await overlapWrites(
      account,
      (tx) =>
        startOrResumeWorkout(account, { ...w.s.Pull, gymId: w.gymId }, tx),
      () =>
        resolveMissedDay(account, {
          mesocycleId: w.mesocycleId,
          missedOn: w.s.Pull.scheduledFor,
          outcome: "skipped",
        }),
    );
    // Logged now, so it is no longer a missed day to answer.
    expect([r.waited, r.settledWhileOpen, outcomeCode(r)]).toEqual([
      true,
      false,
      "validation_error",
    ]);
    expect(await counts(w.mesocycleId)).toEqual({
      resolutions: 0,
      workouts: 1,
    });
  });

  it("a shift sent while the late workout is starting waits, then is refused", async () => {
    const w = await plan(-1, { Pull: -1 });
    const r = await overlapWrites(
      account,
      (tx) =>
        startOrResumeWorkout(account, { ...w.s.Pull, gymId: w.gymId }, tx),
      () =>
        resolveMissedDay(account, {
          mesocycleId: w.mesocycleId,
          missedOn: w.s.Pull.scheduledFor,
          outcome: "shifted",
        }),
    );
    expect([r.waited, r.settledWhileOpen, outcomeCode(r)]).toEqual([
      true,
      false,
      "validation_error",
    ]);
    expect(await counts(w.mesocycleId)).toEqual({
      resolutions: 0,
      workouts: 1,
    });
  });
});

describe("archive the block and start one of its workouts (PR #406 review)", () => {
  it("a start sent while another block is being activated waits, then is refused", async () => {
    const w = await plan(0, { Pull: 0 });
    const next = await createReadyDraft();
    const r = await overlapWrites(
      account,
      // Activating the draft archives the current block in the same
      // transaction.
      (tx) =>
        activateMesocycle(
          account,
          { mesocycleId: next.mesocycle.id, expectedActiveId: w.mesocycleId },
          tx,
        ),
      () => startOrResumeWorkout(account, { ...w.s.Pull, gymId: w.gymId }),
    );
    expect([r.waited, r.settledWhileOpen, outcomeCode(r)]).toEqual([
      true,
      false,
      "validation_error",
    ]);
    expect((await counts(w.mesocycleId)).workouts).toBe(0);
  });
});
