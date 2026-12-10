/**
 * Pitch 21c (spec §17.2; RD-13): the mobile API's endpoint isolation suite.
 *
 * Route handlers are called directly with real Requests against a real
 * database. Only the Supabase Auth call is replaced: an opaque test token
 * "t.<userId>.s" verifies as that user (a token starting "rejected" is refused,
 * "down" means Auth is unreachable). Everything else — the version gate, the
 * no-create account resolution, suspension, the rate limit, the scoped reads,
 * the gates — is the production code.
 *
 * Every registry entry (tests/support/mobile-endpoints.ts) must have a case
 * here; the last test fails otherwise.
 */
jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  connection: async () => {},
}));
jest.mock("@/lib/data/access-token", () => ({
  verifyAccessToken: async (token: string) => {
    if (token.startsWith("down.")) return { kind: "unavailable" };
    if (token.startsWith("rejected.")) return { kind: "rejected" };
    const userId = token.split(".")[1];
    return { kind: "user", userId, email: `${userId}@example.test` };
  },
}));

// Pitch 21d: native signup and the reset request run the web's own modules
// against this real database. Only Supabase Auth's admin create and the
// stateless sign-in / reset email are faked, at their seams.
const authUsers = new Map<string, string>(); // email -> user id
jest.mock("@/lib/supabase/admin", () => ({
  ...jest.requireActual("@/lib/supabase/admin"),
  createConfirmedUser: async ({ email }: { email: string }) => {
    if (authUsers.has(email)) {
      return { ok: false as const, code: "email_exists" };
    }
    const id = jest.requireActual("node:crypto").randomUUID() as string;
    authUsers.set(email, id);
    return { ok: true as const, user: { id } };
  },
  deleteAuthUser: async () => "deleted" as const,
}));
// Pitch 21j: the password re-check before deletion. "right" is every test
// account's password; anything else is wrong.
jest.mock("@/lib/accounts/password", () => ({
  verifyCurrentPassword: async (_email: string, password: string) =>
    password === "right" ? "ok" : "wrong",
}));
const resetEmails: string[] = [];
jest.mock("@/lib/supabase/stateless", () => ({
  createStatelessAuthClient: () => ({
    signInWithPassword: async ({ email }: { email: string }) => {
      const id = authUsers.get(email);
      return id
        ? {
            data: {
              user: { id },
              session: {
                access_token: `access.${id}`,
                refresh_token: `refresh.${id}`,
                expires_at: 1_900_000_000,
                expires_in: 3600,
              },
            },
            error: null,
          }
        : { data: { user: null, session: null }, error: { status: 400 } };
    },
    signOut: async () => ({ error: null }),
    resetPasswordForEmail: async (email: string) => {
      resetEmails.push(email);
      return { error: null };
    },
  }),
}));

