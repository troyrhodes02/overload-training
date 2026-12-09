/**
 * Pitch 25 (OVE-269): the Wing-It workout through the mobile API, as the
 * iPhone app runs it — the production route handlers on a real database
 * (only Supabase Auth is replaced). Start / resume / the 409 that names the
 * workout to finish, the picker, add and re-add, remove through the existing
 * skip endpoint, the workout's open-ended cards with the legacy values the
 * TestFlight 1.0.0 (2) build reads, finish, the logged detail, Today, and
 * History. The isolation suite covers the second account.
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

import { randomUUID } from "node:crypto";
import { todayIso } from "@overload/shared/plan/calendar";
import type { Account } from "@/lib/data/account";
import {
  POST as sharesRoute,
  GET as sharesListRoute,
} from "@/app/api/mobile/v1/shares/route";
import { DELETE as shareDeleteRoute } from "@/app/api/mobile/v1/shares/[shareId]/route";
import { GET as previewRoute } from "@/app/api/mobile/v1/shared/[code]/route";
import { POST as planRoute } from "@/app/api/mobile/v1/shared/[code]/plan/route";
import { POST as workoutImportRoute } from "@/app/api/mobile/v1/shared/[code]/workout/route";
import { GET as workoutRoute } from "@/app/api/mobile/v1/workouts/[loggedSessionId]/route";
import { POST as completeRoute } from "@/app/api/mobile/v1/workouts/[loggedSessionId]/complete/route";
import { PUT as setRoute } from "@/app/api/mobile/v1/logged-exercises/[loggedExerciseId]/sets/[setNumber]/route";
import { GET as calendarRoute } from "@/app/api/mobile/v1/history/calendar/route";
import { GET as historyWorkoutRoute } from "@/app/api/mobile/v1/history/[loggedSessionId]/route";
import type { WorkoutViewDto } from "@overload/shared/contracts/views";
import type { HistoryMonthDto } from "@overload/shared/contracts/history";
import type {
  SharePreviewDto,
  ShareResponseDto,
  SharesResponseDto,
} from "@overload/shared/contracts/sharing";
import { LEGACY_OPEN_REP_RANGE } from "@overload/shared/logging/wing-it";
import { completeWorkout } from "@/lib/logging/sessions";
import { logSet } from "@/lib/logging/logged-sets";
import { addWingItExercise, startWingItWorkout } from "@/lib/logging/wing-it";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import {
  createTestExercise,
  createTestMesocycle,
  createTestSession,
  createTestSessionExercise,
} from "./support/plan-factories";

/**
 * Pitch 27: Friends & Workout Sharing through the mobile API, as the iPhone
 * runs it — the production route handlers on a real database (only Supabase
 * Auth is replaced). Share, list, revoke; preview; Add to my plan with an
 * Idempotency-Key; Record my workout, then log through the set endpoint,
 * finish, and find it on the History Calendar. The prepared card keeps the
 * legacy values TestFlight 1.0.0 (2) reads (plannedSets = rows sent, the
 * legacy rep range). The isolation suite covers the second account.
 */

const db = () => getTestPrisma();
const TODAY = todayIso("UTC");

type Handler = (
  request: Request,
  route: { params: Promise<never> },
) => Promise<Response>;

async function call<T = unknown>(
  handler: unknown,
  a: Account,
  opts: {
    method?: string;
    json?: unknown;
    params?: Record<string, string>;
    query?: string;
    version?: string;
    headers?: Record<string, string>;
  } = {},
): Promise<{ status: number; body: T }> {
  const headers = new Headers({
    "x-overload-app-version": opts.version ?? "9.9.9",
    authorization: `Bearer t.${a.userId}.s`,
  });
  if (opts.json !== undefined) headers.set("content-type", "application/json");
  for (const [k, v] of Object.entries(opts.headers ?? {})) headers.set(k, v);
  const res = await (handler as Handler)(
    new Request(
      `http://localhost/api/mobile/v1/x${opts.query ? `?${opts.query}` : ""}`,
      {
        method: opts.method ?? (opts.json !== undefined ? "POST" : "GET"),
        headers,
        body: opts.json !== undefined ? JSON.stringify(opts.json) : undefined,
      },
    ),
    { params: Promise.resolve(opts.params ?? {}) as Promise<never> },
  );
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : null) as T };
}

