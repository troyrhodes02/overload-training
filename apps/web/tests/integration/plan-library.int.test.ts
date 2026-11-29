/**
 * Pitch 27C — the Plan Library: grouping, activation with its confirmation
 * and start date, concurrency, duplicate and use again, and the history that
 * none of it may touch (spec §2, §7). Against the throwaway database.
 */
import { randomUUID } from "node:crypto";
import { DomainError } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import {
  activateMesocycle,
  archiveDraftMesocycle,
  duplicateMesocycle,
} from "@/lib/plan/mesocycles";
import { getMesocycleWeek, listMesocyclesForHome } from "@/lib/plan/queries";
import { startOrResumeWorkout } from "@/lib/logging/sessions";
import {
  completeWorkoutAndReconcile,
  logSetAndReconcile,
} from "@/lib/logging/workflows";
import { getHistoryWeek } from "@/lib/logging/history-week";
import { getHistoryMonth } from "@/lib/logging/history-month";
import { shareWorkout } from "@/lib/sharing/shares";
import { addSharedBlock } from "@/lib/sharing/imports";
import { getSharePreview } from "@/lib/sharing/preview";
import { addDays } from "@overload/shared/plan/calendar";
import { GET as libraryRoute } from "@/app/api/mobile/v1/mesocycles/route";
import { GET as blockRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/route";
import { POST as activateRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/activate/route";
import { POST as duplicateRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/duplicate/route";
import { GET as planRoute } from "@/app/api/mobile/v1/plan/route";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import { activePlan, library, today, type Lib } from "./isolation/fixtures";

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

const prisma = () => getTestPrisma();
let lib: Lib;
beforeEach(async () => {
  lib = await library();
});

async function fails(p: Promise<unknown>): Promise<DomainError> {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(DomainError);
  return err as DomainError;
}

/** Every logged row the account owns, to prove a plan operation never touched it. */
async function loggedRows(userId: string) {
  const tables = [
    "logged_sessions",
    "logged_exercises",
    "logged_sets",
    "cardio_logs",
    "gym_exercise_baselines",
    "goals",
    "missed_day_resolutions",
    "schedule_moves",
  ];
  const out: Record<string, unknown[]> = {};
  for (const t of tables) {
    out[t] = await prisma().$queryRawUnsafe(
      `SELECT to_jsonb(x) AS row FROM "${t}" x WHERE x.user_id = $1::uuid ORDER BY to_jsonb(x)::text`,
      userId,
    );
  }
  return out;
}

/** An account training block A for two weeks, with a ready draft B beside it. */
async function trainedAccount(): Promise<{
  account: Account;
  a: Awaited<ReturnType<typeof activePlan>>;
  b: Awaited<ReturnType<typeof activePlan>>;
  loggedIds: string[];
}> {
  const account = await createTestAccount();
  const a = await activePlan(account, lib, "Strength", { startWeeksAgo: 2 });
  const loggedIds: string[] = [];
  for (const weeksAgo of [2, 1]) {
    const { loggedSessionId } = await startOrResumeWorkout(account, {
      sessionId: a.session.id,
      scheduledFor: addDays(today(), -7 * weeksAgo),
      gymId: a.gym.id,
    });
    loggedIds.push(loggedSessionId);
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
  const b = await activePlan(account, lib, "Upper Lower", { activate: false });
  // The draft starts today, as the iPhone's start-date choices allow (RD-3).
  await prisma().mesocycle.update({
    where: { id: b.meso.id },
    data: { startDate: new Date(`${today()}T00:00:00.000Z`) },
  });
  return { account, a, b, loggedIds };
}

const tokenFor = (userId: string) => `t.${userId}.s`;
async function call(
  handler: unknown,
  opts: {
    userId: string;
    params?: Record<string, string>;
    json?: unknown;
    key?: string;
  },
) {
  const headers: Record<string, string> = {
    authorization: `Bearer ${tokenFor(opts.userId)}`,
    "x-overload-app-version": "9.9.9",
  };
  if (opts.json !== undefined) headers["content-type"] = "application/json";
  if (opts.key) headers["idempotency-key"] = opts.key;
  const res = await (
    handler as (
      r: Request,
      c: { params: Promise<Record<string, string>> },
    ) => Promise<Response>
  )(
    new Request("http://localhost/api/mobile/v1/x", {
      method: opts.json !== undefined ? "POST" : "GET",
      headers,
      body: opts.json !== undefined ? JSON.stringify(opts.json) : undefined,
    }),
    { params: Promise.resolve(opts.params ?? {}) },
  );
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

describe("grouping", () => {
  it("lists the active block, drafts, and archived blocks, and nothing else's", async () => {
    const { account, a, b } = await trainedAccount();
    const other = await createTestAccount();
    await activePlan(other, lib, "Other");
    await activateMesocycle(account, {
      mesocycleId: b.meso.id,
      expectedActiveId: a.meso.id,
    });
    const copy = await duplicateMesocycle(account, {
      sourceMesocycleId: a.meso.id,
    });
    const home = await listMesocyclesForHome(account);
    expect(home.active?.id).toBe(b.meso.id);
    expect(home.drafts.map((d) => d.id)).toEqual([copy.id]);
    expect(home.previous.map((d) => d.id)).toEqual([a.meso.id]);

    const res = await call(libraryRoute, { userId: account.userId });
    expect(res.status).toBe(200);
    expect(res.body.active.id).toBe(b.meso.id);
    expect(res.body.drafts.map((d: { id: string }) => d.id)).toEqual([copy.id]);
    expect(res.body.archived.map((d: { id: string }) => d.id)).toEqual([
      a.meso.id,
    ]);
    expect(res.body.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("reads one block's whole structure, any status", async () => {
    const { account, a, b } = await trainedAccount();
    for (const id of [a.meso.id, b.meso.id]) {
      const res = await call(blockRoute, {
        userId: account.userId,
        params: { mesocycleId: id },
      });
      expect(res.status).toBe(200);
      expect(res.body.block.id).toBe(id);
      expect(res.body.block.week.filter(Boolean)).toHaveLength(1);
      expect(res.body.block.cardio.filter(Boolean)).toHaveLength(1);
    }
    const draft = await call(blockRoute, {
      userId: account.userId,
      params: { mesocycleId: b.meso.id },
    });
    expect(draft.body.block.activeOther).toEqual({
      id: a.meso.id,
      name: "Strength Block",
    });
  });
});

describe("activation", () => {
  it("archives the confirmed active block and activates the draft, leaving history identical", async () => {
    const { account, a, b, loggedIds } = await trainedAccount();
    const before = await loggedRows(account.userId);
    const weekBefore = JSON.stringify(
      await getHistoryWeek(account, addDays(today(), -7)),
    );
    const r = await activateMesocycle(account, {
      mesocycleId: b.meso.id,
      expectedActiveId: a.meso.id,
    });
    expect(r).toEqual({ id: b.meso.id, archivedId: a.meso.id });
    const rows = await prisma().mesocycle.findMany({
      where: { userId: account.userId },
      select: { id: true, status: true },
    });
    expect(Object.fromEntries(rows.map((m) => [m.id, m.status]))).toEqual({
      [a.meso.id]: "archived",
      [b.meso.id]: "active",
    });
    expect(await loggedRows(account.userId)).toEqual(before);
    // History reads every block: last week's workout from the archived block
    // is still there, and the calendar still marks both trained days.
    const weekAfter = JSON.stringify(
      await getHistoryWeek(account, addDays(today(), -7)),
    );
    expect(weekAfter).toContain(loggedIds[1]);
    expect(weekBefore).toContain(loggedIds[1]);
    const months = new Set(
      [-14, -7].map((d) => addDays(today(), d).slice(0, 7)),
    );
    const seen = new Set<string>();
    for (const m of months) {
      const json = JSON.stringify(await getHistoryMonth(account, m));
      for (const id of loggedIds) if (json.includes(id)) seen.add(id);
    }
    expect([...seen].sort()).toEqual([...loggedIds].sort());
  });

  it("refuses a stale confirmation and changes nothing, not even the chosen start date", async () => {
    const { account, a, b } = await trainedAccount();
    const third = await activePlan(account, lib, "Third", { activate: false });
    await prisma().mesocycle.update({
      where: { id: third.meso.id },
      data: { startDate: null },
    });
    const before = await prisma().mesocycle.findMany({
      where: { userId: account.userId },
      orderBy: { id: "asc" },
    });
    // The lifter confirmed "nothing is active", but A is.
    const err = await fails(
      activateMesocycle(account, {
        mesocycleId: third.meso.id,
        expectedActiveId: null,
        startDate: today(),
      }),
    );
    expect(err.code).toBe("conflict");
    // …or named the wrong block.
    expect(
      (
        await fails(
          activateMesocycle(account, {
            mesocycleId: third.meso.id,
            expectedActiveId: b.meso.id,
            startDate: today(),
          }),
        )
      ).code,
    ).toBe("conflict");
    expect(
      await prisma().mesocycle.findMany({
        where: { userId: account.userId },
        orderBy: { id: "asc" },
      }),
    ).toEqual(before);
    expect(a.meso.id).toBeTruthy();
  });

  it("a start date chosen while activating lets an undated draft (an imported block) go live", async () => {
    const { account, a } = await trainedAccount();
    const copy = await duplicateMesocycle(account, {
      sourceMesocycleId: a.meso.id,
    });
    const week = await getMesocycleWeek(account, copy.id);
    expect(week?.readiness.issues.map((i) => i.code)).toEqual([
      "start_date_missing",
    ]);
    // Without a date it is refused, and nothing changes.
    expect(
      (
        await fails(
          activateMesocycle(account, {
            mesocycleId: copy.id,
            expectedActiveId: a.meso.id,
          }),
        )
      ).code,
    ).toBe("invalid_state_transition");
    expect(
      (
        await fails(
          activateMesocycle(account, {
            mesocycleId: copy.id,
            expectedActiveId: a.meso.id,
            startDate: "2026-02-30",
          }),
        )
      ).code,
    ).toBe("validation_error");
    const start = addDays(today(), 1);
    await activateMesocycle(account, {
      mesocycleId: copy.id,
      expectedActiveId: a.meso.id,
      startDate: start,
    });
    const row = await prisma().mesocycle.findUniqueOrThrow({
      where: { id: copy.id },
    });
    expect(row.status).toBe("active");
    expect(row.startDate?.toISOString().slice(0, 10)).toBe(start);
  });

  it("concurrent activations of two drafts leave exactly one active block", async () => {
    const { account, a, b } = await trainedAccount();
    const c = await activePlan(account, lib, "Third", { activate: false });
    const results = await Promise.allSettled([
      activateMesocycle(account, {
        mesocycleId: b.meso.id,
        expectedActiveId: a.meso.id,
      }),
      activateMesocycle(account, {
        mesocycleId: c.meso.id,
        expectedActiveId: a.meso.id,
      }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as
      PromiseRejectedResult | undefined;
    expect((rejected?.reason as DomainError).code).toBe("conflict");
    expect(
      await prisma().mesocycle.count({
        where: { userId: account.userId, status: "active" },
      }),
    ).toBe(1);
    expect(
      (await prisma().mesocycle.findUniqueOrThrow({ where: { id: a.meso.id } }))
        .status,
    ).toBe("archived");
  });

  it("a double activation of one draft: the second is refused, and a keyed retry replays the first answer", async () => {
    const { account, a, b } = await trainedAccount();
    await activateMesocycle(account, {
      mesocycleId: b.meso.id,
      expectedActiveId: a.meso.id,
    });
    expect(
      (
        await fails(
          activateMesocycle(account, {
            mesocycleId: b.meso.id,
            expectedActiveId: a.meso.id,
          }),
        )
      ).code,
    ).toBe("invalid_state_transition");

    const c = await activePlan(account, lib, "Third", { activate: false });
    const key = `k-${randomUUID()}`;
    const json = { expectedActiveId: b.meso.id, startDate: today() };
    const [first, second] = await Promise.all([
      call(activateRoute, {
        userId: account.userId,
        params: { mesocycleId: c.meso.id },
        json,
        key,
      }),
      call(activateRoute, {
        userId: account.userId,
        params: { mesocycleId: c.meso.id },
        json,
        key,
      }),
    ]);
    const ok = [first, second].filter((r) => r.status === 200);
    expect(ok.length).toBeGreaterThanOrEqual(1);
    for (const r of ok) {
      expect(r.body).toEqual({ id: c.meso.id, archivedId: b.meso.id });
    }
    const replay = await call(activateRoute, {
      userId: account.userId,
      params: { mesocycleId: c.meso.id },
      json,
      key,
    });
    expect(replay.status).toBe(200);
    expect(replay.body).toEqual({ id: c.meso.id, archivedId: b.meso.id });
    expect(
      await prisma().mesocycle.count({
        where: { userId: account.userId, status: "active" },
      }),
    ).toBe(1);
  });

  it("review NB2: two racing activations through the mobile API answer 200 and 409, never 500", async () => {
    const { account, a, b } = await trainedAccount();
    const c = await activePlan(account, lib, "Third", { activate: false });
    const json = { expectedActiveId: a.meso.id, startDate: today() };
    const results = await Promise.all(
      [b.meso.id, c.meso.id].map((mesocycleId) =>
        call(activateRoute, {
          userId: account.userId,
          params: { mesocycleId },
          json,
          key: `k-${randomUUID()}`,
        }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(
      await prisma().mesocycle.count({
        where: { userId: account.userId, status: "active" },
      }),
    ).toBe(1);
  });

  it("cancelling is no request: listing and reading change nothing", async () => {
    const { account, b } = await trainedAccount();
    const before = await prisma().mesocycle.findMany({
      where: { userId: account.userId },
      orderBy: { id: "asc" },
    });
    await call(libraryRoute, { userId: account.userId });
    await call(blockRoute, {
      userId: account.userId,
      params: { mesocycleId: b.meso.id },
    });
    expect(
      await prisma().mesocycle.findMany({
        where: { userId: account.userId },
        orderBy: { id: "asc" },
      }),
    ).toEqual(before);
  });
});

describe("duplicate and use again", () => {
  it("copies the plan into an independent draft with no start date; the source and history are untouched", async () => {
    const { account, a } = await trainedAccount();
    const sourceBefore = await getMesocycleWeek(account, a.meso.id);
    const logged = await loggedRows(account.userId);
    const copy = await duplicateMesocycle(account, {
      sourceMesocycleId: a.meso.id,
    });
    expect(copy.name).toBe("Strength Block Copy");
    const row = await prisma().mesocycle.findUniqueOrThrow({
      where: { id: copy.id },
      include: {
        sessions: { include: { sessionExercises: true } },
        plannedCardio: true,
      },
    });
    expect(row).toMatchObject({
      status: "draft",
      startDate: null,
      lengthWeeks: 5,
      deloadEveryWeeks: 5,
    });
    const source = await prisma().session.findUniqueOrThrow({
      where: { id: a.session.id },
      include: { sessionExercises: { orderBy: { position: "asc" } } },
    });
    expect(row.sessions).toHaveLength(1);
    const s = row.sessions[0];
    expect(s.id).not.toBe(source.id);
    // The same recurring workout (lineage), so weight memory continues.
    expect(s.lineageId).toBe(source.lineageId);
    expect(
      s.sessionExercises
        .sort((x, y) => x.position - y.position)
        .map((e) => [
          e.exerciseId,
          e.plannedSets,
          e.targetRepMin,
          e.targetRepMax,
        ]),
    ).toEqual(
      source.sessionExercises.map((e) => [
        e.exerciseId,
        e.plannedSets,
        e.targetRepMin,
        e.targetRepMax,
      ]),
    );
    expect(row.plannedCardio).toHaveLength(1);
    expect(await getMesocycleWeek(account, a.meso.id)).toEqual(sourceBefore);
    expect(await loggedRows(account.userId)).toEqual(logged);
    // Editing the copy never reaches the source.
    await prisma().sessionExercise.updateMany({
      where: { sessionId: s.id },
      data: { plannedSets: 5 },
    });
    expect(await getMesocycleWeek(account, a.meso.id)).toEqual(sourceBefore);
  });

  it("uses an archived block again as a new draft; the archived block keeps its dates and status", async () => {
    const { account, a, b } = await trainedAccount();
    await activateMesocycle(account, {
      mesocycleId: b.meso.id,
      expectedActiveId: a.meso.id,
    });
    const archived = await prisma().mesocycle.findUniqueOrThrow({
      where: { id: a.meso.id },
    });
    const res = await call(duplicateRoute, {
      userId: account.userId,
      params: { mesocycleId: a.meso.id },
      json: {},
      key: `k-${randomUUID()}`,
    });
    expect(res.status).toBe(201);
    const again = await prisma().mesocycle.findUniqueOrThrow({
      where: { id: res.body.id },
    });
    expect(again).toMatchObject({ status: "draft", startDate: null });
    expect(
      await prisma().mesocycle.findUniqueOrThrow({ where: { id: a.meso.id } }),
    ).toEqual(archived);
    // Logged workouts still point at the archived block.
    expect(
      await prisma().loggedSession.count({
        where: { mesocycleId: a.meso.id },
      }),
    ).toBe(2);
    expect(
      await prisma().loggedSession.count({ where: { mesocycleId: again.id } }),
    ).toBe(0);
  });

  it("drafts can be duplicated too, and archive applies to drafts only", async () => {
    const { account, a, b } = await trainedAccount();
    const copy = await duplicateMesocycle(account, {
      sourceMesocycleId: b.meso.id,
    });
    expect(copy.name).toBe("Upper Lower Block Copy");
    await archiveDraftMesocycle(account, { mesocycleId: copy.id });
    expect(
      (await prisma().mesocycle.findUniqueOrThrow({ where: { id: copy.id } }))
        .status,
    ).toBe("archived");
    expect(
      (await fails(archiveDraftMesocycle(account, { mesocycleId: a.meso.id })))
        .code,
    ).toBe("invalid_state_transition");
  });
});

describe("sharing import integration", () => {
  it("an imported block arrives as a draft; the recipient's active block is unchanged until they activate", async () => {
    const sender = await createTestAccount();
    const sent = await activePlan(sender, lib, "Shared", { activate: false });
    const { account, a } = await trainedAccount();
    const share = await shareWorkout(sender, {
      kind: "block",
      mesocycleId: sent.meso.id,
    });
    const preview = await getSharePreview(account, share.code);
    if (preview?.status !== "live") throw new Error("expected a live share");
    const added = await addSharedBlock(account, {
      code: share.code,
      version: preview.version,
    });
    const imported = await prisma().mesocycle.findUniqueOrThrow({
      where: { id: added.mesocycleId },
    });
    expect(imported).toMatchObject({ status: "draft", startDate: null });
    expect(
      (await prisma().mesocycle.findUniqueOrThrow({ where: { id: a.meso.id } }))
        .status,
    ).toBe("active");
    // "Activate now" goes through the same confirmation.
    await activateMesocycle(account, {
      mesocycleId: added.mesocycleId,
      expectedActiveId: a.meso.id,
      startDate: today(),
    });
    expect(
      (await prisma().mesocycle.findUniqueOrThrow({ where: { id: a.meso.id } }))
        .status,
    ).toBe("archived");
    // The sender's block never changed.
    expect(
      (
        await prisma().mesocycle.findUniqueOrThrow({
          where: { id: sent.meso.id },
        })
      ).status,
    ).toBe("draft");
  });
});

describe("older clients", () => {
  it("GET /plan keeps its shape, including the other-block counts", async () => {
    const { account } = await trainedAccount();
    const res = await call(planRoute, { userId: account.userId });
    expect(res.status).toBe(200);
    expect(res.body.otherBlocks).toEqual({ drafts: 1, previous: 0 });
    expect(Object.keys(res.body).sort()).toEqual(
      ["block", "otherBlocks", "today"].sort(),
    );
  });
});
