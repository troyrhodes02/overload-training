/**
 * Pitch 27B — Profiles, Friends & In-App Sharing on a real database through
 * the real modules (spec §11; run prompt §16 cases 1–24). Covers search and
 * visibility, the friendship lifecycle and its races, blocking, the incoming
 * policy, direct invitations of all three kinds (preview, accept, decline,
 * withdraw, double accept, privacy re-checked on accept), whole-block import
 * as an independent draft with custom exercises, block links, account
 * deletion on both sides, and that no response carries an account id.
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { addDays, isoWeekday, todayIso } from "@overload/shared/plan/calendar";
import type { Account } from "@/lib/data/account";
import { deleteAccount } from "@/lib/accounts/deletion";
import {
  acceptFriendRequest,
  block,
  declineFriendRequest,
  endRelationship,
  listFriends,
  sendFriendRequest,
  unblock,
} from "@/lib/social/friends";
import {
  acceptInvitation,
  declineInvitation,
  getInvitationPreview,
  getSocialCounts,
  listInvitations,
  sendInvitation,
  withdrawInvitation,
} from "@/lib/social/invitations";
import {
  findPeople,
  getMySocial,
  getProfile,
  updateMySocial,
} from "@/lib/social/profiles";
import { shareWorkout } from "@/lib/sharing/shares";
import { getSharePreview } from "@/lib/sharing/preview";
import { addSharedBlock, addSharedToPlan } from "@/lib/sharing/imports";
import { updateSessionExercise } from "@/lib/plan/sessions";
import { createTestAccount } from "./support/accounts";
import { getTestPrisma } from "./support/db";
import {
  createActiveTestMesocycle,
  createTestExercise,
  createTestMesocycle,
  createTestSession,
  createTestSessionExercise,
} from "./support/plan-factories";

const db = () => getTestPrisma();
const TODAY = todayIso("UTC");

/**
 * An account that chose a username and, unless `over` says otherwise, opted
 * into being found by anyone (Pitch 27C: accounts start hidden and
 * friends-only; the defaults have their own tests below).
 */
async function person(username: string, over: Record<string, unknown> = {}) {
  const a = await createTestAccount();
  await db().profile.update({
    where: { userId: a.userId },
    data: {
      username,
      discoverable: true,
      incomingShares: "anyone",
      ...over,
    },
  });
  return a;
}

async function library(name: string) {
  return createTestExercise({
    isCustom: false,
    sourceId: randomUUID(),
    name,
    equipmentType: "barbell",
    primaryMuscle: "chest",
  });
}

/** A's plan: an active block with Upper A (bench, custom fly) and Lower A. */
async function senderPlan(a: Account) {
  const bench = await library(`Bench ${randomUUID().slice(0, 6)}`);
  const squat = await library(`Squat ${randomUUID().slice(0, 6)}`);
  // Two DIFFERENT custom exercises sharing a name (RD-10).
  const flyChest = await createTestExercise({
    userId: a.userId,
    name: "Cable Fly",
    equipmentType: "cable",
    primaryMuscle: "chest",
  });
  const flyShoulders = await createTestExercise({
    userId: a.userId,
    name: "Cable Fly",
    equipmentType: "cable",
    primaryMuscle: "shoulders",
  });
  const meso = await createActiveTestMesocycle({
    userId: a.userId,
    name: "Hypertrophy Block 3",
    startDate: new Date(`${addDays(TODAY, -7)}T00:00:00Z`),
    lengthWeeks: 6,
    deloadEveryWeeks: 3,
  });
  const upper = await createTestSession(meso.id, {
    userId: a.userId,
    name: "Upper A",
    dayOfWeek: 1,
  });
  await createTestSessionExercise(upper.id, bench.id, {
    userId: a.userId,
    plannedSets: 3,
    targetRepMin: 6,
    targetRepMax: 8,
    position: 0,
  });
  await createTestSessionExercise(upper.id, flyChest.id, {
    userId: a.userId,
    plannedSets: 2,
    targetRepMin: 12,
    targetRepMax: 15,
    position: 1,
  });
  const lower = await createTestSession(meso.id, {
    userId: a.userId,
    name: "Lower A",
    dayOfWeek: 4,
  });
  await createTestSessionExercise(lower.id, squat.id, {
    userId: a.userId,
    plannedSets: 4,
    targetRepMin: 5,
    targetRepMax: 5,
    position: 0,
  });
  // The chest fly again (one exercise across two workouts) and the other fly.
  await createTestSessionExercise(lower.id, flyChest.id, {
    userId: a.userId,
    plannedSets: 2,
    targetRepMin: 10,
    targetRepMax: 12,
    position: 1,
  });
  await createTestSessionExercise(lower.id, flyShoulders.id, {
    userId: a.userId,
    plannedSets: 3,
    targetRepMin: 12,
    targetRepMax: 15,
    position: 2,
  });
  await db().plannedCardio.create({
    data: {
      userId: a.userId,
      mesocycleId: meso.id,
      dayOfWeek: 3,
      type: "Incline Walk",
      durationMin: 20,
    },
  });
  return { bench, squat, flyChest, flyShoulders, meso, upper, lower };
}

