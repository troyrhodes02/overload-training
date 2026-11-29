import "server-only";
import { DomainError, isUniqueViolation, isUuid } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import type { AccountTx } from "@/lib/data/account-db";
import {
  invitationForRecipient,
  invitationForSender,
  listInvitations as listInvitationRows,
  resolvePerson,
  settleInvitation,
  socialCounts,
  upsertInvitation,
  type InvitationRow,
} from "@/lib/data/social-access";
import {
  buildSnapshot,
  parseShareSource,
  type ShareSource,
} from "@/lib/sharing/snapshots";
import {
  checkSnapshot,
  importBlockSnapshot,
  importStructureSnapshot,
  importTemplateSnapshot,
  parseAddBlockInput,
  parseAddToPlanInput,
  parseRecordInput,
} from "@/lib/sharing/imports";
import { previewFromSnapshot } from "@/lib/sharing/preview";
import type {
  AcceptInvitationResponseDto,
  InvitationPreviewDto,
  InvitationResponseDto,
  InvitationsResponseDto,
  InvitationSummaryDto,
  SendInvitationResponseDto,
  SocialCountsDto,
} from "@overload/shared/contracts/social";
import {
  blockSummaryLine,
  shareSummaryLine,
} from "@overload/shared/sharing/copy";
import {
  parseAnySnapshot,
  snapshotExercises,
} from "@overload/shared/sharing/snapshot";
import { SOCIAL_COPY } from "@overload/shared/social/copy";
import { INVITATIONS_PENDING_MAX } from "@overload/shared/social/limits";
import {
  personDto,
  requireOwnUsername,
  requireUsername,
  throttle,
} from "./shared";

/**
 * Direct share invitations (Pitch 27B spec §5, RD-12, RD-13, RD-25, RD-30,
 * RD-31). An invitation carries its own frozen snapshot, built by 27A's
 * builders from the SENDER's own rows in the sender's transaction, and is
 * readable only by its recipient (and its sender, as a summary). Accepting
 * runs 27A's importers on the snapshot in ONE transaction of the recipient
 * with the status change, so a double accept or an accept racing a withdraw
 * resolves to exactly one outcome.
 */

function summaryOf(row: InvitationRow): string {
  const snapshot = parseAnySnapshot(row.snapshot);
  if (!snapshot) return "";
  if (snapshot.kind === "block") return blockSummaryLine(snapshot);
  const entries = snapshotExercises(snapshot);
  return shareSummaryLine(snapshot.kind, entries.length);
}

function summaryDto(row: InvitationRow): InvitationSummaryDto {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    summary: summaryOf(row),
    status: row.status,
    person: personDto(row.person),
    createdAt: row.createdAt.toISOString(),
    respondedAt: row.respondedAt ? row.respondedAt.toISOString() : null,
  };
}

/** Send in Overload: a new invitation, or a refreshed pending one (RD-25). */
export async function sendInvitation(
  account: Account,
  raw: unknown,
): Promise<SendInvitationResponseDto> {
  const o = (typeof raw === "object" && raw !== null ? raw : {}) as Record<
    string,
    unknown
  >;
  const username = requireUsername(o.username);
  const source: ShareSource = parseShareSource({
    kind: o.kind,
    sessionId: o.sourceId,
    loggedSessionId: o.sourceId,
    mesocycleId: o.sourceId,
  });
  await requireOwnUsername(account);
  await throttle(account, "social_send");
  const run = () =>
    account.db.$transaction(async (t) => {
      const p = await resolvePerson(account, username, { db: t });
      if (!p) throw new DomainError("not_found", SOCIAL_COPY.notFound);
      if (p.relationship === "self") {
        throw new DomainError(
          "validation_error",
          "You can't send to yourself.",
        );
      }
      if (p.relationship === "blocked") {
        throw new DomainError(
          "validation_error",
          `Unblock @${p.username} to send them workouts.`,
        );
      }
      if (!p.canSend) {
        throw new DomainError("conflict", SOCIAL_COPY.notAccepting);
      }
      const { snapshot, sourceId } = await buildSnapshot(t, source);
      const result = await upsertInvitation(
        t,
        account.userId,
        p.personId,
        { kind: snapshot.kind, title: snapshot.title, snapshot, sourceId },
        new Date(),
        INVITATIONS_PENDING_MAX,
      );
      if (result === "capped") {
        throw new DomainError("validation_error", SOCIAL_COPY.sendCap);
      }
      const row = await invitationForSender(account, result.id, { db: t });
      if (!row) throw new Error("invitation vanished");
      return { invitation: summaryDto(row), refreshed: result.refreshed };
    });
  try {
    return await run();
  } catch (error) {
    // A concurrent send of the same source to the same person won the
    // one-pending index: run again, which refreshes the winner.
    if (isUniqueViolation(error)) return run();
    throw error;
  }
}

export async function listInvitations(
  account: Account,
): Promise<InvitationsResponseDto> {
  const { incoming, outgoing } = await listInvitationRows(account);
  return {
    incoming: incoming.map(summaryDto),
    outgoing: outgoing.map(summaryDto),
  };
}

