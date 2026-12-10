/**
 * Overload 2.0 A6 — the web fails closed when the plan can't be checked
 * (spec §6, §8.2, §13 and §15; RD-A6-7, RD-A6-9, RD-A6-44 to RD-A6-46).
 *
 * Against the real database, for a Pro account (comp) with real history and
 * an active goal, whose plan read fails: the account's `entitlement` and
 * `billingAccount` reads throw, so `resolveEntitlement` throws exactly as it
 * would in production. Then:
 *
 * - every view-layer path a page takes while the plan is unknown returns no
 *   Pro field and `locked: null`: the Today view (`withoutPro`), the workout
 *   view (skip progression), the summary's Free reads, History → Exercises
 *   (`calls: false`), the exercise page through the shared loader (both
 *   routes), and the list pane's server action;
 * - the Today view still returns the goal, and a goal the history already
 *   met is reconciled before it is read;
 * - a set logs through the workout's own server action;
 * - the gated readers and `getBillingScreen` still throw (enforcement is
 *   unchanged: nothing maps unknown to a plan);
 * - Retry recovers: once the plan reads, the same account gets its Pro values;
 * - another account's billing mirror and entitlement rows never change this
 *   account's plan check.
 */
const mockRequireAccount = jest.fn();
jest.mock("@/lib/data/account", () => ({
  ...jest.requireActual("@/lib/data/account"),
  requireAccount: () => mockRequireAccount(),
}));
jest.mock("next/cache", () => ({ refresh: jest.fn() }));

import type { Account } from "@/lib/data/account";
import { checkPlan } from "@/lib/entitlements/plan-check";
import { getTodayView } from "@/lib/views/today";
import { getWorkoutView } from "@/lib/views/workout";
import { getLoggedWorkoutDetail } from "@/lib/logging/queries";
import { getSessionProgressionSummary } from "@/lib/progression/queries";
import { getExerciseHistory } from "@/lib/progression/history-queries";
import { listLoggedExercises } from "@/lib/progression/logged-exercise-list";
import { getSessionGoalSummary } from "@/lib/goals/queries";
import { getBillingScreen } from "@/lib/billing/screen";
import { createGoal } from "@/lib/goals/goals";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout, startOrResumeWorkout } from "@/lib/logging/sessions";
import { completeWorkoutAndReconcile } from "@/lib/logging/workflows";
import { loadExercisePage } from "@/app/(app)/history/exercises/load";
import { loadLoggedExercisesAction } from "@/app/(app)/history/actions";
import { logSetAction } from "@/app/(app)/log/actions";
import { addDays } from "@overload/shared/plan/calendar";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import {
  activePlan,
  library,
  startToday,
  today,
  type Lib,
} from "./isolation/fixtures";

/** While true, the wrapped account's plan reads throw. */
let planReadsFail = true;

/**
 * The same account, whose entitlement and billing-mirror reads fail. Every
 * other read and write goes to the real scoped client, so Free reads, the
 * goal reconciliation and logging are the real ones.
 */
