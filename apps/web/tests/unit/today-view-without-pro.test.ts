/**
 * Overload 2.0 A6 (spec §8.2 and §15; RD-A6-44): the Today view's
 * `withoutPro` mode, read when the web page could not check the plan.
 *
 * With the entitlement resolver and every gated reader throwing, the view
 * still returns the dashboard, the goals and the finished day's goal rows,
 * reconciles goal completion exactly when the full path would, and returns
 * no Pro part: `plannedProgression: []`, `sessionSummary: null` and no
 * `spotlight`. It never touches the resolver or a gated reader. `core` keeps
 * its meaning, and `core` with `withoutPro` is a programming error.
 */

const mockResolve = jest.fn();
const mockPlanned = jest.fn();
const mockSummary = jest.fn();
const mockSpotlight = jest.fn();
const mockReconcile = jest.fn();
const mockDashboard = jest.fn();
const mockSessionGoals = jest.fn();

jest.mock("@/lib/entitlements/resolve", () => ({
  resolveRequestEntitlement: (...a: unknown[]) => mockResolve(...a),
}));
jest.mock("@/lib/progression/queries", () => ({
  getPlannedProgression: (...a: unknown[]) => mockPlanned(...a),
  getSessionProgressionSummary: (...a: unknown[]) => mockSummary(...a),
}));
jest.mock("@/lib/progression/spotlight", () => ({
  getSpotlight: (...a: unknown[]) => mockSpotlight(...a),
}));
jest.mock("@/lib/goals/goals", () => ({
  reconcileGoalCompletionsSafely: (...a: unknown[]) => mockReconcile(...a),
}));
jest.mock("@/lib/goals/queries", () => ({
  listUnacknowledgedCompletions: async () => [{ goalId: "g-reached" }],
  listActiveGoals: async () => [{ goalId: "g-1", exerciseName: "Bench" }],
  countActiveGoals: async () => 1,
  getSessionGoalSummary: (...a: unknown[]) => mockSessionGoals(...a),
}));
jest.mock("@/lib/logging/queries", () => ({
  getTodayDashboard: () => mockDashboard(),
  listUnfinishedWorkouts: async () => [],
  listRecentWorkouts: async () => [{ loggedSessionId: "ls-old" }],
}));
jest.mock("@/lib/logging/wing-it", () => ({
  getWingItToday: async () => ({
    open: null,
    finishedToday: [],
    blockedBy: null,
  }),
}));
jest.mock("@/lib/data/account", () => ({
  accountToday: () => "2026-12-09",
}));
jest.mock("@/lib/personalization/greeting-facts", () => ({
  getGreetingFacts: async () => ({
    firstName: "Sam",
    timeZoneValid: true,
    firstVisit: false,
  }),
}));
jest.mock("@/lib/personalization/greeting", () => ({
  composeGreeting: () => "Good evening, Sam.",
}));

import { getTodayView } from "@/lib/views/today";
import type { Account } from "@/lib/data/account";

const account = { userId: "u-1", timeZone: "UTC" } as unknown as Account;
const now = new Date("2026-12-09T18:00:00Z");

const fail = () => {
  const e = new Error("plan read failed");
  e.name = "PlanReadError";
  return Promise.reject(e);
};

const pending = {
  kind: "pending",
  sessionId: "s-1",
  loggedSessionId: null,
  scheduledDeloadWeek: false,
  exercises: [{ exerciseId: "ex-1" }, { exerciseId: "ex-2" }],
};
const complete = {
  kind: "complete",
  sessionId: "s-1",
  loggedSessionId: "ls-1",
  scheduledDeloadWeek: false,
  exercises: [{ exerciseId: "ex-1" }],
};
const missed = {
  kind: "missed_day",
  missed: {},
  below: { ...complete },
  cardio: [],
};

beforeEach(() => {
  for (const m of [
    mockResolve,
    mockPlanned,
    mockSummary,
    mockSpotlight,
    mockReconcile,
    mockDashboard,
    mockSessionGoals,
  ]) {
    m.mockReset();
  }
  // Everything Pro throws: the resolver and every gated reader.
  mockResolve.mockImplementation(fail);
  mockPlanned.mockImplementation(fail);
  mockSummary.mockImplementation(fail);
  mockSpotlight.mockImplementation(fail);
  mockReconcile.mockResolvedValue(undefined);
  mockSessionGoals.mockResolvedValue([{ goalId: "g-1", kind: "progress" }]);
});

function proReadsUntouched() {
  expect(mockResolve).not.toHaveBeenCalled();
  expect(mockPlanned).not.toHaveBeenCalled();
  expect(mockSummary).not.toHaveBeenCalled();
  expect(mockSpotlight).not.toHaveBeenCalled();
}

