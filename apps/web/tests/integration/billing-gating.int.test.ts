import { getTestPrisma } from "./support/db";
import { plannedOccurrence } from "./support/planned";
import {
  createTestExercise,
  createTestMesocycle,
} from "./support/plan-factories";
import {
  getPlannedProgression,
  getOccurrenceProgression,
  getSessionProgressionSummary,
} from "@/lib/progression/queries";
import { getExerciseHistory } from "@/lib/progression/history-queries";
import type { Account } from "@/lib/data/account";
import { createTestAccount } from "./support/accounts";
import { getWorkoutView } from "@/lib/views/workout";
import { getTodayView } from "@/lib/views/today";
import { listLoggedExercises } from "@/lib/progression/logged-exercise-list";
import { loadExercisePage } from "@/app/(app)/history/exercises/load";

/**
 * Plans, Billing & Promo Codes — server-enforced Pro access (AC-2, spec §14.3).
 * The ENFORCEMENT is in the query layer: a Free account that calls the read
 * path DIRECTLY receives the withheld DTO (Pro fields null + `locked`), never a
 * Pro value. A Pro account (open-ended comp) gets the real call. Identical
 * logged history both ways — only the entitlement differs — so the difference
 * is the gate, not the data.
 */

const TOP = [8, 8, 8];

async function progressScenario(account: Account) {
  const p = getTestPrisma();
  const meso = await createTestMesocycle({
    status: "active",
    userId: account.userId,
  });
  const ex = await createTestExercise({
    equipmentType: "barbell",
    userId: account.userId,
  });
  let done = { loggedSessionId: "", loggedExerciseId: "" };
  for (const [i, date] of ["2026-11-02", "2026-11-09"].entries()) {
    const ls = await p.loggedSession.create({
      data: {
        userId: account.userId,
        mesocycleId: meso.id,
        performedOn: new Date(`${date}T12:00:00Z`),
        scheduledFor: new Date(`${date}T00:00:00Z`),
        status: "complete",
      },
    });
    const le = await p.loggedExercise.create({
      data: {
        userId: account.userId,
        loggedSessionId: ls.id,
        exerciseId: ex.id,
        plannedExerciseId: ex.id,
        plannedSets: 3,
        targetRepMin: 6,
        targetRepMax: 8,
      },
    });
    for (let n = 0; n < TOP.length; n++) {
      await p.loggedSet.create({
        data: {
          userId: account.userId,
          loggedExerciseId: le.id,
          setNumber: n + 1,
          weightLbs: 185,
          reps: TOP[n],
          createdAt: new Date(`2025${date.slice(4)}T12:0${n}:00Z`),
        },
      });
    }
    if (i === 1) done = { loggedSessionId: ls.id, loggedExerciseId: le.id };
  }
  return { exId: ex.id, done };
}

describe("a Pro account receives the real progression call", () => {
  let account: Account;
  beforeEach(async () => {
    account = await createTestAccount("UTC", undefined, { entitlement: "pro" });
  });

  it("planned list, session summary, and exercise history all carry the Pro result", async () => {
    const { exId, done } = await progressScenario(account);

    const planned = await getPlannedProgression(
      account,
      await plannedOccurrence(account, exId),
      {
        scheduledDeloadWeek: false,
      },
    );
    expect(planned.tag).toBe("progress");
    expect(planned.recommendation).not.toBeNull();
    expect(planned.suggestion).not.toBeNull();
    expect(planned.locked).toBeNull();

    const summary = (await getSessionProgressionSummary(
      account,
      done.loggedSessionId,
    ))!;
    expect(summary.locked).toBeNull();
    expect(summary.exercises[0].tag).toBe("progress");
    expect(summary.exercises[0].recommendation).not.toBeNull();

    const history = (await getExerciseHistory(account, exId))!;
    expect(history.locked).toBeNull();
    expect(history.next?.kind).toBe("call");
    expect(
      history.records?.kind === "loaded" && history.records.bestE1rm,
    ).not.toBeNull();
    expect(history.trend.e1rm).not.toBeNull();
    expect(history.sessions.rows[0].call).not.toBe("none");

    // The live workout card (mid-session) carries the real call too.
    const occurrence = (await getOccurrenceProgression(
      account,
      done.loggedExerciseId,
    ))!;
    expect(occurrence.locked).toBeNull();
    expect(occurrence.tag).toBe("progress");
    expect(occurrence.recommendation).not.toBeNull();
    expect(occurrence.suggestion).not.toBeNull();
  });
});

