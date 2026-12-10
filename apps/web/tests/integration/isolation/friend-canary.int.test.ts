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
 * B's own invitations) the two invitation titles. The sweep runs twice: A
 * discoverable, and A private (the 27C default). The block and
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
import { addDays } from "@overload/shared/plan/calendar";
import type { ProfileCountsDto } from "@overload/shared/contracts/profile";
import { getTestPrisma } from "../support/db";
import { MOBILE_ENDPOINTS } from "../../support/mobile-endpoints";
import { outcome } from "./support";
import { today } from "./fixtures";
import {
  BLOCK_TITLE,
  CANARY_MINUTES,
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
function queriesFor(route: string, w: CanaryWorld): string[] {
  const thisMonth = monthOf(today());
  const gym = w.training.gym.id;
  switch (route) {
    case "api/mobile/v1/history":
      return [`week=${addDays(today(), -7)}`, `week=${addDays(today(), -14)}`];
    case "api/mobile/v1/history/calendar":
      return [`month=${thisMonth}`, `month=${addMonths(thisMonth, -1)}`];
    case "api/mobile/v1/plan":
      return ["week=1", "week=2", "week=3"];
    case "api/mobile/v1/exercises":
      return [
        "q=Canary",
        "view=custom",
        "view=all&muscle=chest&limit=200",
        `q=${encodeURIComponent("Canary Press")}`,
      ];
    case "api/mobile/v1/people":
      return [`q=${w.names.a}`, "q=canary"];
    case "api/mobile/v1/workouts/[loggedSessionId]":
      return ["fields=core"];
    case "api/mobile/v1/workouts/[loggedSessionId]/exercise-candidates":
      return ["muscle=chest&purpose=edit"];
    case "api/mobile/v1/logged-exercises/[loggedExerciseId]/swap-candidates":
    case "api/mobile/v1/logged-exercises/[loggedExerciseId]/correction-candidates":
      return ["muscle=chest"];
    case "api/mobile/v1/exercises/[exerciseId]/history":
      return [`gymId=${gym}&scope=all&sessions=all`];
    case "api/mobile/v1/exercises/[exerciseId]/goal-form":
      return [`gymId=${gym}`];
    default:
      return [];
  }
}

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
  };
}

/** Values walked through every path parameter: A's username and A's ids. */
function substitutes(w: CanaryWorld): string[] {
  return [w.names.a, ...Object.values(typedIds(w))];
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
  me: Identity;
  caller: Account;
  ownCounts: ProfileCountsDto;
  aCounts: ProfileCountsDto;
  allAIds: string[];
  violations: string[];
};

/**
 * Where B, and only B, may meet the invitation titles: its own invitation
 * answers, Between you, and its own export's invitation records (RD-B-62).
 */
function titlesAllowed(me: Identity, label: string, keyPath: string | null) {
  if (me !== "b") return false;
  if (label === "GET api/mobile/v1/invitations") return true;
  if (label === "web listInvitations" || label === "web betweenYou")
    return true;
  if (label === "GET api/mobile/v1/me/export")
    return keyPath === "shareInvitations" || keyPath === "social";
  return false;
}

