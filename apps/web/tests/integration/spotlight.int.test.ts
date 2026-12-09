/**
 * Overload 2.0 A3 Spotlight (OVE-352; design.md §10.2, spec §13, §16), against
 * a real database through the production write paths.
 *
 * - Ranking: a deload lift today beats a new best set; a new best set beats a
 *   progress lift; a rest day falls to rule 2 or 4; a Wing-It workout's lifts
 *   and an exercise added to a planned workout (A3b) can win rule 2 or 4.
 * - Free: the same fixtures give rule 2 or 4 with every Pro field null and
 *   `locked` set, through getTodayView and through the mobile GET /today.
 * - A scheduled deload week suppresses the reactive call, so rule 1 never
 *   fires from it.
 * - Isolation: another account's workouts never affect or appear in it.
 * - `?fields=core` leaves it out; a read failure answers null and Today
 *   still loads.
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
import type { Account } from "@/lib/data/account";
import { GET as todayRoute } from "@/app/api/mobile/v1/today/route";
import { getTodayView } from "@/lib/views/today";
import { getSpotlight } from "@/lib/progression/spotlight";
import { logSet } from "@/lib/logging/logged-sets";
import { completeWorkout, startOrResumeWorkout } from "@/lib/logging/sessions";
import {
  addExerciseToWorkout,
  startWingItWorkout,
} from "@/lib/logging/wing-it";
import { addDays } from "@overload/shared/plan/calendar";
import type { SpotlightDto, TodayDto } from "@overload/shared/contracts/views";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import {
  createActiveTestMesocycle,
  createTestExercise,
  createTestSession,
  createTestSessionExercise,
} from "./support/plan-factories";
import { today, todayWeekday } from "./isolation/fixtures";

const db = () => getTestPrisma();

type Lift = { id: string; name: string };
type Fixture = {
  account: Account;
  gymId: string;
  sessionId: string;
  lifts: Record<"progress" | "newBest" | "deload", Lift>;
};

/** ISO weekday (1 = Monday) `daysAgo` days before today (UTC accounts). */
const weekdayAgo = (daysAgo: number) =>
  ((todayWeekday() - 1 - (daysAgo % 7) + 7) % 7) + 1;

/**
 * An active block whose one session ("Push": Progress Lift, New Best Lift,
 * Deload Lift, each 3 × 6–8, in that order) falls `restOffset` days before
 * today's weekday (0: today is a training day; 1: today is a rest day), with
 * a gym. `weeks` past occurrences fit before today; deload every 5 weeks.
 */
async function block(
  account: Account,
  opts: { restOffset?: number; weeks?: number; library?: Lift } = {},
): Promise<Fixture> {
  const offset = opts.restOffset ?? 0;
  const weeks = opts.weeks ?? 2;
  const userId = account.userId;
  const meso = await createActiveTestMesocycle({
    userId,
    startDate: new Date(`${addDays(today(), -7 * weeks - offset)}T00:00:00Z`),
    lengthWeeks: 8,
    deloadEveryWeeks: 5,
  });
  const session = await createTestSession(meso.id, {
    userId,
    name: "Push",
    dayOfWeek: weekdayAgo(offset),
  });
  const mk = (name: string) =>
    createTestExercise({ userId, name, equipmentType: "barbell" });
  const progress = await mk("Progress Lift");
  const newBest = opts.library ?? (await mk("New Best Lift"));
  const deload = await mk("Deload Lift");
  for (const [position, e] of [progress, newBest, deload].entries()) {
    await createTestSessionExercise(session.id, e.id, {
      userId,
      position,
      plannedSets: 3,
      targetRepMin: 6,
      targetRepMax: 8,
    });
  }
  const gym = await db().gym.create({ data: { userId, name: "Northside" } });
  return {
    account,
    gymId: gym.id,
    sessionId: session.id,
    lifts: {
      progress: { id: progress.id, name: progress.name },
      newBest: { id: newBest.id, name: newBest.name },
      deload: { id: deload.id, name: deload.name },
    },
  };
}

