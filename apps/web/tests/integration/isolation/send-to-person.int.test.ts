/**
 * Overload 2.0 B — Send a workout from a profile (spec §14.2a; RD-B-16,
 * RD-B-42, RD-B-50, RD-B-51). `sendToPersonAction` takes a username, a kind
 * and a source id from the client, so it is tested as hostile input, in the
 * §14.2 world. The sender is always the auth session's account; the
 * unchanged `sendInvitation` decides what the three arguments may reach.
 */
const mockRequireAccount = jest.fn();
jest.mock("@/lib/data/account", () => ({
  ...jest.requireActual("@/lib/data/account"),
  requireAccount: () => mockRequireAccount(),
}));
jest.mock("next/cache", () => ({
  refresh: jest.fn(),
  revalidatePath: jest.fn(),
}));

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { Account } from "@/lib/data/account";
import { sendToPersonAction } from "@/app/(app)/people/actions";
import { getInvitationPreview } from "@/lib/social/invitations";
import {
  completeWorkoutAndReconcile,
  logSetAndReconcile,
} from "@/lib/logging/workflows";
import { addSession, addSessionExercise } from "@/lib/plan/sessions";
import { SOCIAL_COPY } from "@overload/shared/social/copy";
import { getTestPrisma } from "../support/db";
import { createTestAccount } from "../support/accounts";
import { canaryWorld, type CanaryWorld } from "./canary-world";
import { startToday, todayWeekday } from "./fixtures";

const as = (account: Account) => mockRequireAccount.mockResolvedValue(account);

const invitationCount = () => getTestPrisma().shareInvitation.count();

/** Each case starts with a fresh send allowance (30 an hour per account). */
async function clearSendThrottle() {
  await getTestPrisma().authThrottle.deleteMany({
    where: { action: "social_send" },
  });
}

/** A's finished planned workout, and B's own session, workout and block. */
async function sources(w: CanaryWorld) {
  const p = getTestPrisma();
  const aWorkout = await p.loggedSession.findFirstOrThrow({
    where: { userId: w.accounts.a.userId, status: "complete", kind: "planned" },
    select: { id: true },
  });
  const b = w.accounts.b;
  const { loggedSessionId, les } = await startToday(b, w.bPlan);
  for (const le of les) {
    await logSetAndReconcile(b, {
      loggedExerciseId: le.id,
      setNumber: 1,
      weightLbs: 135,
      reps: 5,
    });
  }
  await completeWorkoutAndReconcile(b, { loggedSessionId });
  return {
    aWorkoutId: aWorkout.id,
    b: {
      template: w.bPlan.session.id,
      structure: loggedSessionId,
      block: w.bPlan.meso.id,
    },
  };
}

let w: CanaryWorld;
let src: Awaited<ReturnType<typeof sources>>;
beforeEach(async () => {
  mockRequireAccount.mockReset();
  jest.mocked(revalidatePath).mockClear();
  w = await canaryWorld({ aDiscoverable: true });
  src = await sources(w);
  await clearSendThrottle();
});

it("the sender is always the session's account", async () => {
  as(w.accounts.a);
  const before = await invitationCount();
  const sent = await sendToPersonAction(w.names.b, "structure", src.aWorkoutId);
  expect(sent.ok).toBe(true);
  expect(await invitationCount()).toBe(before + 1);
  const row = await getTestPrisma().shareInvitation.findFirstOrThrow({
    where: { id: sent.ok ? sent.data.invitation.id : "" },
  });
  expect([row.userId, row.recipientId]).toEqual([
    w.accounts.a.userId,
    w.accounts.b.userId,
  ]);
  // The new row is revalidated where it shows (spec §8.6).
  expect(revalidatePath).toHaveBeenCalledWith("/people/[username]", "page");
  expect(revalidatePath).toHaveBeenCalledWith("/shared");

  // With B's session the same call sends as B, whatever the arguments say.
  as(w.accounts.b);
  const asB = await sendToPersonAction(w.names.a, "template", src.b.template);
  expect(asB.ok).toBe(true);
  const bRow = await getTestPrisma().shareInvitation.findFirstOrThrow({
    where: { id: asB.ok ? asB.data.invitation.id : "" },
  });
  expect([bRow.userId, bRow.recipientId]).toEqual([
    w.accounts.b.userId,
    w.accounts.a.userId,
  ]);
  // The action has no parameter that could name a sender.
  expect(sendToPersonAction.length).toBe(3);
});

