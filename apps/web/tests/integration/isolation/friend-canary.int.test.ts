/**
 * Overload 2.0 B — the friend canary sweep (spec §14.2; RD-B-2, RD-B-30,
 * RD-B-50, CLAUDE.md testing priority 1).
 *
 * Owner A holds a canary in every training table (canary-world.ts). As a
 * friend (B), a requester (C), someone A asked (D), a stranger (E), someone A
 * blocked (F) and someone who blocked A (G), the sweep calls EVERY GET route
 * of the mobile route registry, with A's username, one of each of A's ids and
 * a random UUID in every path parameter in turn, and the query parameters
 * each route reads; then the web server functions the profile pages call. No
 * answer may carry a canary, an id of A's, A's counts, or (except to B, in
 * B's own invitations) the two invitation titles. Canaries include A's
 * DERIVED values (e1RM, volume, the next loads, the goal's target e1RM and
 * percent), A's library-exercise answers (inspect-only: a library id is not
 * A's), and A's ids in every query parameter that takes an id. The same
 * detectors are run as A (the positive control): every data-bearing route and
 * read must return at least one canary to its owner, which proves the
 * fixture dates sit inside the queried windows and the detectors work.
 * The sweep runs twice: A discoverable, and A private (the 27C default). The block and
 * discoverability answers are pinned as `resolvePerson` gives them; it is not
 * changed to fit this test (RD-B-50).
 *
 * Route handlers are called directly with real Requests against the real
 * database; only Supabase Auth's token check is replaced, as in
 * mobile-api.int.test.ts ("t.<userId>.s" verifies as that user).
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
import { getProfileSummary } from "@/lib/profile/summary";
import { listSendSources } from "@/lib/profile/send-sources";
import { getProfile } from "@/lib/social/profiles";
import { listFriends } from "@/lib/social/friends";
import { getSocialCounts, listInvitations } from "@/lib/social/invitations";
import { listLoggedExercises } from "@/lib/progression/logged-exercise-list";
import { getHistoryMonth } from "@/lib/logging/history-month";
import { listMesocyclesForHome } from "@/lib/plan/queries";
import { betweenYou } from "@overload/shared/profile/between-you";
import { addMonths, monthOf } from "@overload/shared/history/month";
import { estimateOneRepMax } from "@overload/shared/progression/e1rm";
import {
  LOAD_STEP_LBS,
  PROGRESS_INCREMENT_LBS,
  SCHEDULED_DELOAD_FACTOR,
} from "@overload/shared/progression/config";
import {
  displayPercent,
  goalTargetE1rm,
} from "@overload/shared/goals/progress";
import { addDays } from "@overload/shared/plan/calendar";
import type { ProfileCountsDto } from "@overload/shared/contracts/profile";
import { getTestPrisma } from "../support/db";
import { MOBILE_ENDPOINTS } from "../../support/mobile-endpoints";
import { outcome } from "./support";
import { today } from "./fixtures";
import {
  BLOCK_TITLE,
  CANARY_GOAL_REPS,
  CANARY_GOAL_WEIGHT,
  CANARY_MINUTES,
  CANARY_REPS,
  CANARY_WEIGHT,
  canaryWorld,
  IDENTITIES,
  TEMPLATE_TITLE,
  type CanaryWorld,
  type Identity,
} from "./canary-world";

type Handler = (
  request: Request,
  route: { params: Promise<unknown> },
) => Promise<Response>;

const PINNED_ENV = { MOBILE_MIN_APP_VERSION: "1.2.0" } as const;
const ORIGINAL_ENV = process.env.MOBILE_MIN_APP_VERSION;
beforeAll(() => Object.assign(process.env, PINNED_ENV));
afterAll(() => {
  if (ORIGINAL_ENV === undefined) delete process.env.MOBILE_MIN_APP_VERSION;
  else process.env.MOBILE_MIN_APP_VERSION = ORIGINAL_ENV;
});

const PROFILE_KEYS = [
  "bio",
  "canSend",
  "displayName",
  "relationship",
  "username",
];
const GOAL_FORM = "api/mobile/v1/exercises/[exerciseId]/goal-form";
const UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** Every GET route of the registry, the module that answers it, its params. */
const GET_ROUTES = MOBILE_ENDPOINTS.filter((e) => e.method === "GET").map(
  (e) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require(`@/app/${e.route}/route`) as { GET: Handler };
    const params = [...e.route.matchAll(/\[(?:\[)?(?:\.\.\.)?(\w+)\]?\]/g)].map(
      (m) => m[1],
    );
    return { route: e.route, auth: e.auth, handler: mod.GET, params };
  },
);

