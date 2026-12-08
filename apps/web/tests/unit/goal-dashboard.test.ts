import {
  dashboardShowsGoals,
  type DashboardKind,
} from "@overload/shared/goals/dashboard";

// Overload 2.0 A3 supersedes Goals R42/R43: goals sit under the workout on
// every state; only an unanswered missed day keeps the screen to itself.
describe("Today's goals section (Overload 2.0 A3)", () => {
  it.each<[DashboardKind, boolean]>([
    ["missed_day", false],
    ["pending", true],
    ["in_progress", true],
    ["complete", true],
    ["rest", true],
    ["no_plan", true],
  ])("dashboard state %s shows goals: %s", (kind, expected) => {
    expect(dashboardShowsGoals(kind)).toBe(expected);
  });
});
