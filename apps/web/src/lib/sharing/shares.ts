import "server-only";
import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { DomainError, isUniqueViolation, isUuid } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import type { AccountTx } from "@/lib/data/account-db";
import { generateShareCode, sharePath } from "@overload/shared/sharing/code";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import {
  SHARE_LIFETIME_DAYS,
  SHARE_MAX_LIVE_PER_ACCOUNT,
} from "@overload/shared/sharing/limits";
import {
  parseShareSnapshot,
  type ShareSnapshot,
} from "@overload/shared/sharing/snapshot";
import type { ShareDto } from "@overload/shared/contracts/sharing";
import type { WorkoutShareKindValue } from "@overload/shared/enums";
import { structureSnapshot, templateSnapshot } from "./snapshots";

/**
 * The sender's side of Friends & Workout Sharing (Pitch 27 spec §5, §7.3).
 * Every function takes the acting Account and runs on its scoped client, so
 * another account's share or workout is "not found", exactly like a missing
 * one. Nothing here reads another account's data or anything a recipient did.
 *
 * One live share per source (RD-18): sharing the same workout again returns
 * the same code with the snapshot rebuilt from the workout as it is now and
 * 30 more days, so Share is safe to repeat (a natural-key write). A revoked
 * or expired share is never revived; sharing again issues a new code.
 */

export type ShareSource =
  | { kind: "template"; sessionId: string }
  | { kind: "structure"; loggedSessionId: string };

const NOT_FOUND = "That shared link doesn't exist.";
const DAY_MS = 24 * 60 * 60 * 1000;

/** The web link for a code, on this deployment's canonical public origin. */
export function shareUrl(code: string): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  return `${base.replace(/\/$/, "")}${sharePath(code)}`;
}

type ShareRow = {
  id: string;
  kind: WorkoutShareKindValue;
  title: string;
  code: string;
  snapshot: Prisma.JsonValue;
  expiresAt: Date;
  createdAt: Date;
};

const shareSelect = {
  id: true,
  kind: true,
  title: true,
  code: true,
  snapshot: true,
  expiresAt: true,
  createdAt: true,
} as const;

function toDto(row: ShareRow): ShareDto {
  const snapshot = parseShareSnapshot(row.snapshot);
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    code: row.code,
    url: shareUrl(row.code),
    exerciseCount: snapshot?.exercises.length ?? 0,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

/** Parse untrusted input (a form or a request body) into a share source. */
export function parseShareSource(raw: unknown): ShareSource {
  const o = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  if (o.kind === "template" && typeof o.sessionId === "string") {
    return { kind: "template", sessionId: o.sessionId };
  }
  if (o.kind === "structure" && typeof o.loggedSessionId === "string") {
    return { kind: "structure", loggedSessionId: o.loggedSessionId };
  }
  throw new DomainError("validation_error", "Choose a workout to share.", {
    kind: "Send template with sessionId, or structure with loggedSessionId.",
  });
}

/** Share a workout: the live link for it, refreshed, or a new one. */
export async function shareWorkout(
  account: Account,
  source: ShareSource,
): Promise<ShareDto> {
  const run = () =>
    account.db.$transaction((tx) => shareWorkoutInTx(account, source, tx));
  try {
    return await run();
  } catch (error) {
    // A concurrent Share of the same workout won the one-live index (or,
    // astronomically rarely, two codes collided): run again, which now finds
    // and refreshes the winner, like a replay.
    if (isUniqueViolation(error)) return run();
    throw error;
  }
}

async function shareWorkoutInTx(
  account: Account,
  source: ShareSource,
  tx: AccountTx,
): Promise<ShareDto> {
  let snapshot: ShareSnapshot;
  let where: Prisma.WorkoutShareWhereInput;
  let link: { sourceSessionId?: string; sourceLoggedSessionId?: string };
  if (source.kind === "template") {
    const built = await templateSnapshot(tx, source.sessionId);
    snapshot = built.snapshot;
    where = { sourceSessionId: built.sourceSessionId };
    link = { sourceSessionId: built.sourceSessionId };
  } else {
    const built = await structureSnapshot(tx, source.loggedSessionId);
    snapshot = built.snapshot;
    where = { sourceLoggedSessionId: built.sourceLoggedSessionId };
    link = { sourceLoggedSessionId: built.sourceLoggedSessionId };
  }
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SHARE_LIFETIME_DAYS * DAY_MS);
  const json = snapshot as unknown as Prisma.InputJsonValue;

  const existing = await tx.workoutShare.findFirst({
    where: { ...where, revokedAt: null },
    select: { id: true, expiresAt: true },
  });
  if (existing && existing.expiresAt > now) {
    const row = await tx.workoutShare.update({
      where: { id: existing.id },
      data: { snapshot: json, title: snapshot.title, expiresAt },
      select: shareSelect,
    });
    return toDto(row);
  }
  if (existing) {
    // Expired: retire it, so the source's one live slot is free again.
    await tx.workoutShare.update({
      where: { id: existing.id },
      data: { revokedAt: now },
    });
  }
  const live = await tx.workoutShare.count({
    where: { revokedAt: null, expiresAt: { gt: now } },
  });
  if (live >= SHARE_MAX_LIVE_PER_ACCOUNT) {
    throw new DomainError("validation_error", SHARE_COPY.capReached);
  }
  const row = await tx.workoutShare.create({
    data: {
      userId: account.userId,
      kind: snapshot.kind,
      code: generateShareCode(randomBytes(13)),
      title: snapshot.title,
      snapshot: json,
      expiresAt,
      ...link,
    },
    select: shareSelect,
  });
  return toDto(row);
}

/** The account's live share links, newest first. */
export async function listShares(account: Account): Promise<ShareDto[]> {
  const rows = await account.db.workoutShare.findMany({
    where: { revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    select: shareSelect,
  });
  return rows.map(toDto);
}

/**
 * Stop sharing a link. Idempotent: an already revoked or expired link of the
 * account answers the same. Copies recipients already took are untouched —
 * nothing references them (RD-8, RD-9).
 */
export async function revokeShare(
  account: Account,
  shareId: string,
): Promise<{ id: string; revoked: true }> {
  const row = isUuid(shareId)
    ? await account.db.workoutShare.findUnique({
        where: { id: shareId },
        select: { id: true, revokedAt: true },
      })
    : null;
  if (!row) throw new DomainError("not_found", NOT_FOUND);
  if (row.revokedAt === null) {
    await account.db.workoutShare.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  return { id: row.id, revoked: true };
}

/** The live share of a source, if any (the dialog opens on it). */
export async function liveShareFor(
  account: Account,
  source: ShareSource,
): Promise<ShareDto | null> {
  if (
    (source.kind === "template" && !isUuid(source.sessionId)) ||
    (source.kind === "structure" && !isUuid(source.loggedSessionId))
  ) {
    return null;
  }
  const row = await account.db.workoutShare.findFirst({
    where: {
      revokedAt: null,
      expiresAt: { gt: new Date() },
      ...(source.kind === "template"
        ? { sourceSessionId: source.sessionId }
        : { sourceLoggedSessionId: source.loggedSessionId }),
    },
    select: shareSelect,
  });
  return row ? toDto(row) : null;
}