/** Three sets of `weight × reps` per lift id, on the occurrence `date`, finished. */
async function logDay(
  f: Fixture,
  date: string,
  sets: Record<string, [number, number]>,
) {
  const { loggedSessionId } = await startOrResumeWorkout(f.account, {
    sessionId: f.sessionId,
    scheduledFor: date,
    gymId: f.gymId,
  });
  const les = await db().loggedExercise.findMany({
    where: { loggedSessionId },
  });
  for (const le of les) {
    const s = sets[le.exerciseId];
    if (!s) continue;
    for (let n = 1; n <= 3; n++) {
      await logSet(f.account, {
        loggedExerciseId: le.id,
        setNumber: n,
        weightLbs: s[0],
        reps: s[1],
      });
    }
  }
  await completeWorkout(f.account, { loggedSessionId });
  return loggedSessionId;
}

/**
 * Two finished weeks before today: Progress Lift at the top of its range both
 * times (a Progress call), New Best Lift 100 → 110 × 6 (a new best set in the
 * last workout), Deload Lift short of the minimum both times (a Deload call)
 * or inside the range (`deload: false`, a hold).
 */
async function history(
  f: Fixture,
  opts: { deload?: boolean; newBest?: boolean; restOffset?: number } = {},
) {
  const offset = opts.restOffset ?? 0;
  const deloadReps = opts.deload === false ? 7 : 4;
  const dates = [-14 - offset, -7 - offset].map((d) => addDays(today(), d));
  const { progress, newBest, deload } = f.lifts;
  await logDay(f, dates[0], {
    [progress.id]: [105, 8],
    [newBest.id]: [100, 6],
    [deload.id]: [100, deloadReps],
  });
  await logDay(f, dates[1], {
    [progress.id]: [105, 8],
    [newBest.id]: [opts.newBest === false ? 100 : 110, 6],
    [deload.id]: [100, deloadReps],
  });
  return dates;
}

async function spotlightOf(account: Account): Promise<SpotlightDto> {
  const view = await getTodayView(account);
  expect(view.spotlight).toBeDefined();
  expect(view.spotlight).not.toBeNull();
  return view.spotlight as SpotlightDto;
}

function expectNoProValue(s: SpotlightDto) {
  expect(s.value).toBeNull();
  expect(s.change).toBeNull();
  expect(s.sparkline).toBeNull();
  expect(s.call).toBeNull();
  expect(s.accessibilityLabel).not.toMatch(
    /estimated 1RM|up \d|down \d|no change|Progress:|Deload:|Hold/i,
  );
}

async function mobileToday(account: Account, query = "") {
  const res = await (
    todayRoute as unknown as (
      r: Request,
      c: { params: Promise<never> },
    ) => Promise<Response>
  )(
    new Request(`http://localhost/api/mobile/v1/today${query}`, {
      headers: {
        "x-overload-app-version": "9.9.9",
        authorization: `Bearer t.${account.userId}.s`,
      },
    }),
    { params: Promise.resolve({}) as Promise<never> },
  );
  expect(res.status).toBe(200);
  return {
    text: await res.clone().text(),
    body: (await res.json()) as TodayDto,
  };
}