function withFailingPlanReads(account: Account): Account {
  const failing = new Proxy(
    {},
    {
      get: () => async () => {
        const e = new Error(`plan read failed for ${account.userId}`);
        e.name = "PlanReadError";
        throw e;
      },
    },
  );
  const db = new Proxy(account.db, {
    get(target, prop) {
      if (
        planReadsFail &&
        (prop === "entitlement" || prop === "billingAccount")
      ) {
        return failing;
      }
      const v = Reflect.get(target, prop, target);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
  return { ...account, db } as Account;
}

/** Log every planned set of a past occurrence, finished, WITHOUT reconciling goals. */
async function logPastWeek(
  account: Account,
  plan: Awaited<ReturnType<typeof activePlan>>,
  weeksAgo: number,
  weight: number,
  reps: number,
) {
  const { loggedSessionId } = await startOrResumeWorkout(account, {
    sessionId: plan.session.id,
    scheduledFor: addDays(today(), -7 * weeksAgo),
    gymId: plan.gym.id,
  });
  const les = await getTestPrisma().loggedExercise.findMany({
    where: { loggedSessionId },
  });
  for (const le of les) {
    for (let n = 1; n <= (le.plannedSets ?? 0); n++) {
      await logSet(account, {
        loggedExerciseId: le.id,
        setNumber: n,
        weightLbs: weight,
        reps,
      });
    }
  }
  await completeWorkout(account, { loggedSessionId });
  return loggedSessionId;
}

/** Every Pro field of an exercise history DTO is withheld, and nothing is locked. */
function expectNoProHistory(
  h: NonNullable<Awaited<ReturnType<typeof getExerciseHistory>>>,
) {
  expect(h.locked).toBeNull();
  if (h.next) {
    expect(h.next.kind).toBe("call");
    if (h.next.kind === "call") {
      expect(h.next.tag).toBeNull();
      expect(h.next.recommendation).toBeNull();
    }
  }
  for (const w of h.nextByWorkout) {
    if (w.next.kind === "call") {
      expect(w.next.tag).toBeNull();
      expect(w.next.recommendation).toBeNull();
    }
  }
  expect(h.records?.kind).toBe("loaded");
  if (h.records?.kind === "loaded") {
    expect(h.records.bestE1rm).toBeNull();
    expect(h.records.repRecords).toBeNull();
    expect(h.records.bestSet.weightLbs).toBe(135); // Free stays.
  }
  expect(h.trend.e1rm).toBeNull();
  expect(h.trend.weight).toBeNull();
  expect(h.trend.reps).not.toBeNull(); // Free stays.
  expect(h.sessions.rows.length).toBeGreaterThan(0);
  expect(h.sessions.rows.every((r) => r.call === "none")).toBe(true);
}

let lib: Lib;
let errorSpy: jest.SpyInstance;
beforeEach(async () => {
  lib = await library();
  planReadsFail = true;
  errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  errorSpy.mockRestore();
  mockRequireAccount.mockReset();
});

async function proWithHistoryAndGoal() {
  const real = await createTestAccount("UTC", undefined, {
    entitlement: "pro",
  });
  const plan = await activePlan(real, lib, "A", { startWeeksAgo: 2 });
  // The goal is set before the history that meets it is logged, and the
  // history is written without reconciling: Today must reconcile it.
  const goal = await createGoal(real, {
    exerciseId: lib.bench.id,
    gymId: null,
    targetWeightLbs: "135",
    targetReps: "5",
  });
  expect(goal.outcome).toBe("active");
  await logPastWeek(real, plan, 2, 135, 5);
  await logPastWeek(real, plan, 1, 135, 5);
  return { real, plan, goal, account: withFailingPlanReads(real) };
}

describe("a Pro account whose plan can't be checked", () => {
  it("checkPlan answers unknown and logs no personal data", async () => {
    const { account } = await proWithHistoryAndGoal();
    await expect(checkPlan(account, { route: "today" })).resolves.toEqual({
      status: "unknown",
    });
    const written = JSON.stringify(errorSpy.mock.calls);
    expect(written).toContain("[a6] plan_check today PlanReadError");
    expect(written).not.toContain(account.userId);
  });

  it("Today reads every Free part, reconciles the met goal, and no Pro part", async () => {
    const { account, real, goal } = await proWithHistoryAndGoal();

    const view = await getTodayView(account, { withoutPro: true });
    expect(view.dashboard.kind).toBe("pending");
    expect(view.plannedProgression).toEqual([]);
    expect(view.sessionSummary).toBeNull();
    expect(view).not.toHaveProperty("spotlight");
    // The goal the history met was reconciled before the goals were read.
    expect(view.goals?.reached.map((g) => g.goalId)).toEqual([goal.id]);
    const stored = await getTestPrisma().goal.findUniqueOrThrow({
      where: { id: goal.id },
    });
    expect(stored.archivedAt).not.toBeNull();
    expect(view.recent?.length).toBe(2);

    // The full path still throws (the gated readers resolve and fail).
    await expect(getTodayView(account)).rejects.toThrow("plan read failed");

    // Retry recovers: the same account, once its plan reads, gets its calls.
    planReadsFail = false;
    const full = await getTodayView(account);
    expect(full.plannedProgression.length).toBe(2);
    expect(
      full.plannedProgression.every((p) => p.progression.locked === null),
    ).toBe(true);
    expect(
      full.plannedProgression.some(
        (p) =>
          p.progression.tag !== null || p.progression.recommendation !== null,
      ),
    ).toBe(true);
    expect(await checkPlan(real, { route: "today" })).toMatchObject({
      status: "resolved",
    });
  });

  it("the workout loads without calls and a set logs through its action", async () => {
    const { account, plan } = await proWithHistoryAndGoal();
    const { loggedSessionId, les } = await startToday(account, plan);

    const view = (await getWorkoutView(account, loggedSessionId, {
      skipProgression: true,
    }))!;
    expect(view.workout.exercises.length).toBe(2);
    expect(view.progression).toEqual([]);
    // The calls read itself still throws while unknown.
    await expect(getWorkoutView(account, loggedSessionId)).rejects.toThrow(
      "plan read failed",
    );

    mockRequireAccount.mockResolvedValue(account);
    const result = await logSetAction({
      loggedExerciseId: les[0].id,
      setNumber: 1,
      weightLbs: 140,
      reps: 8,
    });
    expect(result.ok).toBe(true);
    const sets = await getTestPrisma().loggedSet.findMany({
      where: { loggedExerciseId: les[0].id },
    });
    expect(sets.map((s) => [Number(s.weightLbs), s.reps])).toEqual([[140, 8]]);
  });

  it("the summary's Free reads answer; the gated summary still throws", async () => {
    const { account, plan, real } = await proWithHistoryAndGoal();
    const { loggedSessionId, les } = await startToday(real, plan);
    for (const le of les) {
      for (let n = 1; n <= (le.plannedSets ?? 0); n++) {
        await logSet(real, {
          loggedExerciseId: le.id,
          setNumber: n,
          weightLbs: 140,
          reps: 5,
        });
      }
    }
    await completeWorkoutAndReconcile(real, { loggedSessionId });

    const detail = await getLoggedWorkoutDetail(account, loggedSessionId);
    expect(detail?.finished).toBe(true);
    expect(detail?.exercises.every((e) => e.sets.length === 3)).toBe(true);
    await expect(
      getSessionGoalSummary(account, loggedSessionId),
    ).resolves.toBeDefined();
    await expect(
      getSessionProgressionSummary(account, loggedSessionId),
    ).rejects.toThrow("plan read failed");

    // Today's finished day keeps its goal rows and has no summary.
    const view = await getTodayView(account, { withoutPro: true });
    expect(view.dashboard.kind).toBe("complete");
    expect(view.sessionSummary).toBeNull();
    expect(view.sessionGoals).toEqual(
      await getSessionGoalSummary(real, loggedSessionId),
    );
  });

  it("History → Exercises and its list pane: the list without calls; the gated list still throws", async () => {
    const { account } = await proWithHistoryAndGoal();
    const list = await listLoggedExercises(account, { calls: false });
    expect(list.exercises.map((e) => e.name).sort()).toEqual([
      "Barbell Bench Press",
      "Chest Press Machine",
    ]);
    expect(list).not.toHaveProperty("calls");
    expect(list.locked).toBeNull();
    await expect(listLoggedExercises(account)).rejects.toThrow(
      "plan read failed",
    );

    mockRequireAccount.mockResolvedValue(account);
    const pane = await loadLoggedExercisesAction();
    expect(pane.ok).toBe(true);
    if (pane.ok) {
      expect(pane.data).not.toHaveProperty("calls");
      expect(pane.data.locked).toBeNull();
      expect(pane.data.exercises.length).toBe(2);
    }

    // Retry recovers: the Pro account's tags return.
    planReadsFail = false;
    const again = await loadLoggedExercisesAction();
    expect(again.ok && again.data.calls).toBeTruthy();
  });

  it("the exercise page (History and library routes share the loader) withholds every Pro field", async () => {
    const { account } = await proWithHistoryAndGoal();
    for (const sp of [{}, { from: "?q=bench" }]) {
      const page = (await loadExercisePage(account, lib.bench.id, sp, {
        planUnknown: true,
      }))!;
      expect(page.exercise.id).toBe(lib.bench.id);
      expect(page.goals).toBeDefined();
      expectNoProHistory(page.history);
    }
    // Without planUnknown the gated read still resolves and throws.
    await expect(loadExercisePage(account, lib.bench.id, {})).rejects.toThrow(
      "plan read failed",
    );

    // The same history, resolved, carries the Pro values (so the strip above
    // is the gate, not missing data).
    planReadsFail = false;
    const pro = (await loadExercisePage(account, lib.bench.id, {}))!;
    expect(pro.history.locked).toBeNull();
    expect(
      pro.history.records?.kind === "loaded" && pro.history.records.bestE1rm,
    ).toBeTruthy();
    expect(pro.history.trend.e1rm).not.toBeNull();
  });

  it("Plan & Billing's screen read throws, so the page takes its unknown mode", async () => {
    const { account } = await proWithHistoryAndGoal();
    await expect(getBillingScreen(account)).rejects.toThrow("plan read failed");
  });
});

describe("the plan check stays the acting account's own", () => {
  it("another account's entitlement and billing rows never change this account's result", async () => {
    const p = getTestPrisma();
    const free = await createTestAccount("UTC", undefined, {
      entitlement: "none",
    });
    const pro = await createTestAccount("UTC", undefined, {
      entitlement: "pro",
    });
    // A third account with every kind of Pro source.
    const other = await createTestAccount("UTC", undefined, {
      entitlement: "pro",
    });
    await p.billingAccount.create({
      data: {
        userId: other.userId,
        stripeCustomerId: `cus_${other.userId.slice(0, 8)}`,
        status: "active",
        interval: "month",
        cancelAtPeriodEnd: false,
        currentPeriodEnd: new Date(Date.now() + 20 * 86_400_000),
      },
    });

    const a = await checkPlan(free, { route: "today" });
    const b = await checkPlan(pro, { route: "today" });
    expect(a.status).toBe("resolved");
    expect(b.status).toBe("resolved");
    if (a.status !== "resolved" || b.status !== "resolved") return;
    expect(a.entitlement.account).toBe(free);
    expect([...a.entitlement.resolved.capabilities]).toEqual([]);
    expect(a.entitlement.resolved.displayState).toBe("free");
    expect(
      b.entitlement.resolved.capabilities.has("progression_insights"),
    ).toBe(true);

    // The other account's plan reads failing leaves both untouched.
    const otherFailing = withFailingPlanReads(other);
    expect(await checkPlan(otherFailing, { route: "today" })).toEqual({
      status: "unknown",
    });
    expect((await checkPlan(free, { route: "today" })).status).toBe("resolved");
  });

  it("a Free account's unknown list matches its resolved Free list, without the lock", async () => {
    const real = await createTestAccount("UTC", undefined, {
      entitlement: "none",
    });
    const plan = await activePlan(real, lib, "F", { startWeeksAgo: 2 });
    await logPastWeek(real, plan, 2, 135, 5);
    await logPastWeek(real, plan, 1, 135, 5);
    const account = withFailingPlanReads(real);
    planReadsFail = false;
    const resolved = await listLoggedExercises(account);
    planReadsFail = true;
    const unknown = await listLoggedExercises(account, { calls: false });
    expect(unknown.exercises).toEqual(resolved.exercises);
    expect(resolved).not.toHaveProperty("calls");
    expect(resolved.locked).toBe("progression_insights");
    expect(unknown).not.toHaveProperty("calls");
    expect(unknown.locked).toBeNull();
  });
});
