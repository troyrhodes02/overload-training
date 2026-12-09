/**
 * Overload 2.0 A4 (spec §6.2, §13): GET /api/mobile/v1/history/exercises as
 * the iPhone reads it — the production route handler on a real database
 * (only Supabase Auth is replaced). Shape, the pipeline's 401 / 403 / 426,
 * and Free versus Pro: the Free body carries no Pro value at all, and the
 * Pro body differs only by its call tags. The isolation suite covers a
 * second account.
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
import { GET as listRoute } from "@/app/api/mobile/v1/history/exercises/route";
import { addDays } from "@overload/shared/plan/calendar";
import type { LoggedExerciseListDto } from "@overload/shared/contracts/exercise-history";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import { block, lift, logDay } from "./support/history-fixtures";
import { today } from "./isolation/fixtures";

type Handler = (
  request: Request,
  route: { params: Promise<never> },
) => Promise<Response>;

const PINNED = { MOBILE_MIN_APP_VERSION: "1.2.0" };
const saved = Object.fromEntries(
  Object.keys(PINNED).map((k) => [k, process.env[k]]),
);
beforeAll(() => Object.assign(process.env, PINNED));
afterAll(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

async function call(
  opts: { account?: Account | null; version?: string } = {},
): Promise<{ status: number; text: string; body: unknown }> {
  const headers = new Headers({
    "x-overload-app-version": opts.version ?? "1.2.0",
  });
  if (opts.account) {
    headers.set("authorization", `Bearer t.${opts.account.userId}.s`);
  }
  const res = await (listRoute as unknown as Handler)(
    new Request("http://localhost/api/mobile/v1/history/exercises", {
      headers,
    }),
    { params: Promise.resolve({}) as Promise<never> },
  );
  const text = await res.text();
  return { status: res.status, text, body: text ? JSON.parse(text) : null };
}

/** Two finished weeks of a progressing lift and a machine. */
async function seed(account: Account) {
  const bench = await lift(account, "Bench Press");
  const press = await lift(account, "Leverage Chest Press", "machine");
  const f = await block(account, [bench, press], { restOffset: 1 });
  for (const d of [-8, -1]) {
    await logDay(f, addDays(today(), d), {
      [bench.id]: [105, 8],
      [press.id]: [130, 8],
    });
  }
  return { bench, press, gymId: f.gymId };
}

it("answers the list: Free values on every row, most recent first", async () => {
  const a = await createTestAccount();
  const { bench, press, gymId } = await seed(a);
  const r = await call({ account: a });
  expect(r.status).toBe(200);
  const body = r.body as LoggedExerciseListDto;
  expect(body.exercises).toHaveLength(2);
  const byId = Object.fromEntries(body.exercises.map((e) => [e.exerciseId, e]));
  expect(byId[bench.id]).toEqual({
    exerciseId: bench.id,
    name: "Bench Press",
    isArchived: false,
    kind: "loaded",
    lastIso: addDays(today(), -1),
    bestSet: { weightLbs: 105, reps: 8, dateIso: addDays(today(), -8) },
    machine: null,
    newBest: false,
    historyHref: `/history/exercises/${bench.id}`,
  });
  expect(byId[press.id]).toMatchObject({
    kind: "machine",
    machine: { gymId, gymName: "Northside" },
    historyHref: `/history/exercises/${press.id}?gym=${gymId}`,
  });
});

it("Free and Pro bodies are identical apart from the Pro call tags", async () => {
  const pro = await createTestAccount();
  const free = await createTestAccount("UTC", undefined, {
    entitlement: "none",
  });
  const p = await seed(pro);
  const f = await seed(free);
  const proBody = (await call({ account: pro })).body as LoggedExerciseListDto;
  const freeRes = await call({ account: free });
  const freeBody = freeRes.body as LoggedExerciseListDto;

  expect(freeRes.text).not.toContain('"calls"');
  expect(freeBody.locked).toBe("progression_insights");
  expect(proBody.calls?.[p.bench.id]).toBe("progress");
  expect(proBody.locked).toBeUndefined();

  // Every Free value matches the Pro row for the same lift.
  const strip = (b: LoggedExerciseListDto, ids: Record<string, string>) =>
    b.exercises.map((e) =>
      JSON.parse(
        JSON.stringify(e)
          .replaceAll(e.exerciseId, ids[e.exerciseId] ?? "?")
          .replaceAll(
            e.machine?.gymId ?? "no-gym",
            e.machine?.gymId ? "GYM" : "no-gym",
          ),
      ),
    );
  expect(
    strip(freeBody, { [f.bench.id]: "bench", [f.press.id]: "press" }),
  ).toEqual(strip(proBody, { [p.bench.id]: "bench", [p.press.id]: "press" }));
});

it("is a 401 without a token, a 403 when suspended, and a 426 below the minimum", async () => {
  expect((await call()).status).toBe(401);
  const s = await createTestAccount();
  await getTestPrisma().profile.update({
    where: { userId: s.userId },
    data: { status: "suspended" },
  });
  const suspended = await call({ account: s });
  expect([
    suspended.status,
    (suspended.body as { error: { code: string } }).error.code,
  ]).toEqual([403, "account_suspended"]);
  const ok = await createTestAccount();
  const old = await call({ account: ok, version: "1.1.9" });
  expect([
    old.status,
    (old.body as { error: { code: string } }).error.code,
  ]).toEqual([426, "upgrade_required"]);
});

it("a fresh account's list is empty, with nothing withheld", async () => {
  const free = await createTestAccount("UTC", undefined, {
    entitlement: "none",
  });
  const r = await call({ account: free });
  expect(r.status).toBe(200);
  expect(r.body).toEqual({ exercises: [] });
});