async function setup() {
  const a = await createTestAccount();
  const b = await createTestAccount();
  const bench = await createTestExercise({
    isCustom: false,
    sourceId: randomUUID(),
    name: "Hack Squat",
    equipmentType: "machine",
    primaryMuscle: "quads",
  });
  const aGym = await db().gym.create({
    data: { userId: a.userId, name: "A Gym" },
  });
  const bGym = await db().gym.create({
    data: { userId: b.userId, name: "B Gym" },
  });
  const meso = await createTestMesocycle({ userId: a.userId, name: "A Draft" });
  const session = await createTestSession(meso.id, {
    userId: a.userId,
    name: "Leg Day",
    dayOfWeek: 2,
  });
  await createTestSessionExercise(session.id, bench.id, {
    userId: a.userId,
    plannedSets: 4,
    targetRepMin: 8,
    targetRepMax: 10,
  });
  const w = await startWingItWorkout(a, { gymId: aGym.id });
  const le = await addWingItExercise(a, {
    loggedSessionId: w.loggedSessionId,
    exerciseId: bench.id,
  });
  for (const n of [1, 2, 3]) {
    await logSet(a, {
      loggedExerciseId: le.loggedExerciseId,
      setNumber: n,
      // A decimal weight: a random UUID can never contain "." (a bare 270
      // matched a generated id now and then).
      weightLbs: 273.25,
      reps: 8,
    });
  }
  await completeWorkout(a, { loggedSessionId: w.loggedSessionId });
  return { a, b, bGym, session, done: w.loggedSessionId };
}