describe("Pro ranking", () => {
  it("a deload lift today beats a new best set (rule 1)", async () => {
    const a = await createTestAccount();
    const f = await block(a);
    await history(f);
    const s = await spotlightOf(a);
    expect(s.rule).toBe(1);
    expect(s.exerciseId).toBe(f.lifts.deload.id);
    expect(s.exerciseName).toBe("Deload Lift");
    expect(s.state).toBe("deload");
    expect(s.source).toEqual({
      kind: "today",
      dateIso: today(),
      dateLabel: expect.any(String),
    });
    expect(s.call?.tag).toBe("deload");
    expect(s.call?.recommendation).not.toBeNull();
    expect(s.value).toEqual({
      amount: expect.any(Number),
      unit: "lb",
      caption: "Estimated 1RM",
    });
    expect(s.sparkline).toHaveLength(2);
    expect(s.locked).toBeNull();
    expect(s.historyHref).toBe(`/exercises/${f.lifts.deload.id}`);
    expect(s.accessibilityLabel).toMatch(
      /^Progress spotlight: Deload Lift, estimated 1RM \d+ pounds, .*Deload: .*Opens exercise history\.$/,
    );
  });

  it("a new best set beats a progress lift (rule 2), with the previous best", async () => {
    const a = await createTestAccount();
    const f = await block(a);
    await history(f, { deload: false });
    const view = await getTodayView(a);
    // The Progress lift really has its Progress call today.
    const progressCall = view.plannedProgression.find(
      (p) => p.exerciseId === f.lifts.progress.id,
    );
    expect(progressCall?.progression.tag).toBe("progress");
    const s = view.spotlight as SpotlightDto;
    expect(s.rule).toBe(2);
    expect(s.exerciseId).toBe(f.lifts.newBest.id);
    expect(s.state).toBe("new_best");
    expect(s.source.kind).toBe("last_workout");
    expect(s.bestSet).toMatchObject({ weightLbs: 110, reps: 6 });
    expect(s.previousBest).toMatchObject({
      weightLbs: 100,
      reps: 6,
      dateIso: addDays(today(), -14),
    });
    // e1RM 100 × 6 → 120, 110 × 6 → 132: the pill's change.
    expect(s.change).toMatchObject({
      amount: 12,
      sinceDateIso: addDays(today(), -14),
    });
  });

  it("with no flagged lift and no new best, today's progress lift wins (rule 3)", async () => {
    const a = await createTestAccount();
    const f = await block(a);
    await history(f, { deload: false, newBest: false });
    const s = await spotlightOf(a);
    expect(s.rule).toBe(3);
    expect(s.exerciseId).toBe(f.lifts.progress.id);
    expect(s.state).toBe("progress");
    expect(s.call?.tag).toBe("progress");
  });

  it("a rest day falls to rule 2, then rule 4", async () => {
    const a = await createTestAccount();
    const f = await block(a, { restOffset: 1 });
    await history(f, { restOffset: 1 });
    // Yesterday's occurrence, logged too, so today is a plain rest day.
    await logDay(f, addDays(today(), -1), {
      [f.lifts.progress.id]: [105, 8],
      [f.lifts.newBest.id]: [120, 6],
      [f.lifts.deload.id]: [100, 4],
    });
    const view = await getTodayView(a);
    expect(view.dashboard.kind).toBe("rest");
    const s = view.spotlight as SpotlightDto;
    expect(s.rule).toBe(2);
    expect(s.exerciseId).toBe(f.lifts.newBest.id);
    expect(s.source).toMatchObject({
      kind: "last_workout",
      dateIso: addDays(today(), -1),
    });

    const b = await createTestAccount();
    const g = await block(b, { restOffset: 1 });
    await history(g, { restOffset: 1, newBest: false });
    await logDay(g, addDays(today(), -1), {
      [g.lifts.progress.id]: [105, 8],
      [g.lifts.newBest.id]: [100, 6],
      [g.lifts.deload.id]: [100, 4],
    });
    const r4 = await spotlightOf(b);
    expect(r4.rule).toBe(4);
    // The first lift with a set in the last finished workout.
    expect(r4.exerciseId).toBe(g.lifts.progress.id);
    expect(r4.source).toMatchObject({
      kind: "recent",
      dateIso: addDays(today(), -1),
    });
    // The next-time call from the history read (three equal sessions at the
    // top: Progress, or Hold — trend flat once the stall check sees them).
    expect(r4.call).not.toBeNull();
    expect(r4.state).toBe(
      r4.call?.tag === "stalled" ? "hold_flat" : r4.call?.tag,
    );
  });

  it("a Wing-It workout's lifts win rule 2 or 4", async () => {
    const a = await createTestAccount();
    const f = await block(a, { restOffset: 1 });
    await history(f, { restOffset: 1, newBest: false });
    await logDay(f, addDays(today(), -1), {
      [f.lifts.newBest.id]: [100, 6],
    });
    const fresh = await createTestExercise({
      userId: a.userId,
      name: "Landmine Press",
      equipmentType: "barbell",
    });
    const wingIt = async (sets: [string, number, number][]) => {
      const { loggedSessionId } = await startWingItWorkout(a, {
        gymId: f.gymId,
      });
      for (const [exerciseId, w, r] of sets) {
        const { loggedExerciseId } = await addExerciseToWorkout(a, {
          loggedSessionId,
          exerciseId,
        });
        await logSet(a, {
          loggedExerciseId,
          setNumber: 1,
          weightLbs: w,
          reps: r,
        });
      }
      await completeWorkout(a, { loggedSessionId });
    };

    // Rule 4: a first performance is never a new best.
    await wingIt([[fresh.id, 60, 10]]);
    const r4 = await spotlightOf(a);
    expect(r4).toMatchObject({ rule: 4, exerciseId: fresh.id });
    expect(r4.state).toBe("insufficient");
    expect(r4.value).toBeNull();
    expect(r4.accessibilityLabel).toBe(
      "Progress spotlight: Landmine Press. Log it in one more session and its trend shows up here. Opens exercise history.",
    );

    // Rule 2: a Wing-It set beats the planned best (100 × 6).
    await wingIt([
      [fresh.id, 60, 10],
      [f.lifts.newBest.id, 115, 6],
    ]);
    const r2 = await spotlightOf(a);
    expect(r2).toMatchObject({ rule: 2, exerciseId: f.lifts.newBest.id });
    expect(r2.previousBest).toMatchObject({ weightLbs: 100, reps: 6 });
  });

  it("an exercise added to a planned workout (A3b) wins rule 4, then rule 2", async () => {
    const a = await createTestAccount();
    const f = await block(a, { restOffset: 1 });
    const added = await createTestExercise({
      userId: a.userId,
      name: "Landmine Press",
      equipmentType: "barbell",
    });
    // A planned occurrence: the planned lifts at `planned` (none when
    // omitted), and the added exercise (open-ended, 9x) at `extra`.
    const plannedDay = async (
      date: string,
      planned: Record<string, [number, number]>,
      extra: [number, number],
    ) => {
      const { loggedSessionId } = await startOrResumeWorkout(a, {
        sessionId: f.sessionId,
        scheduledFor: date,
        gymId: f.gymId,
      });
      const les = await db().loggedExercise.findMany({
        where: { loggedSessionId },
      });
      for (const le of les) {
        const s = planned[le.exerciseId];
        if (!s) continue;
        for (let n = 1; n <= 3; n++) {
          await logSet(a, {
            loggedExerciseId: le.id,
            setNumber: n,
            weightLbs: s[0],
            reps: s[1],
          });
        }
      }
      const { loggedExerciseId } = await addExerciseToWorkout(a, {
        loggedSessionId,
        exerciseId: added.id,
      });
      const row = await db().loggedExercise.findUniqueOrThrow({
        where: { id: loggedExerciseId },
        select: { addedAt: true, plannedSets: true },
      });
      // Really an added, open-ended exercise of a planned workout (9x).
      expect(row.addedAt).not.toBeNull();
      expect(row.plannedSets).toBeNull();
      await logSet(a, {
        loggedExerciseId,
        setNumber: 1,
        weightLbs: extra[0],
        reps: extra[1],
      });
      await completeWorkout(a, { loggedSessionId });
    };

    // Rule 4: only the added exercise trained, a first performance.
    await plannedDay(addDays(today(), -8), {}, [60, 10]);
    const r4 = await spotlightOf(a);
    expect(r4).toMatchObject({ rule: 4, exerciseId: added.id });
    expect(r4.state).toBe("insufficient");
    // An added exercise has no call of its own (it never wins rules 1 or 3).
    expect(r4.call).toBeNull();

    // Rule 2: a week on, the planned lifts trained for the first time (no
    // best to beat) and the added exercise beating its 60 x 10.
    await plannedDay(
      addDays(today(), -1),
      {
        [f.lifts.progress.id]: [105, 8],
        [f.lifts.newBest.id]: [100, 6],
        [f.lifts.deload.id]: [100, 4],
      },
      [70, 10],
    );
    const r2 = await spotlightOf(a);
    expect(r2).toMatchObject({ rule: 2, exerciseId: added.id });
    expect(r2.source).toMatchObject({
      kind: "last_workout",
      dateIso: addDays(today(), -1),
    });
    expect(r2.bestSet).toMatchObject({ weightLbs: 70, reps: 10 });
    expect(r2.previousBest).toMatchObject({
      weightLbs: 60,
      reps: 10,
      dateIso: addDays(today(), -8),
    });
  });

  it("a scheduled deload week suppresses the reactive call, so rule 1 never fires", async () => {
    const a = await createTestAccount();
    // Today is week 5 (deload every 5 weeks); the Deload Lift fell short
    // every week before it.
    const f = await block(a, { weeks: 4 });
    for (const w of [4, 3, 2, 1]) {
      await logDay(f, addDays(today(), -7 * w), {
        [f.lifts.progress.id]: [105, 7],
        [f.lifts.newBest.id]: [100, 6],
        [f.lifts.deload.id]: [100, 4],
      });
    }
    const view = await getTodayView(a);
    expect(view.dashboard.kind).toBe("pending");
    if (view.dashboard.kind !== "pending") return;
    expect(view.dashboard.scheduledDeloadWeek).toBe(true);
    expect(
      view.plannedProgression.every((p) => p.progression.tag === null),
    ).toBe(true);
    const s = view.spotlight as SpotlightDto;
    expect(s.rule).toBe(4);
    expect(s.exerciseId).toBe(f.lifts.progress.id);
  });
});

