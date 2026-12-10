/**
 * Pitch 26 (OVE-277): History Calendar through the mobile API, as the iPhone
 * app reads it — the production route handler on a real database (only
 * Supabase Auth is replaced). Shape, month handling, and compatibility with
 * the existing History routes. The isolation suite covers a second account.
 */
jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  connection: async () => {},
}));
jest.mock("@/lib/data/access-token", () => ({
  verifyAccessToken: async (token: string) => {
    const userId = token.split(".")[1];
    return { kind: "user", userId, email: `${userId}@example.test` };
  },
}));

import type { Account } from "@/lib/data/account";
import { GET as monthRoute } from "@/app/api/mobile/v1/history/calendar/route";
import { GET as historyWeekRoute } from "@/app/api/mobile/v1/history/route";
import { GET as historyWorkoutRoute } from "@/app/api/mobile/v1/history/[loggedSessionId]/route";
import { createGym } from "@/lib/gyms/gyms";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout, startOrResumeWorkout } from "@/lib/logging/sessions";
import { getHistoryMonth } from "@/lib/logging/history-month";
import { getHistoryWeek } from "@/lib/logging/history-week";
import type {
  HistoryMonthDto,
  HistoryWeekDto,
} from "@overload/shared/contracts/history";
import { monthDays, monthOf } from "@overload/shared/history/month";
import { addDays, isoWeekday, todayIso } from "@overload/shared/plan/calendar";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import {
  createActiveTestMesocycle,
  createTestExercise,
  createTestSession,
  createTestSessionExercise,
} from "./support/plan-factories";

type Handler = (
  request: Request,
  route: { params: Promise<never> },
) => Promise<Response>;

async function call<T = unknown>(
  handler: unknown,
  a: Account,
  opts: { params?: Record<string, string>; query?: string } = {},
): Promise<{ status: number; body: T }> {
  const res = await (handler as Handler)(
    new Request(
      `http://localhost/api/mobile/v1/x${opts.query ? `?${opts.query}` : ""}`,
      {
        method: "GET",
        headers: new Headers({
          "x-overload-app-version": "1.0.0",
          authorization: `Bearer t.${a.userId}.s`,
        }),
      },
    ),
    { params: Promise.resolve(opts.params ?? {}) as Promise<never> },
  );
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}

async function setup() {
  const a = await createTestAccount();
  const today = todayIso("UTC");
  const start = addDays(today, -7);
  const meso = await createActiveTestMesocycle({
    userId: a.userId,
    name: "Hypertrophy Block 3",
    startDate: new Date(`${start}T00:00:00.000Z`),
    lengthWeeks: 4,
    deloadEveryWeeks: 4,
  });
  const session = await createTestSession(meso.id, {
    userId: a.userId,
    name: "Upper A",
    dayOfWeek: isoWeekday(start),
  });
  const bench = await createTestExercise({ userId: a.userId });
  await createTestSessionExercise(session.id, bench.id, {
    userId: a.userId,
    plannedSets: 1,
  });
  const gym = await createGym(a, { name: "Downtown Gym" });
  const { loggedSessionId } = await startOrResumeWorkout(a, {
    sessionId: session.id,
    scheduledFor: start,
    gymId: gym.id,
  });
  const le = await getTestPrisma().loggedExercise.findFirstOrThrow({
    where: { loggedSessionId },
  });
  await logSet(a, {
    loggedExerciseId: le.id,
    setNumber: 1,
    weightLbs: 185,
    reps: 8,
  });
  await completeWorkout(a, { loggedSessionId });
  return { a, today, start, loggedSessionId };
}

it("answers this month with every date, the day's entries, and the server's words", async () => {
  const { a, today, start, loggedSessionId } = await setup();
  const r = await call<HistoryMonthDto>(monthRoute, a, {
    query: `month=${monthOf(start)}`,
  });
  expect(r.status).toBe(200);
  expect(r.body.month).toBe(monthOf(start));
  expect(r.body.days.map((d) => d.dateIso)).toEqual(monthDays(monthOf(start)));
  expect(r.body.todayIso).toBe(today);
  expect(r.body.days.find((d) => d.dateIso === start)!.entries).toEqual([
    {
      type: "workout",
      loggedSessionId,
      sessionName: "Upper A",
      kind: "planned",
      state: "complete",
      blockName: "Hypertrophy Block 3",
      gymName: "Downtown Gym",
      exerciseCount: 1,
      // Overload 2.0 B (spec §9.2 E2): additive, optional set counts.
      workingSetCount: 1,
      plannedSetCount: 1,
    },
  ]);
  // The same answer the web page reads.
  expect(r.body).toEqual(
    JSON.parse(JSON.stringify(await getHistoryMonth(a, monthOf(start)))),
  );
});

it("treats a missing or malformed month as this month, and clamps out-of-range ones", async () => {
  const { a, today } = await setup();
  for (const query of [undefined, "month=", "month=11-2026", "month=2026-13"]) {
    const r = await call<HistoryMonthDto>(monthRoute, a, { query });
    expect(r.status).toBe(200);
    expect(r.body.month).toBe(monthOf(today));
  }
  const early = await call<HistoryMonthDto>(monthRoute, a, {
    query: "month=1990-01",
  });
  expect(early.body.prevMonth).toBeNull();
  const late = await call<HistoryMonthDto>(monthRoute, a, {
    query: "month=2990-01",
  });
  expect(late.body.nextMonth).toBeNull();
});

it("leaves the existing History routes as they were", async () => {
  const { a, start, loggedSessionId } = await setup();
  // "calendar" was never a workout id: the detail route still says not found.
  const detail = await call<{ error: { code: string } }>(
    historyWorkoutRoute,
    a,
    {
      params: { loggedSessionId: "calendar" },
    },
  );
  expect(detail.status).toBe(404);
  // The week route answers what the web's week read answers.
  const week = await call<HistoryWeekDto>(historyWeekRoute, a, {
    query: `week=${start}`,
  });
  expect(week.status).toBe(200);
  expect(week.body).toEqual(
    JSON.parse(JSON.stringify(await getHistoryWeek(a, start))),
  );
  const opened = await call<{ detail: { loggedSessionId: string } }>(
    historyWorkoutRoute,
    a,
    { params: { loggedSessionId }, query: "fields=core" },
  );
  expect(opened.status).toBe(200);
  expect(opened.body.detail.loggedSessionId).toBe(loggedSessionId);
});