describe("a Free account cannot obtain a Pro result through the read path", () => {
  let account: Account;
  beforeEach(async () => {
    account = await createTestAccount("UTC", undefined, {
      entitlement: "none",
    });
  });

  it("planned list withholds the call and marks it locked", async () => {
    const { exId } = await progressScenario(account);
    const planned = await getPlannedProgression(
      account,
      await plannedOccurrence(account, exId),
      {
        scheduledDeloadWeek: false,
      },
    );
    expect(planned.tag).toBeNull();
    expect(planned.recommendation).toBeNull();
    expect(planned.suggestion).toBeNull();
    expect(planned.hasTrend).toBe(false);
    expect(planned.locked).toBe("progression_insights");
  });

  it("the live workout card withholds the call, suggestion, and RIR effect", async () => {
    // The mid-session logging card (getOccurrenceProgression) is the one Pro
    // read the earlier suite didn't cover; a dropped gate here would leak live
    // progress/deload tags and recommendations to a Free lifter each set.
    const { done } = await progressScenario(account);
    const occurrence = (await getOccurrenceProgression(
      account,
      done.loggedExerciseId,
    ))!;
    expect(occurrence.locked).toBe("progression_insights");
    expect(occurrence.tag).toBeNull();
    expect(occurrence.recommendation).toBeNull();
    expect(occurrence.suggestion).toBeNull();
    expect(occurrence.rirEffect).toBeNull();
  });

  it("session summary withholds every exercise's call", async () => {
    const { done } = await progressScenario(account);
    const summary = (await getSessionProgressionSummary(
      account,
      done.loggedSessionId,
    ))!;
    expect(summary.locked).toBe("progression_insights");
    for (const e of summary.exercises) {
      expect(e.tag).toBeNull();
      expect(e.recommendation).toBeNull();
      expect(e.suggestion).toBeNull();
    }
  });

  it("exercise history withholds the call, e1RM estimate, trends, and per-session calls but keeps plain history", async () => {
    const { exId } = await progressScenario(account);
    const history = (await getExerciseHistory(account, exId))!;
    expect(history.locked).toBe("progression_insights");
    expect(
      history.next?.kind === "call" ? history.next.recommendation : "n/a",
    ).toBeNull();
    expect(
      history.records?.kind === "loaded" ? history.records.bestE1rm : "n/a",
    ).toBeNull();
    expect(history.trend.e1rm).toBeNull();
    expect(history.trend.weight).toBeNull();
    // Free keeps the plain session history and the best/heaviest set.
    expect(history.sessions.rows.length).toBeGreaterThan(0);
    expect(history.sessions.rows.every((r) => r.call === "none")).toBe(true);
    expect(
      history.records?.kind === "loaded"
        ? history.records.bestSet.weightLbs
        : 0,
    ).toBe(185);
  });
});

/**
 * Overload 2.0 A6 (spec §15): every page builder the web now reads through,
 * including the paths it takes while the plan is unknown, gives a Free
 * account no Pro field. The unknown paths carry no lock either: unknown is
 * never Free, and never Pro.
 */
describe("A6: a Free account through each page builder receives no Pro field", () => {
  let account: Account;
  beforeEach(async () => {
    account = await createTestAccount("UTC", undefined, {
      entitlement: "none",
    });
  });

  it("the workout view withholds every card's call", async () => {
    const { done } = await progressScenario(account);
    const view = (await getWorkoutView(account, done.loggedSessionId))!;
    expect(view.progression.length).toBe(1);
    for (const { progression: p } of view.progression) {
      expect(p.locked).toBe("progression_insights");
      expect(p.tag).toBeNull();
      expect(p.recommendation).toBeNull();
      expect(p.suggestion).toBeNull();
      expect(p.rirEffect).toBeNull();
    }
  });

  it("the Today view, full and without Pro, carries no call, summary or Spotlight value", async () => {
    await progressScenario(account);
    const full = await getTodayView(account);
    for (const { progression: p } of full.plannedProgression) {
      expect(p.tag).toBeNull();
      expect(p.recommendation).toBeNull();
    }
    const without = await getTodayView(account, { withoutPro: true });
    expect(without.plannedProgression).toEqual([]);
    expect(without.sessionSummary).toBeNull();
    expect(without).not.toHaveProperty("spotlight");
  });

  it("History → Exercises: no calls resolved, and none (and no lock) with calls: false", async () => {
    await progressScenario(account);
    const gated = await listLoggedExercises(account);
    expect(gated).not.toHaveProperty("calls");
    expect(gated.locked).toBe("progression_insights");
    const unknown = await listLoggedExercises(account, { calls: false });
    expect(unknown).not.toHaveProperty("calls");
    expect(unknown.locked).toBeNull();
    expect(unknown.exercises).toEqual(gated.exercises);
  });

  it("the exercise page's shared loader (History and library routes), resolved and unknown", async () => {
    const { exId } = await progressScenario(account);
    const resolved = (await loadExercisePage(account, exId, {}))!;
    const unknown = (await loadExercisePage(
      account,
      exId,
      {},
      {
        planUnknown: true,
      },
    ))!;
    for (const h of [resolved.history, unknown.history]) {
      expect(
        h.next?.kind === "call" ? h.next.recommendation : "n/a",
      ).toBeNull();
      expect(
        h.records?.kind === "loaded" ? h.records.bestE1rm : "n/a",
      ).toBeNull();
      expect(
        h.records?.kind === "loaded" ? h.records.repRecords : "n/a",
      ).toBeNull();
      expect(h.trend.e1rm).toBeNull();
      expect(h.trend.weight).toBeNull();
      expect(h.sessions.rows.every((r) => r.call === "none")).toBe(true);
    }
    // Resolved Free marks the withheld result; unknown marks nothing.
    expect(resolved.history.locked).toBe("progression_insights");
    expect(unknown.history.locked).toBeNull();
    // Withholding is the same either way: only the marker differs.
    expect({ ...unknown.history, locked: "x" }).toEqual({
      ...resolved.history,
      locked: "x",
    });
  });
});