describe("Free", () => {
  it("the deload fixture gives rule 2, every Pro field null, locked", async () => {
    const free = await createTestAccount("UTC", undefined, {
      entitlement: "none",
    });
    const f = await block(free);
    await history(f);
    const s = await spotlightOf(free);
    expect(s.rule).toBe(2);
    expect(s.exerciseId).toBe(f.lifts.newBest.id);
    expect(s.state).toBe("new_best");
    expect(s.bestSet).toMatchObject({ weightLbs: 110, reps: 6 });
    expect(s.previousBest).toMatchObject({ weightLbs: 100, reps: 6 });
    expect(s.locked).toBe("progression_insights");
    expectNoProValue(s);
  });

  it("the progress fixture gives rule 4 (never rule 3), through getTodayView and GET /today", async () => {
    const free = await createTestAccount("UTC", undefined, {
      entitlement: "none",
    });
    const f = await block(free);
    await history(f, { deload: false, newBest: false });
    const s = await spotlightOf(free);
    expect(s.rule).toBe(4);
    expect(s.exerciseId).toBe(f.lifts.progress.id);
    expect(s.state).toBe("free");
    expect(s.source.kind).toBe("recent");
    expect(s.bestSet).toMatchObject({ weightLbs: 105, reps: 8 });
    expect(s.locked).toBe("progression_insights");
    expectNoProValue(s);

    // A direct API call gets no Pro value either.
    const { body, text } = await mobileToday(free);
    expect(body.spotlight).toEqual(s);
    expectNoProValue(body.spotlight as SpotlightDto);
    expect(text).not.toMatch(/Estimated 1RM|"tag":"(progress|deload|stalled)"/);
  });

  it("a Free lift with one session reads as not enough history, with nothing withheld", async () => {
    const free = await createTestAccount("UTC", undefined, {
      entitlement: "none",
    });
    const f = await block(free, { restOffset: 1, weeks: 0 });
    await logDay(f, addDays(today(), -1), {
      [f.lifts.progress.id]: [105, 8],
    });
    const s = await spotlightOf(free);
    expect(s).toMatchObject({ rule: 4, state: "insufficient", locked: null });
    expectNoProValue(s);
  });
});

