/**
 * Overload 2.0 A4 slice 5 (spec §6.4, RD-A4-22, RD-A4-23): the workout
 * record's optional `newBestSet`, which both summaries read and which opens
 * a progress card for that set. Computed on read on the records' rule
 * (`newBestOf`, `bestRecordSet`): finished workouts only, a machine judged
 * per gym, a bodyweight lift by most reps, never in a scheduled-deload week.
 * The iPhone reads it through GET /history/{id} (core and full), and another
 * account gets a 404 there. A new best set changes nothing a share or a card
 * carries: the structure snapshot and the set card's payload keep their
 * exact keys, and the card's lines never say best, record or PR.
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
import { GET as detailRoute } from "@/app/api/mobile/v1/history/[loggedSessionId]/route";
import { GET as setCardRoute } from "@/app/api/mobile/v1/cards/sets/[loggedSetId]/route";
import { getLoggedWorkoutDetail } from "@/lib/logging/queries";
import { getSetCardSource } from "@/lib/cards/sources";
import { structureSnapshot } from "@/lib/sharing/snapshots";
import { addDays } from "@overload/shared/plan/calendar";
import { cardLines } from "@overload/shared/cards/content";
import type { LoggedWorkoutDetailViewDto } from "@overload/shared/contracts/views";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import { block, lift, logDay } from "./support/history-fixtures";
import { today } from "./isolation/fixtures";

const db = () => getTestPrisma();

type Handler = (
  request: Request,
  route: { params: Promise<Record<string, string>> },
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
  handler: unknown,
  path: string,
  params: Record<string, string>,
  account: Account,
): Promise<{ status: number; body: unknown }> {
  const res = await (handler as Handler)(
    new Request(`http://localhost/api/mobile/v1${path}`, {
      headers: {
        "x-overload-app-version": "1.2.0",
        authorization: `Bearer t.${account.userId}.s`,
      },
    }),
    { params: Promise.resolve(params) },
  );
  return { status: res.status, body: await res.json() };
}

async function newBestOf(account: Account, loggedSessionId: string) {
  const detail = await getLoggedWorkoutDetail(account, loggedSessionId);
  return detail?.exercises[0]?.newBestSet;
}

describe("newBestSet: the records' rule", () => {
  it("a machine is judged per gym: a first performance at a gym never counts, and another gym's best is never the bar", async () => {
    const a = await createTestAccount();
    const press = await lift(a, "Chest Press Machine", "machine");
    const f = await block(a, [press], { restOffset: 1, weeks: 3 });
    const southside = await db().gym.create({
      data: { userId: a.userId, name: "Southside" },
    });
    const atA1 = await logDay(f, addDays(today(), -22), {
      [press.id]: [150, 8],
    });
    const atB1 = await logDay(
      f,
      addDays(today(), -15),
      { [press.id]: [100, 8] },
      { gymId: southside.id },
    );
    const atB2 = await logDay(
      f,
      addDays(today(), -8),
      { [press.id]: [110, 8] },
      { gymId: southside.id },
    );
    const atA2 = await logDay(f, addDays(today(), -1), {
      [press.id]: [140, 8],
    });

    expect(await newBestOf(a, atA1)).toBeUndefined();
    // Lighter than Northside's best, but the first at Southside: never a
    // new best (nothing at this gym to beat).
    expect(await newBestOf(a, atB1)).toBeUndefined();
    // Beats Southside's 100 × 8 only; Northside's 150 × 8 is not the bar.
    expect(await newBestOf(a, atB2)).toMatchObject({
      weightLbs: 110,
      reps: 8,
      previousBest: {
        weightLbs: 100,
        reps: 8,
        dateIso: addDays(today(), -15),
      },
    });
    // Back at Northside, below its own 150 × 8: no new best.
    expect(await newBestOf(a, atA2)).toBeUndefined();
  });

  it("a bodyweight lift sets a new best by most reps, with no weight", async () => {
    const a = await createTestAccount();
    const pullUp = await lift(a, "Pull-Up", "bodyweight");
    const f = await block(a, [pullUp], { restOffset: 1 });
    await logDay(f, addDays(today(), -8), { [pullUp.id]: [null, 8] });
    const id = await logDay(f, addDays(today(), -1), {
      [pullUp.id]: [null, 10],
    });
    const best = await newBestOf(a, id);
    expect(best).toMatchObject({
      weightLbs: null,
      reps: 10,
      previousBest: { weightLbs: null, reps: 8 },
    });
    const set = await db().loggedSet.findUniqueOrThrow({
      where: { id: best!.loggedSetId },
      include: { loggedExercise: { select: { loggedSessionId: true } } },
    });
    expect(set.loggedExercise.loggedSessionId).toBe(id);
    expect(set.reps).toBe(10);
  });

  it("only finished workouts count: an unfinished one is never the bar, and never itself a new best", async () => {
    const a = await createTestAccount();
    const bench = await lift(a, "Bench Press");
    const f = await block(a, [bench], { restOffset: 1, weeks: 3 });
    await logDay(f, addDays(today(), -15), { [bench.id]: [100, 6] });
    const open = await logDay(
      f,
      addDays(today(), -8),
      { [bench.id]: [150, 6] },
      { finish: false },
    );
    const done = await logDay(f, addDays(today(), -1), {
      [bench.id]: [110, 6],
    });
    expect(await newBestOf(a, open)).toBeUndefined();
    // Beats the finished 100 × 6; the open 150 × 6 is not counted.
    expect(await newBestOf(a, done)).toMatchObject({
      weightLbs: 110,
      reps: 6,
      previousBest: { weightLbs: 100, reps: 6 },
    });
  });

  it("a scheduled-deload week's workout never sets a new best", async () => {
    const a = await createTestAccount();
    const bench = await lift(a, "Deload Bench");
    // Five weeks back with a deload every 5: the latest occurrence (a day
    // ago) falls in week 5, the scheduled deload week.
    const f = await block(a, [bench], { restOffset: 1, weeks: 4 });
    await logDay(f, addDays(today(), -8), { [bench.id]: [100, 6] });
    const deloadWeek = await logDay(f, addDays(today(), -1), {
      [bench.id]: [150, 6],
    });
    expect(await newBestOf(a, deloadWeek)).toBeUndefined();
  });
});

describe("GET /history/{id} carries newBestSet for the iPhone summary", () => {
  it("in the core and full reads, equal to the web's; another account gets a 404", async () => {
    const a = await createTestAccount();
    const bench = await lift(a, "Summary Bench");
    const f = await block(a, [bench], { restOffset: 1 });
    await logDay(f, addDays(today(), -8), { [bench.id]: [100, 6] });
    const id = await logDay(f, addDays(today(), -1), {
      [bench.id]: [105, 6],
    });
    const web = await newBestOf(a, id);
    expect(web).toBeDefined();

    for (const path of [`/history/${id}`, `/history/${id}?fields=core`]) {
      const res = await call(detailRoute, path, { loggedSessionId: id }, a);
      expect(res.status).toBe(200);
      const view = res.body as LoggedWorkoutDetailViewDto;
      expect(view.detail.exercises[0]?.newBestSet).toEqual(web);
    }

    const b = await createTestAccount();
    const other = await call(
      detailRoute,
      `/history/${id}`,
      { loggedSessionId: id },
      b,
    );
    expect(other.status).toBe(404);
    expect(JSON.stringify(other.body)).not.toContain(web!.loggedSetId);
    // The set the summary card opens is the owner's alone.
    const card = await call(
      setCardRoute,
      `/cards/sets/${web!.loggedSetId}`,
      { loggedSetId: web!.loggedSetId },
      b,
    );
    expect(card.status).toBe(404);
  });
});

describe("a new best set adds nothing to a share or a card", () => {
  it("the structure snapshot keeps its exact keys: no weight, reps, RIR, record or best", async () => {
    const a = await createTestAccount();
    const bench = await lift(a, "Snapshot Bench");
    const f = await block(a, [bench], { restOffset: 1 });
    await logDay(f, addDays(today(), -8), { [bench.id]: [100, 6] });
    const id = await logDay(f, addDays(today(), -1), {
      [bench.id]: [117.5, 6],
    });
    const best = await newBestOf(a, id);
    expect(best).toBeDefined();

    const { snapshot } = await structureSnapshot(a.db, id);
    expect(Object.keys(snapshot).sort()).toEqual([
      "exercises",
      "kind",
      "title",
      "v",
    ]);
    expect(snapshot.exercises).toHaveLength(1);
    expect(Object.keys(snapshot.exercises[0]!).sort()).toEqual([
      "equipmentType",
      "name",
      "primaryMuscle",
      "ref",
      "sets",
    ]);
    expect(snapshot.exercises[0]!.sets).toBe(3);
    const json = JSON.stringify(snapshot);
    expect(json).not.toMatch(/117\.5|best|record|rir|reps|weight/i);
    expect(json).not.toContain(best!.loggedSetId);
  });

  it("the new best set's card payload is a plain set card, and its lines never say best", async () => {
    const a = await createTestAccount();
    const bench = await lift(a, "Card Bench");
    const f = await block(a, [bench], { restOffset: 1 });
    await logDay(f, addDays(today(), -8), { [bench.id]: [100, 6] });
    const id = await logDay(f, addDays(today(), -1), {
      [bench.id]: [105, 6],
    });
    const best = (await newBestOf(a, id))!;

    const result = await getSetCardSource(a, best.loggedSetId);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    expect(Object.keys(result.source).sort()).toEqual([
      "exerciseName",
      "identity",
      "kind",
      "loggedSessionId",
      "loggedSetId",
      "performedOnIso",
      "reps",
      "weightLbs",
    ]);
    expect(result.source).toMatchObject({ weightLbs: 105, reps: 6 });

    const api = await call(
      setCardRoute,
      `/cards/sets/${best.loggedSetId}`,
      { loggedSetId: best.loggedSetId },
      a,
    );
    expect(api.status).toBe(200);
    expect(Object.keys(api.body as object).sort()).toEqual(
      Object.keys(result.source).sort(),
    );

    const lines = cardLines(result.source, {
      date: true,
      achieved: true,
      displayName: true,
      username: true,
    });
    expect(JSON.stringify(lines)).not.toMatch(/\bbest\b|\brecord\b|\bPR\b/i);
  });
});