async function friends(a: Account, b: Account, bName: string, aName: string) {
  await sendFriendRequest(a, bName);
  await acceptFriendRequest(b, aName);
}

async function sendUpper(a: Account, to: string, sessionId: string) {
  return sendInvitation(a, {
    username: to,
    kind: "template",
    sourceId: sessionId,
  });
}

async function versionOf(b: Account, id: string): Promise<string> {
  const p = await getInvitationPreview(b, id);
  if (p.preview.status !== "live") throw new Error("not live");
  return p.preview.version;
}

/* ------------------------------------------------- discovery and profiles */

describe("search and profiles (cases 1, 2, 24)", () => {
  it("finds a discoverable account by username prefix, exact match first, never itself", async () => {
    const a = await person("alpha_lifter");
    await person("sam");
    await person("sam_lifts");
    await person("samantha");
    await person("samx_hidden", { discoverable: false });
    const res = await findPeople(a, "@SAM");
    expect(res.results.map((r) => r.username)).toEqual([
      "sam",
      "samantha",
      "sam_lifts",
    ]);
    expect(res.results[0]).toEqual({
      username: "sam",
      displayName: null,
      relationship: "none",
    });
    expect((await findPeople(a, "alp")).results).toEqual([]);
  });

  it("needs 3 characters and never treats input as a pattern", async () => {
    const a = await person("beta_lifter");
    await person("sample_one");
    expect((await findPeople(a, "sa")).results).toEqual([]);
    // "%" and "_" wildcards are stripped to the username alphabet.
    expect((await findPeople(a, "s%m")).results).toEqual([]);
  });

  it("a hidden account and a missing username look the same to a stranger", async () => {
    const a = await person("gamma_lifter");
    await person("quiet_one", { discoverable: false });
    const hidden = await getProfile(a, "quiet_one").catch((e) => e);
    const missing = await getProfile(a, "nobody_here").catch((e) => e);
    expect(hidden).toMatchObject({ code: "not_found" });
    expect(missing).toMatchObject({
      code: "not_found",
      message: hidden.message,
    });
  });

  it("a profile shows only public fields; never ids, names, emails, or training", async () => {
    const a = await person("delta_lifter");
    const b = await person("eps_lifter", {
      firstName: "Private",
      lastName: "Name",
      displayName: "Eps",
      bio: "Upper / Lower.",
    });
    await senderPlan(b);
    const p = await getProfile(a, "eps_lifter");
    expect(p).toEqual({
      username: "eps_lifter",
      displayName: "Eps",
      bio: "Upper / Lower.",
      relationship: "none",
      canSend: true,
    });
    const json = JSON.stringify(p);
    expect(json).not.toContain(b.userId);
    expect(json).not.toContain("Private");
  });

  it("the account edits its own public fields and choices", async () => {
    const a = await person("zeta_lifter");
    const out = await updateMySocial(a, {
      displayName: "  Zeta  ",
      bio: "Two gyms.",
      discoverable: false,
      incomingShares: "friends",
    });
    expect(out).toEqual({
      username: "zeta_lifter",
      displayName: "Zeta",
      bio: "Two gyms.",
      discoverable: false,
      incomingShares: "friends",
    });
    await expect(
      updateMySocial(a, { bio: "x".repeat(161) }),
    ).rejects.toMatchObject({
      code: "validation_error",
    });
    expect((await getMySocial(a)).bio).toBe("Two gyms.");
  });

  it("search is limited to 30 a minute per account", async () => {
    const a = await person("eta_lifter");
    for (let i = 0; i < 30; i++) await findPeople(a, "abc");
    await expect(findPeople(a, "abc")).rejects.toMatchObject({
      code: "rate_limited",
    });
  });
});

/* ---------------------------------------------------------------- friends */