it("another account's source is not found like a random id, for each kind, and creates nothing", async () => {
  as(w.accounts.a);
  const before = await invitationCount();
  for (const kind of ["template", "structure", "block"] as const) {
    const foreign = await sendToPersonAction(w.names.b, kind, src.b[kind]);
    const random = await sendToPersonAction(w.names.b, kind, randomUUID());
    expect({ kind, foreign }).toEqual({ kind, foreign: random });
    expect(foreign).toMatchObject({ ok: false, error: { code: "not_found" } });
  }
  expect(await invitationCount()).toBe(before);
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("a source sent as the wrong kind is not found like a random id, and creates nothing", async () => {
  as(w.accounts.a);
  const before = await invitationCount();
  const own = {
    template: w.training.session.id,
    structure: src.aWorkoutId,
    block: w.training.meso.id,
  };
  for (const [kind, sourceId] of [
    ["template", own.block],
    ["template", own.structure],
    ["structure", own.template],
    ["structure", own.block],
    ["block", own.template],
    ["block", own.structure],
  ] as const) {
    const mismatched = await sendToPersonAction(w.names.b, kind, sourceId);
    const random = await sendToPersonAction(w.names.b, kind, randomUUID());
    expect({ kind, sourceId, mismatched }).toEqual({
      kind,
      sourceId,
      mismatched: random,
    });
    expect(mismatched).toMatchObject({
      ok: false,
      error: { code: "not_found" },
    });
  }
  expect(await invitationCount()).toBe(before);
});

it("a missing, hidden, suspended or blocking recipient is one identical not found, and nothing is created", async () => {
  // E is a stranger who turned search off; H is suspended (and searchable).
  await getTestPrisma().profile.update({
    where: { userId: w.accounts.e.userId },
    data: { discoverable: false },
  });
  const h = await createTestAccount();
  const hName = `hh_${w.names.a.slice(3)}`;
  await getTestPrisma().profile.update({
    where: { userId: h.userId },
    data: {
      username: hName,
      discoverable: true,
      incomingShares: "anyone",
      status: "suspended",
    },
  });
  as(w.accounts.a);
  const before = await invitationCount();
  const answers = [];
  for (const username of [
    `zz_${w.names.a.slice(3)}`, // never existed
    w.names.e, // private stranger
    hName, // suspended
    w.names.g, // blocked A
  ]) {
    answers.push(
      await sendToPersonAction(username, "structure", src.aWorkoutId),
    );
  }
  expect(answers[0]).toEqual({
    ok: false,
    error: { code: "not_found", message: SOCIAL_COPY.notFound },
  });
  for (const a of answers) {
    expect(JSON.stringify(a)).toBe(JSON.stringify(answers[0]));
  }
  expect(await invitationCount()).toBe(before);
});

it("someone the sender blocked gets the shipped unblock refusal, and nothing is created", async () => {
  as(w.accounts.a);
  const before = await invitationCount();
  const res = await sendToPersonAction(w.names.f, "structure", src.aWorkoutId);
  expect(res).toEqual({
    ok: false,
    error: {
      code: "validation_error",
      message: `Unblock @${w.names.f} to send them workouts.`,
    },
  });
  expect(await invitationCount()).toBe(before);
});

it("a friend's preference refuses only in answer to the send, and nothing is created", async () => {
  await getTestPrisma().profile.update({
    where: { userId: w.accounts.b.userId },
    data: { incomingShares: "nobody" },
  });
  as(w.accounts.a);
  const before = await invitationCount();
  const res = await sendToPersonAction(w.names.b, "structure", src.aWorkoutId);
  expect(res).toEqual({
    ok: false,
    error: { code: "conflict", message: SOCIAL_COPY.notAccepting },
  });
  expect(await invitationCount()).toBe(before);
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("the send throttle and the frozen snapshot are the shipped ones", async () => {
  as(w.accounts.a);
  // The snapshot is frozen at send: renaming the source later changes
  // nothing B sees.
  const template = await addSession(w.accounts.a, {
    mesocycleId: w.training.meso.id,
    name: "Frozen Title",
    // The block already uses today's and tomorrow's weekdays.
    dayOfWeek: ((todayWeekday() + 1) % 7) + 1,
  });
  await addSessionExercise(w.accounts.a, {
    sessionId: template.id,
    exerciseId: w.lib.bench.id,
    plannedSets: "3",
    targetRepMin: "5",
    targetRepMax: "5",
  });
  const sent = await sendToPersonAction(w.names.b, "template", template.id);
  expect(sent.ok).toBe(true);
  await getTestPrisma().session.update({
    where: { id: template.id },
    data: { name: "Renamed Later" },
  });
  const preview = await getInvitationPreview(
    w.accounts.b,
    sent.ok ? sent.data.invitation.id : "",
  );
  expect(JSON.stringify(preview)).toContain("Frozen Title");
  expect(JSON.stringify(preview)).not.toContain("Renamed Later");

  // 30 sends an hour per account, counted on every attempt.
  await clearSendThrottle();
  for (let i = 0; i < 30; i++) {
    await sendToPersonAction(`zz_${i}_missing`, "structure", src.aWorkoutId);
  }
  expect(
    await sendToPersonAction(w.names.b, "structure", src.aWorkoutId),
  ).toMatchObject({ ok: false, error: { code: "rate_limited" } });
});
