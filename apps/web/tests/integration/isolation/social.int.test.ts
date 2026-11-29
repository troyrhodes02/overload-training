/**
 * Pitch 27B isolation (spec §10, CLAUDE.md first invariant): the scoped client
 * returns only the acting account's own ShareInvitation and UserBlock rows,
 * refuses the un-owned Friendship table outright, and a third account can't
 * read, change, or detect anyone else's relationship or invitation through
 * the social services. Endpoint-level cases are in mobile-api.int.test.ts.
 */
import { randomUUID } from "node:crypto";
import { getTestPrisma } from "../support/db";
import { createTestAccount } from "../support/accounts";
import {
  acceptFriendRequest,
  block,
  listFriends,
  sendFriendRequest,
} from "@/lib/social/friends";
import {
  getInvitationPreview,
  listInvitations,
  sendInvitation,
} from "@/lib/social/invitations";
import { getProfile } from "@/lib/social/profiles";
import { activePlan, library } from "./fixtures";

async function world() {
  const lib = await library();
  const tag = randomUUID().replace(/-/g, "").slice(0, 8);
  const [a, b, c] = await Promise.all([
    createTestAccount(),
    createTestAccount(),
    createTestAccount(),
  ]);
  const names = { a: `ia_${tag}`, b: `ib_${tag}`, c: `ic_${tag}` };
  for (const [acc, username] of [
    [a, names.a],
    [b, names.b],
    [c, names.c],
  ] as const) {
    await getTestPrisma().profile.update({
      where: { userId: acc.userId },
      // Opted in (Pitch 27C: accounts start hidden and friends-only).
      data: { username, discoverable: true, incomingShares: "anyone" },
    });
  }
  const plan = await activePlan(a, lib, "Iso");
  await sendFriendRequest(a, names.b);
  await acceptFriendRequest(b, names.a);
  const sent = await sendInvitation(a, {
    username: names.b,
    kind: "template",
    sourceId: plan.session.id,
  });
  await block(a, names.c);
  return { a, b, c, names, invitationId: sent.invitation.id };
}

it("the scoped client sees only the account's own invitations and blocks", async () => {
  const { a, b, c } = await world();
  expect((await b.db.shareInvitation.findMany()).map((r) => r.userId)).toEqual(
    [],
  );
  expect((await a.db.shareInvitation.findMany()).map((r) => r.userId)).toEqual([
    a.userId,
  ]);
  expect(await c.db.userBlock.findMany()).toEqual([]);
  expect((await a.db.userBlock.findMany()).map((r) => r.userId)).toEqual([
    a.userId,
  ]);
  // A targeted write naming another account's row changes nothing.
  const aRow = (await a.db.shareInvitation.findMany())[0];
  const n = await c.db.shareInvitation.updateMany({
    where: { id: aRow.id },
    data: { title: "Hijacked" },
  });
  expect(n.count).toBe(0);
});

it("the scoped client refuses the un-owned friendships table", async () => {
  const { a } = await world();
  const scoped = a.db as unknown as {
    friendship: { findMany: () => Promise<unknown> };
  };
  await expect(scoped.friendship.findMany()).rejects.toThrow();
});

it("a third account can't see or detect A and B's friendship or invitation", async () => {
  const { a, b, c, names, invitationId } = await world();
  // A blocked C: A is simply not found for C.
  await expect(getProfile(c, names.a)).rejects.toMatchObject({
    code: "not_found",
  });
  const cB = await getProfile(c, names.b);
  expect(cB.relationship).toBe("none");
  expect(await listFriends(c)).toEqual({
    friends: [],
    incoming: [],
    outgoing: [],
    blocked: [],
  });
  expect(await listInvitations(c)).toEqual({ incoming: [], outgoing: [] });
  await expect(getInvitationPreview(c, invitationId)).rejects.toMatchObject({
    code: "not_found",
  });
  // Neither A nor B appear with an id anywhere C can read.
  const json = JSON.stringify([cB, await listFriends(c)]);
  expect(json).not.toContain(a.userId);
  expect(json).not.toContain(b.userId);
});
