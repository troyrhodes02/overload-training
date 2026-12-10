/**
 * Overload 2.0 A5 (OVE-366; spec §6.2, §13, §15
 * `mobile-tour-invitation.int.test.ts`): `GET /me` carries the optional,
 * computed `tour.overload2Invitation`, and the iPhone spends it through the
 * shipped `PUT /me/tour/outcome`. The change is additive: every field an
 * installed build reads is unchanged. Only Supabase Auth is replaced: an
 * opaque token "t.<userId>.s" verifies as that user. Cross-account cases are
 * in the isolation suite.
 */
jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  connection: async () => {},
}));
jest.mock("@/lib/data/access-token", () => ({
  verifyAccessToken: async (token: string) => {
    if (token.startsWith("rejected.")) return { kind: "rejected" };
    const userId = token.split(".")[1];
    return { kind: "user", userId, email: `${userId}@example.test` };
  },
}));

import type { Account } from "@/lib/data/account";
import type { MeDto } from "@overload/shared/contracts/account";
import { PUT as outcomeRoute } from "@/app/api/mobile/v1/me/tour/outcome/route";
import { GET as meRoute } from "@/app/api/mobile/v1/me/route";
import { orderedReleaseNotes } from "@overload/shared/release-notes/catalog";
import { overload2Cutover } from "@overload/shared/help/invitation";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import { pinDateTo } from "./support/clock";

type Handler = (
  request: Request,
  route: { params: Promise<never> },
) => Promise<Response>;

const db = () => getTestPrisma();
const CUTOVER = overload2Cutover()!;

const DAY = 24 * 60 * 60 * 1000;

const PINNED = { MOBILE_MIN_APP_VERSION: "1.2.0" } as const;
const ORIGINAL = Object.fromEntries(
  Object.keys(PINNED).map((k) => [k, process.env[k]]),
);
beforeAll(() => {
  Object.assign(process.env, PINNED);
  // "Now" (what PUT /me/tour/outcome stamps) two days after the cutover, so
  // no case depends on today's date: the cutover is re-dated at Production.
  pinDateTo(new Date(CUTOVER.getTime() + 2 * DAY));
});
afterAll(() => {
  jest.useRealTimers();
  for (const [k, v] of Object.entries(ORIGINAL)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

async function call(
  handler: unknown,
  opts: {
    token?: string | null;
    method?: string;
    json?: unknown;
    version?: string;
  } = {},
) {
  const headers = new Headers({
    "x-overload-app-version": opts.version ?? "9.9.9",
  });
  if (opts.token) headers.set("authorization", `Bearer ${opts.token}`);
  const body = opts.json === undefined ? undefined : JSON.stringify(opts.json);
  if (body !== undefined) headers.set("content-type", "application/json");
  const res = await (handler as Handler)(
    new Request("http://localhost/api/mobile/v1/x", {
      method: opts.method ?? "GET",
      headers,
      body,
    }),
    { params: Promise.resolve({}) as Promise<never> },
  );
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, text };
}
const token = (a: Account) => `t.${a.userId}.s`;
const me = async (a: Account) =>
  (await call(meRoute, { token: token(a) })).body as MeDto;

/** An existing account: created a day before the cutover, What's New caught up. */
async function existingAccount(): Promise<Account> {
  const a = await createTestAccount();
  await db().profile.update({
    where: { userId: a.userId },
    data: { createdAt: new Date(CUTOVER.getTime() - DAY) },
  });
  await db().releaseSeen.create({
    data: {
      userId: a.userId,
      lastSeenReleaseId: orderedReleaseNotes()[0].id,
      lastSeenAt: new Date(),
    },
  });
  return a;
}

describe("GET /me: tour.overload2Invitation", () => {
  it("is true for an eligible account, then false once PUT /me/tour/outcome records skipped", async () => {
    const a = await existingAccount();
    const before = await me(a);
    expect(before.tour).toEqual({
      autoStart: false,
      overload2Invitation: true,
    });

    const r = await call(outcomeRoute, {
      token: token(a),
      method: "PUT",
      json: { outcome: "skipped" },
    });
    expect([r.status, r.body]).toEqual([200, { outcome: "skipped" }]);
    expect((await me(a)).tour).toEqual({
      autoStart: false,
      overload2Invitation: false,
    });
  });

  it("a completed tour spends it too", async () => {
    const a = await existingAccount();
    await call(outcomeRoute, {
      token: token(a),
      method: "PUT",
      json: { outcome: "completed" },
    });
    expect((await me(a)).tour.overload2Invitation).toBe(false);
  });

  it("a replay from an installed build (the same endpoint, any time after the cutover) spends it", async () => {
    // A 1.0.0-era app sends the same PUT with the shipped body: no new field.
    const a = await existingAccount();
    const r = await call(outcomeRoute, {
      token: token(a),
      method: "PUT",
      json: { outcome: "completed" },
      version: "1.2.0",
    });
    expect(r.status).toBe(200);
    expect((await me(a)).tour.overload2Invitation).toBe(false);
  });

  it("is false for an account created after the cutover", async () => {
    const fresh = await createTestAccount();
    await db().profile.update({
      where: { userId: fresh.userId },
      data: { createdAt: new Date(CUTOVER.getTime() + DAY / 24) },
    });
    expect((await me(fresh)).tour.overload2Invitation).toBe(false);
  });

  it("is additive: every field an installed build reads keeps its shape", async () => {
    const a = await existingAccount();
    const body = await me(a);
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
    expect(Object.keys(body.tour).sort()).toEqual([
      "autoStart",
      "overload2Invitation",
    ]);
    expect(typeof body.tour.autoStart).toBe("boolean");
    expect(typeof body.tour.overload2Invitation).toBe("boolean");
  });

  it("reading it writes nothing", async () => {
    const a = await existingAccount();
    await me(a);
    await me(a);
    expect(
      await db().tourProgress.findUnique({ where: { userId: a.userId } }),
    ).toBeNull();
  });
});

describe("GET /me keeps the standard pipeline", () => {
  it("no token or a rejected one is a JSON 401", async () => {
    for (const t of [null, "rejected.x.y"]) {
      const r = await call(meRoute, { token: t });
      expect([r.status, r.body.error.code]).toEqual([401, "unauthorized"]);
    }
  });

  it("a suspended account is 403 account_suspended and never learns its invitation", async () => {
    const a = await existingAccount();
    await db().profile.update({
      where: { userId: a.userId },
      data: { status: "suspended" },
    });
    const r = await call(meRoute, { token: token(a) });
    expect([r.status, r.body.error.code]).toEqual([403, "account_suspended"]);
    expect(r.text).not.toContain("overload2Invitation");
  });

  it("below the minimum app version is 426 upgrade_required", async () => {
    const a = await existingAccount();
    const r = await call(meRoute, { token: token(a), version: "1.1.9" });
    expect([r.status, r.body.error.code]).toEqual([426, "upgrade_required"]);
  });
});
