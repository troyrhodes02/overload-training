import { randomUUID } from "node:crypto";
import { establishProfile, type Account } from "@/lib/data/account";
import { accountFor } from "@/lib/data/operator";
import { AccountScopeError } from "@/lib/data/scope";
import { getTestPrisma } from "../support/db";
import { pinDateTo } from "../support/clock";
import {
  getTourAutoStart,
  markTourOffered,
  recordTourOutcome,
} from "@/lib/tour/progress";
import { getOverload2Invitation } from "@/lib/tour/invitation";
import { markReleaseNotesSeen } from "@/lib/release-notes/seen";
import { orderedReleaseNotes } from "@overload/shared/release-notes/catalog";
import { overload2Cutover } from "@overload/shared/help/invitation";

/**
 * Cross-account isolation — TourProgress (Onboarding Tour, spec §9, §14.2).
 * One account's tour state can't be read, changed, or detected by another: a
 * finished tour for A never stops B's first tour, and nothing B does moves
 * A's row.
 */

let a: Account;
let b: Account;

const rowOf = (userId: string) =>
  getTestPrisma().$queryRawUnsafe(
    `SELECT to_jsonb(t) AS row FROM "tour_progress" t WHERE t.user_id = $1::uuid`,
    userId,
  );

/** A brand-new account (due its tour), through the real signup profile write. */
async function newAccount(): Promise<Account> {
  const id = randomUUID();
  await establishProfile(
    { id },
    {
      firstName: "Alex",
      lastName: "Kim",
      username: `a_${id.slice(0, 8)}`,
      timeZone: "UTC",
    },
  );
  return accountFor(id);
}

beforeEach(async () => {
  a = await newAccount();
  b = await newAccount();
  await markTourOffered(a);
  await recordTourOutcome(a, "completed");
});

it("A's finished tour does not stop B's first tour", async () => {
  expect(await getTourAutoStart(a)).toBe(false);
  expect(await getTourAutoStart(b)).toBe(true);
});

it("B's offer and outcome touch only B's row", async () => {
  const aBefore = await rowOf(a.userId);
  expect(await markTourOffered(b)).toEqual({ spent: true });
  await recordTourOutcome(b, "skipped");
  expect(await rowOf(a.userId)).toEqual(aBefore);
  const all = await getTestPrisma().tourProgress.findMany();
  expect(all).toHaveLength(2);
  expect(all.find((r) => r.userId === a.userId)?.outcome).toBe("completed");
  expect(all.find((r) => r.userId === b.userId)?.outcome).toBe("skipped");
});

it("B's scoped client can't read, count, change, or delete A's row", async () => {
  const aBefore = await rowOf(a.userId);
  expect(
    await b.db.tourProgress.findUnique({ where: { userId: a.userId } }),
  ).toBeNull();
  // B sees exactly its own row, never A's.
  expect((await b.db.tourProgress.findMany()).map((r) => r.userId)).toEqual([
    b.userId,
  ]);
  expect(await b.db.tourProgress.count()).toBe(1);
  expect(await b.db.tourProgress.count({ where: { userId: a.userId } })).toBe(
    0,
  );
  const updated = await b.db.tourProgress.updateMany({
    where: { userId: a.userId },
    data: { outcome: "skipped", outcomeAt: new Date() },
  });
  expect(updated.count).toBe(0);
  const deleted = await b.db.tourProgress.deleteMany({
    where: { userId: a.userId },
  });
  expect(deleted.count).toBe(0);
  expect(await rowOf(a.userId)).toEqual(aBefore);
});

it("B can't create a row for A, and an upsert naming A never reaches A's row", async () => {
  await expect(
    b.db.tourProgress.create({ data: { userId: a.userId } }),
  ).rejects.toBeInstanceOf(AccountScopeError);
  const aBefore = await rowOf(a.userId);
  // The scoped upsert intersects A's key with B's ownership: it can never
  // update A's row (it may only try to create one stamped as B).
  await b.db.tourProgress
    .upsert({
      where: { userId: a.userId },
      create: { userId: b.userId, outcome: "skipped", outcomeAt: new Date() },
      update: { outcome: "skipped", outcomeAt: new Date() },
    })
    .catch(() => undefined);
  expect(await rowOf(a.userId)).toEqual(aBefore);
});

/**
 * Overload 2.0 A5 (OVE-366; spec §14 "Isolation suite"): the invitation's
 * eligibility is computed from the acting account's own rows only. Another
 * account's tour outcome never spends it, another account's What's New seen
 * point never changes it, and nothing one account does is visible in the
 * other's answer.
 */
describe("the Overload 2.0 invitation (A5)", () => {
  const cutover = overload2Cutover()!;
  // Creation times are set relative to the cutover, and "now" (what
  // recordTourOutcome stamps) is pinned after it, so no case depends on
  // today's date: the cutover is re-dated at Production.
  beforeAll(() => pinDateTo(new Date(cutover.getTime() + 48 * 60 * 60 * 1000)));
  afterAll(() => jest.useRealTimers());
  /** An account that existed before Overload 2.0, What's New caught up or not. */
  async function existing(seen = true): Promise<Account> {
    const acct = await newAccount();
    await getTestPrisma().profile.update({
      where: { userId: acct.userId },
      data: { createdAt: new Date(cutover.getTime() - 24 * 60 * 60 * 1000) },
    });
    // newAccount went through signup, which leaves a due tour row and a
    // caught-up seen point; an account from before the tour has neither.
    await getTestPrisma().tourProgress.update({
      where: { userId: acct.userId },
      data: { offeredAt: new Date(cutover.getTime() - 60 * 60 * 1000) },
    });
    if (!seen) {
      await getTestPrisma().releaseSeen.update({
        where: { userId: acct.userId },
        data: {
          lastSeenReleaseId: orderedReleaseNotes().at(-1)!.id,
          lastSeenAt: new Date("2026-01-01T00:00:00Z"),
        },
      });
      await getTestPrisma().profile.update({
        where: { userId: acct.userId },
        data: { createdAt: new Date("2026-01-01T00:00:00Z") },
      });
    }
    return acct;
  }

  it("B's tour outcome never spends A's invitation", async () => {
    const c = await existing();
    const d = await existing();
    expect(await getOverload2Invitation(c)).toBe(true);
    expect(await getOverload2Invitation(d)).toBe(true);
    await recordTourOutcome(d, "skipped");
    expect(await getOverload2Invitation(d)).toBe(false);
    expect(await getOverload2Invitation(c)).toBe(true);
    await recordTourOutcome(d, "completed");
    expect(await getOverload2Invitation(c)).toBe(true);
  });

  it("B's What's New seen point never changes A's eligibility", async () => {
    const c = await existing(false);
    const d = await existing(false);
    expect(await getOverload2Invitation(c)).toBe(false);
    await markReleaseNotesSeen(d, orderedReleaseNotes()[0].id);
    expect(await getOverload2Invitation(d)).toBe(true);
    expect(await getOverload2Invitation(c)).toBe(false);
  });

  it("A's spent invitation never hides B's, and B's read never touches A's rows", async () => {
    const c = await existing();
    const d = await existing();
    await recordTourOutcome(c, "completed");
    const cBefore = await rowOf(c.userId);
    expect(await getOverload2Invitation(c)).toBe(false);
    expect(await getOverload2Invitation(d)).toBe(true);
    expect(await rowOf(c.userId)).toEqual(cBefore);
  });
});