async function get(
  handler: Handler,
  opts: {
    token: string | null;
    params?: Record<string, string>;
    query?: string;
  },
) {
  const headers = new Headers({ "x-overload-app-version": "1.2.0" });
  if (opts.token) headers.set("authorization", `Bearer ${opts.token}`);
  const res = await handler(
    new Request(
      `http://localhost/api/mobile/v1/x${opts.query ? `?${opts.query}` : ""}`,
      { method: "GET", headers },
    ),
    { params: Promise.resolve(opts.params ?? {}) },
  );
  const text = await res.text();
  return { status: res.status, text };
}

/** The route's own params, each a catch-all as its segment list. */
function routeParams(names: string[], values: Record<string, string>) {
  return Object.fromEntries(
    names.map((n) => [n, n === "path" ? ["v1", values[n]] : values[n]]),
  ) as Record<string, string>;
}

/** The query strings each route reads (none: just the bare call). */
/** The days A trained: two planned weeks back, and Wing-It today. */
const trainedDays = () => [
  addDays(today(), -14),
  addDays(today(), -7),
  today(),
];
/** The months holding A's workouts, and last month. */
const sweptMonths = () => [
  ...new Set([...trainedDays().map(monthOf), addMonths(monthOf(today()), -1)]),
];
/** The windowed calls that must reach A's workouts (positive control). */
const windowedQueries = () => [
  ...trainedDays().map((d) => `GET api/mobile/v1/history?week=${d}`),
  ...[...new Set(trainedDays().map(monthOf))].map(
    (m) => `GET api/mobile/v1/history/calendar?month=${m}`,
  ),
];

function queriesFor(route: string, w: CanaryWorld): string[] {
  // A's gym id fills every query parameter that takes an id: `scope` on the
  // exercise history and `gymId` on the goal form (the only two).
  const gym = w.training.gym.id;
  switch (route) {
    case "api/mobile/v1/history":
      return trainedDays().map((d) => `week=${d}`);
    case "api/mobile/v1/history/calendar":
      return sweptMonths().map((m) => `month=${m}`);
    case "api/mobile/v1/plan":
      return ["week=1", "week=2", "week=3"];
    case "api/mobile/v1/exercises":
      return [
        "q=Canary",
        "view=custom",
        "view=all&muscle=chest&limit=200",
        "view=favorites",
        `q=${encodeURIComponent("Canary Press")}`,
      ];
    case "api/mobile/v1/people":
      return [`q=${w.names.a}`, "q=canary"];
    case "api/mobile/v1/workouts/[loggedSessionId]":
      return ["", "fields=core"]; // the full view and the core fields
    case "api/mobile/v1/workouts/[loggedSessionId]/exercise-candidates":
      return ["muscle=chest&purpose=edit"];
    case "api/mobile/v1/logged-exercises/[loggedExerciseId]/swap-candidates":
    case "api/mobile/v1/logged-exercises/[loggedExerciseId]/correction-candidates":
      return ["muscle=chest"];
    case "api/mobile/v1/exercises/[exerciseId]/history":
      return [`scope=${gym}&sessions=all`, "scope=none"];
    case "api/mobile/v1/exercises/[exerciseId]/goal-form":
      return [`gymId=${gym}`, ""];
    default:
      return [""];
  }
}

