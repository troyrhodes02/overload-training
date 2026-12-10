/**
 * Overload 2.0 A5 (OVE-366; spec §5, §6.1, §15 `invitation.int.test.ts`):
 * the Overload 2.0 invitation's eligibility, read for the acting account
 * from columns that already exist (Profile.createdAt, TourProgress.outcomeAt,
 * the What's New seen point) and spent by the shipped `recordTourOutcome`.
 * No migration and no new stored state (RD-A5-12).
 */
import type { Account } from "@/lib/data/account";
import { getOverload2Invitation } from "@/lib/tour/invitation";
import { getTourAutoStart, recordTourOutcome } from "@/lib/tour/progress";
import {
  getWhatsNewDialog,
  markReleaseNotesSeen,
} from "@/lib/release-notes/seen";
import { orderedReleaseNotes } from "@overload/shared/release-notes/catalog";
import { overload2Cutover } from "@overload/shared/help/invitation";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import { pinDateTo } from "./support/clock";

const db = () => getTestPrisma();
const CUTOVER = overload2Cutover()!;
const HOUR = 60 * 60 * 1000;
const newest = () => orderedReleaseNotes()[0].id;

// Every creation time below is set relative to the cutover, and "now" (the
// time recordTourOutcome stamps) is pinned two days after it, so no case
// depends on today's date: the cutover is re-dated at Production.
beforeAll(() => pinDateTo(new Date(CUTOVER.getTime() + 48 * HOUR)));
afterAll(() => jest.useRealTimers());

/** An account created at `createdAt`, with What's New caught up (no dialog). */
async function accountCreated(
  createdAt: Date,
  opts: { seen?: boolean } = {},
): Promise<Account> {
  const a = await createTestAccount();
  await db().profile.update({
    where: { userId: a.userId },
    data: { createdAt },
  });
  if (opts.seen !== false) {
    await db().releaseSeen.create({
      data: {
        userId: a.userId,
        lastSeenReleaseId: newest(),
        lastSeenAt: new Date(),
      },
    });
  }
  return a;
}
const beforeCutover = () =>
  accountCreated(new Date(CUTOVER.getTime() - 24 * HOUR));

it("the cutover resolves (the note id names a release note)", () => {
  expect(CUTOVER).toBeInstanceOf(Date);
});

it("an account created before the cutover with no tour row is eligible", async () => {
  const a = await beforeCutover();
  expect(
    await db().tourProgress.findUnique({ where: { userId: a.userId } }),
  ).toBeNull();
  expect(await getOverload2Invitation(a)).toBe(true);
});

it("a pending What's New dialog holds it back; once seen, it is eligible", async () => {
  // Old enough that every significant note is unseen.
  const a = await accountCreated(new Date("2026-01-01T12:00:00Z"), {
    seen: false,
  });
  expect(await getWhatsNewDialog(a)).not.toBeNull();
  expect(await getOverload2Invitation(a)).toBe(false);
  await markReleaseNotesSeen(a, newest());
  expect(await getWhatsNewDialog(a)).toBeNull();
  expect(await getOverload2Invitation(a)).toBe(true);
});

it.each(["skipped", "completed"] as const)(
  "recordTourOutcome(%s) spends it",
  async (outcome) => {
    const a = await beforeCutover();
    await db().tourProgress.create({
      data: { userId: a.userId, offeredAt: new Date(CUTOVER.getTime() - HOUR) },
    });
    expect(await getOverload2Invitation(a)).toBe(true);
    await recordTourOutcome(a, outcome);
    expect(await getOverload2Invitation(a)).toBe(false);
  },
);

it("an outcome recorded before the cutover does not spend it; one at the cutover does", async () => {
  const a = await beforeCutover();
  await db().tourProgress.create({
    data: {
      userId: a.userId,
      offeredAt: new Date(CUTOVER.getTime() - 2 * HOUR),
      outcome: "completed",
      outcomeAt: new Date(CUTOVER.getTime() - 1),
    },
  });
  expect(await getOverload2Invitation(a)).toBe(true);
  await db().tourProgress.update({
    where: { userId: a.userId },
    data: { outcomeAt: CUTOVER },
  });
  expect(await getOverload2Invitation(a)).toBe(false);
});

it("an account created at or after the cutover is never eligible", async () => {
  const at = await accountCreated(CUTOVER);
  expect(await getOverload2Invitation(at)).toBe(false);
  const later = await accountCreated(new Date(CUTOVER.getTime() + 36 * HOUR));
  expect(await getOverload2Invitation(later)).toBe(false);
  // A brand-new account an hour after the cutover, What's New untouched.
  const fresh = await createTestAccount();
  await db().profile.update({
    where: { userId: fresh.userId },
    data: { createdAt: new Date(CUTOVER.getTime() + HOUR) },
  });
  expect(await getOverload2Invitation(fresh)).toBe(false);
});

it("spending on an account with no row creates it through the shipped upsert, offered, so no first-run tour re-arms", async () => {
  const a = await beforeCutover();
  await recordTourOutcome(a, "skipped");
  const row = await db().tourProgress.findUniqueOrThrow({
    where: { userId: a.userId },
  });
  expect(row.offeredAt).not.toBeNull();
  expect(row.outcome).toBe("skipped");
  expect(await getTourAutoStart(a)).toBe(false);
  expect(await getOverload2Invitation(a)).toBe(false);
});

it("reading it writes nothing", async () => {
  const a = await beforeCutover();
  const before = await Promise.all([
    db().tourProgress.findMany({ where: { userId: a.userId } }),
    db().releaseSeen.findMany({ where: { userId: a.userId } }),
    db().profile.findUnique({ where: { userId: a.userId } }),
  ]);
  await getOverload2Invitation(a);
  await getOverload2Invitation(a);
  expect(
    await Promise.all([
      db().tourProgress.findMany({ where: { userId: a.userId } }),
      db().releaseSeen.findMany({ where: { userId: a.userId } }),
      db().profile.findUnique({ where: { userId: a.userId } }),
    ]),
  ).toEqual(before);
});