/** Records every way `text` would reveal A to `s.me`. */
function inspect(s: Sweep, label: string, text: string): void {
  const v = (why: string) => s.violations.push(`${s.me} ${label}: ${why}`);
  // "Atlantic/Canary" is an IANA zone in GET /me/profile's zone list.
  if (/canary/i.test(text.replaceAll("Atlantic/Canary", "")))
    v("contains a Canary string");
  if (text.replace(UUID_RE, "").includes("7731")) v("contains 7731");
  if (text.includes(s.w.accounts.a.userId)) v("contains A's user id");
  for (const id of s.allAIds) if (text.includes(id)) v(`contains A's id ${id}`);
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }
  walkJson(parsed, (key, value) => {
    if (
      (key === "durationMin" || key === "plannedDurationMin") &&
      value === CANARY_MINUTES
    )
      v(`${key} is ${CANARY_MINUTES}`);
    if (value === CANARY_WEIGHT) v(`holds ${CANARY_WEIGHT}`);
    if (key === "counts" && value && typeof value === "object") {
      if (JSON.stringify(value) === JSON.stringify(s.aCounts))
        v("holds A's counts");
      if (JSON.stringify(value) !== JSON.stringify(s.ownCounts))
        v(`counts ${JSON.stringify(value)} are not the caller's own`);
    }
  });
  for (const title of [TEMPLATE_TITLE, BLOCK_TITLE]) {
    if (!text.includes(title)) continue;
    if (label === "GET api/mobile/v1/me/export" && s.me === "b") {
      // Allowed only inside the invitation records of B's own export.
      const body = parsed as Record<string, unknown>;
      const rest = Object.fromEntries(
        Object.entries(body).filter(([k]) => !titlesAllowed(s.me, label, k)),
      );
      if (JSON.stringify(rest).includes(title))
        v(`"${title}" outside the export's invitation records`);
      continue;
    }
    if (!titlesAllowed(s.me, label, null)) v(`contains "${title}"`);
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

async function sweepMobile(s: Sweep, aDiscoverable: boolean) {
  const token = `t.${s.caller.userId}.s`;
  const missingName = `zz_missing_${s.w.names.a.slice(-8)}`;
  const typed = typedIds(s.w);
  for (const r of GET_ROUTES) {
    await clearRateLimit();
    const label = `GET ${r.route}`;
    const tok = r.auth === "public" ? null : token;
    const queries = queriesFor(r.route, s.w);
    if (r.params.length === 0) {
      for (const query of ["", ...queries]) {
        const res = await get(r.handler, { token: tok, query });
        inspect(s, `${label}?${query}`.replace(/\?$/, ""), res.text);
        if (r.route === "api/mobile/v1/invitations" && s.me === "b") {
          expect(res.text).toContain(TEMPLATE_TITLE);
          expect(res.text).toContain(BLOCK_TITLE);
        }
      }
      continue;
    }
    const query = queries.join("&");
    const random = randomUUID();
    const all = (v: string) =>
      Object.fromEntries(r.params.map((p) => [p, v])) as Record<string, string>;
    const baseline = await get(r.handler, {
      token: tok,
      params: routeParams(r.params, all(random)),
      query,
    });
    inspect(s, `${label} (random)`, baseline.text);
    if (r.route === GOAL_FORM) {
      // The goal form answers why no goal can be set (21i E7): for an
      // exercise the bearer can't see, its own "not found" reason, as a 200.
      expect([label, baseline.status, baseline.text]).toEqual([
        label,
        200,
        expect.stringContaining("not_found"),
      ]);
    } else {
      expect([label, baseline.status]).toEqual([label, 404]);
      expect([label, JSON.parse(baseline.text).error.code]).toEqual([
        label,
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
      inspect(s, `${label} ${JSON.stringify(values)}`, res.text);
      if (
        r.route === "api/mobile/v1/people/[username]" &&
        values.username === s.w.names.a
      )
        continue; // A's own profile answer: pinned below.
      // An id of A's answers exactly as a random UUID does.
      expect({ label, values, status: res.status, text: res.text }).toEqual({
        label,
        values,
        status: baseline.status,
        text: baseline.text,
      });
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
  const expected = expectedPerson(s.me, aDiscoverable);
  if (expected === null) {
    expect({ me: s.me, status: asA.status, text: asA.text }).toEqual({
      me: s.me,
      status: 404,
      text: missing.text,
    });
  } else {
    expect([s.me, asA.status]).toEqual([s.me, 200]);
    const body = JSON.parse(asA.text);
    expect([s.me, Object.keys(body).sort()]).toEqual([s.me, PROFILE_KEYS]);
    expect([s.me, body.relationship, body.username]).toEqual([
      s.me,
      expected,
      s.w.names.a,
    ]);
  }
}

async function sweepWeb(s: Sweep, aDiscoverable: boolean) {
  const c = s.caller;
  const thisMonth = monthOf(today());
  const missingName = `zz_missing_${s.w.names.a.slice(-8)}`;
  const reads: [string, () => Promise<unknown>][] = [
    ["web getProfile(A)", () => getProfile(c, s.w.names.a)],
    ["web listFriends", () => listFriends(c)],
    ["web listInvitations", () => listInvitations(c)],
    ["web getSocialCounts", () => getSocialCounts(c)],
    ["web getProfileSummary", () => getProfileSummary(c)],
    ["web listLoggedExercises", () => listLoggedExercises(c)],
    ["web getHistoryMonth(this)", () => getHistoryMonth(c, thisMonth)],
    [
      "web getHistoryMonth(last)",
      () => getHistoryMonth(c, addMonths(thisMonth, -1)),
    ],
    ["web planLibrary", () => listMesocyclesForHome(c)],
    ["web listSendSources", () => listSendSources(c)],
    [
      "web betweenYou",
      async () =>
        betweenYou(await listInvitations(c), s.w.names.a, today(), c.timeZone),
    ],
  ];
  for (const [label, run] of reads) {
    inspect(s, label, JSON.stringify(await outcome(run)));
  }

  const rows = betweenYou(
    await listInvitations(c),
    s.w.names.a,
    today(),
    c.timeZone,
  );
  if (s.me === "b") {
    expect(rows.map((r) => [r.direction, r.title]).sort()).toEqual([
      ["in", TEMPLATE_TITLE],
      ["out", BLOCK_TITLE],
    ]);
  } else {
    expect([s.me, rows]).toEqual([s.me, []]);
  }

  const profile = await outcome(() => getProfile(c, s.w.names.a));
  const expected = expectedPerson(s.me, aDiscoverable);
  if (expected === null) {
    expect(profile).toEqual(await outcome(() => getProfile(c, missingName)));
    expect(profile).toMatchObject({ ok: false, code: "not_found" });
  } else {
    expect(profile.ok).toBe(true);
    const value = (profile as { value: Record<string, unknown> }).value;
    expect([s.me, Object.keys(value).sort()]).toEqual([s.me, PROFILE_KEYS]);
    expect([s.me, value.relationship]).toEqual([s.me, expected]);
  }
}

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
      await sweepMobile(s, aDiscoverable);
      await sweepWeb(s, aDiscoverable);
    }
    expect(violations).toEqual([]);
  }, 900_000);
});