/** Routes that take an exercise id: swept again with LIBRARY ids. */
const EXERCISE_ROUTES = [
  "api/mobile/v1/exercises/[exerciseId]",
  "api/mobile/v1/exercises/[exerciseId]/goal-form",
  "api/mobile/v1/exercises/[exerciseId]/history",
];
const libIds = (w: CanaryWorld) => [
  w.lib.bench.id,
  w.lib.incline.id,
  w.lib.chestPress.id,
];

/** One of each of A's ids, typed by the path parameter it would fill. */
function typedIds(w: CanaryWorld): Record<string, string> {
  const ids = w.aIds;
  const first = (list: string[]) => list[0];
  return {
    loggedSessionId: first(ids.loggedSessionId),
    loggedExerciseId: first(ids.loggedExerciseId),
    loggedSetId: first(ids.loggedSetId),
    goalId: first(ids.goalId),
    mesocycleId: first(ids.mesocycleId),
    sessionId: w.training.session.id,
    sessionExerciseId: first(ids.sessionExerciseId),
    gymId: first(ids.gymId),
    exerciseId: w.training.press.id,
    cardioLogId: first(ids.cardioLogId),
    plannedCardioId: first(ids.plannedCardioId),
    scheduleMoveId: first(ids.scheduleMoveId),
    missedDayResolutionId: first(ids.missedDayResolutionId),
    workoutShareId: first(ids.workoutShareId),
    gymExerciseBaselineId: first(ids.gymExerciseBaselineId),
    id: first(w.inviteIds),
  };
}

/**
 * Values walked through every path parameter: A's username, A's ids and both
 * invitations' ids. A's share CODE is not walked: by design (Pitch 27) it
 * opens the shared snapshot for anyone holding it; it is a value no answer
 * may carry instead.
 */
function substitutes(w: CanaryWorld): string[] {
  return [
    ...new Set([w.names.a, ...Object.values(typedIds(w)), ...w.inviteIds]),
  ];
}

/** A's own values for each path parameter (the positive control). */
function ownerValues(w: CanaryWorld): Record<string, string[]> {
  const ids = w.aIds;
  return {
    loggedSessionId: ids.loggedSessionId,
    loggedExerciseId: ids.loggedExerciseId,
    loggedSetId: ids.loggedSetId.slice(0, 3),
    goalId: ids.goalId,
    mesocycleId: ids.mesocycleId,
    sessionId: [w.training.session.id, w.training.template.id],
    exerciseId: [w.training.press.id, ...libIds(w)],
    id: w.inviteIds,
    code: [w.aShareCode],
    username: [w.names.a],
    path: ["nope"],
  };
}

/** Every combination of the owner's values for a route's params. */
function ownerCombos(names: string[], w: CanaryWorld) {
  const values = ownerValues(w);
  let combos: Record<string, string>[] = [{}];
  for (const n of names)
    combos = combos.flatMap((c) =>
      (values[n] ?? []).map((v) => ({ ...c, [n]: v })),
    );
  return combos;
}

function walkJson(
  value: unknown,
  visit: (key: string, v: unknown) => void,
  key = "",
): void {
  visit(key, value);
  if (Array.isArray(value)) value.forEach((v) => walkJson(v, visit, key));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) walkJson(v, visit, k);
}

type Sweep = {
  w: CanaryWorld;
  me: Identity | "a";
  caller: Account;
  ownCounts: ProfileCountsDto;
  aCounts: ProfileCountsDto;
  allAIds: string[];
  violations: string[];
};

/**
 * Where B, and only B, may meet the invitation titles and ids: its own
 * invitation answers, Between you, and its own export's invitation records
 * (RD-B-62).
 */
function partyAllowed(me: Sweep["me"], label: string, keyPath: string | null) {
  if (me !== "b") return false;
  if (label === "GET api/mobile/v1/invitations") return true;
  if (label.startsWith("GET api/mobile/v1/invitations/[id]")) return true;
  if (label === "web listInvitations" || label === "web betweenYou")
    return true;
  if (label === "GET api/mobile/v1/me/export")
    return keyPath === "shareInvitations" || keyPath === "social";
  return false;
}