describe("the mobile GET /today", () => {
  it("Pro: the full read carries the Spotlight; ?fields=core leaves it out", async () => {
    const a = await createTestAccount();
    const f = await block(a);
    await history(f);
    const full = await mobileToday(a);
    expect(full.body.spotlight).toMatchObject({
      rule: 1,
      exerciseId: f.lifts.deload.id,
    });
    const core = await mobileToday(a, "?fields=core");
    expect("spotlight" in core.body).toBe(false);
  });

  it("an account with no finished workout gets null", async () => {
    const a = await createTestAccount();
    await block(a, { weeks: 0 });
    const { body } = await mobileToday(a);
    expect(body.spotlight).toBeNull();
  });
});

describe("failure", () => {
  it("a read failure answers null and Today still loads (RD-A3-31)", async () => {
    const a = await createTestAccount();
    const f = await block(a);
    await history(f);
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    // Only the Spotlight's own read of the last finished workout fails (the
    // one `loggedSession.findFirst` that selects exercises with sets); every
    // other Today read goes through untouched.
    const broken = {
      ...a,
      db: new Proxy(a.db, {
        get(target, prop, receiver) {
          if (prop === "loggedSession") {
            const model = target.loggedSession;
            return new Proxy(model, {
              get(m, key, r) {
                if (key !== "findFirst") return Reflect.get(m, key, r);
                return (args?: {
                  select?: { loggedExercises?: { where?: object } };
                }) =>
                  args?.select?.loggedExercises?.where
                    ? Promise.reject(new Error("boom"))
                    : m.findFirst(args as never);
              },
            });
          }
          return Reflect.get(target, prop, receiver);
        },
      }),
    } as Account;
    // The module itself says "failed" (undefined): the web page's failed line.
    expect(await getSpotlight(broken, today(), [], undefined)).toBeUndefined();
    // Through the Today view (what GET /today serializes): null, and the
    // rest of Today is all there.
    const view = await getTodayView(broken);
    expect(view.spotlight).toBeNull();
    expect(view.dashboard.kind).toBe("pending");
    expect(view.plannedProgression).toHaveLength(3);
    expect(view.recent?.length).toBeGreaterThan(0);
    expect(spy).toHaveBeenCalledWith("Progress spotlight read failed", "Error");
    // No personal data in the log line: only the error's class name.
    expect(JSON.stringify(spy.mock.calls)).not.toMatch(/Lift|Northside|boom/);
    spy.mockRestore();
  });
});