export async function getSocialCounts(
  account: Account,
): Promise<SocialCountsDto> {
  return socialCounts(account);
}

function unavailable(): DomainError {
  return new DomainError("not_found", SOCIAL_COPY.invitationUnavailable);
}

/** The recipient's preview. Writes nothing. Anyone else: not found. */
export async function getInvitationPreview(
  account: Account,
  id: unknown,
): Promise<InvitationPreviewDto> {
  if (!isUuid(id)) throw unavailable();
  const row = await invitationForRecipient(account, id);
  if (!row || (row.status === "pending" && !row.eligible)) throw unavailable();
  const snapshot = parseAnySnapshot(row.snapshot);
  const preview =
    row.status === "pending" && snapshot
      ? await previewFromSnapshot(account, snapshot, { isOwn: false })
      : ({ status: "unavailable" } as const);
  return {
    invitationId: row.id,
    status: row.status,
    from: personDto(row.person),
    preview,
  };
}

function stateError(status: InvitationRow["status"]): DomainError {
  if (status === "accepted")
    return new DomainError("conflict", SOCIAL_COPY.invitationAdded);
  if (status === "declined")
    return new DomainError("conflict", SOCIAL_COPY.invitationDeclined);
  if (status === "withdrawn")
    return new DomainError("conflict", SOCIAL_COPY.invitationWithdrawn);
  return unavailable();
}

async function acceptInTx(
  account: Account,
  id: string,
  raw: unknown,
  t: AccountTx,
): Promise<AcceptInvitationResponseDto> {
  const row = await invitationForRecipient(account, id, { db: t, lock: true });
  if (!row) throw unavailable();
  if (row.status !== "pending") throw stateError(row.status);
  // Privacy is re-checked as the recipient acts (RD-31).
  if (!row.eligible) throw unavailable();
  const snapshot = parseAnySnapshot(row.snapshot);
  if (!snapshot || snapshot.kind !== row.kind) throw unavailable();
  let result: AcceptInvitationResponseDto;
  if (snapshot.kind === "template") {
    const input = parseAddToPlanInput(raw);
    const s = checkSnapshot(snapshot, "template", input.version);
    result = await importTemplateSnapshot(account, s, input, t);
  } else if (snapshot.kind === "structure") {
    const input = parseRecordInput(raw);
    const s = checkSnapshot(snapshot, "structure", input.version);
    result = await importStructureSnapshot(account, s, input, t);
  } else {
    const input = parseAddBlockInput(raw);
    const s = checkSnapshot(snapshot, "block", input.version);
    result = await importBlockSnapshot(account, s, t);
  }
  const settled = await settleInvitation(
    t,
    account,
    id,
    "accepted",
    new Date(),
  );
  // The row is locked and was pending, so this can't miss; refuse loudly if
  // it ever does rather than leave an import without its status change.
  if (!settled) throw new Error("invitation could not be settled");
  return result;
}

/**
 * Accept (RD-12, RD-30): the import and the status change in one recipient
 * transaction under the invitation's row lock. A unique-key loss (a
 * concurrent Record taking the one open Wing-It, a taken day) runs once more,
 * which then answers like a replay.
 */
export async function acceptInvitation(
  account: Account,
  id: unknown,
  raw: unknown,
  tx?: AccountTx,
): Promise<AcceptInvitationResponseDto> {
  if (!isUuid(id)) throw unavailable();
  // Composed into the caller's transaction (an Idempotency-Key claim): the
  // claim, the import, and the status change commit together.
  if (tx) return acceptInTx(account, id, raw, tx);
  const run = () =>
    account.db.$transaction((t) => acceptInTx(account, id, raw, t));
  try {
    return await run();
  } catch (error) {
    if (isUniqueViolation(error)) return run();
    throw error;
  }
}

export async function declineInvitation(
  account: Account,
  id: unknown,
): Promise<InvitationResponseDto> {
  if (!isUuid(id)) throw unavailable();
  return account.db.$transaction(async (t) => {
    const row = await invitationForRecipient(account, id, {
      db: t,
      lock: true,
    });
    if (!row) throw unavailable();
    if (row.status === "pending") {
      await settleInvitation(t, account, id, "declined", new Date());
    } else if (row.status !== "declined") {
      throw stateError(row.status);
    }
    const after = await invitationForRecipient(account, id, { db: t });
    return { invitation: summaryDto(after ?? row) };
  });
}

/** Withdraw (RD-13): the sender's pending send. Accepted copies are untouched. */
export async function withdrawInvitation(
  account: Account,
  id: unknown,
): Promise<InvitationResponseDto> {
  if (!isUuid(id)) throw unavailable();
  return account.db.$transaction(async (t) => {
    await settleInvitation(t, account, id, "withdrawn", new Date());
    const row = await invitationForSender(account, id, { db: t });
    if (!row) throw unavailable();
    if (row.status === "accepted" || row.status === "declined") {
      throw new DomainError(
        "conflict",
        row.status === "accepted"
          ? "They already added this. Their copy is theirs."
          : "They already declined this.",
      );
    }
    return { invitation: summaryDto(row) };
  });
}