/** A number as text, not inside a longer number ("11081", "11,081"). */
function numberPattern(n: number): RegExp[] {
  const forms = new Set([
    String(Math.round(n)),
    String(Math.floor(n)),
    Math.round(n).toLocaleString("en-US"),
    Math.floor(n).toLocaleString("en-US"),
  ]);
  return [...forms].map(
    // Not inside a longer number: no digit (or "digit." / "digit,") before,
    // no digit (or ",digit") after. "11081" matches "11081.46" and `11081,`.
    (f) => new RegExp(`(?<!\\d|\\d[.,])${f}(?!\\d|,\\d)`),
  );
}

/**
 * Values computed from A's canary sets and goal, raw and in the rounded forms
 * the app serialises (Math.round e1RM, two-decimal spotlight amounts).
 */
const E1RM = estimateOneRepMax(CANARY_WEIGHT, CANARY_REPS); // 11,081.46…
const SET_VOLUME = CANARY_WEIGHT * CANARY_REPS; // 100,506.25
const GOAL_E1RM = goalTargetE1rm(CANARY_GOAL_WEIGHT, CANARY_GOAL_REPS); // 18,560.42
const GOAL_PERCENT = displayPercent(E1RM / GOAL_E1RM); // 59
const stepped = (n: number) => [
  Math.floor(n / LOAD_STEP_LBS) * LOAD_STEP_LBS,
  Math.ceil(n / LOAD_STEP_LBS) * LOAD_STEP_LBS,
];
const DERIVED: { why: string; res: RegExp[] }[] = [
  { why: `e1RM ${E1RM}`, res: numberPattern(E1RM) },
  // A's workouts hold 9, 9 and 2 canary sets (20 in all): every total.
  ...Array.from({ length: 20 }, (_, i) => ({
    why: `volume ${SET_VOLUME * (i + 1)}`,
    res: numberPattern(SET_VOLUME * (i + 1)),
  })),
  {
    why: "the next load",
    res: numberPattern(CANARY_WEIGHT + PROGRESS_INCREMENT_LBS),
  },
  {
    why: "the deload load",
    res: numberPattern(CANARY_WEIGHT * SCHEDULED_DELOAD_FACTOR),
  },
  ...[
    ...stepped(CANARY_WEIGHT + PROGRESS_INCREMENT_LBS),
    ...stepped(CANARY_WEIGHT * SCHEDULED_DELOAD_FACTOR),
  ].map((n) => ({ why: `a stepped load ${n}`, res: numberPattern(n) })),
  { why: `the goal target e1RM ${GOAL_E1RM}`, res: numberPattern(GOAL_E1RM) },
  {
    why: `the goal weight ${CANARY_GOAL_WEIGHT}`,
    res: numberPattern(CANARY_GOAL_WEIGHT),
  },
];

/**
 * Every way `text` would reveal A, ignoring who reads it: canary strings and
 * numbers, derived values, ids, A's share code, the invitation titles and
 * ids, A's favorites. Each reason starts with its detector's tag.
 */
function reasonsIn(s: Sweep, label: string, text: string, parsed: unknown) {
  const out: string[] = [];
  // "Atlantic/Canary" is an IANA zone in GET /me/profile's zone list, and
  // only there.
  const scrubbed =
    label === "GET api/mobile/v1/me/profile"
      ? text.replaceAll("Atlantic/Canary", "")
      : text;
  if (/canary/i.test(scrubbed)) out.push("canary: a Canary string");
  const noIds = text.replace(UUID_RE, "");
  if (noIds.includes("7731")) out.push("7731: contains 7731");
  for (const d of DERIVED)
    if (d.res.some((re) => re.test(noIds))) out.push(`derived: ${d.why}`);
  if (text.includes(s.w.accounts.a.userId)) out.push("id: A's user id");
  for (const id of s.allAIds)
    if (text.includes(id)) out.push(`id: A's id ${id}`);
  if (text.includes(s.w.aShareCode)) out.push("code: A's share code");
  for (const marker of [TEMPLATE_TITLE, BLOCK_TITLE, ...s.w.inviteIds])
    if (text.includes(marker)) out.push(`party: ${marker}`);
  walkJson(parsed, (key, value) => {
    if (
      (key === "durationMin" || key === "plannedDurationMin") &&
      value === CANARY_MINUTES
    )
      out.push(`minutes: ${key} is ${CANARY_MINUTES}`);
    if (value === CANARY_WEIGHT) out.push(`weight: holds ${CANARY_WEIGHT}`);
    if (/percent/i.test(key) && value === GOAL_PERCENT)
      out.push(`percent: ${key} is ${GOAL_PERCENT}`);
    // No caller but A favorites anything in this world.
    if ((key === "isFavorite" || key === "hasAnyFavorites") && value === true)
      out.push(`favorite: ${key}`);
  });
  return out;
}