describe("isolation", () => {
  it("another account's workouts never affect or appear in the Spotlight", async () => {
    // A shared library lift both accounts train: B's heavier sets must not
    // stop A's 110 × 6 from being A's new best.
    const lib = await db().exercise.create({
      data: {
        name: "Barbell Row",
        primaryMuscle: "back",
        equipmentType: "barbell",
        isCustom: false,
        sourceId: randomUUID(),
      },
    });
    const a = await createTestAccount();
    const fa = await block(a, { library: { id: lib.id, name: lib.name } });
    await history(fa, { deload: false });

    const b = await createTestAccount();
    // Before B trains anything: nothing, and nothing of A's.
    expect((await getTodayView(b)).spotlight).toBeNull();
    const fb = await block(b, { library: { id: lib.id, name: lib.name } });
    await logDay(fb, addDays(today(), -14), { [lib.id]: [300, 8] });
    await logDay(fb, addDays(today(), -7), { [lib.id]: [300, 8] });

    const sa = await spotlightOf(a);
    expect(sa).toMatchObject({ rule: 2, exerciseId: lib.id });
    expect(sa.previousBest).toMatchObject({ weightLbs: 100, reps: 6 });
    expect(sa.bestSet).toMatchObject({ weightLbs: 110, reps: 6 });

    const sb = await spotlightOf(b);
    // B's own lift and B's own sets: never A's exercises, sets or names.
    expect(sb.exerciseId).toBe(lib.id);
    expect(sb.bestSet).toMatchObject({ weightLbs: 300, reps: 8 });
    const text = JSON.stringify(sb);
    for (const id of Object.values(fa.lifts).map((l) => l.id)) {
      if (id !== lib.id) expect(text).not.toContain(id);
    }
    expect(text).not.toMatch(/"weightLbs":1[01]0\b/);
  });
});