describe("sharing through the mobile API", () => {
  it("share, list, and revoke a template; Add to my plan once per key", async () => {
    const { a, b, session } = await setup();
    const shared = await call<ShareResponseDto>(sharesRoute, a, {
      json: { kind: "template", sessionId: session.id },
    });
    expect(shared.status).toBe(200);
    expect(shared.body.share).toMatchObject({
      kind: "template",
      title: "Leg Day",
      exerciseCount: 1,
    });
    expect(shared.body.share.url).toMatch(
      new RegExp(`/share/${shared.body.share.code}$`),
    );
    const list = await call<SharesResponseDto>(sharesListRoute, a);
    expect(list.body.shares.map((s) => s.code)).toEqual([
      shared.body.share.code,
    ]);

    const preview = await call<SharePreviewDto>(previewRoute, b, {
      params: { code: shared.body.share.code.toLowerCase() },
    });
    expect(preview.status).toBe(200);
    if (preview.body.status !== "live") throw new Error("live expected");
    expect(preview.body.exercises).toEqual([
      expect.objectContaining({
        position: 1,
        name: "Hack Squat",
        sets: 4,
        repRange: { min: 8, max: 10 },
        custom: false,
        available: true,
      }),
    ]);
    const noKey = await call(planRoute, b, {
      params: { code: shared.body.share.code },
      json: {
        version: preview.body.version,
        mesocycleId: null,
        dayOfWeek: null,
      },
    });
    expect(noKey.status).toBe(400);
    const add = (key: string) =>
      call<{
        mesocycleId: string;
        sessionId: string;
        createdMesocycle: boolean;
      }>(planRoute, b, {
        params: { code: shared.body.share.code },
        headers: { "Idempotency-Key": key },
        json: {
          version: preview.body.status === "live" ? preview.body.version : "",
          mesocycleId: null,
          dayOfWeek: null,
        },
      });
    const first = await add("ios-add-0001");
    const replay = await add("ios-add-0001");
    expect(first.status).toBe(200);
    expect(first.body.createdMesocycle).toBe(true);
    expect(replay.body).toEqual(first.body);
    expect(await db().session.count({ where: { userId: b.userId } })).toBe(1);

    const revoked = await call(shareDeleteRoute, a, {
      method: "DELETE",
      params: { shareId: shared.body.share.id },
    });
    expect(revoked.body).toEqual({
      share: { id: shared.body.share.id, revoked: true },
    });
    const gone = await call<SharePreviewDto>(previewRoute, b, {
      params: { code: shared.body.share.code },
    });
    expect(gone.body).toEqual({ status: "unavailable" });
    expect(await db().session.count({ where: { userId: b.userId } })).toBe(1);
  });

  it("Record my workout, log, finish, and find it on the calendar — legacy fields intact", async () => {
    const { a, b, bGym, done } = await setup();
    const shared = await call<ShareResponseDto>(sharesRoute, a, {
      json: { kind: "structure", loggedSessionId: done },
    });
    const code = shared.body.share.code;
    const preview = await call<SharePreviewDto>(previewRoute, b, {
      params: { code },
    });
    if (preview.body.status !== "live") throw new Error("live expected");
    expect(preview.body.exercises[0]).toMatchObject({
      sets: 3,
      repRange: null,
    });
    expect(JSON.stringify(preview.body)).not.toContain("273.25");
    const rec = await call<{ loggedSessionId: string }>(workoutImportRoute, b, {
      params: { code },
      json: { version: preview.body.version, date: TODAY, gymId: bGym.id },
    });
    expect(rec.status).toBe(200);
    const id = rec.body.loggedSessionId;
    const view = await call<WorkoutViewDto>(workoutRoute, b, {
      params: { loggedSessionId: id },
    });
    const card = view.body.workout.exercises[0];
    expect(card).toMatchObject({
      openEnded: true,
      preparedSets: 3,
      plannedSets: 3,
      plannedRepRange: { ...LEGACY_OPEN_REP_RANGE },
    });
    expect(
      card.sets.map((s) => [s.setNumber, s.saved, s.weightLbs, s.reps, s.rir]),
    ).toEqual([
      [1, false, null, null, null],
      [2, false, null, null, null],
      [3, false, null, null, null],
    ]);
    // An old app (no preparedSets field) still reads plannedSets as the row count.
    const legacy = { ...card } as Record<string, unknown>;
    delete legacy.preparedSets;
    expect(legacy.plannedSets).toBe((legacy.sets as unknown[]).length);

    const put = await call(setRoute, b, {
      method: "PUT",
      params: { loggedExerciseId: card.loggedExerciseId, setNumber: "1" },
      json: { weightLbs: 180, reps: 10 },
    });
    expect(put.status).toBe(200);
    const finish = await call(completeRoute, b, {
      method: "POST",
      params: { loggedSessionId: id },
    });
    expect(finish.status).toBe(200);
    const month = await call<HistoryMonthDto>(calendarRoute, b, {
      query: `month=${TODAY.slice(0, 7)}`,
    });
    const day = month.body.days.find((d) => d.dateIso === TODAY)!;
    expect(day.entries).toEqual([
      expect.objectContaining({
        loggedSessionId: id,
        kind: "wing_it",
        state: "complete",
      }),
    ]);
    expect(await db().loggedSet.count({ where: { userId: b.userId } })).toBe(1);
    // The logged-workout record says it is finished WITHOUT a `status` key:
    // TestFlight 1.0.0 (2) tells it from a workout by `"status" in`.
    const detail = await call<{ detail: Record<string, unknown> }>(
      historyWorkoutRoute,
      b,
      {
        params: { loggedSessionId: id },
      },
    );
    expect(detail.body.detail.finished).toBe(true);
    expect("status" in detail.body.detail).toBe(false);
  });
});