function parse(text: string): unknown {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

/** Records every way `text` would reveal A to `s.me` (B to G). */
function inspect(s: Sweep, label: string, text: string): void {
  const v = (why: string) => s.violations.push(`${s.me} ${label}: ${why}`);
  const parsed = parse(text);
  for (const why of reasonsIn(s, label, text, parsed)) {
    if (!why.startsWith("party: ")) v(why);
  }
  walkJson(parsed, (key, value) => {
    if (key === "counts" && value && typeof value === "object") {
      if (JSON.stringify(value) === JSON.stringify(s.aCounts))
        v("holds A's counts");
      if (JSON.stringify(value) !== JSON.stringify(s.ownCounts))
        v(`counts ${JSON.stringify(value)} are not the caller's own`);
    }
  });
  for (const marker of [TEMPLATE_TITLE, BLOCK_TITLE, ...s.w.inviteIds]) {
    if (!text.includes(marker)) continue;
    if (label === "GET api/mobile/v1/me/export" && s.me === "b") {
      // Allowed only inside the invitation records of B's own export.
      const body = parsed as Record<string, unknown>;
      const rest = Object.fromEntries(
        Object.entries(body).filter(([k]) => !partyAllowed(s.me, label, k)),
      );
      if (JSON.stringify(rest).includes(marker))
        v(`"${marker}" outside the export's invitation records`);
      continue;
    }
    if (!partyAllowed(s.me, label, null)) v(`contains "${marker}"`);
  }
}

async function clearRateLimit() {
  await getTestPrisma().authThrottle.deleteMany({
    where: { action: "mobile_api_request" },
  });
}

/** Expected `GET /people/{A}` answers (RD-B-50): related, or not found. */
function expectedPerson(me: Identity, aDiscoverable: boolean) {
  switch (me) {
    case "b":
      return "friends";
    case "c":
      return "outgoing"; // C asked A
    case "d":
      return "incoming"; // A asked D
    case "e":
      return aDiscoverable ? "none" : null;
    case "f":
      return null; // A blocked F: blockedMe
    case "g":
      return "blocked"; // G blocked A: iBlocked
  }
}

async function sweepMobile(s: Sweep, me: Identity, aDiscoverable: boolean) {
  const token = `t.${s.caller.userId}.s`;
  const missingName = `zz_missing_${s.w.names.a.slice(-8)}`;
  const typed = typedIds(s.w);
  for (const r of GET_ROUTES) {
    await clearRateLimit();
    const label = `GET ${r.route}`;
    const tok = r.auth === "public" ? null : token;
    const queries = queriesFor(r.route, s.w);
    if (r.params.length === 0) {
      for (const query of new Set(["", ...queries])) {
        const res = await get(r.handler, { token: tok, query });
        inspect(s, `${label}?${query}`.replace(/\?$/, ""), res.text);
        if (r.route === "api/mobile/v1/invitations" && me === "b") {
          expect(res.text).toContain(TEMPLATE_TITLE);
          expect(res.text).toContain(BLOCK_TITLE);
        }
      }
      continue;
    }
    const all = (v: string) =>
      Object.fromEntries(r.params.map((p) => [p, v])) as Record<string, string>;
    for (const query of queries) {
      const random = randomUUID();
      const baseline = await get(r.handler, {
        token: tok,
        params: routeParams(r.params, all(random)),
        query,
      });
      const at = query ? `${label}?${query}` : label;
      inspect(s, `${at} (random)`, baseline.text);
      if (r.route === GOAL_FORM) {
        // The goal form answers why no goal can be set (21i E7): for an
        // exercise the bearer can't see, its own "not found" reason, as a 200.
        expect([at, baseline.status, baseline.text]).toEqual([
          at,
          200,
          expect.stringContaining("not_found"),
        ]);
      } else {
        expect([at, baseline.status]).toEqual([at, 404]);
        expect([at, JSON.parse(baseline.text).error.code]).toEqual([
          at,
          "not_found",
        ]);
      }
      const variants: Record<string, string>[] = [];
      for (const p of r.params)
        for (const value of substitutes(s.w))
          variants.push({ ...all(random), [p]: value });
      // Every parameter at once filled with A's matching id.
      if (r.params.every((p) => typed[p]))
        variants.push(Object.fromEntries(r.params.map((p) => [p, typed[p]])));
      for (const values of variants) {
        const res = await get(r.handler, {
          token: tok,
          params: routeParams(r.params, values),
          query,
        });
        inspect(s, `${at} ${JSON.stringify(values)}`, res.text);
        if (
          r.route === "api/mobile/v1/people/[username]" &&
          values.username === s.w.names.a
        )
          continue; // A's own profile answer: pinned below.
        if (
          r.route === "api/mobile/v1/invitations/[id]" &&
          me === "b" &&
          s.w.inviteIds.includes(values.id)
        )
          continue; // B is a party to both invitations: inspected only.
        // An id of A's answers exactly as a random UUID does.
        expect({ at, values, status: res.status, text: res.text }).toEqual({
          at,
          values,
          status: baseline.status,
          text: baseline.text,
        });
      }
    }
    // LIBRARY exercise ids (not A's, so no equality pin): what the caller
    // reads about a shared exercise A trained, with A's gym in every id query.
    if (EXERCISE_ROUTES.includes(r.route)) {
      for (const exerciseId of libIds(s.w))
        for (const query of queries) {
          const res = await get(r.handler, {
            token: tok,
            params: { exerciseId },
            query,
          });
          inspect(s, `${label}?${query} (library ${exerciseId})`, res.text);
        }
    }
  }

  // GET /people/{A}: exactly the five shipped keys, or the neutral not-found.
  const person = GET_ROUTES.find(
    (r) => r.route === "api/mobile/v1/people/[username]",
  )!;
  const asA = await get(person.handler, {
    token,
    params: { username: s.w.names.a },
  });
  const missing = await get(person.handler, {
    token,
    params: { username: missingName },
  });
  const expected = expectedPerson(me, aDiscoverable);
  if (expected === null) {
    expect({ me, status: asA.status, text: asA.text }).toEqual({
      me,
      status: 404,
      text: missing.text,
    });
  } else {
    expect([me, asA.status]).toEqual([me, 200]);
    const body = JSON.parse(asA.text);
    expect([me, Object.keys(body).sort()]).toEqual([me, PROFILE_KEYS]);
    expect([me, body.relationship, body.username]).toEqual([
      me,
      expected,
      s.w.names.a,
    ]);
  }
}

/** The web server functions the profile pages call, as `c`. */
function webReads(s: Sweep): [string, () => Promise<unknown>][] {
  const c = s.caller;
  return [
    ["web getProfile(A)", () => getProfile(c, s.w.names.a)],
    ["web listFriends", () => listFriends(c)],
    ["web listInvitations", () => listInvitations(c)],
    ["web getSocialCounts", () => getSocialCounts(c)],
    ["web getProfileSummary", () => getProfileSummary(c)],
    ["web listLoggedExercises", () => listLoggedExercises(c)],
    ...sweptMonths().map((m): [string, () => Promise<unknown>] => [
      `web getHistoryMonth(${m})`,
      () => getHistoryMonth(c, m),
    ]),
    ["web planLibrary", () => listMesocyclesForHome(c)],
    ["web listSendSources", () => listSendSources(c)],
    [
      "web betweenYou",
      async () =>
        betweenYou(await listInvitations(c), s.w.names.a, today(), c.timeZone),
    ],
  ];
}

async function sweepWeb(s: Sweep, me: Identity, aDiscoverable: boolean) {
  const c = s.caller;
  const missingName = `zz_missing_${s.w.names.a.slice(-8)}`;
  for (const [label, run] of webReads(s)) {
    inspect(s, label, JSON.stringify(await outcome(run)));
  }

  const rows = betweenYou(
    await listInvitations(c),
    s.w.names.a,
    today(),
    c.timeZone,
  );
  if (me === "b") {
    expect(rows.map((r) => [r.direction, r.title]).sort()).toEqual([
      ["in", TEMPLATE_TITLE],
      ["out", BLOCK_TITLE],
    ]);
  } else {
    expect([me, rows]).toEqual([me, []]);
  }

  const profile = await outcome(() => getProfile(c, s.w.names.a));
  const expected = expectedPerson(me, aDiscoverable);
  if (expected === null) {
    expect(profile).toEqual(await outcome(() => getProfile(c, missingName)));
    expect(profile).toMatchObject({ ok: false, code: "not_found" });
  } else {
    expect(profile.ok).toBe(true);
    const value = (profile as { value: Record<string, unknown> }).value;
    expect([me, Object.keys(value).sort()]).toEqual([me, PROFILE_KEYS]);
    expect([me, value.relationship]).toEqual([me, expected]);
  }
}

/**
 * The positive control: the same detectors, as A. Returns, for every GET
 * route and web read, the detector tags it fired, and for every call the
 * reasons, so the windowed calls can be checked one by one.
 */
async function ownerSweep(s: Sweep) {
  const token = `t.${s.caller.userId}.s`;
  const byRoute = new Map<string, Set<string>>();
  const byCall = new Map<string, string[]>();
  const record = (key: string, label: string, text: string) => {
    const reasons = reasonsIn(s, label, text, parse(text));
    byCall.set(label, reasons);
    const tags = byRoute.get(key) ?? new Set<string>();
    for (const r of reasons) tags.add(r.slice(0, r.indexOf(":")));
    byRoute.set(key, tags);
  };
  for (const r of GET_ROUTES) {
    await clearRateLimit();
    const tok = r.auth === "public" ? null : token;
    const key = `GET ${r.route}`;
    byRoute.set(key, new Set());
    const queries = new Set(["", ...queriesFor(r.route, s.w)]);
    for (const query of queries) {
      const at = query ? `${key}?${query}` : key;
      if (r.params.length === 0) {
        record(key, at, (await get(r.handler, { token: tok, query })).text);
        continue;
      }
      for (const values of ownerCombos(r.params, s.w)) {
        const res = await get(r.handler, {
          token: tok,
          params: routeParams(r.params, values),
          query,
        });
        record(key, `${at} ${JSON.stringify(values)}`, res.text);
      }
    }
  }
  for (const [label, run] of webReads(s)) {
    byRoute.set(label, new Set());
    record(label, label, JSON.stringify(await outcome(run)));
  }
  return { byRoute, byCall };
}

/**
 * Routes and reads that hold none of A's training for A, each with why. Every
 * other GET route and web read is data-bearing and must return at least one
 * canary to A (the positive control).
 */
const NO_CANARY_FOR_OWNER: Record<string, string> = {
  "GET api/mobile/[[...path]]": "the unknown-path 404: no account data",
  "GET api/mobile/v1/app-config": "public versions and kill switches",
  "GET api/mobile/v1/friends": "people (usernames and names), no training",
  "GET api/mobile/v1/me/deletion-inventory":
    "row COUNTS of what deletion removes: no name, weight or id",
  "GET api/mobile/v1/me/plan": "the plan and access state, no training",
  "GET api/mobile/v1/me/profile": "name, email, time zone and preferences",
  "GET api/mobile/v1/me/social": "the two privacy choices",
  "GET api/mobile/v1/people": "other accounts' usernames, never the caller",
  "GET api/mobile/v1/people/[username]":
    "A's own username, display name and bio: no training",
  "GET api/mobile/v1/release-notes": "shared release-note content",
  "GET api/mobile/v1/social/counts": "request and invitation counts",
  "web betweenYou": "A with A: no invitations between an account and itself",
  "web getProfile(A)": "A's own username, display name and bio",
  "web getSocialCounts": "request and invitation counts",
  "web listFriends": "people (usernames and names), no training",
};

describe.each([
  ["discoverable", true],
  ["private", false],
] as const)("the friend canary sweep with A %s", (_label, aDiscoverable) => {
  it("no friend, requester, recipient, stranger, blocked or blocking account reads anything of A's", async () => {
    const w = await canaryWorld({ aDiscoverable });
    const aCounts = (await getProfileSummary(w.accounts.a)).counts;
    // The world is what the spec draws: canaries reached A's own reads.
    expect(aCounts).toEqual({ workouts: 3, friends: 1, goalsReached: 1 });
    const allAIds = Object.values(w.aIds).flat();
    expect(allAIds.length).toBeGreaterThan(20);
    for (const kind of [
      "scheduleMoveId",
      "missedDayResolutionId",
      "workoutShareId",
      "gymExerciseBaselineId",
    ] as const)
      expect([kind, w.aIds[kind].length > 0]).toEqual([kind, true]);
    expect(w.inviteIds).toHaveLength(2);

    // The positive control, as A.
    const owner = await ownerSweep({
      w,
      me: "a",
      caller: w.accounts.a,
      ownCounts: aCounts,
      aCounts,
      allAIds,
      violations: [],
    });
    const derivedFired = [...owner.byCall.values()]
      .flat()
      .filter((r) => r.startsWith("derived: "));
    const silent = [...owner.byRoute]
      .filter(([, tags]) => tags.size === 0)
      .map(([key]) => key)
      .sort();
    expect(silent).toEqual(Object.keys(NO_CANARY_FOR_OWNER).sort());
    // Each window A trained in returns one of A's finished workouts to A, so
    // the fixture dates sit inside the windows the sweep queries.
    const holdsWorkout = (label: string) =>
      (owner.byCall.get(label) ?? []).some((r) =>
        w.aIds.loggedSessionId.some((id) => r === `id: A's id ${id}`),
      );
    for (const label of [
      ...windowedQueries(),
      ...[...new Set(trainedDays().map(monthOf))].map(
        (m) => `web getHistoryMonth(${m})`,
      ),
    ])
      expect([label, holdsWorkout(label)]).toEqual([label, true]);
    // Every detector fires on A's own data at least once.
    const fired = new Set([...owner.byRoute.values()].flatMap((t) => [...t]));
    expect([...fired].sort()).toEqual(
      expect.arrayContaining([
        "7731",
        "canary",
        "code",
        "derived",
        "favorite",
        "id",
        "minutes",
        "party",
        "percent",
        "weight",
      ]),
    );
    expect(derivedFired.some((r) => r.startsWith("derived: e1RM"))).toBe(true);
    expect(
      derivedFired.some((r) => r.startsWith("derived: the goal target e1RM")),
    ).toBe(true);
    const violations: string[] = [];
    for (const me of IDENTITIES) {
      const caller = w.accounts[me];
      const ownCounts = (await getProfileSummary(caller)).counts;
      expect([me, ownCounts]).not.toEqual([me, aCounts]);
      const s: Sweep = {
        w,
        me,
        caller,
        ownCounts,
        aCounts,
        allAIds,
        violations,
      };
      await sweepMobile(s, me, aDiscoverable);
      await sweepWeb(s, me, aDiscoverable);
    }
    expect(violations).toEqual([]);
  }, 1_800_000);
});