describe("friends (cases 3–6)", () => {
  it("request → incoming → accept → friends, on both sides", async () => {
    const a = await person("f_a1");
    const b = await person("f_b1");
    const r = await sendFriendRequest(a, "f_b1");
    expect(r.person.relationship).toBe("outgoing");
    expect((await listFriends(b)).incoming.map((p) => p.username)).toEqual([
      "f_a1",
    ]);
    expect(await getSocialCounts(b)).toEqual({
      pendingInvitations: 0,
      incomingRequests: 1,
    });
    await acceptFriendRequest(b, "f_a1");
    expect((await listFriends(a)).friends.map((p) => p.username)).toEqual([
      "f_b1",
    ]);
    expect((await getProfile(b, "f_a1")).relationship).toBe("friends");
  });

  it("decline and cancel delete the request; remove ends a friendship", async () => {
    const a = await person("f_a2");
    const b = await person("f_b2");
    await sendFriendRequest(a, "f_b2");
    await declineFriendRequest(b, "f_a2");
    expect((await listFriends(a)).outgoing).toEqual([]);
    await sendFriendRequest(a, "f_b2");
    await endRelationship(a, "f_b2"); // cancel
    expect((await listFriends(b)).incoming).toEqual([]);
    await friends(a, b, "f_b2", "f_a2");
    await endRelationship(b, "f_a2"); // remove
    expect((await listFriends(a)).friends).toEqual([]);
    expect(
      await db().friendship.count({
        where: { OR: [{ userLow: a.userId }, { userHigh: a.userId }] },
      }),
    ).toBe(0);
  });

  it("requests sent both ways end as one friendship, even at once (RD-26)", async () => {
    const a = await person("f_a3");
    const b = await person("f_b3");
    await Promise.allSettled([
      sendFriendRequest(a, "f_b3"),
      sendFriendRequest(b, "f_a3"),
    ]);
    // Whatever interleaving happened, one more request settles it.
    await sendFriendRequest(a, "f_b3");
    const rows = await db().friendship.findMany({
      where: { OR: [{ userLow: a.userId }, { userHigh: a.userId }] },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("accepted");
  });

  it("only the addressee accepts; a stranger can't act on a request", async () => {
    const a = await person("f_a4");
    await person("f_b4");
    const c = await person("f_c4");
    await sendFriendRequest(a, "f_b4");
    await expect(acceptFriendRequest(a, "f_b4")).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(acceptFriendRequest(c, "f_a4")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("a hidden account stays reachable to its friends", async () => {
    const a = await person("f_a5");
    const b = await person("f_b5");
    await friends(a, b, "f_b5", "f_a5");
    await updateMySocial(b, { discoverable: false });
    expect((await findPeople(a, "f_b5")).results).toEqual([]);
    expect((await getProfile(a, "f_b5")).relationship).toBe("friends");
  });
});

/* ----------------------------------------------------------------- blocks */

describe("blocking (case 7, RD-37)", () => {
  it("ends the friendship, closes pending sends both ways, and hides each from the other", async () => {
    const a = await person("k_a1");
    const b = await person("k_b1");
    const planA = await senderPlan(a);
    const planB = await senderPlan(b);
    await friends(a, b, "k_b1", "k_a1");
    const fromA = await sendUpper(a, "k_b1", planA.upper.id);
    const fromB = await sendUpper(b, "k_a1", planB.upper.id);
    await block(b, "k_a1");
    expect((await listFriends(a)).friends).toEqual([]);
    expect((await listFriends(b)).blocked.map((p) => p.username)).toEqual([
      "k_a1",
    ]);
    const statuses = await db().shareInvitation.findMany({
      where: { id: { in: [fromA.invitation.id, fromB.invitation.id] } },
      select: { id: true, status: true },
    });
    // The blocked person's send reads as an ordinary decline (no block signal).
    expect(Object.fromEntries(statuses.map((s) => [s.id, s.status]))).toEqual({
      [fromA.invitation.id]: "declined",
      [fromB.invitation.id]: "withdrawn",
    });
    await expect(getProfile(a, "k_b1")).rejects.toMatchObject({
      code: "not_found",
    });
    expect((await findPeople(a, "k_b1")).results).toEqual([]);
    await expect(sendFriendRequest(a, "k_b1")).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(sendUpper(a, "k_b1", planA.upper.id)).rejects.toMatchObject({
      code: "not_found",
    });
    // The blocker still sees them, as blocked, to unblock.
    expect((await getProfile(b, "k_a1")).relationship).toBe("blocked");
    await unblock(b, "k_a1");
    expect((await getProfile(a, "k_b1")).relationship).toBe("none");
  });
});

/* --------------------------------- Pitch 27C: private by default (RD-12–14) */

/** An account with a username and the database's defaults: no choice made. */
async function untouched(username: string) {
  const a = await createTestAccount();
  await db().profile.update({
    where: { userId: a.userId },
    data: { username },
  });
  return a;
}

describe("privacy defaults (Pitch 27C)", () => {
  it("a new account starts hidden from search and accepting workouts from friends only, with no choice recorded", async () => {
    const a = await untouched("d_new1");
    expect(await getMySocial(a)).toMatchObject({
      discoverable: false,
      incomingShares: "friends",
    });
    expect(
      (await db().profile.findUniqueOrThrow({ where: { userId: a.userId } }))
        .privacyChosenAt,
    ).toBeNull();
  });

  it("username search never shows an account that hasn't opted in", async () => {
    const seeker = await person("d_seek");
    await untouched("d_quiet");
    await person("d_quiet_open");
    const found = (await findPeople(seeker, "d_quiet")).results.map(
      (r) => r.username,
    );
    expect(found).toEqual(["d_quiet_open"]);
    await expect(getProfile(seeker, "d_quiet")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("friends only is enforced by default, and friendship still works without discovery", async () => {
    const a = await person("d_a1");
    const b = await untouched("d_b1");
    const { upper } = await senderPlan(a);
    // B is hidden: A can't find B, but B can find A and send the request.
    await sendFriendRequest(b, "d_a1");
    await acceptFriendRequest(a, "d_b1");
    await expect(sendUpper(a, "d_b1", upper.id)).resolves.toBeTruthy();
    const c = await person("d_c1");
    const { upper: cUpper } = await senderPlan(c);
    await expect(sendUpper(c, "d_b1", cUpper.id)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("changing a privacy choice records it; saving the form unchanged doesn't (review NB4)", async () => {
    const a = await untouched("d_save1");
    await updateMySocial(a, { bio: "Lifting since 2019." });
    // Both clients send every field on each save: the same values choose nothing.
    await updateMySocial(a, {
      bio: "Lifting since 2020.",
      discoverable: false,
      incomingShares: "friends",
    });
    expect(
      (await db().profile.findUniqueOrThrow({ where: { userId: a.userId } }))
        .privacyChosenAt,
    ).toBeNull();
    await updateMySocial(a, { discoverable: true });
    const row = await db().profile.findUniqueOrThrow({
      where: { userId: a.userId },
    });
    expect(row.discoverable).toBe(true);
    expect(row.privacyChosenAt).toBeInstanceOf(Date);
  });

  it("a save that sends only the bio keeps a privacy choice made on another device since (post-TestFlight cleanup)", async () => {
    const a = await untouched("d_stale1");
    // The web turns discovery on and opens incoming shares...
    await updateMySocial(a, { discoverable: true, incomingShares: "anyone" });
    // ...then the phone, opened before that, saves a bio: only the field the
    // lifter changed is sent.
    await updateMySocial(a, { bio: "Edited on the phone." });
    // An unchanged form sends nothing and changes nothing.
    await updateMySocial(a, {});
    expect(await getMySocial(a)).toMatchObject({
      bio: "Edited on the phone.",
      discoverable: true,
      incomingShares: "anyone",
    });
  });

  it("the 9w rollout makes untouched 9v rows private and keeps every row a person changed", async () => {
    const sql = readFileSync(
      join(
        __dirname,
        "../../prisma/migrations/9w_privacy_defaults/migration.sql",
      ),
      "utf8",
    );
    const updates = sql
      .split(";")
      .map((part) =>
        part
          .split("\n")
          .filter((line) => !line.trim().startsWith("--"))
          .join("\n")
          .trim(),
      )
      .filter((stmt) => stmt.startsWith("UPDATE"));
    expect(updates).toHaveLength(2);
    // 9v-shaped rows: the old defaults, and three explicit choices.
    const rows = {
      atOldDefaults: await untouched("w_default"),
      hidden: await untouched("w_hidden"),
      friendsOnly: await untouched("w_friends"),
      openButNobody: await untouched("w_nobody"),
    };
    const set = (a: Account, data: Record<string, unknown>) =>
      db().profile.update({
        where: { userId: a.userId },
        data: { privacyChosenAt: null, ...data },
      });
    await set(rows.atOldDefaults, {
      discoverable: true,
      incomingShares: "anyone",
    });
    await set(rows.hidden, { discoverable: false, incomingShares: "anyone" });
    await set(rows.friendsOnly, {
      discoverable: true,
      incomingShares: "friends",
    });
    await set(rows.openButNobody, {
      discoverable: true,
      incomingShares: "nobody",
    });
    for (const stmt of updates) await db().$executeRawUnsafe(stmt);
    const read = async (a: Account) => {
      const p = await db().profile.findUniqueOrThrow({
        where: { userId: a.userId },
      });
      return [p.discoverable, p.incomingShares, p.privacyChosenAt !== null];
    };
    expect(await read(rows.atOldDefaults)).toEqual([false, "friends", false]);
    expect(await read(rows.hidden)).toEqual([false, "anyone", true]);
    expect(await read(rows.friendsOnly)).toEqual([true, "friends", true]);
    expect(await read(rows.openButNobody)).toEqual([true, "nobody", true]);
    // (Prisma applies a migration once; the backfill is not meant to re-run.)
  });

  it("the database defaults match the schema (fresh installs)", async () => {
    const cols = await db().$queryRawUnsafe<
      { column_name: string; column_default: string | null }[]
    >(
      `SELECT column_name, column_default FROM information_schema.columns
        WHERE table_name = 'profiles' AND column_name IN ('discoverable', 'incoming_shares', 'privacy_chosen_at')
        ORDER BY column_name`,
    );
    expect(cols).toEqual([
      { column_name: "discoverable", column_default: "false" },
      {
        column_name: "incoming_shares",
        column_default: `'friends'::"IncomingSharePolicy"`,
      },
      { column_name: "privacy_chosen_at", column_default: null },
    ]);
  });
});

/* ------------------------------------------------- policy (case 8, RD-6) */

describe("incoming-share policy", () => {
  it("anyone, friends only, nobody", async () => {
    const a = await person("p_a1");
    const b = await person("p_b1", { incomingShares: "friends" });
    const { upper } = await senderPlan(a);
    await expect(sendUpper(a, "p_b1", upper.id)).rejects.toMatchObject({
      code: "conflict",
      message: "That person isn't accepting workouts from you.",
    });
    await friends(a, b, "p_b1", "p_a1");
    await expect(sendUpper(a, "p_b1", upper.id)).resolves.toBeTruthy();
    await updateMySocial(b, { incomingShares: "nobody" });
    await expect(sendUpper(a, "p_b1", upper.id)).rejects.toMatchObject({
      code: "conflict",
    });
  });

  it("a stricter setting later hides pending invitations and refuses their accept (RD-31)", async () => {
    const a = await person("p_a2");
    const b = await person("p_b2");
    const { upper } = await senderPlan(a);
    const sent = await sendUpper(a, "p_b2", upper.id);
    const version = await versionOf(b, sent.invitation.id);
    await updateMySocial(b, { incomingShares: "nobody" });
    expect((await listInvitations(b)).incoming).toEqual([]);
    expect((await getSocialCounts(b)).pendingInvitations).toBe(0);
    await expect(
      acceptInvitation(b, sent.invitation.id, {
        version,
        mesocycleId: null,
        dayOfWeek: null,
      }),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

/* ------------------------------------------- direct invitations (9–14) */

describe("direct invitations", () => {
  it("A sends Upper A; B previews and adds an independent copy (cases 9, 10, 18, 19)", async () => {
    const a = await person("i_a1");
    const b = await person("i_b1");
    const plan = await senderPlan(a);
    const bBlock = await createActiveTestMesocycle({
      userId: b.userId,
      name: "B Block",
      startDate: new Date(`${addDays(TODAY, -3)}T00:00:00Z`),
    });
    const sent = await sendUpper(a, "i_b1", plan.upper.id);
    expect(sent.refreshed).toBe(false);
    expect(sent.invitation).toMatchObject({
      kind: "template",
      title: "Upper A",
      status: "pending",
      summary: "2 exercises · sets and rep ranges",
      person: { username: "i_b1" },
    });
    const inbox = await listInvitations(b);
    expect(inbox.incoming).toHaveLength(1);
    expect(inbox.incoming[0].person.username).toBe("i_a1");
    const preview = await getInvitationPreview(b, sent.invitation.id);
    expect(preview.from.username).toBe("i_a1");
    if (preview.preview.status !== "live") throw new Error("not live");
    expect(preview.preview.exercises.map((e) => [e.sets, e.repRange])).toEqual([
      [3, { min: 6, max: 8 }],
      [2, { min: 12, max: 15 }],
    ]);
    // Receiving changed nothing (RD-12).
    expect(await db().session.count({ where: { userId: b.userId } })).toBe(0);
    const out = await acceptInvitation(b, sent.invitation.id, {
      version: preview.preview.version,
      mesocycleId: bBlock.id,
      dayOfWeek: null,
    });
    expect(out).toMatchObject({
      mesocycleId: bBlock.id,
      createdMesocycle: false,
    });
    const copy = await db().session.findFirstOrThrow({
      where: { userId: b.userId, name: "Upper A" },
      include: {
        sessionExercises: {
          orderBy: { position: "asc" },
          include: { exercise: true },
        },
      },
    });
    expect(
      copy.sessionExercises.map((s) => [
        s.plannedSets,
        s.targetRepMin,
        s.targetRepMax,
      ]),
    ).toEqual([
      [3, 6, 8],
      [2, 12, 15],
    ]);
    // The custom exercise was created under B (RD-10).
    expect(copy.sessionExercises[1].exercise.userId).toBe(b.userId);
    // B edits the copy; A's source is unchanged (case 19).
    await updateSessionExercise(b, {
      sessionExerciseId: copy.sessionExercises[0].id,
      plannedSets: 5,
      targetRepMin: 6,
      targetRepMax: 8,
    });
    const src = await db().sessionExercise.findFirstOrThrow({
      where: { sessionId: plan.upper.id, position: 0 },
    });
    expect(src.plannedSets).toBe(3);
    expect((await listInvitations(a)).outgoing[0].status).toBe("accepted");
  });

  it("C can't see, accept, or decline B's invitation (case 11)", async () => {
    const a = await person("i_a2");
    await person("i_b2");
    const c = await person("i_c2");
    const { upper } = await senderPlan(a);
    const sent = await sendUpper(a, "i_b2", upper.id);
    const id = sent.invitation.id;
    await expect(getInvitationPreview(c, id)).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(
      acceptInvitation(c, id, {
        version: "0".repeat(16),
        mesocycleId: null,
        dayOfWeek: null,
      }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(declineInvitation(c, id)).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(withdrawInvitation(c, id)).rejects.toMatchObject({
      code: "not_found",
    });
    expect((await listInvitations(c)).incoming).toEqual([]);
  });

  it("a withdrawn invitation can't be accepted; an accepted copy survives a later withdraw (cases 12, 13)", async () => {
    const a = await person("i_a3");
    const b = await person("i_b3");
    const { upper, lower } = await senderPlan(a);
    const s1 = await sendUpper(a, "i_b3", upper.id);
    const v1 = await versionOf(b, s1.invitation.id);
    await withdrawInvitation(a, s1.invitation.id);
    await expect(
      acceptInvitation(b, s1.invitation.id, {
        version: v1,
        mesocycleId: null,
        dayOfWeek: null,
      }),
    ).rejects.toMatchObject({
      code: "conflict",
      message: "This was withdrawn.",
    });
    const s2 = await sendUpper(a, "i_b3", lower.id);
    const v2 = await versionOf(b, s2.invitation.id);
    await acceptInvitation(b, s2.invitation.id, {
      version: v2,
      mesocycleId: null,
      dayOfWeek: null,
    });
    await expect(withdrawInvitation(a, s2.invitation.id)).rejects.toMatchObject(
      { code: "conflict" },
    );
    expect(
      await db().session.count({
        where: { userId: b.userId, name: "Lower A" },
      }),
    ).toBe(1);
  });

  it("a double accept creates one copy (case 14)", async () => {
    const a = await person("i_a4");
    const b = await person("i_b4");
    const { upper } = await senderPlan(a);
    const sent = await sendUpper(a, "i_b4", upper.id);
    const version = await versionOf(b, sent.invitation.id);
    const input = { version, mesocycleId: null, dayOfWeek: null };
    const results = await Promise.allSettled([
      acceptInvitation(b, sent.invitation.id, input),
      acceptInvitation(b, sent.invitation.id, input),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await db().session.count({ where: { userId: b.userId } })).toBe(1);
    expect(await db().mesocycle.count({ where: { userId: b.userId } })).toBe(1);
  });

  it("sending the same workout again refreshes the pending copy (RD-25)", async () => {
    const a = await person("i_a5");
    await person("i_b5");
    const { upper } = await senderPlan(a);
    const first = await sendUpper(a, "i_b5", upper.id);
    const again = await sendUpper(a, "i_b5", upper.id);
    expect(again.refreshed).toBe(true);
    expect(again.invitation.id).toBe(first.invitation.id);
    expect(
      await db().shareInvitation.count({ where: { userId: a.userId } }),
    ).toBe(1);
  });

  it("decline is the recipient's, and is idempotent", async () => {
    const a = await person("i_a6");
    const b = await person("i_b6");
    const { upper } = await senderPlan(a);
    const sent = await sendUpper(a, "i_b6", upper.id);
    expect(
      (await declineInvitation(b, sent.invitation.id)).invitation.status,
    ).toBe("declined");
    expect(
      (await declineInvitation(b, sent.invitation.id)).invitation.status,
    ).toBe("declined");
    expect((await listInvitations(a)).outgoing[0].status).toBe("declined");
  });

  it("a finished workout's structure arrives with empty performance fields (case 23)", async () => {
    const { startWingItWorkout, addWingItExercise } =
      await import("@/lib/logging/wing-it");
    const { logSet } = await import("@/lib/logging/logged-sets");
    const { completeWorkout } = await import("@/lib/logging/sessions");
    const a = await person("i_a7");
    const b = await person("i_b7");
    const bench = await library("Struct Bench");
    const ga = await db().gym.create({
      data: { userId: a.userId, name: "A Gym" },
    });
    const gb = await db().gym.create({
      data: { userId: b.userId, name: "B Gym" },
    });
    const { loggedSessionId } = await startWingItWorkout(a, { gymId: ga.id });
    const le = await addWingItExercise(a, {
      loggedSessionId,
      exerciseId: bench.id,
    });
    await logSet(a, {
      loggedExerciseId: le.loggedExerciseId,
      setNumber: 1,
      weightLbs: 225,
      reps: 5,
      rir: 1,
    });
    await completeWorkout(a, { loggedSessionId });
    const sent = await sendInvitation(a, {
      username: "i_b7",
      kind: "structure",
      sourceId: loggedSessionId,
    });
    expect(JSON.stringify(sent)).not.toContain("225");
    const version = await versionOf(b, sent.invitation.id);
    await acceptInvitation(b, sent.invitation.id, {
      version,
      date: TODAY,
      gymId: gb.id,
    });
    expect(await db().loggedSet.count({ where: { userId: b.userId } })).toBe(0);
    const prepared = await db().loggedExercise.findMany({
      where: { userId: b.userId },
    });
    expect(prepared.map((p) => p.preparedSets)).toEqual([1]);
  });
});

/* ------------------------------------------------ whole blocks (15–17) */

describe("whole-block sharing", () => {
  it("imports as an independent draft with every day, target, cardio row, and custom exercise (cases 15–17)", async () => {
    const a = await person("w_a1");
    const b = await person("w_b1");
    const plan = await senderPlan(a);
    const bActive = await createActiveTestMesocycle({
      userId: b.userId,
      name: "B Current",
      startDate: new Date(`${addDays(TODAY, -3)}T00:00:00Z`),
    });
    const bSession = await createTestSession(bActive.id, {
      userId: b.userId,
      name: "B Monday",
      dayOfWeek: 1,
    });
    const sent = await sendInvitation(a, {
      username: "w_b1",
      kind: "block",
      sourceId: plan.meso.id,
    });
    expect(sent.invitation.summary).toBe("2 workouts · 6 weeks");
    const preview = await getInvitationPreview(b, sent.invitation.id);
    if (preview.preview.status !== "live") throw new Error("not live");
    expect(
      preview.preview.block?.sessions.map((s) => [
        s.name,
        s.dayOfWeek,
        s.exercises.length,
      ]),
    ).toEqual([
      ["Upper A", 1, 2],
      ["Lower A", 4, 3],
    ]);
    expect(preview.preview.block?.cardio).toEqual([
      { dayOfWeek: 3, type: "Incline Walk", durationMin: 20 },
    ]);
    const out = await acceptInvitation(b, sent.invitation.id, {
      version: preview.preview.version,
    });
    expect(out).toMatchObject({ name: "Hypertrophy Block 3" });
    const draft = await db().mesocycle.findFirstOrThrow({
      where: { id: (out as { mesocycleId: string }).mesocycleId },
      include: {
        sessions: {
          orderBy: { position: "asc" },
          include: {
            sessionExercises: {
              orderBy: { position: "asc" },
              include: { exercise: true },
            },
          },
        },
        plannedCardio: true,
      },
    });
    expect(draft).toMatchObject({
      userId: b.userId,
      status: "draft",
      startDate: null,
      lengthWeeks: 6,
      deloadEveryWeeks: 3,
    });
    expect(
      draft.sessions.map((s) => [
        s.name,
        s.dayOfWeek,
        s.sessionExercises.map((se) => [
          se.plannedSets,
          se.targetRepMin,
          se.targetRepMax,
        ]),
      ]),
    ).toEqual([
      [
        "Upper A",
        1,
        [
          [3, 6, 8],
          [2, 12, 15],
        ],
      ],
      [
        "Lower A",
        4,
        [
          [4, 5, 5],
          [2, 10, 12],
          [3, 12, 15],
        ],
      ],
    ]);
    expect(
      draft.plannedCardio.map((c) => [c.dayOfWeek, c.type, c.durationMin]),
    ).toEqual([[3, "Incline Walk", 20]]);
    // Customs: the chest fly once across both workouts, the shoulders fly separate; all B's.
    const customs = await db().exercise.findMany({
      where: { userId: b.userId, isCustom: true },
    });
    expect(customs.map((c) => [c.name, c.primaryMuscle]).sort()).toEqual([
      ["Cable Fly", "chest"],
      ["Cable Fly", "shoulders"],
    ]);
    const upperFly = draft.sessions[0].sessionExercises[1].exercise;
    const lowerFly = draft.sessions[1].sessionExercises[1].exercise;
    expect(upperFly.id).toBe(lowerFly.id);
    for (const s of draft.sessions)
      for (const se of s.sessionExercises)
        expect(
          se.exercise.userId === null || se.exercise.userId === b.userId,
        ).toBe(true);
    // B's active block is untouched (case 17).
    const still = await db().mesocycle.findUniqueOrThrow({
      where: { id: bActive.id },
      include: { sessions: true },
    });
    expect(still.status).toBe("active");
    expect(still.sessions.map((s) => s.id)).toEqual([bSession.id]);
    // A's block is untouched.
    expect(
      await db().session.count({ where: { mesocycleId: plan.meso.id } }),
    ).toBe(2);
  });

  it("a block also travels by link, imported as a draft (RD-33)", async () => {
    const a = await person("w_a2");
    const b = await person("w_b2");
    const plan = await senderPlan(a);
    const share = await shareWorkout(a, {
      kind: "block",
      mesocycleId: plan.meso.id,
    });
    expect(share.kind).toBe("block");
    const preview = await getSharePreview(b, share.code);
    if (!preview || preview.status !== "live") throw new Error("not live");
    expect(preview.block?.sessions).toHaveLength(2);
    const out = await addSharedBlock(b, {
      code: share.code,
      version: preview.version,
    });
    const draft = await db().mesocycle.findUniqueOrThrow({
      where: { id: out.mesocycleId },
    });
    expect(draft).toMatchObject({ userId: b.userId, status: "draft" });
    // A template action on a block link is refused, by kind.
    await expect(
      addSharedToPlan(b, {
        code: share.code,
        version: preview.version,
        mesocycleId: null,
        dayOfWeek: null,
      }),
    ).rejects.toMatchObject({ code: "validation_error" });
  });

  it("an empty block can't be shared", async () => {
    const a = await person("w_a3");
    await person("w_b3");
    const meso = await createTestMesocycle({ userId: a.userId, name: "Empty" });
    await createTestSession(meso.id, {
      userId: a.userId,
      name: "Nothing",
      dayOfWeek: isoWeekday(TODAY),
    });
    await expect(
      sendInvitation(a, { username: "w_b3", kind: "block", sourceId: meso.id }),
    ).rejects.toMatchObject({ code: "validation_error" });
  });
});

/* ------------------------------------------------------ account deletion */

describe("account deletion (RD-38)", () => {
  it("removes both sides' social rows; accepted copies stay with their owners", async () => {
    const a = await person("d_a1");
    const b = await person("d_b1");
    const { upper, lower } = await senderPlan(a);
    await friends(a, b, "d_b1", "d_a1");
    await block(b, "d_a1").then(() => unblock(b, "d_a1"));
    await friends(a, b, "d_b1", "d_a1");
    const kept = await sendUpper(a, "d_b1", upper.id);
    const v = await versionOf(b, kept.invitation.id);
    await acceptInvitation(b, kept.invitation.id, {
      version: v,
      mesocycleId: null,
      dayOfWeek: null,
    });
    await sendUpper(a, "d_b1", lower.id); // pending at deletion
    await deleteAccount(a, { deleteAuthUser: async () => "deleted" });
    expect(
      await db().friendship.count({
        where: { OR: [{ userLow: a.userId }, { userHigh: a.userId }] },
      }),
    ).toBe(0);
    expect(
      await db().shareInvitation.count({
        where: { OR: [{ userId: a.userId }, { recipientId: a.userId }] },
      }),
    ).toBe(0);
    expect((await listInvitations(b)).incoming).toEqual([]);
    expect((await listFriends(b)).friends).toEqual([]);
    expect(
      await db().session.count({
        where: { userId: b.userId, name: "Upper A" },
      }),
    ).toBe(1);
  });
});

/* ------------------------------------------------------- no ids leak (24) */

describe("no account id on the wire", () => {
  it("search, profiles, friends, invitations, and previews carry no user id", async () => {
    const a = await person("n_a1");
    const b = await person("n_b1");
    const { upper } = await senderPlan(a);
    await friends(a, b, "n_b1", "n_a1");
    const sent = await sendUpper(a, "n_b1", upper.id);
    const outputs = [
      await findPeople(a, "n_b"),
      await getProfile(a, "n_b1"),
      await listFriends(a),
      await listFriends(b),
      sent,
      await listInvitations(a),
      await listInvitations(b),
      await getInvitationPreview(b, sent.invitation.id),
    ];
    const json = JSON.stringify(outputs);
    expect(json).not.toContain(a.userId);
    expect(json).not.toContain(b.userId);
    expect(json).not.toContain(upper.id);
  });
});

/* ------------------------------------------- independent review fixes */

describe("review fixes", () => {
  it("B1: a hidden sender can still be blocked by the person they sent to", async () => {
    const x = await person("rv_x1", { discoverable: false });
    const y = await person("rv_y1");
    const { upper } = await senderPlan(x);
    const sent = await sendUpper(x, "rv_y1", upper.id);
    // Y can open X's profile (X named themselves by sending) and block them.
    expect((await getProfile(y, "rv_x1")).relationship).toBe("none");
    await block(y, "rv_x1");
    expect(
      (
        await db().shareInvitation.findUniqueOrThrow({
          where: { id: sent.invitation.id },
        })
      ).status,
    ).toBe("declined");
    await expect(sendUpper(x, "rv_y1", upper.id)).rejects.toMatchObject({
      code: "not_found",
    });
    // A stranger still can't find X.
    const z = await person("rv_z1");
    await expect(getProfile(z, "rv_x1")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("B2: '_' is a username character, never a wildcard", async () => {
    const a = await person("rv_a2");
    await person("sxm_one");
    await person("s_m_two");
    expect((await findPeople(a, "___")).results).toEqual([]);
    expect((await findPeople(a, "s_m")).results.map((r) => r.username)).toEqual(
      ["s_m_two"],
    );
  });

  it("NB3: an account without a username can't send requests or workouts", async () => {
    const a = await createTestAccount();
    await person("rv_b3");
    const { upper } = await senderPlan(a);
    await expect(sendFriendRequest(a, "rv_b3")).rejects.toMatchObject({
      code: "validation_error",
    });
    await expect(sendUpper(a, "rv_b3", upper.id)).rejects.toMatchObject({
      code: "validation_error",
    });
  });

  it("NB1: a request left beside a block can't be accepted and isn't listed", async () => {
    const a = await person("rv_a4");
    const b = await person("rv_b4");
    await sendFriendRequest(a, "rv_b4");
    // A block written outside the request's lock (the race's end state).
    await db().userBlock.create({
      data: { userId: b.userId, blockedUserId: a.userId },
    });
    expect((await listFriends(b)).incoming).toEqual([]);
    expect((await getSocialCounts(b)).incomingRequests).toBe(0);
    await expect(acceptFriendRequest(b, "rv_a4")).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("NB5: a display name can't pass for Overload or its staff", async () => {
    const a = await person("rv_a5");
    await expect(
      updateMySocial(a, { displayName: "Overload Support" }),
    ).rejects.toMatchObject({
      code: "validation_error",
    });
  });
});