describe("getTodayView withoutPro", () => {
  it("a planned day keeps its dashboard and goals, with completion reconciled first, and no Pro part", async () => {
    mockDashboard.mockResolvedValue(pending);
    const view = await getTodayView(account, { now, withoutPro: true });
    expect(view.dashboard).toBe(pending);
    expect(view.greeting).toBe("Good evening, Sam.");
    expect(view.goals).toEqual({
      reached: [{ goalId: "g-reached" }],
      active: [{ goalId: "g-1", exerciseName: "Bench" }],
      activeTotal: 1,
    });
    expect(view.recent).toEqual([{ loggedSessionId: "ls-old" }]);
    expect(view.wingIt).toBeDefined();
    expect(mockReconcile).toHaveBeenCalledTimes(1);
    expect(mockReconcile).toHaveBeenCalledWith(account);
    expect(view.plannedProgression).toEqual([]);
    expect(view.sessionSummary).toBeNull();
    expect(view).not.toHaveProperty("spotlight");
    proReadsUntouched();
  });

  it("a finished day keeps its goal rows and has no summary", async () => {
    mockDashboard.mockResolvedValue(complete);
    const view = await getTodayView(account, { now, withoutPro: true });
    expect(mockSessionGoals).toHaveBeenCalledWith(account, "ls-1");
    expect(view.sessionGoals).toEqual([{ goalId: "g-1", kind: "progress" }]);
    expect(view.sessionSummary).toBeNull();
    expect(view.goals).not.toBeNull();
    expect(mockReconcile).toHaveBeenCalledTimes(1);
    proReadsUntouched();
  });

  it("a missed day reconciles nothing and shows no goals, exactly as the full path", async () => {
    mockDashboard.mockResolvedValue(missed);
    const view = await getTodayView(account, { now, withoutPro: true });
    expect(mockReconcile).not.toHaveBeenCalled();
    expect(view.goals).toBeNull();
    // The dimmed finished day under the prompt still has its goal rows.
    expect(view.sessionGoals).toEqual([{ goalId: "g-1", kind: "progress" }]);
    proReadsUntouched();
  });

  it("ignores a given entitlement: nothing Pro is read with it", async () => {
    mockDashboard.mockResolvedValue(complete);
    const given = { account, resolved: { capabilities: new Set() } };
    const view = await getTodayView(account, {
      now,
      withoutPro: true,
      entitlement: given as never,
    });
    expect(view.sessionSummary).toBeNull();
    proReadsUntouched();
  });

  it("reconciles exactly when the full path would, on every dashboard state", async () => {
    for (const dash of [pending, complete, missed]) {
      // Full path (the plan resolved, the readers answer).
      mockReconcile.mockClear();
      mockResolve.mockReset().mockResolvedValue({
        account,
        resolved: { capabilities: new Set(["progression_insights"]) },
      });
      mockPlanned.mockReset().mockResolvedValue({ locked: null });
      mockSummary.mockReset().mockResolvedValue(null);
      mockSpotlight.mockReset().mockResolvedValue(null);
      mockDashboard.mockResolvedValue(dash);
      const full = await getTodayView(account, { now });
      const fullCalls = mockReconcile.mock.calls.length;

      mockReconcile.mockClear();
      mockResolve.mockReset().mockImplementation(fail);
      const without = await getTodayView(account, { now, withoutPro: true });
      expect(mockReconcile.mock.calls.length).toBe(fullCalls);
      expect(without.goals).toEqual(full.goals);
      expect(without.sessionGoals).toEqual(full.sessionGoals);
      expect(without.dashboard).toEqual(full.dashboard);
    }
  });

  it("core with withoutPro is a programming error", async () => {
    mockDashboard.mockResolvedValue(pending);
    await expect(
      getTodayView(account, { now, core: true, withoutPro: true }),
    ).rejects.toThrow(/exclusive/);
    expect(mockDashboard).not.toHaveBeenCalled();
  });

  it("core keeps its meaning: no goals and no reconciliation", async () => {
    mockDashboard.mockResolvedValue(pending);
    const view = await getTodayView(account, { now, core: true });
    expect(view.goals).toBeNull();
    expect(view.sessionGoals).toEqual([]);
    expect(mockReconcile).not.toHaveBeenCalled();
    proReadsUntouched();
  });

  it("the full path still fails when a Pro read fails (enforcement unchanged)", async () => {
    mockDashboard.mockResolvedValue(pending);
    await expect(getTodayView(account, { now })).rejects.toThrow(
      "plan read failed",
    );
  });
});