import { randomUUID } from "node:crypto";
import type { Account } from "@/lib/data/account";
import { GET as appConfig } from "@/app/api/mobile/v1/app-config/route";
import { GET as me } from "@/app/api/mobile/v1/me/route";
import { GET as today } from "@/app/api/mobile/v1/today/route";
import {
  GET as gyms,
  POST as createGymRoute,
} from "@/app/api/mobile/v1/gyms/route";
import { PUT as gymArchivedRoute } from "@/app/api/mobile/v1/gyms/[gymId]/archived/route";
import * as catchAll from "@/app/api/mobile/[[...path]]/route";
import { mobileBotChallenge } from "@/lib/api/mobile/version";
import { POST as signUpRoute } from "@/app/api/mobile/v1/accounts/route";
import { POST as passwordReset } from "@/app/api/mobile/v1/password-reset/route";
import { PUT as putAppearance } from "@/app/api/mobile/v1/me/appearance/route";
import { PUT as putTourOutcome } from "@/app/api/mobile/v1/me/tour/outcome/route";
import { POST as postTourOffered } from "@/app/api/mobile/v1/me/tour/offered/route";
import { POST as startWorkoutRoute } from "@/app/api/mobile/v1/workouts/route";
import { GET as getWorkoutRoute } from "@/app/api/mobile/v1/workouts/[loggedSessionId]/route";
import { POST as completeWorkoutRoute } from "@/app/api/mobile/v1/workouts/[loggedSessionId]/complete/route";
import { GET as historyWeekRoute } from "@/app/api/mobile/v1/history/route";
import { GET as historyMonthRoute } from "@/app/api/mobile/v1/history/calendar/route";
import { GET as historyWorkoutRoute } from "@/app/api/mobile/v1/history/[loggedSessionId]/route";
import { GET as historyExercisesRoute } from "@/app/api/mobile/v1/history/exercises/route";
import type { LoggedExerciseListDto } from "@overload/shared/contracts/exercise-history";
import type {
  HistoryMonthDto,
  HistoryWeekDto,
} from "@overload/shared/contracts/history";
import { PUT as resolveMissedDayRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/missed-days/[missedOn]/route";
import { PUT as putSetRoute } from "@/app/api/mobile/v1/logged-exercises/[loggedExerciseId]/sets/[setNumber]/route";
import { PUT as changeGymRoute } from "@/app/api/mobile/v1/workouts/[loggedSessionId]/gym/route";
import { GET as swapCandidatesRoute } from "@/app/api/mobile/v1/logged-exercises/[loggedExerciseId]/swap-candidates/route";
import { PUT as swapExerciseRoute } from "@/app/api/mobile/v1/logged-exercises/[loggedExerciseId]/exercise/route";
import { GET as correctionCandidatesRoute } from "@/app/api/mobile/v1/logged-exercises/[loggedExerciseId]/correction-candidates/route";
import { PUT as correctExerciseRoute } from "@/app/api/mobile/v1/logged-exercises/[loggedExerciseId]/correction/route";
import { POST as saveWorkoutEditsRoute } from "@/app/api/mobile/v1/workouts/[loggedSessionId]/edits/route";
import { PUT as setSkippedRoute } from "@/app/api/mobile/v1/logged-exercises/[loggedExerciseId]/skipped/route";
import { PATCH as plannedSetsRoute } from "@/app/api/mobile/v1/logged-exercises/[loggedExerciseId]/planned-sets/route";
import { PATCH as editSetRoute } from "@/app/api/mobile/v1/sets/[loggedSetId]/route";
import { PUT as logCardioRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/cardio-logs/[scheduledFor]/route";
import { PATCH as editCardioRoute } from "@/app/api/mobile/v1/cardio-logs/[cardioLogId]/route";
import { GET as planRoute } from "@/app/api/mobile/v1/plan/route";
import { GET as planSessionRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/route";
import type {
  PlanOverviewDto,
  PlanSessionDto,
} from "@overload/shared/contracts/plan";
import { GET as exercisesRoute } from "@/app/api/mobile/v1/exercises/route";
import { GET as exerciseRoute } from "@/app/api/mobile/v1/exercises/[exerciseId]/route";
import { POST as createExerciseRoute } from "@/app/api/mobile/v1/exercises/route";
import { PUT as favoriteRoute } from "@/app/api/mobile/v1/exercises/[exerciseId]/favorite/route";
import { PUT as exerciseArchivedRoute } from "@/app/api/mobile/v1/exercises/[exerciseId]/archived/route";
import type { ExerciseList } from "@overload/shared/contracts/exercises";
import {
  createCustomExercise,
  setExerciseFavorite,
} from "@/lib/exercises/exercises";
import { logCardio } from "@/lib/cardio/cardio-logs";
import type {
  CorrectionContextDto,
  SwapContextDto,
} from "@overload/shared/contracts/logging";
import { createGoal } from "@/lib/goals/goals";
import { startOrResumeWorkout } from "@/lib/logging/sessions";
import { addWingItExercise, startWingItWorkout } from "@/lib/logging/wing-it";
import {
  completeWorkoutAndReconcile,
  logSetAndReconcile,
} from "@/lib/logging/workflows";
import { addDays } from "@overload/shared/plan/calendar";
import type {
  LoggedSetDto,
  LoggedWorkoutDetailViewDto,
  TodayDto,
  WorkoutViewDto,
} from "@overload/shared/contracts/views";
import type { MeDto } from "@overload/shared/contracts/account";
import type { GymsResponseDto } from "@overload/shared/contracts/gyms";
import { createTestAccount } from "../support/accounts";
import { getTestPrisma } from "../support/db";
import {
  GET as goalsRoute,
  POST as createGoalRoute,
} from "@/app/api/mobile/v1/goals/route";
import { GET as thisWeekRoute } from "@/app/api/mobile/v1/this-week/route";
import { POST as scheduleSkipRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/schedule/skip/route";
import { POST as scheduleMoveRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/schedule/move/route";
import { GET as exerciseHistoryRoute } from "@/app/api/mobile/v1/exercises/[exerciseId]/history/route";
import { GET as goalFormRoute } from "@/app/api/mobile/v1/exercises/[exerciseId]/goal-form/route";
import { GET as goalHistoryRoute } from "@/app/api/mobile/v1/goals/history/route";
import { GET as goalRoute } from "@/app/api/mobile/v1/goals/[goalId]/route";
import { PUT as goalArchivedRoute } from "@/app/api/mobile/v1/goals/[goalId]/archived/route";
import { PUT as goalAcknowledgedRoute } from "@/app/api/mobile/v1/goals/[goalId]/acknowledged/route";
import type {
  GoalHistoryListDto,
  GoalsOverviewDto,
} from "@overload/shared/contracts/goals";
import { endpointKey, MOBILE_ENDPOINTS } from "../../support/mobile-endpoints";
import { POST as startWingItRoute } from "@/app/api/mobile/v1/wing-it-workouts/route";
import { GET as addCandidatesRoute } from "@/app/api/mobile/v1/workouts/[loggedSessionId]/exercise-candidates/route";
import { PUT as addWingItExerciseRoute } from "@/app/api/mobile/v1/workouts/[loggedSessionId]/exercises/[exerciseId]/route";
import {
  GET as meProfileRoute,
  PUT as meProfileUpdateRoute,
} from "@/app/api/mobile/v1/me/profile/route";
import { GET as mePlanRoute } from "@/app/api/mobile/v1/me/plan/route";
import { GET as releaseNotesRoute } from "@/app/api/mobile/v1/release-notes/route";
import { POST as releaseNotesSeenRoute } from "@/app/api/mobile/v1/me/release-notes/seen/route";
import { GET as meExportRoute } from "@/app/api/mobile/v1/me/export/route";
import { GET as deletionInventoryRoute } from "@/app/api/mobile/v1/me/deletion-inventory/route";
import { POST as deleteAccountRoute } from "@/app/api/mobile/v1/me/delete/route";
import { POST as feedbackRoute } from "@/app/api/mobile/v1/feedback/route";
import { orderedReleaseNotes } from "@overload/shared/release-notes/catalog";
import { overload2Cutover } from "@overload/shared/help/invitation";
import { activePlan, library, today as todayIso, type Lib } from "./fixtures";
import { snapshotAccount } from "./support";
import {
  POST as sharesPostRoute,
  GET as sharesListRoute,
} from "@/app/api/mobile/v1/shares/route";
import { DELETE as shareDeleteRoute } from "@/app/api/mobile/v1/shares/[shareId]/route";
import { GET as sharedPreviewRoute } from "@/app/api/mobile/v1/shared/[code]/route";
import { POST as sharedPlanRoute } from "@/app/api/mobile/v1/shared/[code]/plan/route";
import { POST as sharedWorkoutRoute } from "@/app/api/mobile/v1/shared/[code]/workout/route";
import { shareWorkout } from "@/lib/sharing/shares";
import {
  GET as meSocialGet,
  PATCH as meSocialPatch,
} from "@/app/api/mobile/v1/me/social/route";
import { GET as peopleRoute } from "@/app/api/mobile/v1/people/route";
import { GET as personRoute } from "@/app/api/mobile/v1/people/[username]/route";
import {
  GET as friendsGet,
  POST as friendsPost,
} from "@/app/api/mobile/v1/friends/route";
import { DELETE as friendDelete } from "@/app/api/mobile/v1/friends/[username]/route";
import { POST as friendAccept } from "@/app/api/mobile/v1/friends/[username]/accept/route";
import { POST as friendDecline } from "@/app/api/mobile/v1/friends/[username]/decline/route";
import { POST as blocksPost } from "@/app/api/mobile/v1/blocks/route";
import { DELETE as blockDelete } from "@/app/api/mobile/v1/blocks/[username]/route";
import { GET as countsRoute } from "@/app/api/mobile/v1/social/counts/route";
import { GET as profileSummaryRoute } from "@/app/api/mobile/v1/me/profile-summary/route";
import {
  GET as invitationsGet,
  POST as invitationsPost,
} from "@/app/api/mobile/v1/invitations/route";
import {
  GET as invitationGet,
  DELETE as invitationDelete,
} from "@/app/api/mobile/v1/invitations/[id]/route";
import { POST as invitationAccept } from "@/app/api/mobile/v1/invitations/[id]/accept/route";
import { POST as invitationDecline } from "@/app/api/mobile/v1/invitations/[id]/decline/route";
import { POST as sharedBlockRoute } from "@/app/api/mobile/v1/shared/[code]/block/route";
import { sendFriendRequest, block as blockPerson } from "@/lib/social/friends";
import { GET as libraryRoute } from "@/app/api/mobile/v1/mesocycles/route";
import { GET as libraryBlockRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/route";
import { POST as activateBlockRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/activate/route";
import { POST as duplicateBlockRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/duplicate/route";
import { POST as archiveBlockRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/archive/route";
import { duplicateMesocycle } from "@/lib/plan/mesocycles";
import { sendInvitation } from "@/lib/social/invitations";
import { GET as cardGoalRoute } from "@/app/api/mobile/v1/cards/goals/[goalId]/route";
import { GET as cardSetRoute } from "@/app/api/mobile/v1/cards/sets/[loggedSetId]/route";
import { GET as cardWorkoutRoute } from "@/app/api/mobile/v1/cards/workouts/[loggedSessionId]/route";
import {
  createMesocycle,
  duplicateMesocycle as duplicateBlock,
} from "@/lib/plan/mesocycles";
import { addSession, addSessionExercise } from "@/lib/plan/sessions";
import { addPlannedCardio } from "@/lib/plan/cardio";
import { POST as createBlockRoute } from "@/app/api/mobile/v1/mesocycles/route";
import { PUT as blockDetailsRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/details/route";
import { POST as addSessionRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/route";
import {
  DELETE as removeSessionRoute,
  PATCH as renameSessionRoute,
} from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/route";
import { PUT as sessionDayRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/day/route";
import { POST as duplicateSessionRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/duplicate/route";
import { POST as addPlannedExerciseRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/route";
import { PUT as reorderPlannedExercisesRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/order/route";
import {
  DELETE as removePlannedExerciseRoute,
  PATCH as updatePlannedExerciseRoute,
} from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/[sessionExerciseId]/route";
import { PUT as replacePlannedExerciseRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/[sessionExerciseId]/exercise/route";
import { POST as addPlannedCardioRoute } from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/planned-cardio/route";
import {
  DELETE as removePlannedCardioRoute,
  PUT as updatePlannedCardioRoute,
} from "@/app/api/mobile/v1/mesocycles/[mesocycleId]/planned-cardio/[plannedCardioId]/route";

/** Any route method: a static route's params are `{}`, a dynamic one's its segments. */
type Handler = (
  request: Request,
  route: { params: Promise<never> },
) => Promise<Response>;

const PINNED_ENV = {
  MOBILE_MIN_APP_VERSION: "1.2.0",
  // Native signup (Pitch 21d) runs in public mode; the shared test database
  // holds many recent profiles, so the hourly cap is raised for this file.
  OVERLOAD_SIGNUP_MODE: "public",
  OVERLOAD_SIGNUP_HOURLY_CAP: "1000000",
} as const;
const ORIGINAL_ENV = Object.fromEntries(
  Object.keys(PINNED_ENV).map((k) => [k, process.env[k]]),
);
beforeAll(() => {
  Object.assign(process.env, PINNED_ENV);
});
afterAll(() => {
  for (const [k, v] of Object.entries(ORIGINAL_ENV)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

const tokenFor = (userId: string) => `t.${userId}.s`;

type CallInit = {
  method?: string;
  json?: unknown;
  ip?: string;
  /** Dynamic route segments (Pitch 21e). */
  params?: Record<string, string>;
  /** A query string without the "?" (Pitch 21e). */
  query?: string;
  /** Extra request headers, e.g. an Idempotency-Key (Pitch 21h). */
  headers?: Record<string, string>;
  /** A multipart body (Pitch 21j feedback). */
  form?: FormData;
};

async function call(
  handler: Handler,
  opts: { token?: string | null; version?: string | null } & CallInit = {},
) {
  const headers = new Headers();
  const version = opts.version === undefined ? "1.2.0" : opts.version;
  if (version !== null) headers.set("x-overload-app-version", version);
  if (opts.token) headers.set("authorization", `Bearer ${opts.token}`);
  if (opts.ip) headers.set("x-forwarded-for", opts.ip);
  for (const [k, v] of Object.entries(opts.headers ?? {})) headers.set(k, v);
  const hasBody = opts.json !== undefined;
  if (hasBody) headers.set("content-type", "application/json");
  const res = await handler(
    new Request(
      `http://localhost/api/mobile/v1/x${opts.query ? `?${opts.query}` : ""}`,
      {
        method: opts.method ?? (hasBody || opts.form ? "POST" : "GET"),
        headers,
        body: hasBody ? JSON.stringify(opts.json) : opts.form,
      },
    ),
    { params: Promise.resolve(opts.params ?? {}) } as {
      params: Promise<never>;
    },
  );
  const text = await res.text();
  return {
    status: res.status,
    headers: res.headers,
    text,
    body: text ? JSON.parse(text) : null,
  };
}

/** A with a real plan, finished history, gyms, and goals; B with its own gym. */
async function twoAccounts(lib: Lib) {
  const a = await createTestAccount();
  const b = await createTestAccount();
  const plan = await activePlan(a, lib, "Alpha", { startWeeksAgo: 2 });
  for (const weeksAgo of [2, 1]) {
    const { loggedSessionId } = await startOrResumeWorkout(a, {
      sessionId: plan.session.id,
      scheduledFor: addDays(todayIso(), -7 * weeksAgo),
      gymId: plan.gym.id,
    });
    const les = await getTestPrisma().loggedExercise.findMany({
      where: { loggedSessionId },
    });
    for (const le of les) {
      for (let n = 1; n <= (le.plannedSets ?? 0); n++) {
        await logSetAndReconcile(a, {
          loggedExerciseId: le.id,
          setNumber: n,
          weightLbs: 135,
          reps: 5,
        });
      }
    }
    await completeWorkoutAndReconcile(a, { loggedSessionId });
  }
  await createGoal(a, {
    exerciseId: lib.incline.id,
    gymId: null,
    targetWeightLbs: "275",
    targetReps: "3",
  });
  const bGym = await getTestPrisma().gym.create({
    data: { userId: b.userId, name: "Bravo Garage Gym", address: "B street" },
  });
  return { a, b, plan, bGym };
}

/** Strings that would reveal A to anyone else. */
function aMarkers(a: Account, plan: Awaited<ReturnType<typeof activePlan>>) {
  return [
    a.userId,
    plan.gym.id,
    plan.gym.name,
    plan.meso.id,
    plan.session.id,
    "Alpha Push",
    "Alpha Landmine Press",
    plan.custom.id,
  ];
}

async function suspend(account: Account) {
  await getTestPrisma().profile.update({
    where: { userId: account.userId },
    data: { status: "suspended" },
  });
}

let lib: Lib;
beforeEach(async () => {
  lib = await library();
});

/** The authentication, suspension, and version matrix every account endpoint must pass. */
function accountEndpointMatrix(
  name: string,
  handler: Handler,
  init: CallInit = {},
  /**
   * What a valid account past every gate gets. 200 for a read of one's own
   * data; an endpoint whose target doesn't exist for a fresh account answers
   * its own 4xx from the handler (Pitch 21e), which still proves the gates
   * let it through.
   */
  servedStatus = 200,
) {
  describe(`${name}: authentication, suspension, version`, () => {
    it("no token, a malformed header, and a rejected token are a JSON 401", async () => {
      for (const token of [null, "not-a-token", "rejected.x.y"]) {
        const r = await call(handler, {
          ...init,
          token,
        });
        expect([token, r.status, r.body?.error?.code]).toEqual([
          token,
          401,
          "unauthorized",
        ]);
        expect(r.headers.get("location")).toBeNull();
        expect(r.headers.get("cache-control")).toBe("no-store");
      }
    });

    it("an unreachable Auth server is a 503, not a sign-out", async () => {
      const r = await call(handler, {
        ...init,
        token: "down.x.y",
      });
      expect(r.status).toBe(503);
    });

    it("a verified user with no profile is 401, and no profile is created", async () => {
      const ghost = randomUUID();
      const r = await call(handler, {
        ...init,
        token: tokenFor(ghost),
      });
      expect(r.status).toBe(401);
      expect(
        await getTestPrisma().profile.count({ where: { userId: ghost } }),
      ).toBe(0);
    });

    it("a suspended account is 403 account_suspended, and nothing is recorded", async () => {
      const s = await createTestAccount();
      await suspend(s);
      const before = await snapshotAccount(s.userId);
      const r = await call(handler, {
        ...init,
        token: tokenFor(s.userId),
      });
      expect([r.status, r.body.error.code]).toEqual([403, "account_suspended"]);
      expect(await snapshotAccount(s.userId)).toEqual(before);
    });

    it("an old app version is 426 and a missing one is 400, even before the token", async () => {
      const ok = await createTestAccount();
      const old = await call(handler, {
        ...init,
        token: tokenFor(ok.userId),
        version: "1.1.9",
      });
      expect([old.status, old.body.error.code]).toEqual([
        426,
        "upgrade_required",
      ]);
      const none = await call(handler, {
        ...init,
        token: null,
        version: null,
      });
      expect([none.status, none.body.error.code]).toEqual([
        400,
        "validation_error",
      ]);
    });

    it("an app at or above the minimum is served", async () => {
      const ok = await createTestAccount();
      const r = await call(handler, {
        ...init,
        token: tokenFor(ok.userId),
        version: "3.0.0",
      });
      expect(r.status).toBe(servedStatus);
      expect(JSON.parse(JSON.stringify(r.body))).toEqual(r.body);
    });
  });
}

/** A's workout for today's occurrence, started through the API, and its first exercise. */
async function aStartsToday(
  a: Account,
  plan: Awaited<ReturnType<typeof activePlan>>,
) {
  const r = await call(startWorkoutRoute as Handler, {
    token: tokenFor(a.userId),
    json: {
      sessionId: plan.session.id,
      scheduledFor: todayIso(),
      gymId: plan.gym.id,
    },
  });
  expect(r.status).toBe(200);
  const loggedSessionId = r.body.loggedSessionId as string;
  const first = await getTestPrisma().loggedExercise.findFirstOrThrow({
    where: { loggedSessionId },
    orderBy: { position: "asc" },
  });
  return { loggedSessionId, loggedExerciseId: first.id };
}

const loggedSessionCount = (userId: string) =>
  getTestPrisma().loggedSession.count({ where: { userId } });

/** Pitch 21e: the workout endpoints (spec §11, isolation cases E1–E4). */
const WORKOUT_CASES: Record<string, () => void> = {
  "PUT api/mobile/v1/mesocycles/[mesocycleId]/missed-days/[missedOn]": () => {
    accountEndpointMatrix(
      "PUT /mesocycles/{id}/missed-days/{date}",
      resolveMissedDayRoute as Handler,
      {
        method: "PUT",
        json: { outcome: "skipped" },
        params: { mesocycleId: randomUUID(), missedOn: "2026-01-05" },
      },
      // A fresh account has no such block: the resolver's own 404.
      404,
    );
    describe("PUT /mesocycles/{id}/missed-days/{date}: isolation and retry", () => {
      /** A fresh account whose block started last week: last week's day is missed. */
      async function withMissedDay(label: string) {
        const account = await createTestAccount();
        const plan = await activePlan(account, lib, label, {
          startWeeksAgo: 1,
        });
        return { account, plan, missedOn: addDays(todayIso(), -7) };
      }
      const put = (
        token: string,
        mesocycleId: string,
        missedOn: string,
        outcome: unknown = "skipped",
      ) =>
        call(resolveMissedDayRoute as Handler, {
          token,
          method: "PUT",
          json: { outcome, userId: undefined },
          params: { mesocycleId, missedOn },
        });

      it("B can't resolve A's missed day: a 404 like a missing block, nothing written", async () => {
        const a = await withMissedDay("Alpha");
        const b = await createTestAccount();
        const aSnap = await snapshotAccount(a.account.userId);
        const missing = await put(tokenFor(b.userId), randomUUID(), a.missedOn);
        for (const outcome of ["skipped", "shifted"]) {
          const r = await call(resolveMissedDayRoute as Handler, {
            token: tokenFor(b.userId),
            method: "PUT",
            // An account id in the body is ignored: the token decides.
            json: { outcome, userId: a.account.userId },
            params: { mesocycleId: a.plan.meso.id, missedOn: a.missedOn },
          });
          expect([r.status, r.body]).toEqual([missing.status, missing.body]);
          expect(r.status).toBe(404);
          for (const marker of aMarkers(a.account, a.plan))
            expect(r.text).not.toContain(marker);
        }
        expect(await snapshotAccount(a.account.userId)).toEqual(aSnap);
        expect(
          await getTestPrisma().missedDayResolution.count({
            where: { userId: { in: [a.account.userId, b.userId] } },
          }),
        ).toBe(0);
        // A's Today still asks about its own missed day.
        const aToday = await call(today as Handler, {
          token: tokenFor(a.account.userId),
        });
        expect((aToday.body as TodayDto).dashboard.kind).toBe("missed_day");
      });

      it("A resolves its own day once; B's resolution of its own block never touches A", async () => {
        const a = await withMissedDay("Alpha");
        const b = await withMissedDay("Bravo");
        const r = await put(
          tokenFor(a.account.userId),
          a.plan.meso.id,
          a.missedOn,
        );
        expect(r.status).toBe(200);
        const again = await put(
          tokenFor(a.account.userId),
          a.plan.meso.id,
          a.missedOn,
        );
        expect(again.body).toEqual(r.body);
        const conflict = await put(
          tokenFor(a.account.userId),
          a.plan.meso.id,
          a.missedOn,
          "shifted",
        );
        expect([conflict.status, conflict.body.error.code]).toEqual([
          409,
          "conflict",
        ]);
        const aSnap = await snapshotAccount(a.account.userId);
        const bR = await put(
          tokenFor(b.account.userId),
          b.plan.meso.id,
          b.missedOn,
          "shifted",
        );
        expect(bR.status).toBe(200);
        expect(await snapshotAccount(a.account.userId)).toEqual(aSnap);
        const rows = await getTestPrisma().missedDayResolution.findMany({
          where: { userId: { in: [a.account.userId, b.account.userId] } },
          select: { userId: true, mesocycleId: true, outcome: true },
        });
        expect(rows).toHaveLength(2);
        expect(rows).toEqual(
          expect.arrayContaining([
            {
              userId: a.account.userId,
              mesocycleId: a.plan.meso.id,
              outcome: "skipped",
            },
            {
              userId: b.account.userId,
              mesocycleId: b.plan.meso.id,
              outcome: "shifted",
            },
          ]),
        );
      });
    });
  },

  "GET api/mobile/v1/history": () => {
    accountEndpointMatrix("GET /history", historyWeekRoute as Handler);
    describe("GET /history: isolation", () => {
      it("B sees none of A's weeks, even on A's dates", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const weeks = [
          undefined,
          `week=${addDays(todayIso(), -7)}`,
          `week=${addDays(todayIso(), -14)}`,
        ];
        for (const query of weeks) {
          const r = await call(historyWeekRoute as Handler, {
            token: tokenFor(b.userId),
            query,
          });
          expect(r.status).toBe(200);
          const week = r.body as HistoryWeekDto;
          expect(week.hasAnyHistory).toBe(false);
          expect(week.earlierBlocks).toEqual([]);
          for (const marker of aMarkers(a, plan))
            expect(r.text).not.toContain(marker);
        }
      });

      it("A reaches its own earlier weeks", async () => {
        const { a } = await twoAccounts(lib);
        const r = await call(historyWeekRoute as Handler, {
          token: tokenFor(a.userId),
          query: `week=${addDays(todayIso(), -14)}`,
        });
        const week = r.body as HistoryWeekDto;
        expect(week.hasAnyHistory).toBe(true);
        expect(r.text).toContain("Alpha Push");
      });
    });
  },

  "GET api/mobile/v1/history/calendar": () => {
    accountEndpointMatrix(
      "GET /history/calendar",
      historyMonthRoute as Handler,
    );
    describe("GET /history/calendar: isolation", () => {
      it("B's months hold none of A's workouts, on A's own months", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aIds = (
          await getTestPrisma().loggedSession.findMany({
            where: { userId: a.userId },
            select: { id: true },
          })
        ).map((r) => r.id);
        expect(aIds.length).toBeGreaterThan(0);
        const months = [
          undefined,
          `month=${todayIso().slice(0, 7)}`,
          `month=${addDays(todayIso(), -14).slice(0, 7)}`,
          `month=${addDays(todayIso(), 21).slice(0, 7)}`,
        ];
        for (const query of months) {
          const r = await call(historyMonthRoute as Handler, {
            token: tokenFor(b.userId),
            query,
          });
          expect(r.status).toBe(200);
          const month = r.body as HistoryMonthDto;
          expect(month.hasAnyHistory).toBe(false);
          expect(month.days.every((d) => d.entries.length === 0)).toBe(true);
          for (const marker of [...aMarkers(a, plan), ...aIds])
            expect(r.text).not.toContain(marker);
        }
      });

      it("A reads its own month: the workouts it logged, on their dates", async () => {
        const { a } = await twoAccounts(lib);
        const day = addDays(todayIso(), -7);
        const r = await call(historyMonthRoute as Handler, {
          token: tokenFor(a.userId),
          query: `month=${day.slice(0, 7)}`,
        });
        expect(r.status).toBe(200);
        const month = r.body as HistoryMonthDto;
        expect(month.hasAnyHistory).toBe(true);
        expect(month.days.find((d) => d.dateIso === day)!.entries).toEqual([
          expect.objectContaining({
            type: "workout",
            sessionName: "Alpha Push",
            state: "complete",
          }),
        ]);
      });

      it("the set counts come from the bearer's own sets only (Overload 2.0 B, E2)", async () => {
        const { a, b } = await twoAccounts(lib);
        const day = addDays(todayIso(), -7);
        const read = () =>
          call(historyMonthRoute as Handler, {
            token: tokenFor(a.userId),
            query: `month=${day.slice(0, 7)}`,
          });
        const before = await read();
        const entry = (before.body as HistoryMonthDto).days.find(
          (d) => d.dateIso === day,
        )!.entries[0];
        // Two exercises of three planned sets, every one logged.
        expect(entry).toMatchObject({ workingSetCount: 6, plannedSetCount: 6 });
        // B logs a workout of its own on the same days of the same month.
        const bPlan = await activePlan(b, lib, "Bravo", { startWeeksAgo: 1 });
        const { loggedSessionId } = await startOrResumeWorkout(b, {
          sessionId: bPlan.session.id,
          scheduledFor: day,
          gymId: bPlan.gym.id,
        });
        const les = await getTestPrisma().loggedExercise.findMany({
          where: { loggedSessionId },
        });
        for (const le of les)
          for (let n = 1; n <= 4; n++)
            await logSetAndReconcile(b, {
              loggedExerciseId: le.id,
              setNumber: n,
              weightLbs: 95,
              reps: 9,
            });
        await completeWorkoutAndReconcile(b, { loggedSessionId });
        const after = await read();
        expect(after.body).toEqual(before.body);
        await noIds(after, b.userId, loggedSessionId, bPlan.meso.id);
      });
    });
  },

  "GET api/mobile/v1/history/exercises": () => {
    accountEndpointMatrix(
      "GET /history/exercises",
      historyExercisesRoute as Handler,
    );
    describe("GET /history/exercises: isolation", () => {
      it("B's list holds none of A's lifts, custom exercises, gyms or dates", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aIds = (
          await getTestPrisma().loggedExercise.findMany({
            where: { userId: a.userId },
            select: { id: true, exerciseId: true, loggedSessionId: true },
          })
        ).flatMap((r) => [r.id, r.loggedSessionId]);
        expect(aIds.length).toBeGreaterThan(0);
        const r = await call(historyExercisesRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect(r.status).toBe(200);
        const list = r.body as LoggedExerciseListDto;
        expect(list.exercises).toEqual([]);
        for (const marker of [...aMarkers(a, plan), ...aIds])
          expect(r.text).not.toContain(marker);
      });

      it("A reads its own lifts, with links into History", async () => {
        const { a } = await twoAccounts(lib);
        const r = await call(historyExercisesRoute as Handler, {
          token: tokenFor(a.userId),
        });
        expect(r.status).toBe(200);
        const list = r.body as LoggedExerciseListDto;
        expect(list.exercises.length).toBeGreaterThan(0);
        for (const e of list.exercises)
          expect(e.historyHref.startsWith("/history/exercises/")).toBe(true);
      });
    });
  },

  "GET api/mobile/v1/history/[loggedSessionId]": () => {
    accountEndpointMatrix(
      "GET /history/{id}",
      historyWorkoutRoute as Handler,
      { params: { loggedSessionId: randomUUID() } },
      404,
    );
    describe("GET /history/{id}: isolation and gating", () => {
      it("another account's logged workout is a 404, like a missing one", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const done = await getTestPrisma().loggedSession.findFirstOrThrow({
          where: { userId: a.userId, status: "complete" },
        });
        const missing = await call(historyWorkoutRoute as Handler, {
          token: tokenFor(b.userId),
          params: { loggedSessionId: randomUUID() },
        });
        const r = await call(historyWorkoutRoute as Handler, {
          token: tokenFor(b.userId),
          params: { loggedSessionId: done.id },
        });
        expect([r.status, r.body]).toEqual([missing.status, missing.body]);
        expect(r.status).toBe(404);
        for (const marker of aMarkers(a, plan))
          expect(r.text).not.toContain(marker);
      });

      it("A reads its own sets; a Free account's summary is locked", async () => {
        const { a } = await twoAccounts(lib);
        // The later finished workout: the first gives it a call to make.
        const done = await getTestPrisma().loggedSession.findFirstOrThrow({
          where: { userId: a.userId, status: "complete" },
          orderBy: { scheduledFor: "desc" },
        });
        const read = async () =>
          (
            await call(historyWorkoutRoute as Handler, {
              token: tokenFor(a.userId),
              params: { loggedSessionId: done.id },
            })
          ).body as LoggedWorkoutDetailViewDto;
        const pro = await read();
        expect(pro.detail.loggedSessionId).toBe(done.id);
        expect(pro.detail.exercises.every((e) => e.sets.length > 0)).toBe(true);
        expect(pro.summary?.locked ?? null).toBeNull();
        await getTestPrisma().entitlement.deleteMany({
          where: { userId: a.userId },
        });
        const free = await read();
        expect(free.detail).toEqual(pro.detail);
        // The gate's own rule: nothing Pro on a Free account, and `locked`
        // names the capability whenever the Pro summary held a call.
        for (const e of free.summary?.exercises ?? []) {
          expect(e.tag).toBeNull();
          expect(e.recommendation).toBeNull();
        }
        const proHadCalls = (pro.summary?.exercises ?? []).some(
          (e) => e.tag !== null || e.recommendation !== null,
        );
        expect(proHadCalls).toBe(true);
        expect(free.summary?.locked).toBe("progression_insights");
      });
    });
  },

  "POST api/mobile/v1/workouts": () => {
    accountEndpointMatrix(
      "POST /workouts",
      startWorkoutRoute as Handler,
      {
        method: "POST",
        json: {
          sessionId: randomUUID(),
          scheduledFor: "2026-01-05",
          gymId: randomUUID(),
        },
      },
      // A fresh account has no such gym: the start rule's own refusal.
      400,
    );
    describe("POST /workouts: isolation and retry", () => {
      it("B can't start A's session, even with its own gym; nothing is created", async () => {
        const { a, b, plan, bGym } = await twoAccounts(lib);
        const aSnap = await snapshotAccount(a.userId);
        const r = await call(startWorkoutRoute as Handler, {
          token: tokenFor(b.userId),
          json: {
            sessionId: plan.session.id,
            scheduledFor: todayIso(),
            gymId: bGym.id,
            userId: a.userId,
          },
        });
        expect([r.status, r.body.error.code]).toEqual([404, "not_found"]);
        for (const marker of aMarkers(a, plan))
          expect(r.text).not.toContain(marker);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
        expect(await loggedSessionCount(b.userId)).toBe(0);
      });

      it("A can't start with B's gym: it reads as unavailable", async () => {
        const { a, plan, bGym } = await twoAccounts(lib);
        const before = await loggedSessionCount(a.userId);
        const r = await call(startWorkoutRoute as Handler, {
          token: tokenFor(a.userId),
          json: {
            sessionId: plan.session.id,
            scheduledFor: todayIso(),
            gymId: bGym.id,
          },
        });
        expect([r.status, r.body.error.code]).toEqual([
          400,
          "validation_error",
        ]);
        expect(await loggedSessionCount(a.userId)).toBe(before);
      });

      it("starting twice returns the same workout and creates one", async () => {
        const { a, plan } = await twoAccounts(lib);
        const before = await loggedSessionCount(a.userId);
        const first = await aStartsToday(a, plan);
        const again = await aStartsToday(a, plan);
        expect(again.loggedSessionId).toBe(first.loggedSessionId);
        expect(await loggedSessionCount(a.userId)).toBe(before + 1);
      });
    });
  },

  "GET api/mobile/v1/workouts/[loggedSessionId]": () => {
    accountEndpointMatrix(
      "GET /workouts/{id}",
      getWorkoutRoute as Handler,
      { params: { loggedSessionId: randomUUID() } },
      404,
    );
    describe("GET /workouts/{id}: isolation and gating", () => {
      it("another account's workout is a 404 with nothing of A's", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const { loggedSessionId } = await aStartsToday(a, plan);
        const missing = await call(getWorkoutRoute as Handler, {
          token: tokenFor(b.userId),
          params: { loggedSessionId: randomUUID() },
        });
        const r = await call(getWorkoutRoute as Handler, {
          token: tokenFor(b.userId),
          params: { loggedSessionId },
        });
        // Indistinguishable from a workout that doesn't exist.
        expect([r.status, r.body]).toEqual([missing.status, missing.body]);
        expect(r.status).toBe(404);
        for (const marker of aMarkers(a, plan))
          expect(r.text).not.toContain(marker);
      });

      it("A reads its own; a Free account's card calls are locked", async () => {
        const { a, plan } = await twoAccounts(lib);
        const { loggedSessionId } = await aStartsToday(a, plan);
        const pro = (
          await call(getWorkoutRoute as Handler, {
            token: tokenFor(a.userId),
            params: { loggedSessionId },
          })
        ).body as WorkoutViewDto;
        expect(pro.workout.loggedSessionId).toBe(loggedSessionId);
        expect(pro.workout.status).toBe("in_progress");
        await getTestPrisma().entitlement.deleteMany({
          where: { userId: a.userId },
        });
        const free = (
          await call(getWorkoutRoute as Handler, {
            token: tokenFor(a.userId),
            params: { loggedSessionId },
          })
        ).body as WorkoutViewDto;
        // Capture is Free: the same workout and card weights.
        expect(free.workout).toEqual(pro.workout);
        for (const { progression } of free.progression) {
          expect(progression.tag).toBeNull();
          expect(progression.recommendation).toBeNull();
        }
        expect(
          free.progression.some(
            (p) => p.progression.locked === "progression_insights",
          ),
        ).toBe(true);
      });
    });
  },

  "PUT api/mobile/v1/logged-exercises/[loggedExerciseId]/sets/[setNumber]":
    () => {
      accountEndpointMatrix(
        "PUT /logged-exercises/{id}/sets/{n}",
        putSetRoute as Handler,
        {
          method: "PUT",
          json: { weightLbs: 135, reps: 5 },
          params: { loggedExerciseId: randomUUID(), setNumber: "1" },
        },
        404,
      );
      describe("PUT /logged-exercises/{id}/sets/{n}: isolation and retry", () => {
        it("B can't log into A's workout; A's history is unchanged", async () => {
          const { a, b, plan } = await twoAccounts(lib);
          const { loggedExerciseId } = await aStartsToday(a, plan);
          const aSnap = await snapshotAccount(a.userId);
          const r = await call(putSetRoute as Handler, {
            token: tokenFor(b.userId),
            method: "PUT",
            json: { weightLbs: 135, reps: 5, userId: a.userId },
            params: { loggedExerciseId, setNumber: "1" },
          });
          expect([r.status, r.body.error.code]).toEqual([404, "not_found"]);
          expect(await snapshotAccount(a.userId)).toEqual(aSnap);
          expect(
            await getTestPrisma().loggedSet.count({
              where: { userId: b.userId },
            }),
          ).toBe(0);
        });

        it("an identical re-send is the same set; different values are a 409", async () => {
          const { a, plan } = await twoAccounts(lib);
          const { loggedExerciseId } = await aStartsToday(a, plan);
          const send = (json: unknown) =>
            call(putSetRoute as Handler, {
              token: tokenFor(a.userId),
              method: "PUT",
              json,
              params: { loggedExerciseId, setNumber: "1" },
            });
          const first = await send({ weightLbs: 137.5, reps: 5 });
          expect(first.status).toBe(200);
          const set = first.body as LoggedSetDto;
          expect(set).toMatchObject({
            loggedExerciseId,
            setNumber: 1,
            weightLbs: 137.5,
            reps: 5,
            rir: null,
          });
          const replay = await send({ weightLbs: 137.5, reps: 5 });
          expect([replay.status, (replay.body as LoggedSetDto).id]).toEqual([
            200,
            set.id,
          ]);
          const different = await send({ weightLbs: 140, reps: 5 });
          expect([different.status, different.body.error.code]).toEqual([
            409,
            "conflict",
          ]);
          const stored = await getTestPrisma().loggedSet.findMany({
            where: { loggedExerciseId },
          });
          expect(stored.map((s) => [s.setNumber, Number(s.weightLbs)])).toEqual(
            [[1, 137.5]],
          );
        });
      });
    },

  "POST api/mobile/v1/workouts/[loggedSessionId]/complete": () => {
    accountEndpointMatrix(
      "POST /workouts/{id}/complete",
      completeWorkoutRoute as Handler,
      { method: "POST", params: { loggedSessionId: randomUUID() } },
      404,
    );
    describe("POST /workouts/{id}/complete: isolation and retry", () => {
      it("B can't finish A's workout; finishing twice keeps the first finish", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const { loggedSessionId, loggedExerciseId } = await aStartsToday(
          a,
          plan,
        );
        await call(putSetRoute as Handler, {
          token: tokenFor(a.userId),
          method: "PUT",
          json: { weightLbs: 135, reps: 5 },
          params: { loggedExerciseId, setNumber: "1" },
        });
        const byB = await call(completeWorkoutRoute as Handler, {
          token: tokenFor(b.userId),
          method: "POST",
          params: { loggedSessionId },
        });
        expect([byB.status, byB.body.error.code]).toEqual([404, "not_found"]);
        const status = () =>
          getTestPrisma().loggedSession.findUniqueOrThrow({
            where: { id: loggedSessionId },
            select: { status: true, completedAt: true },
          });
        expect((await status()).status).toBe("in_progress");

        const done = await call(completeWorkoutRoute as Handler, {
          token: tokenFor(a.userId),
          method: "POST",
          params: { loggedSessionId },
        });
        expect([done.status, done.body]).toEqual([
          200,
          { loggedSessionId, status: "complete" },
        ]);
        const first = await status();
        const again = await call(completeWorkoutRoute as Handler, {
          token: tokenFor(a.userId),
          method: "POST",
          params: { loggedSessionId },
        });
        expect(again.status).toBe(200);
        expect(await status()).toEqual(first);
      });
    });
  },
};

/**
 * Pitch 21f: the logging-completeness endpoints (spec §12, isolation cases
 * E8–E15). For every write, B naming A's record must get exactly what it gets
 * for a record that doesn't exist, and A's rows must not change.
 */
async function expectLikeMissing(
  a: Account,
  plan: Awaited<ReturnType<typeof activePlan>>,
  foreign: () => ReturnType<typeof call>,
  missing: () => ReturnType<typeof call>,
) {
  const aSnap = await snapshotAccount(a.userId);
  const m = await missing();
  const r = await foreign();
  expect([r.status, r.body]).toEqual([m.status, m.body]);
  expect([r.status, r.body.error.code]).toEqual([404, "not_found"]);
  for (const marker of aMarkers(a, plan)) expect(r.text).not.toContain(marker);
  expect(await snapshotAccount(a.userId)).toEqual(aSnap);
}

/** One of A's finished sets (twoAccounts logs two full workouts). */
const aLoggedSet = (a: Account) =>
  getTestPrisma().loggedSet.findFirstOrThrow({
    where: { userId: a.userId },
    orderBy: [{ createdAt: "asc" }, { setNumber: "asc" }],
  });

const LOGGING_CASES: Record<string, () => void> = {
  "PUT api/mobile/v1/workouts/[loggedSessionId]/gym": () => {
    accountEndpointMatrix(
      "PUT /workouts/{id}/gym",
      changeGymRoute as Handler,
      {
        method: "PUT",
        json: { gymId: randomUUID() },
        params: { loggedSessionId: randomUUID() },
      },
      404,
    );
    describe("PUT /workouts/{id}/gym: isolation", () => {
      it("B can't change the gym of A's workout, even to its own gym", async () => {
        const { a, b, plan, bGym } = await twoAccounts(lib);
        const { loggedSessionId } = await aStartsToday(a, plan);
        const put = (id: string) =>
          call(changeGymRoute as Handler, {
            token: tokenFor(b.userId),
            method: "PUT",
            json: { gymId: bGym.id, userId: a.userId },
            params: { loggedSessionId: id },
          });
        await expectLikeMissing(
          a,
          plan,
          () => put(loggedSessionId),
          () => put(randomUUID()),
        );
      });

      it("A can't move its workout to B's gym: it reads as unavailable", async () => {
        const { a, plan, bGym } = await twoAccounts(lib);
        const { loggedSessionId } = await aStartsToday(a, plan);
        const aSnap = await snapshotAccount(a.userId);
        const put = (gymId: string) =>
          call(changeGymRoute as Handler, {
            token: tokenFor(a.userId),
            method: "PUT",
            json: { gymId },
            params: { loggedSessionId },
          });
        const missing = await put(randomUUID());
        const foreign = await put(bGym.id);
        expect([foreign.status, foreign.body]).toEqual([
          missing.status,
          missing.body,
        ]);
        expect([foreign.status, foreign.body.error.code]).toEqual([
          400,
          "validation_error",
        ]);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });
    });
  },

  "GET api/mobile/v1/logged-exercises/[loggedExerciseId]/swap-candidates":
    () => {
      accountEndpointMatrix(
        "GET /logged-exercises/{id}/swap-candidates",
        swapCandidatesRoute as Handler,
        { params: { loggedExerciseId: randomUUID() } },
        404,
      );
      describe("GET /logged-exercises/{id}/swap-candidates: isolation", () => {
        it("another account's exercise occurrence is a 404 with nothing of A's", async () => {
          const { a, b, plan } = await twoAccounts(lib);
          const { loggedExerciseId } = await aStartsToday(a, plan);
          const get = (id: string) =>
            call(swapCandidatesRoute as Handler, {
              token: tokenFor(b.userId),
              params: { loggedExerciseId: id },
            });
          await expectLikeMissing(
            a,
            plan,
            () => get(loggedExerciseId),
            () => get(randomUUID()),
          );
        });

        it("lists the library and the account's own exercises, never another account's", async () => {
          const { a, b, plan } = await twoAccounts(lib);
          const bCustom = await createCustomExercise(b, {
            name: "Bravo Secret Press",
            primaryMuscle: "chest",
            equipmentType: "other",
          });
          const { loggedExerciseId } = await aStartsToday(a, plan);
          const r = await call(swapCandidatesRoute as Handler, {
            token: tokenFor(a.userId),
            params: { loggedExerciseId },
            query: "muscle=chest",
          });
          expect(r.status).toBe(200);
          const ctx = r.body as SwapContextDto;
          const ids = ctx.candidates.map((c) => c.id);
          expect(ids).toContain(plan.custom.id);
          expect(ids).toContain(lib.incline.id);
          expect(ids).not.toContain(bCustom.id);
          expect(r.text).not.toContain("Bravo Secret Press");
        });
      });
    },

  "PUT api/mobile/v1/logged-exercises/[loggedExerciseId]/exercise": () => {
    accountEndpointMatrix(
      "PUT /logged-exercises/{id}/exercise",
      swapExerciseRoute as Handler,
      {
        method: "PUT",
        json: { newExerciseId: randomUUID() },
        params: { loggedExerciseId: randomUUID() },
      },
      404,
    );
    describe("PUT /logged-exercises/{id}/exercise: isolation", () => {
      it("B can't swap A's exercise", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const { loggedExerciseId } = await aStartsToday(a, plan);
        const put = (id: string) =>
          call(swapExerciseRoute as Handler, {
            token: tokenFor(b.userId),
            method: "PUT",
            json: { newExerciseId: lib.incline.id, userId: a.userId },
            params: { loggedExerciseId: id },
          });
        await expectLikeMissing(
          a,
          plan,
          () => put(loggedExerciseId),
          () => put(randomUUID()),
        );
      });

      it("A can't swap to B's custom exercise: it reads as unavailable", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const bCustom = await createCustomExercise(b, {
          name: "Bravo Secret Press",
          primaryMuscle: "chest",
          equipmentType: "other",
        });
        const { loggedExerciseId } = await aStartsToday(a, plan);
        const aSnap = await snapshotAccount(a.userId);
        const put = (newExerciseId: string) =>
          call(swapExerciseRoute as Handler, {
            token: tokenFor(a.userId),
            method: "PUT",
            json: { newExerciseId },
            params: { loggedExerciseId },
          });
        const missing = await put(randomUUID());
        const foreign = await put(bCustom.id);
        expect([foreign.status, foreign.body]).toEqual([
          missing.status,
          missing.body,
        ]);
        expect(foreign.status).toBe(400);
        expect(foreign.text).not.toContain("Bravo");
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });
    });
  },

  // Workout Corrections & Recovery (OVE-319)
  "GET api/mobile/v1/logged-exercises/[loggedExerciseId]/correction-candidates":
    () => {
      accountEndpointMatrix(
        "GET /logged-exercises/{id}/correction-candidates",
        correctionCandidatesRoute as Handler,
        { params: { loggedExerciseId: randomUUID() } },
        404,
      );
      describe("GET /logged-exercises/{id}/correction-candidates: isolation", () => {
        it("another account's exercise occurrence is a 404 with nothing of A's", async () => {
          const { a, b, plan } = await twoAccounts(lib);
          const { loggedExerciseId } = await aStartsToday(a, plan);
          const get = (id: string) =>
            call(correctionCandidatesRoute as Handler, {
              token: tokenFor(b.userId),
              params: { loggedExerciseId: id },
            });
          await expectLikeMissing(
            a,
            plan,
            () => get(loggedExerciseId),
            () => get(randomUUID()),
          );
        });

        it("lists the library and the account's own exercises, never another account's", async () => {
          const { a, b, plan } = await twoAccounts(lib);
          const bCustom = await createCustomExercise(b, {
            name: "Bravo Secret Press",
            primaryMuscle: "chest",
            equipmentType: "other",
          });
          const { loggedExerciseId } = await aStartsToday(a, plan);
          const r = await call(correctionCandidatesRoute as Handler, {
            token: tokenFor(a.userId),
            params: { loggedExerciseId },
            query: "muscle=chest",
          });
          expect(r.status).toBe(200);
          const ids = (r.body as CorrectionContextDto).candidates.map(
            (c) => c.id,
          );
          expect(ids).toContain(lib.incline.id);
          expect(ids).not.toContain(bCustom.id);
          expect(r.text).not.toContain("Bravo Secret Press");
        });
      });
    },

  "PUT api/mobile/v1/logged-exercises/[loggedExerciseId]/correction": () => {
    accountEndpointMatrix(
      "PUT /logged-exercises/{id}/correction",
      correctExerciseRoute as Handler,
      {
        method: "PUT",
        json: { exerciseId: randomUUID() },
        params: { loggedExerciseId: randomUUID() },
      },
      404,
    );
    describe("PUT /logged-exercises/{id}/correction: isolation", () => {
      it("B can't change A's exercise", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const { loggedExerciseId } = await aStartsToday(a, plan);
        const put = (id: string) =>
          call(correctExerciseRoute as Handler, {
            token: tokenFor(b.userId),
            method: "PUT",
            json: { exerciseId: lib.incline.id, userId: a.userId },
            params: { loggedExerciseId: id },
          });
        await expectLikeMissing(
          a,
          plan,
          () => put(loggedExerciseId),
          () => put(randomUUID()),
        );
      });

      it("A can't change to B's custom exercise: it reads as unavailable", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const bCustom = await createCustomExercise(b, {
          name: "Bravo Secret Press",
          primaryMuscle: "chest",
          equipmentType: "other",
        });
        const { loggedExerciseId } = await aStartsToday(a, plan);
        const aSnap = await snapshotAccount(a.userId);
        const put = (exerciseId: string) =>
          call(correctExerciseRoute as Handler, {
            token: tokenFor(a.userId),
            method: "PUT",
            json: { exerciseId },
            params: { loggedExerciseId },
          });
        const missing = await put(randomUUID());
        const foreign = await put(bCustom.id);
        expect([foreign.status, foreign.body]).toEqual([
          missing.status,
          missing.body,
        ]);
        expect(foreign.status).toBe(400);
        expect(foreign.text).not.toContain("Bravo");
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });

      it("A's own correction succeeds and a retry answers the same", async () => {
        const { a, plan } = await twoAccounts(lib);
        const { loggedExerciseId } = await aStartsToday(a, plan);
        const put = () =>
          call(correctExerciseRoute as Handler, {
            token: tokenFor(a.userId),
            method: "PUT",
            json: { exerciseId: lib.incline.id },
            params: { loggedExerciseId },
          });
        const first = await put();
        expect([first.status, first.body]).toEqual([
          200,
          {
            loggedExerciseId,
            exerciseId: lib.incline.id,
            changed: true,
            movedSets: 0,
          },
        ]);
        const again = await put();
        expect([again.status, again.body.changed]).toEqual([200, false]);
      });
    });
  },

  // Workout Corrections & Recovery (OVE-320)
  "POST api/mobile/v1/workouts/[loggedSessionId]/edits": () => {
    accountEndpointMatrix(
      "POST /workouts/{id}/edits",
      saveWorkoutEditsRoute as Handler,
      {
        method: "POST",
        headers: { "Idempotency-Key": "matrix-edits-0001" },
        json: {
          edits: [
            {
              kind: "edit_set",
              loggedSetId: randomUUID(),
              weightLbs: 100,
              reps: 5,
            },
          ],
        },
        params: { loggedSessionId: randomUUID() },
      },
      404,
    );
    describe("POST /workouts/{id}/edits: isolation and retries", () => {
      it("B can't edit A's finished workout, nor name A's rows from B's own", async () => {
        const { a, b, plan, bGym } = await twoAccounts(lib);
        const aSet = await aLoggedSet(a);
        const aLe = await getTestPrisma().loggedExercise.findUniqueOrThrow({
          where: { id: aSet.loggedExerciseId },
        });
        const edits = [
          { kind: "edit_set", loggedSetId: aSet.id, weightLbs: 1, reps: 1 },
        ];
        const post = (id: string, json: unknown = { edits }) =>
          call(saveWorkoutEditsRoute as Handler, {
            token: tokenFor(b.userId),
            method: "POST",
            headers: { "Idempotency-Key": `k-${randomUUID()}` },
            json,
            params: { loggedSessionId: id },
          });
        await expectLikeMissing(
          a,
          plan,
          () => post(aLe.loggedSessionId),
          () => post(randomUUID()),
        );
        // B's own finished workout, naming A's set and A's exercise row.
        const bEx = await createCustomExercise(b, {
          name: "Bravo Press",
          primaryMuscle: "chest",
          equipmentType: "other",
        });
        const bLs = await startWingItWorkout(b, { gymId: bGym.id });
        const bLe = await addWingItExercise(b, {
          loggedSessionId: bLs.loggedSessionId,
          exerciseId: bEx.id,
        });
        await logSetAndReconcile(b, {
          loggedExerciseId: bLe.loggedExerciseId,
          setNumber: 1,
          weightLbs: 50,
          reps: 5,
        });
        await completeWorkoutAndReconcile(b, {
          loggedSessionId: bLs.loggedSessionId,
        });
        for (const json of [
          { edits },
          {
            edits: [
              {
                kind: "add_set",
                loggedExerciseId: aLe.id,
                setNumber: 9,
                weightLbs: 1,
                reps: 1,
              },
            ],
          },
        ]) {
          const aSnap = await snapshotAccount(a.userId);
          const r = await post(bLs.loggedSessionId, json);
          expect([r.status, r.body.error.code]).toEqual([404, "not_found"]);
          expect(await snapshotAccount(a.userId)).toEqual(aSnap);
        }
      });

      it("A's save applies once; the same key replays the stored answer; the workout stays finished", async () => {
        const { a, plan } = await twoAccounts(lib);
        const aSet = await aLoggedSet(a);
        const le = await getTestPrisma().loggedExercise.findUniqueOrThrow({
          where: { id: aSet.loggedExerciseId },
          include: { loggedSession: true },
        });
        const key = `k-${randomUUID()}`;
        const edits = [
          {
            kind: "edit_set",
            loggedSetId: aSet.id,
            weightLbs: Number(aSet.weightLbs) + 5,
            reps: aSet.reps,
          },
        ];
        const post = (k: string) =>
          call(saveWorkoutEditsRoute as Handler, {
            token: tokenFor(a.userId),
            method: "POST",
            headers: { "Idempotency-Key": k },
            json: { edits },
            params: { loggedSessionId: le.loggedSessionId },
          });
        const first = await post(key);
        expect([first.status, first.body]).toEqual([
          200,
          { loggedSessionId: le.loggedSessionId, changed: true },
        ]);
        const replay = await post(key);
        expect([replay.status, replay.body]).toEqual([200, first.body]);
        // A new key for the same draft is a no-op, not a second change.
        const fresh = await post(`k-${randomUUID()}`);
        expect([fresh.status, fresh.body.changed]).toEqual([200, false]);
        expect(
          await getTestPrisma().loggedSession.findUniqueOrThrow({
            where: { id: le.loggedSessionId },
          }),
        ).toEqual(le.loggedSession);
        // No key is refused before anything is read.
        const unkeyed = await call(saveWorkoutEditsRoute as Handler, {
          token: tokenFor(a.userId),
          method: "POST",
          json: { edits },
          params: { loggedSessionId: le.loggedSessionId },
        });
        expect(unkeyed.status).toBe(400);
        void plan;
      });
    });
  },

  "PUT api/mobile/v1/logged-exercises/[loggedExerciseId]/skipped": () => {
    accountEndpointMatrix(
      "PUT /logged-exercises/{id}/skipped",
      setSkippedRoute as Handler,
      {
        method: "PUT",
        json: { skipped: true },
        params: { loggedExerciseId: randomUUID() },
      },
      404,
    );
    describe("PUT /logged-exercises/{id}/skipped: isolation", () => {
      it("B can't mark A's exercise not done, or undo it", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const { loggedExerciseId } = await aStartsToday(a, plan);
        for (const skipped of [true, false]) {
          const put = (id: string) =>
            call(setSkippedRoute as Handler, {
              token: tokenFor(b.userId),
              method: "PUT",
              json: { skipped, userId: a.userId },
              params: { loggedExerciseId: id },
            });
          await expectLikeMissing(
            a,
            plan,
            () => put(loggedExerciseId),
            () => put(randomUUID()),
          );
        }
      });
    });
  },

  "PATCH api/mobile/v1/logged-exercises/[loggedExerciseId]/planned-sets":
    () => {
      accountEndpointMatrix(
        "PATCH /logged-exercises/{id}/planned-sets",
        plannedSetsRoute as Handler,
        {
          method: "PATCH",
          json: { plannedSets: 1 },
          params: { loggedExerciseId: randomUUID() },
        },
        404,
      );
      describe("PATCH /logged-exercises/{id}/planned-sets: isolation", () => {
        it("B can't lower the planned sets of A's logged exercise", async () => {
          const { a, b, plan } = await twoAccounts(lib);
          const le = await getTestPrisma().loggedExercise.findFirstOrThrow({
            where: { userId: a.userId },
          });
          const patch = (id: string) =>
            call(plannedSetsRoute as Handler, {
              token: tokenFor(b.userId),
              method: "PATCH",
              json: { plannedSets: 1, userId: a.userId },
              params: { loggedExerciseId: id },
            });
          await expectLikeMissing(
            a,
            plan,
            () => patch(le.id),
            () => patch(randomUUID()),
          );
        });
      });
    },

  "PATCH api/mobile/v1/sets/[loggedSetId]": () => {
    accountEndpointMatrix(
      "PATCH /sets/{id}",
      editSetRoute as Handler,
      {
        method: "PATCH",
        json: { weightLbs: 100, reps: 5 },
        params: { loggedSetId: randomUUID() },
      },
      404,
    );
    describe("PATCH /sets/{id}: isolation", () => {
      it("B can't correct A's logged set: a 404 like a missing set, nothing changed", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const set = await aLoggedSet(a);
        const patch = (id: string) =>
          call(editSetRoute as Handler, {
            token: tokenFor(b.userId),
            method: "PATCH",
            json: { weightLbs: 999, reps: 1, rir: 0, userId: a.userId },
            params: { loggedSetId: id },
          });
        await expectLikeMissing(
          a,
          plan,
          () => patch(set.id),
          () => patch(randomUUID()),
        );
        expect(
          await getTestPrisma().loggedSet.count({
            where: { userId: b.userId },
          }),
        ).toBe(0);
      });

      it("A corrects its own set, and a Free account can too", async () => {
        const { a } = await twoAccounts(lib);
        const set = await aLoggedSet(a);
        await getTestPrisma().entitlement.deleteMany({
          where: { userId: a.userId },
        });
        const r = await call(editSetRoute as Handler, {
          token: tokenFor(a.userId),
          method: "PATCH",
          json: { weightLbs: 140, reps: 6 },
          params: { loggedSetId: set.id },
        });
        expect(r.status).toBe(200);
        expect(r.body as LoggedSetDto).toMatchObject({
          id: set.id,
          weightLbs: 140,
          reps: 6,
        });
      });
    });
  },

  "PUT api/mobile/v1/mesocycles/[mesocycleId]/cardio-logs/[scheduledFor]":
    () => {
      accountEndpointMatrix(
        "PUT /mesocycles/{id}/cardio-logs/{date}",
        logCardioRoute as Handler,
        {
          method: "PUT",
          json: { type: "Incline walk", durationMin: 20 },
          params: { mesocycleId: randomUUID(), scheduledFor: "2026-01-05" },
        },
        404,
      );
      describe("PUT /mesocycles/{id}/cardio-logs/{date}: isolation and retry", () => {
        const put = (
          token: string,
          mesocycleId: string,
          json: unknown = { type: "Incline walk", durationMin: 25 },
        ) =>
          call(logCardioRoute as Handler, {
            token,
            method: "PUT",
            json,
            params: { mesocycleId, scheduledFor: todayIso() },
          });
        const cardioCount = (userId: string) =>
          getTestPrisma().cardioLog.count({ where: { userId } });

        it("B can't log A's planned cardio: a 404 like a missing block, no record", async () => {
          const { a, b, plan } = await twoAccounts(lib);
          await expectLikeMissing(
            a,
            plan,
            () =>
              put(tokenFor(b.userId), plan.meso.id, {
                type: "Incline walk",
                durationMin: 25,
                userId: a.userId,
              }),
            () => put(tokenFor(b.userId), randomUUID()),
          );
          expect(await cardioCount(a.userId)).toBe(0);
          expect(await cardioCount(b.userId)).toBe(0);
        });

        it("A logs its own once; a repeat returns the stored record", async () => {
          const { a, plan } = await twoAccounts(lib);
          const first = await put(tokenFor(a.userId), plan.meso.id);
          expect([first.status, first.body.alreadyLogged]).toEqual([
            200,
            false,
          ]);
          const again = await put(tokenFor(a.userId), plan.meso.id, {
            type: "Bike",
            durationMin: 99,
          });
          expect(again.body).toEqual({
            cardioLogId: first.body.cardioLogId,
            alreadyLogged: true,
          });
          expect(await cardioCount(a.userId)).toBe(1);
        });
      });
    },

  "PATCH api/mobile/v1/cardio-logs/[cardioLogId]": () => {
    accountEndpointMatrix(
      "PATCH /cardio-logs/{id}",
      editCardioRoute as Handler,
      {
        method: "PATCH",
        json: { type: "Bike", durationMin: 30 },
        params: { cardioLogId: randomUUID() },
      },
      404,
    );
    describe("PATCH /cardio-logs/{id}: isolation", () => {
      it("B can't correct A's cardio record", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const { cardioLogId } = await logCardio(a, {
          mesocycleId: plan.meso.id,
          scheduledFor: todayIso(),
          type: "Incline walk",
          durationMin: 20,
        });
        const patch = (id: string) =>
          call(editCardioRoute as Handler, {
            token: tokenFor(b.userId),
            method: "PATCH",
            json: { type: "Stolen", durationMin: 1, userId: a.userId },
            params: { cardioLogId: id },
          });
        await expectLikeMissing(
          a,
          plan,
          () => patch(cardioLogId),
          () => patch(randomUUID()),
        );
      });
    });
  },
};

/** Pitch 21i (spec §12): goals. A's goal is on Incline Bench Press. */
async function goalOf(account: Account) {
  return getTestPrisma().goal.findFirstOrThrow({
    where: { userId: account.userId },
    orderBy: { createdAt: "asc" },
  });
}

/** A goal A's own history (bench 135 × 5, twice) already meets: a reached card. */
async function reachedGoal(a: Account) {
  await createGoal(a, {
    exerciseId: lib.bench.id,
    gymId: null,
    targetWeightLbs: "135",
    targetReps: "5",
  });
  return getTestPrisma().goal.findFirstOrThrow({
    where: { userId: a.userId, exerciseId: lib.bench.id },
  });
}

const GOAL_CASES: Record<string, () => void> = {
  "GET api/mobile/v1/exercises/[exerciseId]/history": () => {
    accountEndpointMatrix(
      "GET /exercises/{id}/history",
      exerciseHistoryRoute as Handler,
      { params: { exerciseId: randomUUID() } },
      404,
    );
    describe("GET /exercises/{id}/history: isolation and gating", () => {
      it("B reads none of A's sessions, records, or goals, even on a shared library lift", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const custom = await call(exerciseHistoryRoute as Handler, {
          token: tokenFor(b.userId),
          params: { exerciseId: plan.custom.id },
        });
        const missing = await call(exerciseHistoryRoute as Handler, {
          token: tokenFor(b.userId),
          params: { exerciseId: randomUUID() },
        });
        expect([custom.status, custom.body]).toEqual([
          missing.status,
          missing.body,
        ]);
        // A trained bench twice and has a goal on Incline; B has neither.
        for (const exerciseId of [
          lib.bench.id,
          lib.incline.id,
          lib.chestPress.id,
        ]) {
          const r = await call(exerciseHistoryRoute as Handler, {
            token: tokenFor(b.userId),
            params: { exerciseId },
            query: `scope=${plan.gym.id}`,
          });
          expect(r.status).toBe(200);
          expect(r.body.history.hasHistory).toBe(false);
          expect(r.body.history.sessions.rows).toEqual([]);
          expect(r.body.history.records).toBeNull();
          expect(r.body.goals.active).toBeNull();
          expect(r.body.goals.past).toEqual([]);
          for (const marker of aMarkers(a, plan))
            expect(r.text).not.toContain(marker);
        }
        const own = await call(exerciseHistoryRoute as Handler, {
          token: tokenFor(a.userId),
          params: { exerciseId: lib.bench.id },
        });
        expect(own.body.history.sessions.rows).toHaveLength(2);
      });

      it("a Free account's answer carries no Pro value, and says what was withheld", async () => {
        const { a } = await twoAccounts(lib);
        await getTestPrisma().entitlement.deleteMany({
          where: { userId: a.userId },
        });
        const r = await call(exerciseHistoryRoute as Handler, {
          token: tokenFor(a.userId),
          params: { exerciseId: lib.bench.id },
        });
        expect(r.body.history.sessions.rows).toHaveLength(2);
        expect(r.body.history.trend.e1rm).toBeNull();
        expect(r.body.history.records.bestE1rm).toBeNull();
        expect(r.body.history.records.repRecords).toBeNull();
        expect(r.body.history.locked).not.toBeNull();
      });
    });
  },

  "POST api/mobile/v1/goals": () => {
    accountEndpointMatrix(
      "POST /goals",
      createGoalRoute as Handler,
      {
        json: { exerciseId: randomUUID(), targetWeightLbs: 100, targetReps: 5 },
        headers: { "idempotency-key": "ovl-matrix-key" },
      },
      400,
    );
    describe("POST /goals: isolation and retry", () => {
      it("B can't set a goal on A's custom exercise or at A's gym; A's goals are unchanged", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const before = await snapshotAccount(a.userId);
        const onCustom = await call(createGoalRoute as Handler, {
          token: tokenFor(b.userId),
          json: {
            exerciseId: plan.custom.id,
            targetWeightLbs: 100,
            targetReps: 5,
          },
          headers: { "idempotency-key": `ovl-${randomUUID()}` },
        });
        expect([onCustom.status, onCustom.body.error.details]).toEqual([
          400,
          { exerciseId: "Pick an active exercise." },
        ]);
        const atGym = await call(createGoalRoute as Handler, {
          token: tokenFor(b.userId),
          json: {
            exerciseId: lib.chestPress.id,
            gymId: plan.gym.id,
            targetWeightLbs: 100,
            targetReps: 5,
          },
          headers: { "idempotency-key": `ovl-${randomUUID()}` },
        });
        expect([atGym.status, atGym.body.error.details]).toEqual([
          400,
          { gymId: "Choose the gym this goal is measured at." },
        ]);
        for (const r of [onCustom, atGym])
          for (const marker of aMarkers(a, plan))
            expect(r.text).not.toContain(marker);
        expect(await snapshotAccount(a.userId)).toEqual(before);
        // B's own goal on the same library exercise A has a goal on is fine:
        // one active goal per exercise is per account.
        const own = await call(createGoalRoute as Handler, {
          token: tokenFor(b.userId),
          json: {
            exerciseId: lib.incline.id,
            targetWeightLbs: 275,
            targetReps: 3,
          },
          headers: { "idempotency-key": "ovl-shared-key" },
        });
        expect(own.status).toBe(201);
        // The same key used by A is A's own key: it never replays B's answer.
        const aSame = await call(createGoalRoute as Handler, {
          token: tokenFor(a.userId),
          json: {
            exerciseId: lib.bench.id,
            targetWeightLbs: 300,
            targetReps: 1,
          },
          headers: { "idempotency-key": "ovl-shared-key" },
        });
        expect(aSame.status).toBe(201);
        expect(aSame.body.id).not.toBe(own.body.id);
      });
    });
  },

  "GET api/mobile/v1/exercises/[exerciseId]/goal-form": () => {
    accountEndpointMatrix(
      "GET /exercises/{id}/goal-form",
      goalFormRoute as Handler,
      { params: { exerciseId: randomUUID() } },
    );
    describe("GET /exercises/{id}/goal-form: isolation", () => {
      it("A's custom exercise and A's gyms never reach B's form", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const custom = await call(goalFormRoute as Handler, {
          token: tokenFor(b.userId),
          params: { exerciseId: plan.custom.id },
        });
        expect([custom.status, custom.body]).toEqual([
          200,
          { kind: "not_found" },
        ]);
        const machine = await call(goalFormRoute as Handler, {
          token: tokenFor(b.userId),
          params: { exerciseId: lib.chestPress.id },
          query: `gymId=${plan.gym.id}`,
        });
        expect(machine.body).toMatchObject({
          kind: "ok",
          gyms: [{ name: "Bravo Garage Gym" }],
          defaultGymId: expect.not.stringMatching(plan.gym.id),
        });
        // A's active goal on Incline doesn't make it a duplicate for B.
        const incline = await call(goalFormRoute as Handler, {
          token: tokenFor(b.userId),
          params: { exerciseId: lib.incline.id },
        });
        expect(incline.body.kind).toBe("ok");
        for (const r of [custom, machine, incline])
          for (const marker of aMarkers(a, plan))
            expect(r.text).not.toContain(marker);
      });
    });
  },

  "GET api/mobile/v1/goals": () => {
    accountEndpointMatrix("GET /goals", goalsRoute as Handler);
    describe("GET /goals: isolation", () => {
      it("B sees none of A's goals; A sees its own", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        await reachedGoal(a);
        const rb = await call(goalsRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect([rb.status, rb.body]).toEqual([
          200,
          { reached: [], active: [], historyCount: 0 },
        ]);
        for (const marker of [...aMarkers(a, plan), lib.incline.id])
          expect(rb.text).not.toContain(marker);
        const ra = await call(goalsRoute as Handler, {
          token: tokenFor(a.userId),
        });
        const body = ra.body as GoalsOverviewDto;
        expect(body.active.map((g) => g.exerciseId)).toEqual([lib.incline.id]);
        expect(body.reached.map((g) => g.exerciseId)).toEqual([lib.bench.id]);
        expect(body.historyCount).toBe(1);
      });
    });
  },

  "GET api/mobile/v1/goals/history": () => {
    accountEndpointMatrix("GET /goals/history", goalHistoryRoute as Handler);
    describe("GET /goals/history: isolation", () => {
      it("B's history never lists A's goals", async () => {
        const { a, b } = await twoAccounts(lib);
        await reachedGoal(a);
        const rb = await call(goalHistoryRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect([rb.status, rb.body]).toEqual([200, { goals: [] }]);
        const ra = await call(goalHistoryRoute as Handler, {
          token: tokenFor(a.userId),
        });
        expect(
          (ra.body as GoalHistoryListDto).goals.map((g) => g.outcome),
        ).toEqual(["completed"]);
      });
    });
  },

  "GET api/mobile/v1/goals/[goalId]": () => {
    accountEndpointMatrix(
      "GET /goals/{id}",
      goalRoute as Handler,
      { params: { goalId: randomUUID() } },
      404,
    );
    describe("GET /goals/{id}: isolation", () => {
      it("A's goal is a 404 for B, exactly like a missing one", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const goal = await goalOf(a);
        const missing = await call(goalRoute as Handler, {
          token: tokenFor(b.userId),
          params: { goalId: randomUUID() },
        });
        const r = await call(goalRoute as Handler, {
          token: tokenFor(b.userId),
          params: { goalId: goal.id },
        });
        expect([r.status, r.body]).toEqual([missing.status, missing.body]);
        expect(r.status).toBe(404);
        for (const marker of aMarkers(a, plan))
          expect(r.text).not.toContain(marker);
        const own = await call(goalRoute as Handler, {
          token: tokenFor(a.userId),
          params: { goalId: goal.id },
        });
        expect([own.status, own.body.kind, own.body.goalId]).toEqual([
          200,
          "active",
          goal.id,
        ]);
      });
    });
  },

  "PUT api/mobile/v1/goals/[goalId]/archived": () => {
    accountEndpointMatrix(
      "PUT /goals/{id}/archived",
      goalArchivedRoute as Handler,
      {
        method: "PUT",
        params: { goalId: randomUUID() },
        json: { archived: true },
      },
      404,
    );
    describe("PUT /goals/{id}/archived: isolation and retry", () => {
      it("B can't archive A's goal; A archives once and a retry changes nothing", async () => {
        const { a, b } = await twoAccounts(lib);
        const goal = await goalOf(a);
        const before = await snapshotAccount(a.userId);
        const rb = await call(goalArchivedRoute as Handler, {
          token: tokenFor(b.userId),
          method: "PUT",
          params: { goalId: goal.id },
          json: { archived: true },
        });
        expect([rb.status, rb.body.error.code]).toEqual([404, "not_found"]);
        expect(await snapshotAccount(a.userId)).toEqual(before);

        const first = await call(goalArchivedRoute as Handler, {
          token: tokenFor(a.userId),
          method: "PUT",
          params: { goalId: goal.id },
          json: { archived: true },
        });
        expect([first.status, first.body]).toEqual([
          200,
          { id: goal.id, archived: true, outcome: "manual" },
        ]);
        const stored = await getTestPrisma().goal.findUniqueOrThrow({
          where: { id: goal.id },
        });
        const again = await call(goalArchivedRoute as Handler, {
          token: tokenFor(a.userId),
          method: "PUT",
          params: { goalId: goal.id },
          json: { archived: true },
        });
        expect([again.status, again.body]).toEqual([200, first.body]);
        expect(
          await getTestPrisma().goal.findUniqueOrThrow({
            where: { id: goal.id },
          }),
        ).toEqual(stored);
        // There is no unarchive.
        const reopen = await call(goalArchivedRoute as Handler, {
          token: tokenFor(a.userId),
          method: "PUT",
          params: { goalId: goal.id },
          json: { archived: false },
        });
        expect([reopen.status, reopen.body.error.code]).toEqual([
          400,
          "validation_error",
        ]);
      });
    });
  },

  "PUT api/mobile/v1/goals/[goalId]/acknowledged": () => {
    accountEndpointMatrix(
      "PUT /goals/{id}/acknowledged",
      goalAcknowledgedRoute as Handler,
      {
        method: "PUT",
        params: { goalId: randomUUID() },
        json: { acknowledged: true },
      },
      404,
    );
    describe("PUT /goals/{id}/acknowledged: isolation and retry", () => {
      it("B can't dismiss A's card; A dismisses it once", async () => {
        const { a, b } = await twoAccounts(lib);
        const goal = await reachedGoal(a);
        const rb = await call(goalAcknowledgedRoute as Handler, {
          token: tokenFor(b.userId),
          method: "PUT",
          params: { goalId: goal.id },
          json: { acknowledged: true },
        });
        expect([rb.status, rb.body.error.code]).toEqual([404, "not_found"]);
        expect(
          (
            await getTestPrisma().goal.findUniqueOrThrow({
              where: { id: goal.id },
            })
          ).completionAcknowledgedAt,
        ).toBeNull();
        const first = await call(goalAcknowledgedRoute as Handler, {
          token: tokenFor(a.userId),
          method: "PUT",
          params: { goalId: goal.id },
          json: { acknowledged: true },
        });
        expect([first.status, first.body]).toEqual([
          200,
          { id: goal.id, acknowledged: true },
        ]);
        const at = (
          await getTestPrisma().goal.findUniqueOrThrow({
            where: { id: goal.id },
          })
        ).completionAcknowledgedAt;
        expect(at).not.toBeNull();
        const again = await call(goalAcknowledgedRoute as Handler, {
          token: tokenFor(a.userId),
          method: "PUT",
          params: { goalId: goal.id },
          json: { acknowledged: true },
        });
        expect(again.status).toBe(200);
        expect(
          (
            await getTestPrisma().goal.findUniqueOrThrow({
              where: { id: goal.id },
            })
          ).completionAcknowledgedAt,
        ).toEqual(at);
        // An active goal has no card.
        const active = await goalOf(a);
        const refused = await call(goalAcknowledgedRoute as Handler, {
          token: tokenFor(a.userId),
          method: "PUT",
          params: { goalId: active.id },
          json: { acknowledged: true },
        });
        expect([refused.status, refused.body.error.code]).toEqual([
          400,
          "invalid_state_transition",
        ]);
      });
    });
  },
};

/** OVE-241: this week's schedule. A's block has "Alpha Push" today. */
const SCHEDULE_CASES: Record<string, () => void> = {
  "GET api/mobile/v1/this-week": () => {
    accountEndpointMatrix("GET /this-week", thisWeekRoute as Handler);
    describe("GET /this-week: isolation", () => {
      it("B's week is its own (none); A's is A's", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const rb = await call(thisWeekRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect([rb.status, rb.body]).toEqual([200, { week: null }]);
        for (const marker of aMarkers(a, plan))
          expect(rb.text).not.toContain(marker);
        const ra = await call(thisWeekRoute as Handler, {
          token: tokenFor(a.userId),
        });
        expect(ra.body.week.mesocycleId).toBe(plan.meso.id);
        expect(ra.text).toContain("Alpha Push");
      });
    });
  },

  "POST api/mobile/v1/mesocycles/[mesocycleId]/schedule/skip": () => {
    accountEndpointMatrix(
      "POST /mesocycles/{id}/schedule/skip",
      scheduleSkipRoute as Handler,
      {
        params: { mesocycleId: randomUUID() },
        json: { sessionId: randomUUID(), scheduledFor: todayIso() },
      },
      404,
    );
    describe("POST /mesocycles/{id}/schedule/skip: isolation", () => {
      it("B can't skip A's workout: a 404 like a missing block, nothing written", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const before = await snapshotAccount(a.userId);
        const r = await call(scheduleSkipRoute as Handler, {
          token: tokenFor(b.userId),
          params: { mesocycleId: plan.meso.id },
          json: { sessionId: plan.session.id, scheduledFor: todayIso() },
        });
        const missing = await call(scheduleSkipRoute as Handler, {
          token: tokenFor(b.userId),
          params: { mesocycleId: randomUUID() },
          json: { sessionId: plan.session.id, scheduledFor: todayIso() },
        });
        expect([r.status, r.body]).toEqual([missing.status, missing.body]);
        expect(r.status).toBe(404);
        for (const marker of aMarkers(a, plan))
          expect(r.text).not.toContain(marker);
        expect(await snapshotAccount(a.userId)).toEqual(before);
      });
    });
  },

  "POST api/mobile/v1/mesocycles/[mesocycleId]/schedule/move": () => {
    accountEndpointMatrix(
      "POST /mesocycles/{id}/schedule/move",
      scheduleMoveRoute as Handler,
      {
        params: { mesocycleId: randomUUID() },
        json: {
          sessionId: randomUUID(),
          scheduledFor: todayIso(),
          from: todayIso(),
          to: addDays(todayIso(), 1),
          occupant: null,
        },
      },
      404,
    );
    describe("POST /mesocycles/{id}/schedule/move: isolation", () => {
      it("B can't move A's workout: a 404 like a missing block, nothing written", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const before = await snapshotAccount(a.userId);
        const r = await call(scheduleMoveRoute as Handler, {
          token: tokenFor(b.userId),
          params: { mesocycleId: plan.meso.id },
          json: {
            sessionId: plan.session.id,
            scheduledFor: todayIso(),
            from: todayIso(),
            to: addDays(todayIso(), 1),
            occupant: null,
          },
        });
        expect([r.status, r.body.error.code]).toEqual([404, "not_found"]);
        for (const marker of aMarkers(a, plan))
          expect(r.text).not.toContain(marker);
        expect(await snapshotAccount(a.userId)).toEqual(before);
      });
    });
  },
};

/** Pitch 21j (spec §13): account settings. Each answers about the token's account only. */
const ACCOUNT_SETTINGS_CASES: Record<string, () => void> = {
  "GET api/mobile/v1/me/profile": () => {
    accountEndpointMatrix("GET /me/profile", meProfileRoute as Handler);
    describe("GET /me/profile: isolation", () => {
      it("B reads only its own profile", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        await getTestPrisma().profile.update({
          where: { userId: a.userId },
          data: { firstName: "Alphaname", lastName: "Alphasurname" },
        });
        const rb = await call(meProfileRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect(rb.status).toBe(200);
        for (const marker of [
          ...aMarkers(a, plan),
          "Alphaname",
          "Alphasurname",
        ])
          expect(rb.text).not.toContain(marker);
      });
    });
  },
  "PUT api/mobile/v1/me/profile": () => {
    accountEndpointMatrix("PUT /me/profile", meProfileUpdateRoute as Handler, {
      method: "PUT",
      json: {
        firstName: "Matrix",
        lastName: "Lifter",
        username: "",
        timeZone: "UTC",
      },
    });
    describe("PUT /me/profile: isolation", () => {
      it("B's save changes only B; a body naming A is ignored", async () => {
        const { a, b } = await twoAccounts(lib);
        const before = await snapshotAccount(a.userId);
        const r = await call(meProfileUpdateRoute as Handler, {
          token: tokenFor(b.userId),
          method: "PUT",
          json: {
            userId: a.userId,
            firstName: "Bravo",
            lastName: "Lifter",
            username: "",
            timeZone: "America/Chicago",
          },
        });
        expect(r.status).toBe(200);
        expect(await snapshotAccount(a.userId)).toEqual(before);
        const bProfile = await getTestPrisma().profile.findUniqueOrThrow({
          where: { userId: b.userId },
        });
        expect([bProfile.firstName, bProfile.timeZone]).toEqual([
          "Bravo",
          "America/Chicago",
        ]);
      });
    });
  },
  "GET api/mobile/v1/me/plan": () => {
    accountEndpointMatrix("GET /me/plan", mePlanRoute as Handler);
    describe("GET /me/plan: isolation", () => {
      it("answers about B alone, with no purchase field", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const rb = await call(mePlanRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect(rb.status).toBe(200);
        for (const marker of aMarkers(a, plan))
          expect(rb.text).not.toContain(marker);
        for (const key of [
          "prices",
          "canSubscribe",
          "canManage",
          "promoReminder",
        ])
          expect(rb.body).not.toHaveProperty(key);
      });
    });
  },
  "GET api/mobile/v1/release-notes": () => {
    accountEndpointMatrix("GET /release-notes", releaseNotesRoute as Handler);
    describe("GET /release-notes: isolation", () => {
      it("is the same catalog for every account and reveals no one", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const ra = await call(releaseNotesRoute as Handler, {
          token: tokenFor(a.userId),
        });
        const rb = await call(releaseNotesRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect(rb.body).toEqual(ra.body);
        for (const marker of aMarkers(a, plan))
          expect(rb.text).not.toContain(marker);
      });
    });
  },
  "POST api/mobile/v1/me/release-notes/seen": () => {
    const newest = () => orderedReleaseNotes()[0]?.id ?? "none";
    accountEndpointMatrix(
      "POST /me/release-notes/seen",
      releaseNotesSeenRoute as Handler,
      { json: { throughId: newest() } },
    );
    describe("POST /me/release-notes/seen: isolation", () => {
      it("B's mark moves only B's seen point", async () => {
        const { a, b } = await twoAccounts(lib);
        const catalog = orderedReleaseNotes();
        if (catalog.length < 2) return; // nothing to move with one entry
        const older = catalog[catalog.length - 1].id;
        for (const acct of [a, b]) {
          await getTestPrisma().releaseSeen.upsert({
            where: { userId: acct.userId },
            create: {
              userId: acct.userId,
              lastSeenReleaseId: older,
              lastSeenAt: new Date(),
            },
            update: { lastSeenReleaseId: older },
          });
        }
        const r = await call(releaseNotesSeenRoute as Handler, {
          token: tokenFor(b.userId),
          json: { throughId: catalog[0].id, userId: a.userId },
        });
        expect([r.status, r.body]).toEqual([200, { moved: true }]);
        const seen = async (userId: string) =>
          (
            await getTestPrisma().releaseSeen.findUniqueOrThrow({
              where: { userId },
            })
          ).lastSeenReleaseId;
        expect(await seen(a.userId)).toBe(older);
        expect(await seen(b.userId)).toBe(catalog[0].id);
      });
    });
  },
  "GET api/mobile/v1/me/export": () => {
    accountEndpointMatrix("GET /me/export", meExportRoute as Handler);
    describe("GET /me/export: isolation", () => {
      it("B's export holds only B's rows; A's holds A's", async () => {
        const { a, b, plan, bGym } = await twoAccounts(lib);
        const rb = await call(meExportRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect(rb.status).toBe(200);
        for (const marker of aMarkers(a, plan))
          expect(rb.text).not.toContain(marker);
        expect(rb.text).toContain(bGym.id);
        const ra = await call(meExportRoute as Handler, {
          token: tokenFor(a.userId),
        });
        expect(ra.text).toContain(plan.gym.id);
        expect(ra.text).not.toContain(bGym.id);
        expect(ra.body.loggedSets.length).toBeGreaterThan(0);
      });
    });
  },
};

/** Pitch 21j (spec §13): deletion. Only the token's own account is ever counted or removed. */
const ACCOUNT_DELETION_CASES: Record<string, () => void> = {
  "GET api/mobile/v1/me/deletion-inventory": () => {
    accountEndpointMatrix(
      "GET /me/deletion-inventory",
      deletionInventoryRoute as Handler,
    );
    describe("GET /me/deletion-inventory: isolation", () => {
      it("counts only B's rows", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const rb = await call(deletionInventoryRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect(rb.body).toEqual({
          mesocycles: 0,
          loggedSessions: 0,
          loggedSets: 0,
          goals: 0,
          gyms: 1,
          customExercises: 0,
          cardioLogs: 0,
        });
        for (const marker of aMarkers(a, plan))
          expect(rb.text).not.toContain(marker);
        const ra = await call(deletionInventoryRoute as Handler, {
          token: tokenFor(a.userId),
        });
        expect(ra.body.loggedSessions).toBe(2);
      });
    });
  },
  "POST api/mobile/v1/me/delete": () => {
    accountEndpointMatrix(
      "POST /me/delete",
      deleteAccountRoute as Handler,
      { json: { password: "wrong" } },
      400,
    );
    describe("POST /me/delete: isolation", () => {
      it("B deletes B only; a body naming A changes nothing of A's", async () => {
        const { a, b } = await twoAccounts(lib);
        const aBefore = await snapshotAccount(a.userId);
        const r = await call(deleteAccountRoute as Handler, {
          token: tokenFor(b.userId),
          json: { password: "right", userId: a.userId, accountId: a.userId },
        });
        expect([r.status, r.body]).toEqual([200, { outcome: "deleted" }]);
        expect(await snapshotAccount(a.userId)).toEqual(aBefore);
        expect(
          await getTestPrisma().profile.count({ where: { userId: b.userId } }),
        ).toBe(0);
        const after = await call(deletionInventoryRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect(after.status).toBe(401);
      });
    });
  },
  "POST api/mobile/v1/feedback": () => {
    const feedbackForm = (message: string) => {
      const fd = new FormData();
      fd.set("category", "bug");
      fd.set("message", message);
      return fd;
    };
    accountEndpointMatrix(
      "POST /feedback",
      feedbackRoute as Handler,
      {
        form: feedbackForm("Matrix message"),
        headers: { "idempotency-key": "matrix-feedback-0001" },
      },
      201,
    );
    describe("POST /feedback: isolation", () => {
      it("B's message is stamped B; A's key in B's hands is just B's key", async () => {
        const { a, b } = await twoAccounts(lib);
        const key = "shared-feedback-key-01";
        const ra = await call(feedbackRoute as Handler, {
          token: tokenFor(a.userId),
          form: feedbackForm("From A"),
          headers: { "idempotency-key": key },
        });
        expect(ra.status).toBe(201);
        const aBefore = await snapshotAccount(a.userId);
        const rb = await call(feedbackRoute as Handler, {
          token: tokenFor(b.userId),
          form: feedbackForm("From B"),
          headers: { "idempotency-key": key },
        });
        // Not A's replay: a fresh create for B (keys are per account).
        expect([rb.status, rb.headers.get("idempotent-replayed")]).toEqual([
          201,
          null,
        ]);
        expect(rb.text).not.toContain("From A");
        expect(await snapshotAccount(a.userId)).toEqual(aBefore);
        const rows = await getTestPrisma().feedback.findMany({
          where: { message: { in: ["From A", "From B"] } },
          select: { userId: true, message: true },
          orderBy: { message: "asc" },
        });
        expect(rows).toEqual([
          { userId: a.userId, message: "From A" },
          { userId: b.userId, message: "From B" },
        ]);
      });
    });
  },
};

/**
 * Pitch 25: A's Wing-It workout, open, at A's gym, with one exercise and one
 * saved set (so a second account has every kind of target to try).
 */
async function aWingIt(
  a: Account,
  plan: Awaited<ReturnType<typeof activePlan>>,
) {
  const started = await call(startWingItRoute as Handler, {
    token: tokenFor(a.userId),
    json: { gymId: plan.gym.id },
  });
  expect(started.status).toBe(200);
  const loggedSessionId = started.body.loggedSessionId as string;
  const added = await call(addWingItExerciseRoute as Handler, {
    token: tokenFor(a.userId),
    method: "PUT",
    params: { loggedSessionId, exerciseId: plan.custom.id },
  });
  expect(added.status).toBe(200);
  const loggedExerciseId = added.body.loggedExerciseId as string;
  const set = await call(putSetRoute as Handler, {
    token: tokenFor(a.userId),
    method: "PUT",
    json: { weightLbs: 100, reps: 8 },
    params: { loggedExerciseId, setNumber: "1" },
  });
  expect(set.status).toBe(200);
  return { loggedSessionId, loggedExerciseId };
}

const WING_IT_CASES: Record<string, () => void> = {
  "POST api/mobile/v1/wing-it-workouts": () => {
    accountEndpointMatrix(
      "POST /wing-it-workouts",
      startWingItRoute as Handler,
      { json: { gymId: randomUUID() } },
      400,
    );
    describe("POST /wing-it-workouts: isolation", () => {
      it("B can't start at A's gym: it reads as unavailable, like a missing gym", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aSnap = await snapshotAccount(a.userId);
        const post = (gymId: string) =>
          call(startWingItRoute as Handler, {
            token: tokenFor(b.userId),
            json: { gymId, userId: a.userId },
          });
        const missing = await post(randomUUID());
        const foreign = await post(plan.gym.id);
        expect([foreign.status, foreign.body]).toEqual([
          missing.status,
          missing.body,
        ]);
        for (const marker of aMarkers(a, plan))
          expect(foreign.text).not.toContain(marker);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });

      it("B's start never resumes, names, or is blocked by A's open workout", async () => {
        const { a, b, plan, bGym } = await twoAccounts(lib);
        const aw = await aWingIt(a, plan);
        const aSnap = await snapshotAccount(a.userId);
        const r = await call(startWingItRoute as Handler, {
          token: tokenFor(b.userId),
          json: { gymId: bGym.id },
        });
        expect(r.status).toBe(200);
        expect(r.body.resumed).toBe(false);
        expect(r.body.loggedSessionId).not.toBe(aw.loggedSessionId);
        for (const marker of [...aMarkers(a, plan), aw.loggedSessionId])
          expect(r.text).not.toContain(marker);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
        // A's own start resumes A's workout.
        const again = await call(startWingItRoute as Handler, {
          token: tokenFor(a.userId),
          json: { gymId: plan.gym.id },
        });
        expect(again.body).toEqual({
          loggedSessionId: aw.loggedSessionId,
          resumed: true,
        });
      });
    });
  },

  "GET api/mobile/v1/workouts/[loggedSessionId]/exercise-candidates": () => {
    accountEndpointMatrix(
      "GET /workouts/{id}/exercise-candidates",
      addCandidatesRoute as Handler,
      { params: { loggedSessionId: randomUUID() } },
      404,
    );
    describe("GET /workouts/{id}/exercise-candidates: isolation", () => {
      it("B can't read A's Wing-It workout's picker", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aw = await aWingIt(a, plan);
        const get = (id: string) =>
          call(addCandidatesRoute as Handler, {
            token: tokenFor(b.userId),
            params: { loggedSessionId: id },
          });
        await expectLikeMissing(
          a,
          plan,
          () => get(aw.loggedSessionId),
          () => get(randomUUID()),
        );
      });

      it("B's own picker lists the library and B's exercises, never A's custom exercise", async () => {
        const { a, b, plan, bGym } = await twoAccounts(lib);
        const started = await call(startWingItRoute as Handler, {
          token: tokenFor(b.userId),
          json: { gymId: bGym.id },
        });
        const r = await call(addCandidatesRoute as Handler, {
          token: tokenFor(b.userId),
          params: { loggedSessionId: started.body.loggedSessionId },
        });
        expect(r.status).toBe(200);
        expect(r.body.candidates.length).toBeGreaterThan(0);
        expect(r.text).not.toContain(plan.custom.id);
        for (const marker of aMarkers(a, plan))
          expect(r.text).not.toContain(marker);
      });
    });
  },

  "PUT api/mobile/v1/workouts/[loggedSessionId]/exercises/[exerciseId]": () => {
    accountEndpointMatrix(
      "PUT /workouts/{id}/exercises/{exerciseId}",
      addWingItExerciseRoute as Handler,
      {
        method: "PUT",
        params: { loggedSessionId: randomUUID(), exerciseId: randomUUID() },
      },
      404,
    );
    describe("PUT /workouts/{id}/exercises/{exerciseId}: isolation", () => {
      it("B can't add to A's Wing-It workout, even its own exercise", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aw = await aWingIt(a, plan);
        const put = (id: string) =>
          call(addWingItExerciseRoute as Handler, {
            token: tokenFor(b.userId),
            method: "PUT",
            params: { loggedSessionId: id, exerciseId: lib.bench.id },
          });
        await expectLikeMissing(
          a,
          plan,
          () => put(aw.loggedSessionId),
          () => put(randomUUID()),
        );
      });

      it("B can't add A's custom exercise to its own workout: unavailable, like a missing one", async () => {
        const { a, b, plan, bGym } = await twoAccounts(lib);
        const started = await call(startWingItRoute as Handler, {
          token: tokenFor(b.userId),
          json: { gymId: bGym.id },
        });
        const put = (exerciseId: string) =>
          call(addWingItExerciseRoute as Handler, {
            token: tokenFor(b.userId),
            method: "PUT",
            params: {
              loggedSessionId: started.body.loggedSessionId,
              exerciseId,
            },
          });
        const missing = await put(randomUUID());
        const foreign = await put(plan.custom.id);
        expect([foreign.status, foreign.body]).toEqual([
          missing.status,
          missing.body,
        ]);
        expect([foreign.status, foreign.body.error.code]).toEqual([
          400,
          "validation_error",
        ]);
        expect(foreign.text).not.toContain(a.userId);
      });

      it("B can't read, log in, remove from, change the gym of, or finish A's Wing-It workout", async () => {
        const { a, b, plan, bGym } = await twoAccounts(lib);
        const aw = await aWingIt(a, plan);
        const bt = tokenFor(b.userId);
        const attempts = [
          () =>
            call(getWorkoutRoute as Handler, {
              token: bt,
              params: { loggedSessionId: aw.loggedSessionId },
            }),
          () =>
            call(putSetRoute as Handler, {
              token: bt,
              method: "PUT",
              json: { weightLbs: 999, reps: 1 },
              params: { loggedExerciseId: aw.loggedExerciseId, setNumber: "2" },
            }),
          () =>
            call(setSkippedRoute as Handler, {
              token: bt,
              method: "PUT",
              json: { skipped: true },
              params: { loggedExerciseId: aw.loggedExerciseId },
            }),
          () =>
            call(changeGymRoute as Handler, {
              token: bt,
              method: "PUT",
              json: { gymId: bGym.id },
              params: { loggedSessionId: aw.loggedSessionId },
            }),
          () =>
            call(completeWorkoutRoute as Handler, {
              token: bt,
              method: "POST",
              params: { loggedSessionId: aw.loggedSessionId },
            }),
          () =>
            call(historyWorkoutRoute as Handler, {
              token: bt,
              params: { loggedSessionId: aw.loggedSessionId },
            }),
        ];
        const aSnap = await snapshotAccount(a.userId);
        for (const attempt of attempts) {
          const r = await attempt();
          expect([r.status, r.body.error.code]).toEqual([404, "not_found"]);
          for (const marker of [...aMarkers(a, plan), aw.loggedSessionId])
            expect(r.text).not.toContain(marker);
        }
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
        // B's Today and History know nothing of it.
        const bToday = await call(today as Handler, { token: bt });
        expect(bToday.body.wingIt).toEqual({
          open: null,
          finishedToday: [],
          blockedBy: null,
        });
        expect(bToday.text).not.toContain(aw.loggedSessionId);
      });
    });
  },
};

/**
 * Pitch 27B: A (username alpha_x) has a pending request to B and an invitation
 * to B; A blocks D; C is a stranger. Usernames are unique per call.
 */
async function socialWorld() {
  const { a, b, plan } = await twoAccounts(lib);
  const c = await createTestAccount();
  const d = await createTestAccount();
  const tag = randomUUID().replace(/-/g, "").slice(0, 8);
  const names = { a: `a_${tag}`, b: `b_${tag}`, c: `c_${tag}`, d: `d_${tag}` };
  for (const [acc, username] of [
    [a, names.a],
    [b, names.b],
    [c, names.c],
    [d, names.d],
  ] as const) {
    await getTestPrisma().profile.update({
      where: { userId: acc.userId },
      // Opted in (Pitch 27C: accounts start hidden and friends-only).
      data: { username, discoverable: true, incomingShares: "anyone" },
    });
  }
  await sendFriendRequest(a, names.b);
  const inv = await sendInvitation(a, {
    username: names.b,
    kind: "template",
    sourceId: plan.session.id,
  });
  await blockPerson(a, names.d);
  return { a, b, c, d, plan, names, invitationId: inv.invitation.id };
}

/** No response body names another account's id. */
async function noIds(res: { text: string }, ...ids: string[]) {
  for (const id of ids) expect(res.text).not.toContain(id);
}

/** A's first finished workout and one of its sets (Pitch 28). */
async function aFinishedSet(a: Account) {
  const set = await getTestPrisma().loggedSet.findFirstOrThrow({
    where: {
      userId: a.userId,
      loggedExercise: { loggedSession: { status: "complete" } },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: { loggedExercise: { select: { loggedSessionId: true } } },
  });
  return { setId: set.id, loggedSessionId: set.loggedExercise.loggedSessionId };
}

/**
 * Pitch 28: progress card sources. Each is read-only: B gets the exact body a
 * random id gets, A's own call answers, and neither changes a single owned
 * row of either account (spec §14.1–§14.2).
 */
function cardIsolationCase(
  name: string,
  handler: Handler,
  param: string,
  pick: (a: Account) => Promise<string>,
  ownCheck: (body: Record<string, unknown>) => void,
) {
  accountEndpointMatrix(
    name,
    handler,
    { params: { [param]: randomUUID() } },
    404,
  );
  describe(`${name}: isolation and integrity`, () => {
    it("A's record is a 404 for B exactly like a missing one, and nothing changes", async () => {
      const { a, b, plan } = await twoAccounts(lib);
      const id = await pick(a);
      const aBefore = await snapshotWithoutActivity(a.userId);
      const bBefore = await snapshotWithoutActivity(b.userId);
      const missing = await call(handler, {
        token: tokenFor(b.userId),
        params: { [param]: randomUUID() },
      });
      const malformed = await call(handler, {
        token: tokenFor(b.userId),
        params: { [param]: "not-a-uuid" },
      });
      const r = await call(handler, {
        token: tokenFor(b.userId),
        params: { [param]: id },
      });
      expect(r.status).toBe(404);
      expect([r.status, r.body]).toEqual([missing.status, missing.body]);
      expect([malformed.status, malformed.body]).toEqual([
        missing.status,
        missing.body,
      ]);
      for (const marker of aMarkers(a, plan))
        expect(r.text).not.toContain(marker);
      const own = await call(handler, {
        token: tokenFor(a.userId),
        params: { [param]: id },
      });
      expect(own.status).toBe(200);
      ownCheck(own.body as Record<string, unknown>);
      expect(await snapshotWithoutActivity(a.userId)).toEqual(aBefore);
      expect(await snapshotWithoutActivity(b.userId)).toEqual(bBefore);
    });
  });
}

/**
 * An account snapshot without the profile's activity stamp: every
 * authenticated mobile request records `last_active_on` (Pitch 21c pipeline),
 * which is not a card write. Everything else must be byte-identical.
 */
async function snapshotWithoutActivity(userId: string) {
  const snap = await snapshotAccount(userId);
  for (const [table, rows] of Object.entries(snap)) {
    if (table !== "profiles") continue;
    snap[table] = rows.map((r) => {
      const row = { ...(r as { row: Record<string, unknown> }).row };
      delete row.last_active_on;
      delete row.updated_at;
      return { row };
    });
  }
  return snap;
}

const CARD_CASES: Record<string, () => void> = {
  "GET api/mobile/v1/cards/goals/[goalId]": () => {
    cardIsolationCase(
      "GET /cards/goals/{id}",
      cardGoalRoute as Handler,
      "goalId",
      async (a) => (await reachedGoal(a)).id,
      (body) => {
        expect(body.kind).toBe("goal");
        expect(body.achieved).toEqual({ weightLbs: 135, reps: 5 });
      },
    );
    describe("GET /cards/goals/{id}: an active goal is not a card", () => {
      it("is 400 invalid_state_transition for its owner, and 404 for anyone else", async () => {
        const { a, b } = await twoAccounts(lib);
        const active = await goalOf(a);
        expect(active.status).toBe("active");
        const own = await call(cardGoalRoute as Handler, {
          token: tokenFor(a.userId),
          params: { goalId: active.id },
        });
        expect([own.status, own.body.error.code]).toEqual([
          400,
          "invalid_state_transition",
        ]);
        const other = await call(cardGoalRoute as Handler, {
          token: tokenFor(b.userId),
          params: { goalId: active.id },
        });
        expect(other.status).toBe(404);
      });
    });
  },
  "GET api/mobile/v1/cards/sets/[loggedSetId]": () => {
    cardIsolationCase(
      "GET /cards/sets/{id}",
      cardSetRoute as Handler,
      "loggedSetId",
      async (a) => (await aFinishedSet(a)).setId,
      (body) => {
        expect([body.kind, body.weightLbs, body.reps]).toEqual(["set", 135, 5]);
      },
    );
  },
  "GET api/mobile/v1/cards/workouts/[loggedSessionId]": () => {
    cardIsolationCase(
      "GET /cards/workouts/{id}",
      cardWorkoutRoute as Handler,
      "loggedSessionId",
      async (a) => (await aFinishedSet(a)).loggedSessionId,
      (body) => {
        const exercises = body.exercises as { sets: unknown[] }[];
        expect(exercises.length).toBeGreaterThan(0);
        expect(exercises.every((e) => e.sets.length > 0)).toBe(true);
      },
    );
  },
};

/* -------------------------------------------- Overload 2.0 A4b: plan builder */

type PlanLevel =
  "mesocycleId" | "sessionId" | "sessionExerciseId" | "plannedCardioId";
type PlanIds = Record<PlanLevel, string>;

/** A's trained active block; B's own draft, and B's second block beside it. */
async function builderWorld() {
  const { a, b, plan } = await twoAccounts(lib);
  const p = getTestPrisma();
  const idsOf = async (
    mesocycleId: string,
    sessionId: string,
  ): Promise<PlanIds> => ({
    mesocycleId,
    sessionId,
    sessionExerciseId: (
      await p.sessionExercise.findFirstOrThrow({
        where: { sessionId },
        orderBy: { position: "asc" },
      })
    ).id,
    plannedCardioId: (
      await p.plannedCardio.findFirstOrThrow({ where: { mesocycleId } })
    ).id,
  });
  const bPlan = await activePlan(b, lib, "Bravo", { activate: false });
  const other = await createMesocycle(b, {
    name: "Bravo Other",
    startDate: null,
    lengthWeeks: 4,
    deloadEveryWeeks: 4,
    splitType: "custom",
  });
  const otherSession = await addSession(b, {
    mesocycleId: other.id,
    name: "Bravo Other Day",
    dayOfWeek: 2,
  });
  await addSessionExercise(b, {
    sessionId: otherSession.id,
    exerciseId: lib.incline.id,
    plannedSets: 3,
    targetRepMin: 6,
    targetRepMax: 8,
  });
  await addPlannedCardio(b, {
    mesocycleId: other.id,
    dayOfWeek: 3,
    type: "Bike",
    durationMin: 10,
  });
  return {
    a,
    b,
    plan,
    A: await idsOf(plan.meso.id, plan.session.id),
    B: await idsOf(bPlan.meso.id, bPlan.session.id),
    BOther: await idsOf(other.id, otherSession.id),
  };
}

/** B's plan rows and stored retry keys: a refused write leaves both as they were. */
async function planAndKeys(userId: string) {
  const out: Record<string, unknown[]> = {};
  for (const t of [
    "mesocycles",
    "sessions",
    "session_exercises",
    "planned_cardio",
    "api_idempotency_keys",
  ]) {
    out[t] = await getTestPrisma().$queryRawUnsafe(
      `SELECT to_jsonb(x) AS row FROM "${t}" x WHERE x.user_id = $1::uuid ORDER BY to_jsonb(x)::text`,
      userId,
    );
  }
  return out;
}

type BuilderEndpoint = {
  name: string;
  handler: Handler;
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  levels: PlanLevel[];
  keyed: boolean;
  /** A body of the right shape, so a request reaches the path check. */
  json?: unknown;
};

const SETS = { plannedSets: 3, targetRepMin: 6, targetRepMax: 8 };
const CARDIO = { dayOfWeek: 5, type: "Bike", durationMin: 10 };
const S: PlanLevel[] = ["mesocycleId", "sessionId"];
const SLOT: PlanLevel[] = [...S, "sessionExerciseId"];
const PC: PlanLevel[] = ["mesocycleId", "plannedCardioId"];

const BUILDER_ENDPOINTS: Record<string, BuilderEndpoint> = {
  "PUT api/mobile/v1/mesocycles/[mesocycleId]/details": {
    name: "PUT /mesocycles/{id}/details",
    handler: blockDetailsRoute as Handler,
    method: "PUT",
    levels: ["mesocycleId"],
    keyed: false,
    json: {
      name: "Hijacked",
      startDate: null,
      lengthWeeks: 4,
      deloadEveryWeeks: 4,
    },
  },
  "POST api/mobile/v1/mesocycles/[mesocycleId]/sessions": {
    name: "POST /mesocycles/{id}/sessions",
    handler: addSessionRoute as Handler,
    method: "POST",
    levels: ["mesocycleId"],
    keyed: true,
    json: { name: "Hijacked", dayOfWeek: null },
  },
  "PATCH api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]": {
    name: "PATCH /mesocycles/{id}/sessions/{id}",
    handler: renameSessionRoute as Handler,
    method: "PATCH",
    levels: S,
    keyed: false,
    json: { name: "Hijacked" },
  },
  "DELETE api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]": {
    name: "DELETE /mesocycles/{id}/sessions/{id}",
    handler: removeSessionRoute as Handler,
    method: "DELETE",
    levels: S,
    keyed: true,
  },
  "PUT api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/day": {
    name: "PUT /mesocycles/{id}/sessions/{id}/day",
    handler: sessionDayRoute as Handler,
    method: "PUT",
    levels: S,
    keyed: false,
    json: { dayOfWeek: null },
  },
  "POST api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/duplicate":
    {
      name: "POST /mesocycles/{id}/sessions/{id}/duplicate",
      handler: duplicateSessionRoute as Handler,
      method: "POST",
      levels: S,
      keyed: true,
      json: { dayOfWeek: null },
    },
  "POST api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises":
    {
      name: "POST /mesocycles/{id}/sessions/{id}/exercises",
      handler: addPlannedExerciseRoute as Handler,
      method: "POST",
      levels: S,
      keyed: true,
      json: { exerciseId: randomUUID(), ...SETS },
    },
  "PUT api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/order":
    {
      name: "PUT /mesocycles/{id}/sessions/{id}/exercises/order",
      handler: reorderPlannedExercisesRoute as Handler,
      method: "PUT",
      levels: S,
      keyed: false,
      json: { order: [] },
    },
  "PATCH api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/[sessionExerciseId]":
    {
      name: "PATCH /mesocycles/{id}/sessions/{id}/exercises/{id}",
      handler: updatePlannedExerciseRoute as Handler,
      method: "PATCH",
      levels: SLOT,
      keyed: false,
      json: { plannedSets: 9, targetRepMin: 1, targetRepMax: 2 },
    },
  "PUT api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/[sessionExerciseId]/exercise":
    {
      name: "PUT /mesocycles/{id}/sessions/{id}/exercises/{id}/exercise",
      handler: replacePlannedExerciseRoute as Handler,
      method: "PUT",
      levels: SLOT,
      keyed: false,
      json: { exerciseId: randomUUID() },
    },
  "DELETE api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/[sessionExerciseId]":
    {
      name: "DELETE /mesocycles/{id}/sessions/{id}/exercises/{id}",
      handler: removePlannedExerciseRoute as Handler,
      method: "DELETE",
      levels: SLOT,
      keyed: true,
    },
  "POST api/mobile/v1/mesocycles/[mesocycleId]/planned-cardio": {
    name: "POST /mesocycles/{id}/planned-cardio",
    handler: addPlannedCardioRoute as Handler,
    method: "POST",
    levels: ["mesocycleId"],
    keyed: true,
    json: CARDIO,
  },
  "PUT api/mobile/v1/mesocycles/[mesocycleId]/planned-cardio/[plannedCardioId]":
    {
      name: "PUT /mesocycles/{id}/planned-cardio/{id}",
      handler: updatePlannedCardioRoute as Handler,
      method: "PUT",
      levels: PC,
      keyed: true,
      json: CARDIO,
    },
  "DELETE api/mobile/v1/mesocycles/[mesocycleId]/planned-cardio/[plannedCardioId]":
    {
      name: "DELETE /mesocycles/{id}/planned-cardio/{id}",
      handler: removePlannedCardioRoute as Handler,
      method: "DELETE",
      levels: PC,
      keyed: true,
    },
};

const pick = (ids: PlanIds, levels: PlanLevel[]) =>
  Object.fromEntries(levels.map((l) => [l, ids[l]]));

/**
 * Every path B could send that names something not B's, or B's own ids that
 * don't belong together: A's ids at every level, A's id at one level, a
 * malformed id at one level, and B's session, slot, or cardio under B's
 * OTHER block or session.
 */
function foreignPaths(
  w: Awaited<ReturnType<typeof builderWorld>>,
  levels: PlanLevel[],
): Record<string, string>[] {
  const own = pick(w.B, levels);
  const paths: Record<string, string>[] = [pick(w.A, levels)];
  for (const l of levels) {
    paths.push({ ...own, [l]: w.A[l] });
    paths.push({ ...own, [l]: "not-a-uuid" });
  }
  if (levels.includes("sessionId")) {
    paths.push({ ...own, mesocycleId: w.BOther.mesocycleId });
  }
  if (levels.includes("sessionExerciseId")) {
    paths.push({ ...own, sessionExerciseId: w.BOther.sessionExerciseId });
  }
  if (levels.includes("plannedCardioId")) {
    paths.push({ ...own, mesocycleId: w.BOther.mesocycleId });
    paths.push({ ...own, plannedCardioId: w.BOther.plannedCardioId });
  }
  return paths;
}

function builderCase(e: BuilderEndpoint) {
  const randomPath = () =>
    Object.fromEntries(e.levels.map((l) => [l, randomUUID()]));
  const send = (
    token: string,
    params: Record<string, string>,
    json: unknown = e.json,
  ) =>
    call(e.handler, {
      token,
      method: e.method,
      params,
      ...(json === undefined ? {} : { json }),
      ...(e.keyed
        ? { headers: { "Idempotency-Key": `k-${randomUUID()}` } }
        : {}),
    });

  accountEndpointMatrix(
    e.name,
    e.handler,
    {
      method: e.method,
      params: randomPath(),
      ...(e.json === undefined ? {} : { json: e.json }),
      ...(e.keyed
        ? { headers: { "Idempotency-Key": `k-${randomUUID()}` } }
        : {}),
    },
    404,
  );
  describe(`${e.name}: isolation`, () => {
    it("another account's ids at any level, and own ids that don't belong together, answer the missing-id 404 and change nothing", async () => {
      const w = await builderWorld();
      const token = tokenFor(w.b.userId);
      const aSnap = await snapshotAccount(w.a.userId);
      const bRows = await planAndKeys(w.b.userId);
      const missing = await send(token, randomPath());
      expect(missing.status).toBe(404);
      for (const params of foreignPaths(w, e.levels)) {
        const res = await send(token, params);
        expect([params, res.status, res.body]).toEqual([
          params,
          404,
          missing.body,
        ]);
        for (const marker of aMarkers(w.a, w.plan)) {
          expect(res.text).not.toContain(marker);
        }
      }
      expect(await snapshotAccount(w.a.userId)).toEqual(aSnap);
      expect(await planAndKeys(w.b.userId)).toEqual(bRows);
    });
  });
}

const PLAN_BUILDER_CASES: Record<string, () => void> = {
  ...Object.fromEntries(
    Object.entries(BUILDER_ENDPOINTS).map(([k, e]) => [
      k,
      () => builderCase(e),
    ]),
  ),

  "POST api/mobile/v1/mesocycles": () => {
    const body = {
      name: "New Block",
      splitType: "custom",
      lengthWeeks: 4,
      deloadEveryWeeks: 4,
    };
    accountEndpointMatrix(
      "POST /mesocycles",
      createBlockRoute as Handler,
      { json: body, headers: { "Idempotency-Key": `k-${randomUUID()}` } },
      201,
    );
    describe("POST /mesocycles: isolation", () => {
      it("the block is the acting account's, whatever the body names; A is untouched", async () => {
        const { a, b } = await twoAccounts(lib);
        const aSnap = await snapshotAccount(a.userId);
        const res = await call(createBlockRoute as Handler, {
          token: tokenFor(b.userId),
          json: { ...body, userId: a.userId, accountId: a.userId },
          headers: { "Idempotency-Key": `k-${randomUUID()}` },
        });
        expect(res.status).toBe(201);
        expect(
          (
            await getTestPrisma().mesocycle.findUniqueOrThrow({
              where: { id: res.body.id },
            })
          ).userId,
        ).toBe(b.userId);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });

      it("the same key runs separately per account; a replay inside one account returns its first id", async () => {
        const { a, b } = await twoAccounts(lib);
        const k = `k-${randomUUID()}`;
        const send = (userId: string) =>
          call(createBlockRoute as Handler, {
            token: tokenFor(userId),
            json: body,
            headers: { "Idempotency-Key": k },
          });
        const fromA = await send(a.userId);
        const fromB = await send(b.userId);
        expect([fromA.status, fromB.status]).toEqual([201, 201]);
        expect(fromA.headers.get("idempotent-replayed")).toBeNull();
        expect(fromB.headers.get("idempotent-replayed")).toBeNull();
        expect(fromA.body.id).not.toBe(fromB.body.id);
        const replay = await send(b.userId);
        expect([
          replay.headers.get("idempotent-replayed"),
          replay.body,
        ]).toEqual(["true", fromB.body]);
        for (const [who, id] of [
          [a, fromA.body.id],
          [b, fromB.body.id],
        ] as const) {
          expect(
            (
              await getTestPrisma().mesocycle.findUniqueOrThrow({
                where: { id },
              })
            ).userId,
          ).toBe(who.userId);
        }
      });
    });
  },
};

/* Extra A4b cases on top of the generic ones above. */
const builderExtras: Record<string, () => void> = {
  "POST api/mobile/v1/mesocycles/[mesocycleId]/sessions": () => {
    describe("POST /mesocycles/{id}/sessions: per-account keys", () => {
      it("the same key used by A and B adds one session to each account's own block", async () => {
        const w = await builderWorld();
        const k = `k-${randomUUID()}`;
        const json = { name: "Same Key", dayOfWeek: null };
        const fromA = await call(addSessionRoute as Handler, {
          token: tokenFor(w.a.userId),
          params: { mesocycleId: w.A.mesocycleId },
          json,
          headers: { "Idempotency-Key": k },
        });
        const fromB = await call(addSessionRoute as Handler, {
          token: tokenFor(w.b.userId),
          params: { mesocycleId: w.B.mesocycleId },
          json,
          headers: { "Idempotency-Key": k },
        });
        expect([fromA.status, fromB.status]).toEqual([201, 201]);
        const rows = await getTestPrisma().session.findMany({
          where: { id: { in: [fromA.body.id, fromB.body.id] } },
        });
        expect(rows.map((r) => [r.userId, r.mesocycleId]).sort()).toEqual(
          [
            [w.a.userId, w.A.mesocycleId],
            [w.b.userId, w.B.mesocycleId],
          ].sort(),
        );
      });
    });
  },
  "POST api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises":
    () => {
      describe("POST /mesocycles/{id}/sessions/{id}/exercises: the picker", () => {
        it("another account's custom exercise is a 404 like a missing one; the library is fine", async () => {
          const w = await builderWorld();
          const token = tokenFor(w.b.userId);
          const bRows = await planAndKeys(w.b.userId);
          const add = (exerciseId: string) =>
            call(addPlannedExerciseRoute as Handler, {
              token,
              params: pick(w.B, S),
              json: { exerciseId, ...SETS },
              headers: { "Idempotency-Key": `k-${randomUUID()}` },
            });
          const foreign = await add(w.plan.custom.id);
          const missing = await add(randomUUID());
          expect([foreign.status, foreign.body]).toEqual([404, missing.body]);
          expect(await planAndKeys(w.b.userId)).toEqual(bRows);
          expect((await add(lib.incline.id)).status).toBe(201);
        });
      });
    },
  "PUT api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/exercises/[sessionExerciseId]/exercise":
    () => {
      describe("PUT …/exercises/{id}/exercise: the picker", () => {
        it("another account's custom exercise is a 404 like a missing one", async () => {
          const w = await builderWorld();
          const token = tokenFor(w.b.userId);
          const bRows = await planAndKeys(w.b.userId);
          const replace = (exerciseId: string) =>
            call(replacePlannedExerciseRoute as Handler, {
              token,
              method: "PUT",
              params: pick(w.B, SLOT),
              json: { exerciseId },
            });
          const foreign = await replace(w.plan.custom.id);
          const missing = await replace(randomUUID());
          expect([foreign.status, foreign.body]).toEqual([404, missing.body]);
          expect(await planAndKeys(w.b.userId)).toEqual(bRows);
        });
      });
    },
  "POST api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]/duplicate":
    () => {
      describe("POST …/sessions/{id}/duplicate: drafts copied from A", () => {
        it("B can't duplicate a session of A's draft either", async () => {
          const w = await builderWorld();
          const draft = await duplicateBlock(w.a, {
            sourceMesocycleId: w.A.mesocycleId,
          });
          const draftSession = await getTestPrisma().session.findFirstOrThrow({
            where: { mesocycleId: draft.id },
          });
          const aSnap = await snapshotAccount(w.a.userId);
          const res = await call(duplicateSessionRoute as Handler, {
            token: tokenFor(w.b.userId),
            params: { mesocycleId: draft.id, sessionId: draftSession.id },
            json: { dayOfWeek: null },
            headers: { "Idempotency-Key": `k-${randomUUID()}` },
          });
          expect(res.status).toBe(404);
          expect(await snapshotAccount(w.a.userId)).toEqual(aSnap);
        });
      });
    },
};
for (const [k, extra] of Object.entries(builderExtras)) {
  const base = PLAN_BUILDER_CASES[k];
  PLAN_BUILDER_CASES[k] = () => {
    base();
    extra();
  };
}

const CASES: Record<string, () => void> = {
  // ---------------------------------------------------------------- Pitch 27
  "POST api/mobile/v1/shares": () => {
    accountEndpointMatrix(
      "POST /shares",
      sharesPostRoute as Handler,
      { json: { kind: "template", sessionId: randomUUID() } },
      404,
    );
    describe("POST /shares: isolation and retry", () => {
      it("B can't share A's session or finished workout: a 404 like a missing one, nothing created", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aDone = await getTestPrisma().loggedSession.findFirstOrThrow({
          where: { userId: a.userId, status: "complete" },
        });
        const aSnap = await snapshotAccount(a.userId);
        const post = (json: unknown) =>
          call(sharesPostRoute as Handler, { token: tokenFor(b.userId), json });
        const missing = await post({
          kind: "template",
          sessionId: randomUUID(),
        });
        const foreign = await post({
          kind: "template",
          sessionId: plan.session.id,
          userId: a.userId,
        });
        expect([foreign.status, foreign.body]).toEqual([
          missing.status,
          missing.body,
        ]);
        const missingW = await post({
          kind: "structure",
          loggedSessionId: randomUUID(),
        });
        const foreignW = await post({
          kind: "structure",
          loggedSessionId: aDone.id,
        });
        expect([foreignW.status, foreignW.body]).toEqual([
          missingW.status,
          missingW.body,
        ]);
        for (const marker of aMarkers(a, plan)) {
          expect(foreign.text).not.toContain(marker);
          expect(foreignW.text).not.toContain(marker);
        }
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
        expect(await getTestPrisma().workoutShare.count()).toBe(0);
      });

      it("A shares its own session; repeating returns the same link", async () => {
        const { a, plan } = await twoAccounts(lib);
        const post = () =>
          call(sharesPostRoute as Handler, {
            token: tokenFor(a.userId),
            json: { kind: "template", sessionId: plan.session.id },
          });
        const one = await post();
        const two = await post();
        expect(one.status).toBe(200);
        expect(one.body.share).toMatchObject({
          kind: "template",
          title: "Alpha Push",
          exerciseCount: 2,
        });
        expect(two.body.share.code).toBe(one.body.share.code);
        expect(await getTestPrisma().workoutShare.count()).toBe(1);
      });
    });
  },

  "GET api/mobile/v1/shares": () => {
    accountEndpointMatrix("GET /shares", sharesListRoute as Handler);
    describe("GET /shares: isolation", () => {
      it("B lists none of A's links", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aShare = await shareWorkout(a, {
          kind: "template",
          sessionId: plan.session.id,
        });
        const r = await call(sharesListRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect(r.body).toEqual({ shares: [] });
        expect(r.text).not.toContain(aShare.code);
        const own = await call(sharesListRoute as Handler, {
          token: tokenFor(a.userId),
        });
        expect(own.body.shares.map((s: { id: string }) => s.id)).toEqual([
          aShare.id,
        ]);
      });
    });
  },

  "DELETE api/mobile/v1/shares/[shareId]": () => {
    accountEndpointMatrix(
      "DELETE /shares/{id}",
      shareDeleteRoute as Handler,
      { method: "DELETE", params: { shareId: randomUUID() } },
      404,
    );
    describe("DELETE /shares/{id}: isolation", () => {
      it("B can't revoke A's link: a 404 like a missing one, and A's link still works", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aShare = await shareWorkout(a, {
          kind: "template",
          sessionId: plan.session.id,
        });
        const aSnap = await snapshotAccount(a.userId);
        const del = (shareId: string, who = b) =>
          call(shareDeleteRoute as Handler, {
            token: tokenFor(who.userId),
            method: "DELETE",
            params: { shareId },
          });
        const missing = await del(randomUUID());
        const foreign = await del(aShare.id);
        expect([foreign.status, foreign.body]).toEqual([
          missing.status,
          missing.body,
        ]);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
        const own = await del(aShare.id, a);
        expect(own.body).toEqual({ share: { id: aShare.id, revoked: true } });
        expect((await del(aShare.id, a)).status).toBe(200);
      });
    });
  },

  "GET api/mobile/v1/shared/[code]": () => {
    accountEndpointMatrix(
      "GET /shared/{code}",
      sharedPreviewRoute as Handler,
      { params: { code: "ZZZZZZZZZZZZZZZZZZZZ" } },
      404,
    );
    describe("GET /shared/{code}: what a code reveals", () => {
      it("B sees only the snapshot of A's share and B's own options — never A's ids, gym, block, or numbers", async () => {
        const { a, b, plan, bGym } = await twoAccounts(lib);
        const aDone = await getTestPrisma().loggedSession.findFirstOrThrow({
          where: { userId: a.userId, status: "complete" },
        });
        const t = await shareWorkout(a, {
          kind: "template",
          sessionId: plan.session.id,
        });
        const s = await shareWorkout(a, {
          kind: "structure",
          loggedSessionId: aDone.id,
        });
        const aSnap = await snapshotAccount(a.userId);
        const rt = await call(sharedPreviewRoute as Handler, {
          token: tokenFor(b.userId),
          params: { code: t.code },
        });
        const rs = await call(sharedPreviewRoute as Handler, {
          token: tokenFor(b.userId),
          params: { code: s.code },
        });
        expect(rt.status).toBe(200);
        expect(rs.status).toBe(200);
        expect(rs.body).toMatchObject({
          status: "live",
          kind: "structure",
          isOwn: false,
        });
        expect(rs.body.options.gyms).toEqual([
          { id: bGym.id, name: bGym.name },
        ]);
        for (const text of [rt.text, rs.text]) {
          for (const marker of [
            a.userId,
            plan.gym.id,
            plan.gym.name,
            plan.meso.id,
            "Alpha Block",
            plan.session.id,
            plan.custom.id,
            aDone.id,
            t.id,
            s.id,
            "135",
          ]) {
            expect([marker, text.includes(marker)]).toEqual([marker, false]);
          }
        }
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
        expect(await snapshotAccount(b.userId)).toEqual(
          await snapshotAccount(b.userId),
        );
      });

      it("an unknown, malformed, or revoked code reveals nothing", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const share = await shareWorkout(a, {
          kind: "template",
          sessionId: plan.session.id,
        });
        const get = (code: string) =>
          call(sharedPreviewRoute as Handler, {
            token: tokenFor(b.userId),
            params: { code },
          });
        const unknown = await get("ZZZZZZZZZZZZZZZZZZZZ");
        const malformed = await get("%27%20OR%201%3D1");
        expect([unknown.status, malformed.status]).toEqual([404, 404]);
        expect(malformed.body).toEqual(unknown.body);
        await getTestPrisma().workoutShare.update({
          where: { id: share.id },
          data: { revokedAt: new Date() },
        });
        const revoked = await get(share.code);
        expect(revoked.body).toEqual({ status: "unavailable" });
      });
    });
  },

  "POST api/mobile/v1/shared/[code]/plan": () => {
    accountEndpointMatrix(
      "POST /shared/{code}/plan",
      sharedPlanRoute as Handler,
      {
        params: { code: "ZZZZZZZZZZZZZZZZZZZZ" },
        headers: { "Idempotency-Key": "matrix-key-0001" },
        json: {
          version: "0123456789abcdef",
          mesocycleId: null,
          dayOfWeek: null,
        },
      },
      404,
    );
    describe("POST /shared/{code}/plan: isolation and retry", () => {
      it("B's import creates only B's rows; A's block can't be a destination; a retry returns the first copy", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const share = await shareWorkout(a, {
          kind: "template",
          sessionId: plan.session.id,
        });
        const preview = await call(sharedPreviewRoute as Handler, {
          token: tokenFor(b.userId),
          params: { code: share.code },
        });
        const version = preview.body.version;
        const aSnap = await snapshotAccount(a.userId);
        const post = (json: unknown, key: string) =>
          call(sharedPlanRoute as Handler, {
            token: tokenFor(b.userId),
            params: { code: share.code },
            headers: { "Idempotency-Key": key },
            json,
          });
        const intoA = await post(
          { version, mesocycleId: plan.meso.id, dayOfWeek: null },
          "key-into-a-0001",
        );
        expect(intoA.status).toBe(404);
        const one = await post(
          { version, mesocycleId: null, dayOfWeek: null },
          "key-import-0001",
        );
        const two = await post(
          { version, mesocycleId: null, dayOfWeek: null },
          "key-import-0001",
        );
        expect(one.status).toBe(200);
        expect(two.body).toEqual(one.body);
        const reused = await post(
          { version, mesocycleId: null, dayOfWeek: 3 },
          "key-import-0001",
        );
        expect(reused.status).toBe(409);
        const p = getTestPrisma();
        expect(await p.session.count({ where: { userId: b.userId } })).toBe(1);
        const slots = await p.sessionExercise.findMany({
          where: { sessionId: one.body.sessionId },
          include: { exercise: true },
        });
        for (const slot of slots) {
          expect(slot.userId).toBe(b.userId);
          expect(
            slot.exercise.userId === null || slot.exercise.userId === b.userId,
          ).toBe(true);
        }
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });
    });
  },

  "POST api/mobile/v1/shared/[code]/workout": () => {
    accountEndpointMatrix(
      "POST /shared/{code}/workout",
      sharedWorkoutRoute as Handler,
      {
        params: { code: "ZZZZZZZZZZZZZZZZZZZZ" },
        json: {
          version: "0123456789abcdef",
          date: "2026-01-01",
          gymId: randomUUID(),
        },
      },
      404,
    );
    describe("POST /shared/{code}/workout: isolation and retry", () => {
      it("B records with its own gym only; A's gym reads as unavailable; no set is created; a retry returns the same workout", async () => {
        const { a, b, plan, bGym } = await twoAccounts(lib);
        const aDone = await getTestPrisma().loggedSession.findFirstOrThrow({
          where: { userId: a.userId, status: "complete" },
        });
        const share = await shareWorkout(a, {
          kind: "structure",
          loggedSessionId: aDone.id,
        });
        const preview = await call(sharedPreviewRoute as Handler, {
          token: tokenFor(b.userId),
          params: { code: share.code },
        });
        const version = preview.body.version;
        const aSnap = await snapshotAccount(a.userId);
        const post = (gymId: string) =>
          call(sharedWorkoutRoute as Handler, {
            token: tokenFor(b.userId),
            params: { code: share.code },
            json: { version, date: todayIso(), gymId },
          });
        const foreign = await post(plan.gym.id);
        const missing = await post(randomUUID());
        expect([foreign.status, foreign.body]).toEqual([
          missing.status,
          missing.body,
        ]);
        const one = await post(bGym.id);
        const two = await post(bGym.id);
        expect(one.status).toBe(200);
        expect(two.body).toEqual(one.body);
        const p = getTestPrisma();
        expect(await p.loggedSet.count({ where: { userId: b.userId } })).toBe(
          0,
        );
        const ls = await p.loggedSession.findUniqueOrThrow({
          where: { id: one.body.loggedSessionId },
        });
        expect([ls.userId, ls.gymId, ls.status]).toEqual([
          b.userId,
          bGym.id,
          "in_progress",
        ]);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });
    });
  },
  "GET api/mobile/v1/app-config": () =>
    describe("GET /app-config", () => {
      it("is public, never version-gated, and carries no secret", async () => {
        const r = await call(appConfig as Handler, {
          token: null,
          version: "0.0.1",
        });
        expect(r.status).toBe(200);
        expect(r.body).toEqual({
          minimumAppVersion: "1.2.0",
          latestAppVersion: "1.2.0",
          killSwitches: {
            planImportEnabled: expect.any(Boolean),
            maintenance: expect.any(Boolean),
          },
          signupMode: expect.stringMatching(/^(public|closed)$/),
          // Pitch 21d: public widget key and web origin only, or null.
          botChallenge: mobileBotChallenge(),
          // Pitch 21j: the public support address, or null. Never a secret.
          supportEmail:
            process.env.NEXT_PUBLIC_OVERLOAD_SUPPORT_EMAIL?.trim() || null,
          // Pitch 21k RD-15: off unless MOBILE_TOUR_AUTO_START is "true".
          tourAutoStart: process.env.MOBILE_TOUR_AUTO_START === "true",
        });
      });
    }),

  "GET api/mobile/v1/me": () => {
    accountEndpointMatrix("GET /me", me as Handler);
    describe("GET /me: isolation", () => {
      it("is the token's account only, with its verified email", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const r = await call(me as Handler, { token: tokenFor(b.userId) });
        const body = r.body as MeDto;
        expect(r.status).toBe(200);
        expect(body.email).toBe(`${b.userId}@example.test`);
        for (const marker of [...aMarkers(a, plan), `${a.userId}@example.test`])
          expect(r.text).not.toContain(marker);
        expect(Object.keys(body).sort()).toEqual(
          [
            "appearance",
            "email",
            "emailVerified",
            "entitlement",
            "profile",
            "tour",
            "trialNotice",
            "whatsNew",
          ].sort(),
        );
      });

      // Overload 2.0 A5 (OVE-366; spec §14): the computed invitation field.
      it("tour.overload2Invitation is the token's account's own: B's outcome and What's New never move A's", async () => {
        const { a, b } = await twoAccounts(lib);
        const cutover = overload2Cutover()!;
        for (const acct of [a, b]) {
          await getTestPrisma().profile.update({
            where: { userId: acct.userId },
            data: {
              createdAt: new Date(cutover.getTime() - 24 * 60 * 60 * 1000),
            },
          });
          await getTestPrisma().releaseSeen.upsert({
            where: { userId: acct.userId },
            create: {
              userId: acct.userId,
              lastSeenReleaseId: orderedReleaseNotes()[0].id,
              lastSeenAt: new Date(),
            },
            update: { lastSeenReleaseId: orderedReleaseNotes()[0].id },
          });
          await getTestPrisma().tourProgress.deleteMany({
            where: { userId: acct.userId },
          });
        }
        const invitation = async (userId: string) =>
          (
            (await call(me as Handler, { token: tokenFor(userId) }))
              .body as MeDto
          ).tour.overload2Invitation;
        expect(await invitation(a.userId)).toBe(true);
        expect(await invitation(b.userId)).toBe(true);
        // B's What's New falling behind holds back B's, never A's.
        await getTestPrisma().releaseSeen.update({
          where: { userId: b.userId },
          data: { lastSeenReleaseId: orderedReleaseNotes().at(-1)!.id },
        });
        await getTestPrisma().profile.update({
          where: { userId: b.userId },
          data: { createdAt: new Date("2026-01-01T12:00:00Z") },
        });
        expect(await invitation(b.userId)).toBe(false);
        expect(await invitation(a.userId)).toBe(true);
        // B records a tour outcome, naming A in the body: A's is never spent.
        const r = await call(putTourOutcome as Handler, {
          token: tokenFor(b.userId),
          method: "PUT",
          json: { outcome: "skipped", userId: a.userId },
        });
        expect(r.status).toBe(200);
        expect(await invitation(a.userId)).toBe(true);
        expect(
          await getTestPrisma().tourProgress.findUnique({
            where: { userId: a.userId },
          }),
        ).toBeNull();
      });
    });
  },

  "GET api/mobile/v1/today": () => {
    accountEndpointMatrix("GET /today", today as Handler);
    describe("GET /today: isolation and gating", () => {
      it("B sees none of A's plan, calls, history, or goals", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aSnap = await snapshotAccount(a.userId);
        const r = await call(today as Handler, { token: tokenFor(b.userId) });
        const body = r.body as TodayDto;
        expect(r.status).toBe(200);
        expect(body.dashboard).toEqual({ kind: "no_plan" });
        expect(body.goals).toEqual({ reached: [], active: [], activeTotal: 0 });
        for (const marker of aMarkers(a, plan))
          expect(r.text).not.toContain(marker);
        // B's read changed nothing of A's.
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });

      it("A (Pro) gets its own calls; a Free account gets them locked", async () => {
        const { a } = await twoAccounts(lib);
        const pro = (
          await call(today as Handler, { token: tokenFor(a.userId) })
        ).body as TodayDto;
        expect(pro.dashboard.kind).toBe("pending");
        expect(pro.plannedProgression.length).toBe(2);
        expect(
          pro.plannedProgression.every((p) => p.progression.locked === null),
        ).toBe(true);
        expect(
          pro.plannedProgression.some(
            (p) => p.progression.recommendation !== null,
          ),
        ).toBe(true);

        // The same history with the comp revoked: Free.
        await getTestPrisma().entitlement.deleteMany({
          where: { userId: a.userId },
        });
        const free = (
          await call(today as Handler, { token: tokenFor(a.userId) })
        ).body as TodayDto;
        expect(free.plannedProgression.length).toBe(2);
        for (const { progression } of free.plannedProgression) {
          expect(progression.tag).toBeNull();
          expect(progression.suggestion).toBeNull();
          expect(progression.recommendation).toBeNull();
        }
        expect(
          free.plannedProgression.some(
            (p) => p.progression.locked === "progression_insights",
          ),
        ).toBe(true);
      });

      it("today is the account's own calendar date", async () => {
        const k = await createTestAccount("Pacific/Kiritimati");
        const r = await call(today as Handler, { token: tokenFor(k.userId) });
        expect((r.body as TodayDto).today).toBe(
          new Intl.DateTimeFormat("en-CA", {
            timeZone: "Pacific/Kiritimati",
          }).format(new Date()),
        );
      });
    });
  },

  // Pitch 21h: the plan (read-only).
  "GET api/mobile/v1/plan": () => {
    accountEndpointMatrix("GET /plan", planRoute as Handler);
    describe("GET /plan: isolation", () => {
      it("B sees its own (empty) plan and nothing of A's, at any week", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        for (const query of [undefined, "week=1", "week=2"]) {
          const rb = await call(planRoute as Handler, {
            token: tokenFor(b.userId),
            query,
          });
          expect(rb.status).toBe(200);
          expect((rb.body as PlanOverviewDto).block).toBeNull();
          for (const marker of aMarkers(a, plan))
            expect(rb.text).not.toContain(marker);
        }
        const ra = await call(planRoute as Handler, {
          token: tokenFor(a.userId),
        });
        expect((ra.body as PlanOverviewDto).block?.summary.id).toBe(
          plan.meso.id,
        );
      });

      it("A4 plannedSetCount counts only the acting account's planned sets", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        // B gets its own block; its counts never include A's sessions.
        await activePlan(b, lib, "Bee", { startWeeksAgo: 1 });
        const counts = async (userId: string) => {
          const r = await call(planRoute as Handler, {
            token: tokenFor(userId),
          });
          expect(r.status).toBe(200);
          const block = (r.body as PlanOverviewDto).block!;
          return [...block.template, ...block.unscheduled]
            .filter((s) => s !== null)
            .map((s) => ({ id: s.id, sets: s.plannedSetCount }));
        };
        const expected = async (userId: string, mesocycleId: string) => {
          const rows = await getTestPrisma().sessionExercise.findMany({
            where: { userId, session: { mesocycleId } },
            select: { sessionId: true, plannedSets: true },
          });
          const sums = new Map<string, number>();
          for (const r of rows)
            sums.set(r.sessionId, (sums.get(r.sessionId) ?? 0) + r.plannedSets);
          return sums;
        };
        const aSums = await expected(a.userId, plan.meso.id);
        for (const row of await counts(a.userId))
          expect(row.sets).toBe(aSums.get(row.id) ?? 0);
        const bRows = await counts(b.userId);
        expect(bRows.length).toBeGreaterThan(0);
        const bMeso = await getTestPrisma().mesocycle.findFirstOrThrow({
          where: { userId: b.userId, status: "active" },
          select: { id: true },
        });
        const bSums = await expected(b.userId, bMeso.id);
        for (const row of bRows) {
          expect(aSums.has(row.id)).toBe(false);
          expect(row.sets).toBe(bSums.get(row.id) ?? 0);
        }
      });

      it("a Free account gets the same plan as Pro, with no progression field", async () => {
        const { a } = await twoAccounts(lib);
        const free = await createTestAccount("UTC", undefined, {
          entitlement: "none",
        });
        await activePlan(free, lib, "Free", { startWeeksAgo: 2 });
        for (const account of [a, free]) {
          const r = await call(planRoute as Handler, {
            token: tokenFor(account.userId),
          });
          expect(r.status).toBe(200);
          expect(r.text).not.toMatch(
            /"(progression|recommendation|locked|tag|e1rm|evidence)"/i,
          );
        }
      });
    });
  },
  "GET api/mobile/v1/mesocycles/[mesocycleId]/sessions/[sessionId]": () => {
    accountEndpointMatrix(
      "GET /mesocycles/{id}/sessions/{id}",
      planSessionRoute as Handler,
      { params: { mesocycleId: randomUUID(), sessionId: randomUUID() } },
      404,
    );
    describe("GET /mesocycles/{id}/sessions/{id}: isolation", () => {
      it("B can't read A's session, even mixing in its own block: a 404 like a missing one", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const own = await activePlan(b, lib, "Bravo");
        const missing = await call(planSessionRoute as Handler, {
          token: tokenFor(b.userId),
          params: { mesocycleId: randomUUID(), sessionId: randomUUID() },
        });
        for (const params of [
          { mesocycleId: plan.meso.id, sessionId: plan.session.id },
          { mesocycleId: own.meso.id, sessionId: plan.session.id },
          { mesocycleId: plan.meso.id, sessionId: own.session.id },
        ]) {
          const r = await call(planSessionRoute as Handler, {
            token: tokenFor(b.userId),
            params,
          });
          expect([r.status, r.body]).toEqual([missing.status, missing.body]);
          for (const marker of aMarkers(a, plan))
            expect(r.text).not.toContain(marker);
        }
        const ra = await call(planSessionRoute as Handler, {
          token: tokenFor(a.userId),
          params: { mesocycleId: plan.meso.id, sessionId: plan.session.id },
        });
        expect((ra.body as PlanSessionDto).name).toBe("Alpha Push");
      });
    });
  },

  // Pitch 21h: the library.
  "GET api/mobile/v1/exercises": () => {
    accountEndpointMatrix("GET /exercises", exercisesRoute as Handler);
    describe("GET /exercises: isolation", () => {
      it("B's list and search never show A's custom exercise or favorites", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        await setExerciseFavorite(a, {
          exerciseId: lib.bench.id,
          isFavorite: true,
        });
        for (const query of [
          "q=Landmine",
          "q=Alpha",
          "view=favorites",
          "muscle=chest&limit=1000",
        ]) {
          const r = await call(exercisesRoute as Handler, {
            token: tokenFor(b.userId),
            query,
          });
          expect(r.status).toBe(200);
          for (const marker of aMarkers(a, plan))
            expect(r.text).not.toContain(marker);
          const body = r.body as ExerciseList;
          expect(body.items.some((e) => e.isFavorite)).toBe(false);
          expect(body.hasAnyFavorites).toBe(false);
        }
        const ra = await call(exercisesRoute as Handler, {
          token: tokenFor(a.userId),
          query: "q=Landmine",
        });
        expect((ra.body as ExerciseList).items.map((e) => e.id)).toEqual([
          plan.custom.id,
        ]);
      });
    });
  },
  "GET api/mobile/v1/exercises/[exerciseId]": () => {
    accountEndpointMatrix(
      "GET /exercises/{id}",
      exerciseRoute as Handler,
      { params: { exerciseId: randomUUID() } },
      404,
    );
    describe("GET /exercises/{id}: isolation", () => {
      it("A's custom exercise is a 404 for B, like a missing one; a library one is readable", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const missing = await call(exerciseRoute as Handler, {
          token: tokenFor(b.userId),
          params: { exerciseId: randomUUID() },
        });
        const r = await call(exerciseRoute as Handler, {
          token: tokenFor(b.userId),
          params: { exerciseId: plan.custom.id },
        });
        expect([r.status, r.body]).toEqual([missing.status, missing.body]);
        for (const marker of aMarkers(a, plan))
          expect(r.text).not.toContain(marker);
        await setExerciseFavorite(a, {
          exerciseId: lib.bench.id,
          isFavorite: true,
        });
        const shared = await call(exerciseRoute as Handler, {
          token: tokenFor(b.userId),
          params: { exerciseId: lib.bench.id },
        });
        expect(shared.status).toBe(200);
        expect(shared.body).toMatchObject({
          isFavorite: false,
          canArchive: false,
        });
      });
    });
  },

  "POST api/mobile/v1/exercises": () => {
    const form = {
      name: "Bravo Sled Push",
      primaryMuscle: "quads",
      equipmentType: "other",
      secondaryMuscles: [],
    };
    accountEndpointMatrix(
      "POST /exercises",
      createExerciseRoute as Handler,
      { json: form, headers: { "idempotency-key": "matrix-key-0001" } },
      201,
    );
    describe("POST /exercises: isolation", () => {
      it("creates for the token's account only; another account's key reveals nothing", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const key = `shared-key-${randomUUID()}`;
        const ra = await call(createExerciseRoute as Handler, {
          token: tokenFor(a.userId),
          json: { ...form, name: "Alpha Sled Push" },
          headers: { "idempotency-key": key },
        });
        expect(ra.status).toBe(201);
        const aSnap = await snapshotAccount(a.userId);
        // B reuses A's key with another body: B's own fresh create, not a 409.
        const rb = await call(createExerciseRoute as Handler, {
          token: tokenFor(b.userId),
          json: { ...form, userId: a.userId },
          headers: { "idempotency-key": key },
        });
        expect(rb.status).toBe(201);
        expect(rb.headers.get("idempotent-replayed")).toBeNull();
        expect(rb.body.id).not.toBe(ra.body.id);
        for (const marker of [...aMarkers(a, plan), "Alpha Sled Push"])
          expect(rb.text).not.toContain(marker);
        const row = await getTestPrisma().exercise.findUniqueOrThrow({
          where: { id: rb.body.id },
        });
        expect(row.userId).toBe(b.userId);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });
    });
  },
  "PUT api/mobile/v1/exercises/[exerciseId]/favorite": () => {
    accountEndpointMatrix(
      "PUT /exercises/{id}/favorite",
      favoriteRoute as Handler,
      {
        method: "PUT",
        json: { isFavorite: true },
        params: { exerciseId: randomUUID() },
      },
      404,
    );
    describe("PUT /exercises/{id}/favorite: isolation", () => {
      it("B can't star A's custom exercise (404 like a missing one); B's star on a library one is B's alone", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aSnap = await snapshotAccount(a.userId);
        const missing = await call(favoriteRoute as Handler, {
          token: tokenFor(b.userId),
          method: "PUT",
          json: { isFavorite: true },
          params: { exerciseId: randomUUID() },
        });
        const r = await call(favoriteRoute as Handler, {
          token: tokenFor(b.userId),
          method: "PUT",
          json: { isFavorite: true },
          params: { exerciseId: plan.custom.id },
        });
        expect([r.status, r.body]).toEqual([missing.status, missing.body]);
        const shared = await call(favoriteRoute as Handler, {
          token: tokenFor(b.userId),
          method: "PUT",
          json: { isFavorite: true },
          params: { exerciseId: lib.bench.id },
        });
        expect(shared.status).toBe(200);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
        expect(
          await getTestPrisma().exerciseFavorite.count({
            where: { exerciseId: lib.bench.id, userId: a.userId },
          }),
        ).toBe(0);
      });
    });
  },
  "PUT api/mobile/v1/exercises/[exerciseId]/archived": () => {
    accountEndpointMatrix(
      "PUT /exercises/{id}/archived",
      exerciseArchivedRoute as Handler,
      {
        method: "PUT",
        json: { archived: true },
        params: { exerciseId: randomUUID() },
      },
      404,
    );
    describe("PUT /exercises/{id}/archived: isolation", () => {
      it("B can't archive or restore A's custom exercise, or any library one", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aSnap = await snapshotAccount(a.userId);
        for (const [exerciseId, archived] of [
          [plan.custom.id, true],
          [plan.custom.id, false],
          [lib.bench.id, true],
        ] as const) {
          const r = await call(exerciseArchivedRoute as Handler, {
            token: tokenFor(b.userId),
            method: "PUT",
            json: { archived },
            params: { exerciseId },
          });
          expect([r.status, r.body.error.code]).toEqual([404, "not_found"]);
        }
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
        expect(
          (
            await getTestPrisma().exercise.findUniqueOrThrow({
              where: { id: lib.bench.id },
            })
          ).deletedAt,
        ).toBeNull();
      });
    });
  },

  "GET api/mobile/v1/gyms": () => {
    accountEndpointMatrix("GET /gyms", gyms as Handler);
    describe("GET /gyms: isolation", () => {
      it("lists only the token's account's active gyms", async () => {
        const { a, b, plan, bGym } = await twoAccounts(lib);
        const rb = await call(gyms as Handler, { token: tokenFor(b.userId) });
        expect(rb.body as GymsResponseDto).toEqual({
          gyms: [
            { id: bGym.id, name: "Bravo Garage Gym", address: "B street" },
          ],
        });
        for (const marker of aMarkers(a, plan))
          expect(rb.text).not.toContain(marker);
        const ra = await call(gyms as Handler, { token: tokenFor(a.userId) });
        expect((ra.body as GymsResponseDto).gyms.map((g) => g.id)).toEqual([
          plan.gym.id,
        ]);
      });
    });
  },
  "POST api/mobile/v1/gyms": () => {
    accountEndpointMatrix(
      "POST /gyms",
      createGymRoute as Handler,
      {
        json: { name: "Matrix Gym", address: null },
        headers: { "idempotency-key": "matrix-gym-0001" },
      },
      201,
    );
    describe("POST /gyms: isolation", () => {
      it("creates for the token's account only, never another's baseline; a shared key reveals nothing", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aSnap = await snapshotAccount(a.userId);
        const key = `gym-key-${randomUUID()}`;
        await call(createGymRoute as Handler, {
          token: tokenFor(a.userId),
          json: { name: "Alpha Annex" },
          headers: { "idempotency-key": key },
        });
        const aAfter = await snapshotAccount(a.userId);
        const r = await call(createGymRoute as Handler, {
          token: tokenFor(b.userId),
          json: { name: "Bravo Annex", userId: a.userId },
          headers: { "idempotency-key": key },
        });
        expect(r.status).toBe(201);
        expect(r.headers.get("idempotent-replayed")).toBeNull();
        for (const marker of [...aMarkers(a, plan), "Alpha Annex"])
          expect(r.text).not.toContain(marker);
        const row = await getTestPrisma().gym.findUniqueOrThrow({
          where: { id: r.body.id },
        });
        expect(row.userId).toBe(b.userId);
        expect(
          await getTestPrisma().gymExerciseBaseline.count({
            where: { gymId: row.id },
          }),
        ).toBe(0);
        expect(await snapshotAccount(a.userId)).toEqual(aAfter);
        expect(aAfter).not.toEqual(aSnap); // A's own create did land.
      });
    });
  },
  "PUT api/mobile/v1/gyms/[gymId]/archived": () => {
    accountEndpointMatrix(
      "PUT /gyms/{id}/archived",
      gymArchivedRoute as Handler,
      {
        method: "PUT",
        json: { archived: true },
        params: { gymId: randomUUID() },
      },
      404,
    );
    describe("PUT /gyms/{id}/archived: isolation", () => {
      it("B can't archive or restore A's gym: a 404 like a missing one, nothing changed", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aSnap = await snapshotAccount(a.userId);
        const missing = await call(gymArchivedRoute as Handler, {
          token: tokenFor(b.userId),
          method: "PUT",
          json: { archived: true },
          params: { gymId: randomUUID() },
        });
        for (const archived of [true, false]) {
          const r = await call(gymArchivedRoute as Handler, {
            token: tokenFor(b.userId),
            method: "PUT",
            json: { archived },
            params: { gymId: plan.gym.id },
          });
          expect([r.status, r.body]).toEqual([missing.status, missing.body]);
        }
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });
    });
  },
  "POST api/mobile/v1/accounts": () =>
    describe("POST /accounts (native signup, Pitch 21d)", () => {
      const form = (n: string) => ({
        firstName: "Native",
        lastName: "Lifter",
        username: `native_${n}`,
        email: `native-${n}@example.com`,
        password: "barbell-315-strong",
        confirmPassword: "barbell-315-strong",
        timeZone: "America/Chicago",
        challengeToken: "turnstile-token",
      });

      it("creates exactly one new account with the web signup's rows and returns its session", async () => {
        const { a, plan } = await twoAccounts(lib);
        const beforeA = await snapshotAccount(a.userId);
        const n = randomUUID().slice(0, 8);
        // A's own token rides along: the new account still comes from Auth.
        const r = await call(signUpRoute as Handler, {
          token: tokenFor(a.userId),
          json: form(n),
          ip: "198.51.100.10",
        });
        expect(r.status).toBe(201);
        const id = authUsers.get(`native-${n}@example.com`)!;
        expect(r.body).toEqual({
          session: {
            accessToken: `access.${id}`,
            refreshToken: `refresh.${id}`,
            expiresAt: 1_900_000_000,
            tokenType: "bearer",
          },
        });
        const db = getTestPrisma();
        expect(
          await db.profile.findUnique({
            where: { userId: id },
            select: { firstName: true, username: true, timeZone: true },
          }),
        ).toEqual({
          firstName: "Native",
          username: `native_${n}`,
          timeZone: "America/Chicago",
        });
        expect(
          await db.entitlement.count({
            where: { userId: id, source: "trial" },
          }),
        ).toBe(1);
        // Nothing about A changed, and the response names nothing of A's.
        expect(await snapshotAccount(a.userId)).toEqual(beforeA);
        for (const marker of aMarkers(a, plan)) {
          expect(r.text).not.toContain(marker);
        }
      });

      it("refuses a missing challenge, a taken email, and bad fields without creating anything", async () => {
        const n = randomUUID().slice(0, 8);
        const before = await getTestPrisma().profile.count();
        const noChallenge = await call(signUpRoute as Handler, {
          json: { ...form(n), challengeToken: undefined },
          ip: "198.51.100.11",
        });
        expect([noChallenge.status, noChallenge.body.error.code]).toEqual([
          400,
          "validation_error",
        ]);
        const bad = await call(signUpRoute as Handler, {
          json: { ...form(n), username: "admin_x", email: "x@mailinator.com" },
          ip: "198.51.100.11",
        });
        expect([
          bad.status,
          Object.keys(bad.body.error.details).sort(),
        ]).toEqual([400, ["email", "username"]]);
        expect(await getTestPrisma().profile.count()).toBe(before);

        const ok = await call(signUpRoute as Handler, {
          json: form(n),
          ip: "198.51.100.12",
        });
        expect(ok.status).toBe(201);
        const again = await call(signUpRoute as Handler, {
          json: { ...form(n), username: `other_${n}` },
          ip: "198.51.100.12",
        });
        expect([again.status, again.body.error.code]).toEqual([
          409,
          "conflict",
        ]);
      });

      it("is version-gated before any work, and a non-JSON body is a 400", async () => {
        const before = await getTestPrisma().profile.count();
        const old = await call(signUpRoute as Handler, {
          version: "1.1.9",
          json: form(randomUUID().slice(0, 8)),
        });
        expect([old.status, old.body.error.code]).toEqual([
          426,
          "upgrade_required",
        ]);
        const none = await call(signUpRoute as Handler, {
          version: null,
          json: form(randomUUID().slice(0, 8)),
        });
        expect([none.status, none.body.error.code]).toEqual([
          400,
          "validation_error",
        ]);
        const res = await signUpRoute(
          new Request("http://localhost/api/mobile/v1/accounts", {
            method: "POST",
            headers: { "x-overload-app-version": "1.2.0" },
            body: "firstName=Sam",
          }),
          { params: Promise.resolve({}) } as never,
        );
        expect(res.status).toBe(400);
        expect(await getTestPrisma().profile.count()).toBe(before);
      });
    }),

  "POST api/mobile/v1/password-reset": () =>
    describe("POST /password-reset (Pitch 21d)", () => {
      it("answers identically for an account's email and an unknown one", async () => {
        const n = randomUUID().slice(0, 8);
        await call(signUpRoute as Handler, {
          json: {
            firstName: "Reset",
            lastName: "Me",
            username: `reset_${n}`,
            email: `reset-${n}@example.com`,
            password: "barbell-315-strong",
            confirmPassword: "barbell-315-strong",
            timeZone: "UTC",
            challengeToken: "t",
          },
          ip: "198.51.100.20",
        });
        const known = await call(passwordReset as Handler, {
          json: { email: `reset-${n}@example.com`, challengeToken: "t" },
          ip: "198.51.100.21",
        });
        const unknown = await call(passwordReset as Handler, {
          json: { email: `nobody-${n}@example.com`, challengeToken: "t" },
          ip: "198.51.100.22",
        });
        expect([known.status, known.text]).toEqual([
          unknown.status,
          unknown.text,
        ]);
        expect(known.body).toEqual({ sent: true });
        expect(resetEmails).toContain(`reset-${n}@example.com`);
      });

      it("reports only a malformed email or a missing challenge, and is version-gated", async () => {
        const bad = await call(passwordReset as Handler, {
          json: { email: "nope", challengeToken: "t" },
        });
        expect([bad.status, bad.body.error.code]).toEqual([
          400,
          "validation_error",
        ]);
        const robot = await call(passwordReset as Handler, {
          json: { email: "a@example.com" },
        });
        expect([robot.status, robot.body.error.code]).toEqual([
          400,
          "validation_error",
        ]);
        const old = await call(passwordReset as Handler, {
          version: "0.9.0",
          json: { email: "a@example.com", challengeToken: "t" },
        });
        expect(old.status).toBe(426);
      });
    }),

  // Pitch 21k: the native tour's progress (spec §6, §13 "Isolation").
  "PUT api/mobile/v1/me/tour/outcome": () => {
    accountEndpointMatrix("PUT /me/tour/outcome", putTourOutcome as Handler, {
      method: "PUT",
      json: { outcome: "completed" },
    });
    describe("PUT /me/tour/outcome: isolation", () => {
      it("B's outcome changes only B's row, whatever id the body names", async () => {
        const { a, b } = await twoAccounts(lib);
        for (const acct of [a, b]) {
          await getTestPrisma().tourProgress.upsert({
            where: { userId: acct.userId },
            create: { userId: acct.userId },
            update: { offeredAt: null, outcome: null, outcomeAt: null },
          });
        }
        const before = await getTestPrisma().tourProgress.findUnique({
          where: { userId: a.userId },
        });
        const r = await call(putTourOutcome as Handler, {
          token: tokenFor(b.userId),
          method: "PUT",
          json: { outcome: "skipped", userId: a.userId },
        });
        expect([r.status, r.body]).toEqual([200, { outcome: "skipped" }]);
        expect(
          (
            await getTestPrisma().tourProgress.findUnique({
              where: { userId: b.userId },
            })
          )?.outcome,
        ).toBe("skipped");
        expect(
          await getTestPrisma().tourProgress.findUnique({
            where: { userId: a.userId },
          }),
        ).toEqual(before);
      });
    });
  },
  "POST api/mobile/v1/me/tour/offered": () => {
    accountEndpointMatrix("POST /me/tour/offered", postTourOffered as Handler, {
      method: "POST",
    });
    describe("POST /me/tour/offered: isolation", () => {
      it("B's call spends only B's offer and never reveals A's", async () => {
        const { a, b } = await twoAccounts(lib);
        for (const acct of [a, b]) {
          await getTestPrisma().tourProgress.upsert({
            where: { userId: acct.userId },
            create: { userId: acct.userId },
            update: { offeredAt: null, outcome: null, outcomeAt: null },
          });
        }
        const r = await call(postTourOffered as Handler, {
          token: tokenFor(b.userId),
          method: "POST",
          json: { userId: a.userId },
        });
        expect([r.status, r.body]).toEqual([200, { spent: true }]);
        const rowOf = (userId: string) =>
          getTestPrisma().tourProgress.findUniqueOrThrow({ where: { userId } });
        expect((await rowOf(b.userId)).offeredAt).not.toBeNull();
        expect((await rowOf(a.userId)).offeredAt).toBeNull();
        // A second call by B answers the same as for any spent account.
        const again = await call(postTourOffered as Handler, {
          token: tokenFor(b.userId),
          method: "POST",
        });
        expect(again.body).toEqual({ spent: false });
        expect(again.text).not.toContain(a.userId);
      });
    });
  },

  "PUT api/mobile/v1/me/appearance": () => {
    accountEndpointMatrix("PUT /me/appearance", putAppearance as Handler, {
      method: "PUT",
      json: { appearance: "dark" },
    });
    describe("PUT /me/appearance: isolation", () => {
      it("changes only the token's account", async () => {
        const { a, b } = await twoAccounts(lib);
        const appearance = (userId: string) =>
          getTestPrisma()
            .profile.findUnique({
              where: { userId },
              select: { appearance: true },
            })
            .then((p) => p?.appearance);
        const beforeA = await appearance(a.userId);
        const r = await call(putAppearance as Handler, {
          token: tokenFor(b.userId),
          method: "PUT",
          json: { appearance: "dark", userId: a.userId },
        });
        expect([r.status, r.body]).toEqual([200, { appearance: "dark" }]);
        expect(await appearance(b.userId)).toBe("dark");
        expect(await appearance(a.userId)).toBe(beforeA);
        // A retry sets the same value again.
        const again = await call(putAppearance as Handler, {
          token: tokenFor(b.userId),
          method: "PUT",
          json: { appearance: "dark" },
        });
        expect(again.status).toBe(200);
      });

      it("an unknown value is a validation error and changes nothing", async () => {
        const a = await createTestAccount();
        const r = await call(putAppearance as Handler, {
          token: tokenFor(a.userId),
          method: "PUT",
          json: { appearance: "sepia" },
        });
        expect([r.status, r.body.error.code]).toEqual([
          400,
          "validation_error",
        ]);
      });
    });
  },
  ...WORKOUT_CASES,
  ...LOGGING_CASES,
  ...GOAL_CASES,
  ...SCHEDULE_CASES,
  ...ACCOUNT_SETTINGS_CASES,
  ...ACCOUNT_DELETION_CASES,
  ...WING_IT_CASES,
  ...CARD_CASES,
  ...PLAN_BUILDER_CASES,

  /* ---------------------------- Pitch 27B: profiles, friends, invitations */

  "GET api/mobile/v1/me/social": () => {
    accountEndpointMatrix("GET /me/social", meSocialGet as Handler);
    describe("GET /me/social: isolation", () => {
      it("answers the bearer's own fields only", async () => {
        const { b, names, a } = await socialWorld();
        const res = await call(meSocialGet as Handler, {
          token: tokenFor(b.userId),
        });
        expect(res.status).toBe(200);
        expect(res.body.username).toBe(names.b);
        await noIds(res, a.userId, b.userId);
      });
    });
  },

  "PATCH api/mobile/v1/me/social": () => {
    accountEndpointMatrix("PATCH /me/social", meSocialPatch as Handler, {
      method: "PATCH",
      json: { bio: "Hi." },
    });
    describe("PATCH /me/social: isolation", () => {
      it("changes only the bearer's profile; a body naming another account changes nothing else", async () => {
        const { a, b } = await socialWorld();
        const before = await getTestPrisma().profile.findUniqueOrThrow({
          where: { userId: a.userId },
        });
        const res = await call(meSocialPatch as Handler, {
          token: tokenFor(b.userId),
          method: "PATCH",
          json: { bio: "B's bio", userId: a.userId },
        });
        expect(res.status).toBe(200);
        const after = await getTestPrisma().profile.findUniqueOrThrow({
          where: { userId: a.userId },
        });
        expect(after.bio).toBe(before.bio);
      });
    });
  },

  "GET api/mobile/v1/people": () => {
    accountEndpointMatrix("GET /people", peopleRoute as Handler, {
      query: "q=zzz",
    });
    describe("GET /people: isolation", () => {
      it("never lists a hidden or blocking account, and carries no ids", async () => {
        const { a, d, names } = await socialWorld();
        await getTestPrisma().profile.update({
          where: { userId: a.userId },
          data: { discoverable: false },
        });
        const asD = await call(peopleRoute as Handler, {
          token: tokenFor(d.userId),
          query: `q=${names.a.slice(0, 5)}`,
        });
        expect(asD.body.results).toEqual([]);
        const asB = await call(peopleRoute as Handler, {
          token: tokenFor(d.userId),
          query: `q=${names.b}`,
        });
        expect(
          asB.body.results.map((r: { username: string }) => r.username),
        ).toEqual([names.b]);
        await noIds(asB, a.userId, d.userId);
      });
    });
  },

  "GET api/mobile/v1/people/[username]": () => {
    accountEndpointMatrix(
      "GET /people/{username}",
      personRoute as Handler,
      { params: { username: "nobody_zz" } },
      404,
    );
    describe("GET /people/{username}: isolation", () => {
      it("a blocked viewer gets the same 404 as a missing username", async () => {
        const { d, names } = await socialWorld();
        const blocked = await call(personRoute as Handler, {
          token: tokenFor(d.userId),
          params: { username: names.a },
        });
        const missing = await call(personRoute as Handler, {
          token: tokenFor(d.userId),
          params: { username: "nobody_zz" },
        });
        expect(blocked.status).toBe(404);
        expect(blocked.body).toEqual(missing.body);
      });
    });
  },

  "GET api/mobile/v1/friends": () => {
    accountEndpointMatrix("GET /friends", friendsGet as Handler);
    describe("GET /friends: isolation", () => {
      it("a stranger sees none of A's and B's relationship", async () => {
        const { c } = await socialWorld();
        const res = await call(friendsGet as Handler, {
          token: tokenFor(c.userId),
        });
        expect(res.body).toEqual({
          friends: [],
          incoming: [],
          outgoing: [],
          blocked: [],
        });
      });
    });
  },

  "POST api/mobile/v1/friends": () => {
    accountEndpointMatrix(
      "POST /friends",
      friendsPost as Handler,
      { json: { username: "nobody_zz" } },
      // A fresh account has no username: sending is refused first (review NB3).
      400,
    );
    describe("POST /friends: isolation", () => {
      it("a blocked account's request is a missing-person 404 and writes nothing", async () => {
        const { a, d, names } = await socialWorld();
        const res = await call(friendsPost as Handler, {
          token: tokenFor(d.userId),
          json: { username: names.a },
        });
        expect(res.status).toBe(404);
        expect(
          await getTestPrisma().friendship.count({
            where: { OR: [{ userLow: d.userId }, { userHigh: d.userId }] },
          }),
        ).toBe(0);
        void a;
      });
    });
  },

  "DELETE api/mobile/v1/friends/[username]": () => {
    accountEndpointMatrix(
      "DELETE /friends/{username}",
      friendDelete as Handler,
      { method: "DELETE", params: { username: "nobody_zz" } },
      404,
    );
    describe("DELETE /friends/{username}: isolation", () => {
      it("a stranger can't end A's request to B", async () => {
        const { c, a, names } = await socialWorld();
        const res = await call(friendDelete as Handler, {
          token: tokenFor(c.userId),
          method: "DELETE",
          params: { username: names.a },
        });
        expect(res.status).toBe(404);
        expect(
          await getTestPrisma().friendship.count({
            where: { OR: [{ userLow: a.userId }, { userHigh: a.userId }] },
          }),
        ).toBe(1);
      });
    });
  },

  "POST api/mobile/v1/friends/[username]/accept": () => {
    accountEndpointMatrix(
      "POST /friends/{username}/accept",
      friendAccept as Handler,
      { params: { username: "nobody_zz" } },
      404,
    );
    describe("POST /friends/{username}/accept: isolation", () => {
      it("only the addressee accepts: a stranger and the requester get 404", async () => {
        const { a, c, names } = await socialWorld();
        for (const who of [c, a]) {
          const res = await call(friendAccept as Handler, {
            token: tokenFor(who.userId),
            params: { username: who === a ? names.b : names.a },
          });
          expect(res.status).toBe(404);
        }
        const row = await getTestPrisma().friendship.findFirstOrThrow({
          where: { OR: [{ userLow: a.userId }, { userHigh: a.userId }] },
        });
        expect(row.status).toBe("pending");
      });
    });
  },

  "POST api/mobile/v1/friends/[username]/decline": () => {
    accountEndpointMatrix(
      "POST /friends/{username}/decline",
      friendDecline as Handler,
      { params: { username: "nobody_zz" } },
      404,
    );
    describe("POST /friends/{username}/decline: isolation", () => {
      it("a stranger can't decline A's request to B", async () => {
        const { a, c, names } = await socialWorld();
        const res = await call(friendDecline as Handler, {
          token: tokenFor(c.userId),
          params: { username: names.a },
        });
        expect(res.status).toBe(404);
        expect(
          await getTestPrisma().friendship.count({
            where: { OR: [{ userLow: a.userId }, { userHigh: a.userId }] },
          }),
        ).toBe(1);
      });
    });
  },

  "POST api/mobile/v1/blocks": () => {
    accountEndpointMatrix(
      "POST /blocks",
      blocksPost as Handler,
      { json: { username: "nobody_zz" } },
      404,
    );
    describe("POST /blocks: isolation", () => {
      it("a block is the bearer's own row; it never touches others' relationships", async () => {
        const { a, c, names } = await socialWorld();
        const res = await call(blocksPost as Handler, {
          token: tokenFor(c.userId),
          json: { username: names.b },
        });
        expect(res.status).toBe(200);
        expect(
          await getTestPrisma().userBlock.count({
            where: { userId: c.userId },
          }),
        ).toBe(1);
        // A's request to B and A's invitation to B are untouched.
        expect(
          await getTestPrisma().friendship.count({
            where: { OR: [{ userLow: a.userId }, { userHigh: a.userId }] },
          }),
        ).toBe(1);
        expect(
          await getTestPrisma().shareInvitation.count({
            where: { userId: a.userId, status: "pending" },
          }),
        ).toBe(1);
      });
    });
  },

  "DELETE api/mobile/v1/blocks/[username]": () => {
    accountEndpointMatrix(
      "DELETE /blocks/{username}",
      blockDelete as Handler,
      { method: "DELETE", params: { username: "nobody_zz" } },
      404,
    );
    describe("DELETE /blocks/{username}: isolation", () => {
      it("a stranger can't lift A's block of D", async () => {
        const { a, c, names } = await socialWorld();
        const res = await call(blockDelete as Handler, {
          token: tokenFor(c.userId),
          method: "DELETE",
          params: { username: names.d },
        });
        expect(res.status).toBe(404);
        expect(
          await getTestPrisma().userBlock.count({
            where: { userId: a.userId },
          }),
        ).toBe(1);
      });
    });
  },

  "GET api/mobile/v1/social/counts": () => {
    accountEndpointMatrix("GET /social/counts", countsRoute as Handler);
    describe("GET /social/counts: isolation", () => {
      it("counts only what's addressed to the bearer", async () => {
        const { b, c } = await socialWorld();
        const asB = await call(countsRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect(asB.body).toEqual({
          pendingInvitations: 1,
          incomingRequests: 1,
        });
        const asC = await call(countsRoute as Handler, {
          token: tokenFor(c.userId),
        });
        expect(asC.body).toEqual({
          pendingInvitations: 0,
          incomingRequests: 0,
        });
      });
    });
  },

  /* ------------------------- Overload 2.0 B: your own profile's summary */

  "GET api/mobile/v1/me/profile-summary": () => {
    accountEndpointMatrix(
      "GET /me/profile-summary",
      profileSummaryRoute as Handler,
    );
    describe("GET /me/profile-summary: isolation", () => {
      it("answers the bearer's own summary only, with none of the other account's ids", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aSummary = await call(profileSummaryRoute as Handler, {
          token: tokenFor(a.userId),
        });
        expect(aSummary.status).toBe(200);
        expect(aSummary.body.counts).toEqual({
          workouts: 2,
          friends: 0,
          goalsReached: 0,
        });
        const bSummary = await call(profileSummaryRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect(bSummary.status).toBe(200);
        expect(bSummary.body).toEqual({
          counts: { workouts: 0, friends: 0, goalsReached: 0 },
          achievements: [],
          blockWorkouts: {},
          highlights: [],
        });
        const aWorkouts = (
          await getTestPrisma().loggedSession.findMany({
            where: { userId: a.userId },
            select: { id: true },
          })
        ).map((r) => r.id);
        await noIds(bSummary, ...aMarkers(a, plan), ...aWorkouts);
        // A's answer names A's own rows; B's never changes it.
        expect(aSummary.text).toContain(plan.meso.id);
        await noIds(aSummary, b.userId);
      });

      it("ignores any query or account id the request names", async () => {
        const { a, b } = await twoAccounts(lib);
        const own = await call(profileSummaryRoute as Handler, {
          token: tokenFor(b.userId),
        });
        const named = await call(profileSummaryRoute as Handler, {
          token: tokenFor(b.userId),
          query: `userId=${a.userId}&username=x&month=2026-01`,
        });
        expect(named.status).toBe(200);
        expect(named.body).toEqual(own.body);
      });
    });
  },

  "GET api/mobile/v1/invitations": () => {
    accountEndpointMatrix("GET /invitations", invitationsGet as Handler);
    describe("GET /invitations: isolation", () => {
      it("a stranger lists nothing; the recipient's list carries no ids", async () => {
        const { a, b, c, plan } = await socialWorld();
        const asC = await call(invitationsGet as Handler, {
          token: tokenFor(c.userId),
        });
        expect(asC.body).toEqual({ incoming: [], outgoing: [] });
        const asB = await call(invitationsGet as Handler, {
          token: tokenFor(b.userId),
        });
        expect(asB.body.incoming).toHaveLength(1);
        await noIds(asB, a.userId, b.userId, plan.session.id);
      });
    });
  },

  "POST api/mobile/v1/invitations": () => {
    accountEndpointMatrix(
      "POST /invitations",
      invitationsPost as Handler,
      {
        json: {
          username: "nobody_zz",
          kind: "template",
          sourceId: randomUUID(),
        },
      },
      // A fresh account has no username: sending is refused first (review NB3).
      400,
    );
    describe("POST /invitations: isolation", () => {
      it("another account's workout can't be sent: not found, nothing written", async () => {
        const { c, plan, names } = await socialWorld();
        const res = await call(invitationsPost as Handler, {
          token: tokenFor(c.userId),
          json: {
            username: names.b,
            kind: "template",
            sourceId: plan.session.id,
          },
        });
        expect(res.status).toBe(404);
        expect(
          await getTestPrisma().shareInvitation.count({
            where: { userId: c.userId },
          }),
        ).toBe(0);
      });
    });
  },

  "GET api/mobile/v1/invitations/[id]": () => {
    accountEndpointMatrix(
      "GET /invitations/{id}",
      invitationGet as Handler,
      { params: { id: randomUUID() } },
      404,
    );
    describe("GET /invitations/{id}: isolation", () => {
      it("only the recipient previews: a stranger and the sender get 404", async () => {
        const { a, b, c, invitationId } = await socialWorld();
        for (const who of [c, a]) {
          const res = await call(invitationGet as Handler, {
            token: tokenFor(who.userId),
            params: { id: invitationId },
          });
          expect(res.status).toBe(404);
        }
        const asB = await call(invitationGet as Handler, {
          token: tokenFor(b.userId),
          params: { id: invitationId },
        });
        expect(asB.status).toBe(200);
        await noIds(asB, a.userId, b.userId);
      });
    });
  },

  "DELETE api/mobile/v1/invitations/[id]": () => {
    accountEndpointMatrix(
      "DELETE /invitations/{id}",
      invitationDelete as Handler,
      { method: "DELETE", params: { id: randomUUID() } },
      404,
    );
    describe("DELETE /invitations/{id}: isolation", () => {
      it("only the sender withdraws: the recipient and a stranger get 404", async () => {
        const { b, c, invitationId } = await socialWorld();
        for (const who of [b, c]) {
          const res = await call(invitationDelete as Handler, {
            token: tokenFor(who.userId),
            method: "DELETE",
            params: { id: invitationId },
          });
          expect(res.status).toBe(404);
        }
        expect(
          (
            await getTestPrisma().shareInvitation.findUniqueOrThrow({
              where: { id: invitationId },
            })
          ).status,
        ).toBe("pending");
      });
    });
  },

  "POST api/mobile/v1/invitations/[id]/accept": () => {
    accountEndpointMatrix(
      "POST /invitations/{id}/accept",
      invitationAccept as Handler,
      {
        params: { id: randomUUID() },
        headers: { "Idempotency-Key": `k-${randomUUID()}` },
        json: { version: "0123456789abcdef" },
      },
      404,
    );
    describe("POST /invitations/{id}/accept: isolation", () => {
      it("a stranger can't accept B's invitation, and nothing is created for anyone", async () => {
        const { b, c, invitationId } = await socialWorld();
        const res = await call(invitationAccept as Handler, {
          token: tokenFor(c.userId),
          params: { id: invitationId },
          headers: { "Idempotency-Key": `k-${randomUUID()}` },
          json: {
            version: "0123456789abcdef",
            mesocycleId: null,
            dayOfWeek: null,
          },
        });
        expect(res.status).toBe(404);
        expect(
          await getTestPrisma().session.count({
            where: { userId: { in: [b.userId, c.userId] } },
          }),
        ).toBe(0);
        expect(
          (
            await getTestPrisma().shareInvitation.findUniqueOrThrow({
              where: { id: invitationId },
            })
          ).status,
        ).toBe("pending");
      });
    });
  },

  "POST api/mobile/v1/invitations/[id]/decline": () => {
    accountEndpointMatrix(
      "POST /invitations/{id}/decline",
      invitationDecline as Handler,
      { params: { id: randomUUID() } },
      404,
    );
    describe("POST /invitations/{id}/decline: isolation", () => {
      it("a stranger and the sender can't decline it", async () => {
        const { a, c, invitationId } = await socialWorld();
        for (const who of [c, a]) {
          const res = await call(invitationDecline as Handler, {
            token: tokenFor(who.userId),
            params: { id: invitationId },
          });
          expect(res.status).toBe(404);
        }
        expect(
          (
            await getTestPrisma().shareInvitation.findUniqueOrThrow({
              where: { id: invitationId },
            })
          ).status,
        ).toBe("pending");
      });
    });
  },

  "POST api/mobile/v1/shared/[code]/block": () => {
    accountEndpointMatrix(
      "POST /shared/{code}/block",
      sharedBlockRoute as Handler,
      {
        params: { code: "ZZZZZZZZZZZZZZZZZZZZ" },
        headers: { "Idempotency-Key": `k-${randomUUID()}` },
        json: { version: "0123456789abcdef" },
      },
      404,
    );
    describe("POST /shared/{code}/block: isolation", () => {
      it("B's import creates only B's draft; A's block is unchanged", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const share = await shareWorkout(a, {
          kind: "block",
          mesocycleId: plan.meso.id,
        });
        const aSnap = await snapshotAccount(a.userId);
        const preview = await call(sharedPreviewRoute as Handler, {
          token: tokenFor(b.userId),
          params: { code: share.code },
        });
        const { version } = preview.body;
        const res = await call(sharedBlockRoute as Handler, {
          token: tokenFor(b.userId),
          params: { code: share.code },
          headers: { "Idempotency-Key": `k-${randomUUID()}` },
          json: { version },
        });
        expect(res.status).toBe(200);
        const { mesocycleId } = res.body;
        expect(
          (
            await getTestPrisma().mesocycle.findUniqueOrThrow({
              where: { id: mesocycleId },
            })
          ).userId,
        ).toBe(b.userId);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });
    });
  },

  // Pitch 27C: the Plan Library. Another account's block is a 404 on every
  // route, and nothing of A's changes, whatever B sends.
  "GET api/mobile/v1/mesocycles": () => {
    accountEndpointMatrix("GET /mesocycles", libraryRoute as Handler);
    describe("GET /mesocycles: isolation", () => {
      it("lists only the acting account's blocks", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        await duplicateMesocycle(a, { sourceMesocycleId: plan.meso.id });
        const own = await activePlan(b, lib, "Bravo");
        const res = await call(libraryRoute as Handler, {
          token: tokenFor(b.userId),
        });
        expect(res.status).toBe(200);
        expect(res.body.active.id).toBe(own.meso.id);
        expect(res.body.drafts).toEqual([]);
        expect(res.body.archived).toEqual([]);
        expect(res.text).not.toContain(plan.meso.id);
        expect(res.text).not.toContain(a.userId);
      });
    });
  },
  "GET api/mobile/v1/mesocycles/[mesocycleId]": () => {
    accountEndpointMatrix(
      "GET /mesocycles/{id}",
      libraryBlockRoute as Handler,
      { params: { mesocycleId: randomUUID() } },
      404,
    );
    describe("GET /mesocycles/{id}: isolation", () => {
      it("B can't read A's active, draft, or archived block: a 404 like a missing one", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const draft = await duplicateMesocycle(a, {
          sourceMesocycleId: plan.meso.id,
        });
        const missing = await call(libraryBlockRoute as Handler, {
          token: tokenFor(b.userId),
          params: { mesocycleId: randomUUID() },
        });
        for (const mesocycleId of [plan.meso.id, draft.id, "not-a-uuid"]) {
          const res = await call(libraryBlockRoute as Handler, {
            token: tokenFor(b.userId),
            params: { mesocycleId },
          });
          expect(res.status).toBe(404);
          expect(res.body).toEqual(missing.body);
        }
      });
    });
  },
  "POST api/mobile/v1/mesocycles/[mesocycleId]/activate": () => {
    accountEndpointMatrix(
      "POST /mesocycles/{id}/activate",
      activateBlockRoute as Handler,
      {
        params: { mesocycleId: randomUUID() },
        headers: { "Idempotency-Key": `k-${randomUUID()}` },
        json: { expectedActiveId: null },
      },
      404,
    );
    describe("POST /mesocycles/{id}/activate: isolation", () => {
      it("B can't activate A's draft, even naming A's active block; nothing of A's changes", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const draft = await duplicateMesocycle(a, {
          sourceMesocycleId: plan.meso.id,
        });
        const aSnap = await snapshotAccount(a.userId);
        for (const expectedActiveId of [null, plan.meso.id]) {
          const res = await call(activateBlockRoute as Handler, {
            token: tokenFor(b.userId),
            params: { mesocycleId: draft.id },
            headers: { "Idempotency-Key": `k-${randomUUID()}` },
            json: { expectedActiveId, startDate: todayIso() },
          });
          expect(res.status).toBe(404);
        }
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });
    });
  },
  "POST api/mobile/v1/mesocycles/[mesocycleId]/duplicate": () => {
    accountEndpointMatrix(
      "POST /mesocycles/{id}/duplicate",
      duplicateBlockRoute as Handler,
      {
        params: { mesocycleId: randomUUID() },
        headers: { "Idempotency-Key": `k-${randomUUID()}` },
        json: {},
      },
      404,
    );
    describe("POST /mesocycles/{id}/duplicate: isolation", () => {
      it("B can't copy A's block into either account", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const aSnap = await snapshotAccount(a.userId);
        // B's own request stamps B's last-active day, so B is checked by
        // its blocks, not its whole snapshot.
        const bBlocks = await getTestPrisma().mesocycle.count({
          where: { userId: b.userId },
        });
        const res = await call(duplicateBlockRoute as Handler, {
          token: tokenFor(b.userId),
          params: { mesocycleId: plan.meso.id },
          headers: { "Idempotency-Key": `k-${randomUUID()}` },
          json: {},
        });
        expect(res.status).toBe(404);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
        expect(
          await getTestPrisma().mesocycle.count({
            where: { userId: b.userId },
          }),
        ).toBe(bBlocks);
      });
    });
  },
  "POST api/mobile/v1/mesocycles/[mesocycleId]/archive": () => {
    accountEndpointMatrix(
      "POST /mesocycles/{id}/archive",
      archiveBlockRoute as Handler,
      {
        params: { mesocycleId: randomUUID() },
        headers: { "Idempotency-Key": `k-${randomUUID()}` },
        json: {},
      },
      404,
    );
    describe("POST /mesocycles/{id}/archive: isolation", () => {
      it("B can't archive A's draft", async () => {
        const { a, b, plan } = await twoAccounts(lib);
        const draft = await duplicateMesocycle(a, {
          sourceMesocycleId: plan.meso.id,
        });
        const aSnap = await snapshotAccount(a.userId);
        const res = await call(archiveBlockRoute as Handler, {
          token: tokenFor(b.userId),
          params: { mesocycleId: draft.id },
          headers: { "Idempotency-Key": `k-${randomUUID()}` },
          json: {},
        });
        expect(res.status).toBe(404);
        expect(await snapshotAccount(a.userId)).toEqual(aSnap);
      });
    });
  },
};

