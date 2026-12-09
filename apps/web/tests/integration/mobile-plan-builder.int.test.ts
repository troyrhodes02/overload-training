/**
 * Overload 2.0 A4b — the native plan builder on the mobile API (spec §10,
 * §14): every endpoint's success, shape, validation, and state answers; keyed
 * retries; the absolute reorder; the active-block rules (RD-2, OVE-138); and
 * the history none of it may touch. Route handlers are called directly
 * against the throwaway database; only Supabase Auth is replaced.
 */
const mockRequireAccount = jest.fn();
jest.mock("@/lib/data/account", () => ({
  ...jest.requireActual("@/lib/data/account"),
  requireAccount: () => mockRequireAccount(),
}));
jest.mock("next/cache", () => ({ refresh: jest.fn() }));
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
import type { Account } from "@/lib/data/account";
import { archiveDraftMesocycle } from "@/lib/plan/mesocycles";
import { addSession } from "@/lib/plan/sessions";
import { logCardio } from "@/lib/cardio/cardio-logs";
import { archiveExercise } from "@/lib/exercises/exercises";
import { startOrResumeWorkout } from "@/lib/logging/sessions";
import {
  completeWorkoutAndReconcile,
  logSetAndReconcile,
} from "@/lib/logging/workflows";
import { getTodayDashboard, getWeekSchedule } from "@/lib/logging/queries";
import { addDays } from "@overload/shared/plan/calendar";
import {
  ACTIVE_DAY_LOCKED,
  ACTIVE_START_DATE_LOCKED,
  PLAN_BUILDER_COPY,
} from "@overload/shared/plan/builder-copy";
import { PRESET_STRUCTURES } from "@overload/shared/plan/presets";
import {
  addSessionAction,
  duplicateSessionAction,
} from "@/app/(app)/plan/actions";
import * as idempotency from "@/lib/api/mobile/idempotency";
import { POST as createBlockRoute } from "@/app/api/mobile/v1/mesocycles/route";
import { PUT as detailsRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/details/route";
import { POST as addSessionRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/route";
import {
  DELETE as removeSessionRoute,
  PATCH as renameSessionRoute,
} from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/route";
import { PUT as sessionDayRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/day/route";
import { POST as duplicateSessionRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/duplicate/route";
import { POST as addExerciseRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/route";
import { PUT as reorderRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/order/route";
import {
  DELETE as removeExerciseRoute,
  PATCH as updateExerciseRoute,
} from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/[sessionExerciseId]/route";
import { PUT as replaceExerciseRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/[sessionExerciseId]/exercise/route";
import { POST as addCardioRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/planned-cardio/route";
import {
  DELETE as removeCardioRoute,
  PUT as updateCardioRoute,
} from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/planned-cardio/[plannedCardioId]/route";
import { POST as activateRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/activate/route";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import {
  activePlan,
  library,
  startToday,
  today,
  todayWeekday,
  type Lib,
} from "./isolation/fixtures";

const prisma = () => getTestPrisma();
let lib: Lib;
beforeEach(async () => {
  lib = await library();
  mockRequireAccount.mockReset();
});

type Handler = (
  request: Request,
  route: { params: Promise<never> },
) => Promise<Response>;

async function call(
  handler: unknown,
  opts: {
    account: Account;
    method: "POST" | "PUT" | "PATCH" | "DELETE";
    params?: Record<string, string>;
    json?: unknown;
    key?: string;
  },
) {
  const headers: Record<string, string> = {
    authorization: `Bearer t.${opts.account.userId}.s`,
    "x-overload-app-version": "9.9.9",
  };
  if (opts.json !== undefined) headers["content-type"] = "application/json";
  if (opts.key) headers["idempotency-key"] = opts.key;
  const res = await (handler as Handler)(
    new Request("http://localhost/api/mobile/v1/x", {
      method: opts.method,
      headers,
      body: opts.json !== undefined ? JSON.stringify(opts.json) : undefined,
    }),
    { params: Promise.resolve(opts.params ?? {}) } as {
      params: Promise<never>;
    },
  );
  const text = await res.text();
  return {
    status: res.status,
    replayed: res.headers.get("idempotent-replayed"),
    body: text ? JSON.parse(text) : null,
  };
}

const key = () => `k-${randomUUID()}`;
const otherDay = (dow: number) => (dow % 7) + 1;

/** The account's plan rows, to prove a refused write changed nothing. */
async function planRows(userId: string) {
  const out: Record<string, unknown[]> = {};
  for (const t of [
    "mesocycles",
    "sessions",
    "session_exercises",
    "planned_cardio",
  ]) {
    out[t] = await prisma().$queryRawUnsafe(
      `SELECT to_jsonb(x) AS row FROM "${t}" x WHERE x.user_id = $1::uuid ORDER BY to_jsonb(x)::text`,
      userId,
    );
  }
  return out;
}

/** Every logged row the account owns: no plan write may change any of it. */
async function loggedRows(userId: string) {
  const out: Record<string, unknown[]> = {};
  for (const t of [
    "logged_sessions",
    "logged_exercises",
    "logged_sets",
    "cardio_logs",
    "gym_exercise_baselines",
    "goals",
    "missed_day_resolutions",
    "schedule_moves",
  ]) {
    out[t] = await prisma().$queryRawUnsafe(
      `SELECT to_jsonb(x) AS row FROM "${t}" x WHERE x.user_id = $1::uuid ORDER BY to_jsonb(x)::text`,
      userId,
    );
  }
  return out;
}

/** A plan (draft unless `active`), with its slots (chest press, bench) and cardio. */
async function world(opts: { active?: boolean; startWeeksAgo?: number } = {}) {
  const account = await createTestAccount();
  const plan = await activePlan(account, lib, "Alpha", {
    activate: opts.active === true,
    startWeeksAgo: opts.startWeeksAgo,
  });
  const slots = await prisma().sessionExercise.findMany({
    where: { sessionId: plan.session.id },
    orderBy: { position: "asc" },
  });
  const cardio = await prisma().plannedCardio.findFirstOrThrow({
    where: { mesocycleId: plan.meso.id },
  });
  return { account, plan, slots, cardio };
}

const sessionPath = (w: Awaited<ReturnType<typeof world>>) => ({
  mesocycleId: w.plan.meso.id,
  sessionId: w.plan.session.id,
});

/** Trains the session's past two weekly occurrences, so nothing is missed. */
async function trainPastWeeks(
  account: Account,
  plan: Awaited<ReturnType<typeof activePlan>>,
) {
  for (const weeksAgo of [2, 1]) {
    const { loggedSessionId } = await startOrResumeWorkout(account, {
      sessionId: plan.session.id,
      scheduledFor: addDays(today(), -7 * weeksAgo),
      gymId: plan.gym.id,
    });
    const les = await prisma().loggedExercise.findMany({
      where: { loggedSessionId },
    });
    for (const le of les) {
      for (let n = 1; n <= (le.plannedSets ?? 0); n++) {
        await logSetAndReconcile(account, {
          loggedExerciseId: le.id,
          setNumber: n,
          weightLbs: 100,
          reps: 8,
        });
      }
    }
    await completeWorkoutAndReconcile(account, { loggedSessionId });
  }
}

/* ------------------------------------------------------------------------ */

describe("E1 POST /mesocycles", () => {
  const body = {
    name: "Upper Lower",
    splitType: "ppl",
    lengthWeeks: 6,
    deloadEveryWeeks: 6,
  };

  it("creates a draft; a preset adds only named, empty sessions", async () => {
    const account = await createTestAccount();
    const res = await call(createBlockRoute, {
      account,
      method: "POST",
      json: body,
      key: key(),
    });
    expect(res.status).toBe(201);
    expect(Object.keys(res.body)).toEqual(["id"]);
    const block = await prisma().mesocycle.findUniqueOrThrow({
      where: { id: res.body.id },
      include: { sessions: { include: { sessionExercises: true } } },
    });
    expect(block).toMatchObject({
      userId: account.userId,
      status: "draft",
      name: "Upper Lower",
      lengthWeeks: 6,
      deloadEveryWeeks: 6,
      startDate: null,
      splitType: "ppl",
    });
    expect(
      block.sessions
        .map((s) => [s.name, s.dayOfWeek])
        .sort((x, y) => Number(x[1]) - Number(y[1])),
    ).toEqual(PRESET_STRUCTURES.ppl.map((s) => [s.name, s.dayOfWeek]));
    expect(block.sessions.every((s) => s.sessionExercises.length === 0)).toBe(
      true,
    );
  });

  it("keeps a start date sent with the block; a malformed one is a shape error", async () => {
    const account = await createTestAccount();
    const startDate = addDays(today(), 7);
    const res = await call(createBlockRoute, {
      account,
      method: "POST",
      json: { ...body, startDate },
      key: key(),
    });
    expect(res.status).toBe(201);
    const block = await prisma().mesocycle.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(block.startDate?.toISOString().slice(0, 10)).toBe(startDate);
    const bad = await call(createBlockRoute, {
      account,
      method: "POST",
      json: { ...body, startDate: "next week" },
      key: key(),
    });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details).toHaveProperty("startDate");
    expect(
      await prisma().mesocycle.count({ where: { userId: account.userId } }),
    ).toBe(1);
  });

  it("a keyed retry makes one block; reusing the key for another body is a 409", async () => {
    const account = await createTestAccount();
    const k = key();
    const first = await call(createBlockRoute, {
      account,
      method: "POST",
      json: { ...body, startDate: today() },
      key: k,
    });
    const retry = await call(createBlockRoute, {
      account,
      method: "POST",
      json: { ...body, startDate: today() },
      key: k,
    });
    expect([retry.status, retry.replayed, retry.body]).toEqual([
      201,
      "true",
      first.body,
    ]);
    const reused = await call(createBlockRoute, {
      account,
      method: "POST",
      json: { ...body, name: "Other" },
      key: k,
    });
    expect([reused.status, reused.body.error.code]).toEqual([409, "conflict"]);
    expect(
      await prisma().mesocycle.count({ where: { userId: account.userId } }),
    ).toBe(1);
  });

  it("refuses a missing key, a wrong shape, and invalid values, creating nothing", async () => {
    const account = await createTestAccount();
    const noKey = await call(createBlockRoute, {
      account,
      method: "POST",
      json: body,
    });
    expect([noKey.status, noKey.body.error.details]).toEqual([
      400,
      { "Idempotency-Key": expect.any(String) },
    ]);
    for (const [json, field] of [
      [{ ...body, lengthWeeks: "6" }, "lengthWeeks"],
      [{ ...body, deloadEveryWeeks: null }, "deloadEveryWeeks"],
      [{ ...body, name: 7 }, "name"],
      [{ ...body, startDate: 20261208 }, "startDate"],
      [{ ...body, lengthWeeks: 0 }, "lengthWeeks"],
      [{ ...body, lengthWeeks: 53 }, "lengthWeeks"],
      [{ ...body, lengthWeeks: 4.5 }, "lengthWeeks"],
      [{ ...body, splitType: "full_body" }, "splitType"],
      [{ ...body, name: "  " }, "name"],
      [{ ...body, startDate: "2026-02-30" }, "startDate"],
    ] as const) {
      const res = await call(createBlockRoute, {
        account,
        method: "POST",
        json,
        key: key(),
      });
      expect([field, res.status, res.body.error.code]).toEqual([
        field,
        400,
        "validation_error",
      ]);
      expect(res.body.error.details).toHaveProperty(field);
    }
    expect(
      await prisma().mesocycle.count({ where: { userId: account.userId } }),
    ).toBe(0);
  });

  it("a block of empty sessions doesn't activate: readiness is re-checked", async () => {
    const account = await createTestAccount();
    const created = await call(createBlockRoute, {
      account,
      method: "POST",
      json: { ...body, startDate: today() },
      key: key(),
    });
    const res = await call(activateRoute, {
      account,
      method: "POST",
      params: { mesocycleId: created.body.id },
      json: { expectedActiveId: null },
      key: key(),
    });
    expect([res.status, res.body.error.code]).toEqual([
      400,
      "invalid_state_transition",
    ]);
  });
});

describe("E2 PUT /mesocycles/{m}/details", () => {
  it("a draft saves incomplete details", async () => {
    const w = await world();
    const res = await call(detailsRoute, {
      account: w.account,
      method: "PUT",
      params: { mesocycleId: w.plan.meso.id },
      json: {
        name: "Renamed",
        startDate: null,
        lengthWeeks: 4,
        deloadEveryWeeks: 6,
      },
    });
    expect([res.status, res.body]).toEqual([200, { id: w.plan.meso.id }]);
    expect(
      await prisma().mesocycle.findUniqueOrThrow({
        where: { id: w.plan.meso.id },
      }),
    ).toMatchObject({
      name: "Renamed",
      startDate: null,
      lengthWeeks: 4,
      deloadEveryWeeks: 6,
    });
  });

  it("the active block keeps its start date and needs a deload inside it", async () => {
    const w = await world({ active: true });
    const start = addDays(today(), -7);
    const before = await planRows(w.account.userId);
    const moved = await call(detailsRoute, {
      account: w.account,
      method: "PUT",
      params: { mesocycleId: w.plan.meso.id },
      json: {
        name: "x",
        startDate: addDays(start, -1),
        lengthWeeks: 5,
        deloadEveryWeeks: 5,
      },
    });
    expect([moved.status, moved.body.error]).toEqual([
      400,
      { code: "invalid_state_transition", message: ACTIVE_START_DATE_LOCKED },
    ]);
    const deload = await call(detailsRoute, {
      account: w.account,
      method: "PUT",
      params: { mesocycleId: w.plan.meso.id },
      json: {
        name: "x",
        startDate: start,
        lengthWeeks: 5,
        deloadEveryWeeks: 6,
      },
    });
    expect([deload.status, deload.body.error.details]).toEqual([
      400,
      { deloadEveryWeeks: expect.any(String) },
    ]);
    expect(await planRows(w.account.userId)).toEqual(before);
    const ok = await call(detailsRoute, {
      account: w.account,
      method: "PUT",
      params: { mesocycleId: w.plan.meso.id },
      json: {
        name: "Renamed",
        startDate: start,
        lengthWeeks: 8,
        deloadEveryWeeks: 4,
      },
    });
    expect(ok.status).toBe(200);
  });

  it("a full replace: an omitted start date is a shape error", async () => {
    const w = await world();
    const res = await call(detailsRoute, {
      account: w.account,
      method: "PUT",
      params: { mesocycleId: w.plan.meso.id },
      json: { name: "x", lengthWeeks: 5, deloadEveryWeeks: 5 },
    });
    expect([res.status, res.body.error.details]).toEqual([
      400,
      { startDate: expect.any(String) },
    ]);
  });
});

describe("E3 POST /mesocycles/{m}/sessions", () => {
  it("adds a session on a free day or off the schedule; a keyed retry adds one", async () => {
    const w = await world();
    const k = key();
    const free = otherDay(todayWeekday());
    const json = { name: "Pull", dayOfWeek: free };
    const res = await call(addSessionRoute, {
      account: w.account,
      method: "POST",
      params: { mesocycleId: w.plan.meso.id },
      json,
      key: k,
    });
    expect(res.status).toBe(201);
    const retry = await call(addSessionRoute, {
      account: w.account,
      method: "POST",
      params: { mesocycleId: w.plan.meso.id },
      json,
      key: k,
    });
    expect([retry.status, retry.replayed, retry.body]).toEqual([
      201,
      "true",
      res.body,
    ]);
    const off = await call(addSessionRoute, {
      account: w.account,
      method: "POST",
      params: { mesocycleId: w.plan.meso.id },
      json: { name: "Extra", dayOfWeek: null },
      key: key(),
    });
    expect(off.status).toBe(201);
    const sessions = await prisma().session.findMany({
      where: { mesocycleId: w.plan.meso.id },
      orderBy: { position: "asc" },
    });
    expect(sessions.map((s) => [s.name, s.dayOfWeek])).toEqual([
      ["Alpha Push", todayWeekday()],
      ["Pull", free],
      ["Extra", null],
    ]);
  });

  it("an occupied day on a draft is a 409 naming the session; replace keeps it, unscheduled", async () => {
    const w = await world();
    const day = todayWeekday();
    const asked = await call(addSessionRoute, {
      account: w.account,
      method: "POST",
      params: { mesocycleId: w.plan.meso.id },
      json: { name: "Legs", dayOfWeek: day },
      key: key(),
    });
    expect([asked.status, asked.body.error]).toEqual([
      409,
      {
        code: "conflict",
        message: PLAN_BUILDER_COPY.occupiedDayTitle(day, "Alpha Push"),
        details: { occupiedBy: "Alpha Push", dayOfWeek: String(day) },
      },
    ]);
    const replaced = await call(addSessionRoute, {
      account: w.account,
      method: "POST",
      params: { mesocycleId: w.plan.meso.id },
      json: { name: "Legs", dayOfWeek: day, replace: true },
      key: key(),
    });
    expect(replaced.status).toBe(201);
    expect(
      (
        await prisma().session.findUniqueOrThrow({
          where: { id: w.plan.session.id },
        })
      ).dayOfWeek,
    ).toBeNull();
  });

  it("on the active block, replace onto an occupied day is refused and the occupant stays (RD-2)", async () => {
    const w = await world({ active: true });
    const day = todayWeekday();
    const before = await planRows(w.account.userId);
    const res = await call(addSessionRoute, {
      account: w.account,
      method: "POST",
      params: { mesocycleId: w.plan.meso.id },
      json: { name: "Legs", dayOfWeek: day, replace: true },
      key: key(),
    });
    expect([res.status, res.body.error]).toEqual([
      400,
      {
        code: "invalid_state_transition",
        message: PLAN_BUILDER_COPY.activeDayTaken(day, "Alpha Push"),
      },
    ]);
    expect(await planRows(w.account.userId)).toEqual(before);
    // Without replace it is still the conflict naming the occupant.
    const asked = await call(addSessionRoute, {
      account: w.account,
      method: "POST",
      params: { mesocycleId: w.plan.meso.id },
      json: { name: "Legs", dayOfWeek: day },
      key: key(),
    });
    expect([asked.status, asked.body.error.details.occupiedBy]).toEqual([
      409,
      "Alpha Push",
    ]);
  });

  it("a collision on the key's own claim is never read as a day conflict (review)", async () => {
    // The claim itself fails (say, an expired record the prune missed): the
    // raw unique violation must not be mapped to "That day already has…".
    const w = await world();
    const before = await planRows(w.account.userId);
    const spy = jest
      .spyOn(idempotency, "withIdempotency")
      .mockRejectedValueOnce(
        Object.assign(new Error("unique"), {
          name: "PrismaClientKnownRequestError",
          code: "P2002",
        }),
      );
    try {
      const res = await call(addSessionRoute, {
        account: w.account,
        method: "POST",
        params: { mesocycleId: w.plan.meso.id },
        json: { name: "Legs", dayOfWeek: todayWeekday() },
        key: key(),
      });
      expect(res.status).toBe(500);
      expect(res.body.error.code).toBe("internal_error");
    } finally {
      spy.mockRestore();
    }
    expect(await planRows(w.account.userId)).toEqual(before);
  });

  it("on the active block, a free-day add counts from today: no past missed days", async () => {
    const w = await world({ active: true, startWeeksAgo: 2 });
    // The block and its session were built on the start day, like a real one.
    const startInstant = new Date(`${addDays(today(), -14)}T12:00:00.000Z`);
    await prisma().mesocycle.update({
      where: { id: w.plan.meso.id },
      data: { createdAt: startInstant },
    });
    await prisma().session.update({
      where: { id: w.plan.session.id },
      data: { createdAt: startInstant },
    });
    await trainPastWeeks(w.account, w.plan);
    expect((await getTodayDashboard(w.account)).kind).not.toBe("missed_day");
    const history = await loggedRows(w.account.userId);

    const res = await call(addSessionRoute, {
      account: w.account,
      method: "POST",
      params: { mesocycleId: w.plan.meso.id },
      json: { name: "Pull", dayOfWeek: otherDay(todayWeekday()) },
      key: key(),
    });
    expect(res.status).toBe(201);
    expect((await getTodayDashboard(w.account)).kind).not.toBe("missed_day");
    for (const week of [1, 2]) {
      const days = (await getWeekSchedule(w.account, week))!.days;
      expect(days.map((d) => d.sessionName)).not.toContain("Pull");
    }
    expect(
      (await getWeekSchedule(w.account, 3))!.days.map((d) => d.sessionName),
    ).toContain("Pull");
    expect(await loggedRows(w.account.userId)).toEqual(history);
  });

  it("refuses a wrong shape and invalid values", async () => {
    const w = await world();
    for (const [json, field, code] of [
      [{ name: "x", dayOfWeek: "3" }, "dayOfWeek", "validation_error"],
      [{ name: "x" }, "dayOfWeek", "validation_error"],
      [
        { name: "x", dayOfWeek: 2, replace: "yes" },
        "replace",
        "validation_error",
      ],
      [{ name: "x", dayOfWeek: 8 }, "dayOfWeek", "validation_error"],
      [{ name: "", dayOfWeek: 2 }, "name", "validation_error"],
      [{ name: "x".repeat(81), dayOfWeek: 2 }, "name", "validation_error"],
    ] as const) {
      const res = await call(addSessionRoute, {
        account: w.account,
        method: "POST",
        params: { mesocycleId: w.plan.meso.id },
        json,
        key: key(),
      });
      expect([field, res.status, res.body.error.code]).toEqual([
        field,
        400,
        code,
      ]);
      expect(res.body.error.details).toHaveProperty(field);
    }
  });
});

describe("E4 PATCH and E5 DELETE /mesocycles/{m}/sessions/{s}", () => {
  it("renames; a blank name is refused", async () => {
    const w = await world({ active: true });
    const ok = await call(renameSessionRoute, {
      account: w.account,
      method: "PATCH",
      params: sessionPath(w),
      json: { name: "Push A" },
    });
    expect([ok.status, ok.body]).toEqual([200, { id: w.plan.session.id }]);
    const blank = await call(renameSessionRoute, {
      account: w.account,
      method: "PATCH",
      params: sessionPath(w),
      json: { name: " " },
    });
    expect([blank.status, blank.body.error.details]).toEqual([
      400,
      { name: "Enter a name." },
    ]);
    expect(
      (
        await prisma().session.findUniqueOrThrow({
          where: { id: w.plan.session.id },
        })
      ).name,
    ).toBe("Push A");
  });

  it("removes a session with its slots; a keyed retry replays after it is gone", async () => {
    const w = await world();
    const k = key();
    const res = await call(removeSessionRoute, {
      account: w.account,
      method: "DELETE",
      params: sessionPath(w),
      key: k,
    });
    expect([res.status, res.body]).toEqual([
      200,
      { id: w.plan.session.id, mesocycleId: w.plan.meso.id },
    ]);
    const retry = await call(removeSessionRoute, {
      account: w.account,
      method: "DELETE",
      params: sessionPath(w),
      key: k,
    });
    expect([retry.status, retry.replayed, retry.body]).toEqual([
      200,
      "true",
      res.body,
    ]);
    expect(
      await prisma().sessionExercise.count({
        where: { sessionId: w.plan.session.id },
      }),
    ).toBe(0);
    // A new key for the gone session is a 404.
    const again = await call(removeSessionRoute, {
      account: w.account,
      method: "DELETE",
      params: sessionPath(w),
      key: key(),
    });
    expect(again.status).toBe(404);
  });

  it("a trained session can't be removed; the server's words, and nothing changes", async () => {
    const w = await world({ active: true });
    await startToday(w.account, w.plan);
    const before = await planRows(w.account.userId);
    const history = await loggedRows(w.account.userId);
    const res = await call(removeSessionRoute, {
      account: w.account,
      method: "DELETE",
      params: sessionPath(w),
      key: key(),
    });
    expect([res.status, res.body.error]).toEqual([
      400,
      {
        code: "invalid_state_transition",
        message: PLAN_BUILDER_COPY.sessionHasHistory,
      },
    ]);
    expect(await planRows(w.account.userId)).toEqual(before);
    expect(await loggedRows(w.account.userId)).toEqual(history);
  });
});

describe("E6 PUT /mesocycles/{m}/sessions/{s}/day", () => {
  it("a draft's session moves; occupied asks; replace displaces", async () => {
    const w = await world();
    const pull = await addSession(w.account, {
      mesocycleId: w.plan.meso.id,
      name: "Pull",
      dayOfWeek: otherDay(todayWeekday()),
    });
    const free = otherDay(otherDay(todayWeekday()));
    const moved = await call(sessionDayRoute, {
      account: w.account,
      method: "PUT",
      params: sessionPath(w),
      json: { dayOfWeek: free },
    });
    expect([moved.status, moved.body]).toEqual([
      200,
      { id: w.plan.session.id, displacedId: null },
    ]);
    const asked = await call(sessionDayRoute, {
      account: w.account,
      method: "PUT",
      params: sessionPath(w),
      json: { dayOfWeek: otherDay(todayWeekday()) },
    });
    expect([asked.status, asked.body.error.details.occupiedBy]).toEqual([
      409,
      "Pull",
    ]);
    const replaced = await call(sessionDayRoute, {
      account: w.account,
      method: "PUT",
      params: sessionPath(w),
      json: { dayOfWeek: otherDay(todayWeekday()), replace: true },
    });
    expect([replaced.status, replaced.body]).toEqual([
      200,
      { id: w.plan.session.id, displacedId: pull.id },
    ]);
  });

  it("on the active block a day change is refused; the same day is a no-op", async () => {
    const w = await world({ active: true });
    const before = await planRows(w.account.userId);
    const refused = await call(sessionDayRoute, {
      account: w.account,
      method: "PUT",
      params: sessionPath(w),
      json: { dayOfWeek: otherDay(todayWeekday()) },
    });
    expect([refused.status, refused.body.error]).toEqual([
      400,
      { code: "invalid_state_transition", message: ACTIVE_DAY_LOCKED },
    ]);
    const same = await call(sessionDayRoute, {
      account: w.account,
      method: "PUT",
      params: sessionPath(w),
      json: { dayOfWeek: todayWeekday() },
    });
    expect([same.status, same.body]).toEqual([
      200,
      { id: w.plan.session.id, displacedId: null },
    ]);
    expect(await planRows(w.account.userId)).toEqual(before);
  });
});

describe("E7 POST /mesocycles/{m}/sessions/{s}/duplicate", () => {
  it("copies the plan into a new session; a keyed retry makes one copy", async () => {
    const w = await world();
    const k = key();
    const json = { dayOfWeek: null };
    const res = await call(duplicateSessionRoute, {
      account: w.account,
      method: "POST",
      params: sessionPath(w),
      json,
      key: k,
    });
    expect(res.status).toBe(201);
    const retry = await call(duplicateSessionRoute, {
      account: w.account,
      method: "POST",
      params: sessionPath(w),
      json,
      key: k,
    });
    expect([retry.replayed, retry.body]).toEqual(["true", res.body]);
    const copy = await prisma().session.findUniqueOrThrow({
      where: { id: res.body.id },
      include: { sessionExercises: { orderBy: { position: "asc" } } },
    });
    expect(copy.name).toBe("Alpha Push Copy");
    expect(
      copy.sessionExercises.map((s) => [
        s.exerciseId,
        s.plannedSets,
        s.targetRepMin,
        s.targetRepMax,
      ]),
    ).toEqual(
      w.slots.map((s) => [
        s.exerciseId,
        s.plannedSets,
        s.targetRepMin,
        s.targetRepMax,
      ]),
    );
    expect(
      await prisma().session.count({ where: { mesocycleId: w.plan.meso.id } }),
    ).toBe(2);
  });

  it("on the active block, replace onto an occupied day is refused", async () => {
    const w = await world({ active: true });
    const pull = await addSession(w.account, {
      mesocycleId: w.plan.meso.id,
      name: "Pull",
      dayOfWeek: otherDay(todayWeekday()),
    });
    const before = await planRows(w.account.userId);
    const res = await call(duplicateSessionRoute, {
      account: w.account,
      method: "POST",
      params: sessionPath(w),
      json: { dayOfWeek: otherDay(todayWeekday()), replace: true },
      key: key(),
    });
    expect([res.status, res.body.error.message]).toEqual([
      400,
      PLAN_BUILDER_COPY.activeDayTaken(otherDay(todayWeekday()), "Pull"),
    ]);
    expect(await planRows(w.account.userId)).toEqual(before);
    expect(
      (await prisma().session.findUniqueOrThrow({ where: { id: pull.id } }))
        .dayOfWeek,
    ).toBe(otherDay(todayWeekday()));
  });
});

describe("E8–E12 planned exercises", () => {
  const sets = { plannedSets: 4, targetRepMin: 6, targetRepMax: 8 };

  it("E8 adds at the end with the values typed; a keyed retry adds one", async () => {
    const w = await world();
    const k = key();
    const json = { exerciseId: lib.incline.id, ...sets };
    const res = await call(addExerciseRoute, {
      account: w.account,
      method: "POST",
      params: sessionPath(w),
      json,
      key: k,
    });
    expect(res.status).toBe(201);
    const retry = await call(addExerciseRoute, {
      account: w.account,
      method: "POST",
      params: sessionPath(w),
      json,
      key: k,
    });
    expect([retry.replayed, retry.body]).toEqual(["true", res.body]);
    expect(
      await prisma().sessionExercise.findUniqueOrThrow({
        where: { id: res.body.id },
      }),
    ).toMatchObject({ ...sets, exerciseId: lib.incline.id, position: 2 });
    expect(
      await prisma().sessionExercise.count({
        where: { sessionId: w.plan.session.id },
      }),
    ).toBe(3);
  });

  it("E8 refuses strings for numbers, a backwards range (never swapped), an archived or duplicate exercise, and an unknown one", async () => {
    const w = await world();
    const before = await planRows(w.account.userId);
    const archived = await prisma().exercise.create({
      data: {
        userId: w.account.userId,
        name: "Old Press",
        primaryMuscle: "chest",
        equipmentType: "barbell",
        isCustom: true,
      },
    });
    await archiveExercise(w.account, { exerciseId: archived.id });
    const cases: [unknown, number, string, string | null][] = [
      [
        { exerciseId: lib.incline.id, ...sets, plannedSets: "4" },
        400,
        "validation_error",
        "plannedSets",
      ],
      [
        {
          exerciseId: lib.incline.id,
          ...sets,
          targetRepMin: 10,
          targetRepMax: 8,
        },
        400,
        "validation_error",
        "targetRepMax",
      ],
      [
        { exerciseId: lib.incline.id, ...sets, plannedSets: 21 },
        400,
        "validation_error",
        "plannedSets",
      ],
      [
        { exerciseId: lib.incline.id, ...sets, targetRepMax: 101 },
        400,
        "validation_error",
        "targetRepMax",
      ],
      [
        { exerciseId: archived.id, ...sets },
        400,
        "validation_error",
        "exerciseId",
      ],
      [
        { exerciseId: lib.bench.id, ...sets },
        400,
        "validation_error",
        "exerciseId",
      ],
      [{ exerciseId: randomUUID(), ...sets }, 404, "not_found", null],
      [{ exerciseId: 5, ...sets }, 400, "validation_error", "exerciseId"],
    ];
    for (const [json, status, code, field] of cases) {
      const res = await call(addExerciseRoute, {
        account: w.account,
        method: "POST",
        params: sessionPath(w),
        json,
        key: key(),
      });
      expect([json, res.status, res.body.error.code]).toEqual([
        json,
        status,
        code,
      ]);
      if (field) expect(res.body.error.details).toHaveProperty(field);
    }
    expect(await planRows(w.account.userId)).toEqual(before);
  });

  it("E9 applies a permutation, refuses a stale or malformed list, and repeats as a no-op", async () => {
    const w = await world();
    const extra = await call(addExerciseRoute, {
      account: w.account,
      method: "POST",
      params: sessionPath(w),
      json: { exerciseId: lib.incline.id, ...sets },
      key: key(),
    });
    const [press, bench] = w.slots.map((s) => s.id);
    const order = [extra.body.id, press, bench];
    const res = await call(reorderRoute, {
      account: w.account,
      method: "PUT",
      params: sessionPath(w),
      json: { order },
    });
    expect([res.status, res.body]).toEqual([
      200,
      { id: w.plan.session.id, order },
    ]);
    const stored = async () =>
      (
        await prisma().sessionExercise.findMany({
          where: { sessionId: w.plan.session.id },
          orderBy: { position: "asc" },
          select: { id: true, position: true, updatedAt: true },
        })
      ).map((s) => ({ ...s, updatedAt: s.updatedAt.toISOString() }));
    const afterFirst = await stored();
    expect(afterFirst.map((s) => [s.id, s.position])).toEqual([
      [extra.body.id, 0],
      [press, 1],
      [bench, 2],
    ]);

    const again = await call(reorderRoute, {
      account: w.account,
      method: "PUT",
      params: sessionPath(w),
      json: { order },
    });
    expect([again.status, again.body]).toEqual([200, res.body]);
    expect(await stored()).toEqual(afterFirst);

    for (const [json, status, code] of [
      [{ order: [press, bench] }, 409, "conflict"],
      [{ order: [...order, randomUUID()] }, 409, "conflict"],
      [{ order: [extra.body.id, press, randomUUID()] }, 409, "conflict"],
      [{ order: [press, press, bench] }, 400, "validation_error"],
      [{ order: [press, bench, "not-a-uuid"] }, 400, "validation_error"],
      [{ order: [press, bench, 3] }, 400, "validation_error"],
      [{ order: press }, 400, "validation_error"],
      [{}, 400, "validation_error"],
    ] as const) {
      const r = await call(reorderRoute, {
        account: w.account,
        method: "PUT",
        params: sessionPath(w),
        json,
      });
      expect([json, r.status, r.body.error.code]).toEqual([json, status, code]);
      if (status === 400) {
        expect(r.body.error.details).toHaveProperty("order");
      }
    }
    expect(await stored()).toEqual(afterFirst);
  });

  it("E10 edits sets and reps; a started workout keeps its snapshot", async () => {
    const w = await world({ active: true });
    const { les } = await startToday(w.account, w.plan);
    const snapshot = les.map((le) => [
      le.plannedSets,
      le.targetRepMin,
      le.targetRepMax,
    ]);
    const res = await call(updateExerciseRoute, {
      account: w.account,
      method: "PATCH",
      params: { ...sessionPath(w), sessionExerciseId: w.slots[0].id },
      json: { plannedSets: 5, targetRepMin: 12, targetRepMax: 12 },
    });
    expect([res.status, res.body]).toEqual([200, { id: w.slots[0].id }]);
    expect(
      await prisma().sessionExercise.findUniqueOrThrow({
        where: { id: w.slots[0].id },
      }),
    ).toMatchObject({ plannedSets: 5, targetRepMin: 12, targetRepMax: 12 });
    const after = await prisma().loggedExercise.findMany({
      where: { id: { in: les.map((l) => l.id) } },
      orderBy: { position: "asc" },
    });
    expect(
      after.map((le) => [le.plannedSets, le.targetRepMin, le.targetRepMax]),
    ).toEqual(snapshot);
    const backwards = await call(updateExerciseRoute, {
      account: w.account,
      method: "PATCH",
      params: { ...sessionPath(w), sessionExerciseId: w.slots[0].id },
      json: { plannedSets: 5, targetRepMin: 12, targetRepMax: 10 },
    });
    expect([backwards.status, backwards.body.error.details]).toEqual([
      400,
      { targetRepMax: expect.any(String) },
    ]);
  });

  it("E11 replaces keeping sets, reps and place; the same exercise is a no-op", async () => {
    const w = await world();
    const params = { ...sessionPath(w), sessionExerciseId: w.slots[0].id };
    const res = await call(replaceExerciseRoute, {
      account: w.account,
      method: "PUT",
      params,
      json: { exerciseId: lib.incline.id },
    });
    expect([res.status, res.body]).toEqual([200, { id: w.slots[0].id }]);
    expect(
      await prisma().sessionExercise.findUniqueOrThrow({
        where: { id: w.slots[0].id },
      }),
    ).toMatchObject({
      exerciseId: lib.incline.id,
      plannedSets: w.slots[0].plannedSets,
      targetRepMin: w.slots[0].targetRepMin,
      targetRepMax: w.slots[0].targetRepMax,
      position: 0,
    });
    const same = await call(replaceExerciseRoute, {
      account: w.account,
      method: "PUT",
      params,
      json: { exerciseId: lib.incline.id },
    });
    expect(same.status).toBe(200);
    const dup = await call(replaceExerciseRoute, {
      account: w.account,
      method: "PUT",
      params,
      json: { exerciseId: lib.bench.id },
    });
    expect([dup.status, dup.body.error.message]).toEqual([
      400,
      "Already in this session.",
    ]);
  });

  it("E12 removes the slot only; a keyed retry replays", async () => {
    const w = await world();
    const k = key();
    const params = { ...sessionPath(w), sessionExerciseId: w.slots[0].id };
    const res = await call(removeExerciseRoute, {
      account: w.account,
      method: "DELETE",
      params,
      key: k,
    });
    expect([res.status, res.body]).toEqual([
      200,
      { id: w.slots[0].id, sessionId: w.plan.session.id },
    ]);
    const retry = await call(removeExerciseRoute, {
      account: w.account,
      method: "DELETE",
      params,
      key: k,
    });
    expect([retry.status, retry.replayed]).toEqual([200, "true"]);
    expect(
      await prisma().exercise.findUnique({ where: { id: lib.chestPress.id } }),
    ).not.toBeNull();
    expect(
      await prisma().sessionExercise.findMany({
        where: { sessionId: w.plan.session.id },
        select: { id: true, position: true },
      }),
    ).toEqual([{ id: w.slots[1].id, position: 0 }]);
  });
});

describe("E13–E15 planned cardio", () => {
  it("adds on a free day; a taken day is a 409; values are checked", async () => {
    const w = await world();
    const free = otherDay(todayWeekday());
    const res = await call(addCardioRoute, {
      account: w.account,
      method: "POST",
      params: { mesocycleId: w.plan.meso.id },
      json: { dayOfWeek: free, type: "Bike", durationMin: 15 },
      key: key(),
    });
    expect(res.status).toBe(201);
    for (const [json, status, field] of [
      [{ dayOfWeek: free, type: "Row", durationMin: 10 }, 409, "dayOfWeek"],
      [{ dayOfWeek: null, type: "Row", durationMin: 10 }, 400, "dayOfWeek"],
      [{ dayOfWeek: 3, type: "Row", durationMin: "10" }, 400, "durationMin"],
      [{ dayOfWeek: 3, type: "Row", durationMin: 601 }, 400, "durationMin"],
      [{ dayOfWeek: 3, type: "", durationMin: 10 }, 400, "type"],
    ] as const) {
      const r = await call(addCardioRoute, {
        account: w.account,
        method: "POST",
        params: { mesocycleId: w.plan.meso.id },
        json,
        key: key(),
      });
      expect([json, r.status]).toEqual([json, status]);
      expect(r.body.error.details).toHaveProperty(field);
    }
  });

  it("a day change returns a new id that a keyed retry replays; logged cardio is untouched; remove replays", async () => {
    const w = await world({ active: true });
    await logCardio(w.account, {
      mesocycleId: w.plan.meso.id,
      scheduledFor: today(),
      type: "Incline walk",
      durationMin: "20",
    });
    const history = await loggedRows(w.account.userId);
    const params = {
      mesocycleId: w.plan.meso.id,
      plannedCardioId: w.cardio.id,
    };
    const same = await call(updateCardioRoute, {
      account: w.account,
      method: "PUT",
      params,
      json: { dayOfWeek: todayWeekday(), type: "Walk", durationMin: 25 },
      key: key(),
    });
    expect([same.status, same.body]).toEqual([200, { id: w.cardio.id }]);

    const k = key();
    const json = {
      dayOfWeek: otherDay(todayWeekday()),
      type: "Walk",
      durationMin: 25,
    };
    const moved = await call(updateCardioRoute, {
      account: w.account,
      method: "PUT",
      params,
      json,
      key: k,
    });
    expect(moved.status).toBe(200);
    expect(moved.body.id).not.toBe(w.cardio.id);
    const retry = await call(updateCardioRoute, {
      account: w.account,
      method: "PUT",
      params,
      json,
      key: k,
    });
    expect([retry.status, retry.replayed, retry.body]).toEqual([
      200,
      "true",
      moved.body,
    ]);

    const rk = key();
    const removeParams = {
      mesocycleId: w.plan.meso.id,
      plannedCardioId: moved.body.id,
    };
    const removed = await call(removeCardioRoute, {
      account: w.account,
      method: "DELETE",
      params: removeParams,
      key: rk,
    });
    expect([removed.status, removed.body]).toEqual([
      200,
      { id: moved.body.id, mesocycleId: w.plan.meso.id },
    ]);
    const removedAgain = await call(removeCardioRoute, {
      account: w.account,
      method: "DELETE",
      params: removeParams,
      key: rk,
    });
    expect([removedAgain.status, removedAgain.replayed]).toEqual([200, "true"]);
    expect(
      await prisma().plannedCardio.count({
        where: { mesocycleId: w.plan.meso.id },
      }),
    ).toBe(0);
    expect(await loggedRows(w.account.userId)).toEqual(history);
  });
});

describe("archived blocks are read-only", () => {
  it("every write is refused and nothing changes", async () => {
    const w = await world();
    await archiveDraftMesocycle(w.account, { mesocycleId: w.plan.meso.id });
    const before = await planRows(w.account.userId);
    const s = sessionPath(w);
    const slot = { ...s, sessionExerciseId: w.slots[0].id };
    const cardio = {
      mesocycleId: w.plan.meso.id,
      plannedCardioId: w.cardio.id,
    };
    const sets = { plannedSets: 3, targetRepMin: 5, targetRepMax: 5 };
    const writes: [unknown, Parameters<typeof call>[1]][] = [
      [
        detailsRoute,
        {
          account: w.account,
          method: "PUT",
          params: { mesocycleId: w.plan.meso.id },
          json: {
            name: "x",
            startDate: null,
            lengthWeeks: 5,
            deloadEveryWeeks: 5,
          },
        },
      ],
      [
        addSessionRoute,
        {
          account: w.account,
          method: "POST",
          params: { mesocycleId: w.plan.meso.id },
          json: { name: "x", dayOfWeek: null },
          key: key(),
        },
      ],
      [
        renameSessionRoute,
        { account: w.account, method: "PATCH", params: s, json: { name: "x" } },
      ],
      [
        removeSessionRoute,
        { account: w.account, method: "DELETE", params: s, key: key() },
      ],
      [
        sessionDayRoute,
        {
          account: w.account,
          method: "PUT",
          params: s,
          json: { dayOfWeek: null },
        },
      ],
      [
        duplicateSessionRoute,
        {
          account: w.account,
          method: "POST",
          params: s,
          json: { dayOfWeek: null },
          key: key(),
        },
      ],
      [
        addExerciseRoute,
        {
          account: w.account,
          method: "POST",
          params: s,
          json: { exerciseId: lib.incline.id, ...sets },
          key: key(),
        },
      ],
      [
        reorderRoute,
        {
          account: w.account,
          method: "PUT",
          params: s,
          json: { order: [w.slots[1].id, w.slots[0].id] },
        },
      ],
      [
        updateExerciseRoute,
        { account: w.account, method: "PATCH", params: slot, json: sets },
      ],
      [
        replaceExerciseRoute,
        {
          account: w.account,
          method: "PUT",
          params: slot,
          json: { exerciseId: lib.incline.id },
        },
      ],
      [
        removeExerciseRoute,
        { account: w.account, method: "DELETE", params: slot, key: key() },
      ],
      [
        addCardioRoute,
        {
          account: w.account,
          method: "POST",
          params: { mesocycleId: w.plan.meso.id },
          json: { dayOfWeek: 1, type: "Bike", durationMin: 10 },
          key: key(),
        },
      ],
      [
        updateCardioRoute,
        {
          account: w.account,
          method: "PUT",
          params: cardio,
          json: { dayOfWeek: 1, type: "Bike", durationMin: 10 },
          key: key(),
        },
      ],
      [
        removeCardioRoute,
        { account: w.account, method: "DELETE", params: cardio, key: key() },
      ],
    ];
    for (const [handler, opts] of writes) {
      const res = await call(handler, opts);
      expect([
        opts.method,
        opts.params,
        res.status,
        res.body.error.code,
      ]).toEqual([opts.method, opts.params, 400, "invalid_state_transition"]);
    }
    expect(await planRows(w.account.userId)).toEqual(before);
  });
});

describe("history integrity", () => {
  it("no plan write on the trained active block changes logged history, goals, or baselines", async () => {
    const w = await world({ active: true, startWeeksAgo: 2 });
    await trainPastWeeks(w.account, w.plan);
    await startToday(w.account, w.plan);
    const history = await loggedRows(w.account.userId);
    const s = sessionPath(w);
    const added = await call(addSessionRoute, {
      account: w.account,
      method: "POST",
      params: { mesocycleId: w.plan.meso.id },
      json: { name: "Pull", dayOfWeek: otherDay(todayWeekday()) },
      key: key(),
    });
    const responses = [
      added,
      await call(renameSessionRoute, {
        account: w.account,
        method: "PATCH",
        params: s,
        json: { name: "Push B" },
      }),
      await call(reorderRoute, {
        account: w.account,
        method: "PUT",
        params: s,
        json: { order: [w.slots[1].id, w.slots[0].id] },
      }),
      await call(addExerciseRoute, {
        account: w.account,
        method: "POST",
        params: s,
        json: {
          exerciseId: lib.incline.id,
          plannedSets: 2,
          targetRepMin: 8,
          targetRepMax: 12,
        },
        key: key(),
      }),
      await call(updateExerciseRoute, {
        account: w.account,
        method: "PATCH",
        params: { ...s, sessionExerciseId: w.slots[1].id },
        json: { plannedSets: 6, targetRepMin: 3, targetRepMax: 3 },
      }),
      await call(removeExerciseRoute, {
        account: w.account,
        method: "DELETE",
        params: { ...s, sessionExerciseId: w.slots[0].id },
        key: key(),
      }),
      await call(duplicateSessionRoute, {
        account: w.account,
        method: "POST",
        params: s,
        json: { dayOfWeek: null },
        key: key(),
      }),
      await call(removeSessionRoute, {
        account: w.account,
        method: "DELETE",
        params: { mesocycleId: w.plan.meso.id, sessionId: added.body.id },
        key: key(),
      }),
      await call(updateCardioRoute, {
        account: w.account,
        method: "PUT",
        params: {
          mesocycleId: w.plan.meso.id,
          plannedCardioId: w.cardio.id,
        },
        json: { dayOfWeek: 3, type: "Row", durationMin: 12 },
        key: key(),
      }),
      await call(detailsRoute, {
        account: w.account,
        method: "PUT",
        params: { mesocycleId: w.plan.meso.id },
        json: {
          name: "Renamed",
          startDate: addDays(today(), -14),
          lengthWeeks: 6,
          deloadEveryWeeks: 6,
        },
      }),
    ];
    expect(responses.map((r) => r.status)).toEqual([
      201, 200, 200, 201, 200, 200, 201, 200, 200, 200,
    ]);
    // The one change is the schema's own (LoggedExercise.sessionExerciseId is
    // onDelete: SetNull, as on the web): the removed slot's link is cleared.
    // The logged exercise, its planned identity, sets, and gym stay as logged.
    const removedSlot = w.slots[0].id;
    expect(await loggedRows(w.account.userId)).toEqual({
      ...history,
      logged_exercises: history.logged_exercises.map((r) => {
        const row = (r as { row: Record<string, unknown> }).row;
        return row.session_exercise_id === removedSlot
          ? { row: { ...row, session_exercise_id: null } }
          : r;
      }),
    });
    expect(
      history.logged_exercises.some(
        (r) =>
          (r as { row: Record<string, unknown> }).row.session_exercise_id ===
          removedSlot,
      ),
    ).toBe(true);
  });
});

describe("web regression: replace on the active block (RD-2)", () => {
  it("addSessionAction and duplicateSessionAction refuse it and move nothing", async () => {
    const w = await world({ active: true });
    mockRequireAccount.mockResolvedValue(w.account);
    const before = await planRows(w.account.userId);
    const day = todayWeekday();
    const added = await addSessionAction({
      mesocycleId: w.plan.meso.id,
      name: "Legs",
      dayOfWeek: day,
      replace: true,
    });
    expect(added).toEqual({
      ok: false,
      error: {
        code: "invalid_state_transition",
        message: PLAN_BUILDER_COPY.activeDayTaken(day, "Alpha Push"),
      },
    });
    const pull = await addSession(w.account, {
      mesocycleId: w.plan.meso.id,
      name: "Pull",
      dayOfWeek: otherDay(day),
    });
    const afterAdd = await planRows(w.account.userId);
    const duplicated = await duplicateSessionAction({
      sessionId: pull.id,
      dayOfWeek: day,
      replace: true,
    });
    expect(duplicated).toMatchObject({
      ok: false,
      error: { code: "invalid_state_transition" },
    });
    expect(await planRows(w.account.userId)).toEqual(afterAdd);
    expect(before.sessions).toHaveLength(1);
  });

  it("on a draft, Replace still keeps the occupant under Not on the schedule", async () => {
    const w = await world();
    mockRequireAccount.mockResolvedValue(w.account);
    const res = await addSessionAction({
      mesocycleId: w.plan.meso.id,
      name: "Legs",
      dayOfWeek: todayWeekday(),
      replace: true,
    });
    expect(res.ok).toBe(true);
    expect(
      (
        await prisma().session.findUniqueOrThrow({
          where: { id: w.plan.session.id },
        })
      ).dayOfWeek,
    ).toBeNull();
  });
});