// The unknown-path 404, one case per method.
for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"] as const) {
  CASES[`${method} api/mobile/[[...path]]`] = () =>
    describe(`${method} unknown /api/mobile path`, () => {
      it("is a JSON 404 with no data, token or not", async () => {
        const { a } = await twoAccounts(lib);
        for (const token of [null, tokenFor(a.userId)]) {
          // The bare /api/mobile path too (optional catch-all): no segments.
          const bare = await catchAll[method](
            new Request("http://localhost/api/mobile", {
              method,
              headers: token ? { authorization: `Bearer ${token}` } : {},
            }),
            { params: Promise.resolve({}) },
          );
          expect(bare.status).toBe(404);
          const res = await catchAll[method](
            new Request("http://localhost/api/mobile/v1/nope", {
              method,
              headers: token ? { authorization: `Bearer ${token}` } : {},
            }),
            { params: Promise.resolve({ path: ["v1", "nope"] }) },
          );
          expect(res.status).toBe(404);
          expect(await res.json()).toEqual({
            error: { code: "not_found", message: expect.any(String) },
          });
        }
      });
    });
}

for (const endpoint of MOBILE_ENDPOINTS) CASES[endpointKey(endpoint)]?.();

describe("endpoint coverage", () => {
  it("every registered endpoint has isolation cases", () => {
    const missing = MOBILE_ENDPOINTS.map(endpointKey).filter((k) => !CASES[k]);
    expect(missing).toEqual([]);
  });
});
