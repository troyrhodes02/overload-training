import "server-only";
import type { Account } from "@/lib/data/account";
import {
  addSharedBlock,
  addSharedToPlan,
  parseAddBlockInput,
  parseAddToPlanInput,
  parseRecordInput,
  recordSharedWorkout,
} from "@/lib/sharing/imports";
import { getSharePreview } from "@/lib/sharing/preview";
import {
  listShares,
  parseShareSource,
  revokeShare,
  shareWorkout,
} from "@/lib/sharing/shares";
import { normalizeShareCode } from "@overload/shared/sharing/code";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import type {
  RecordSharedWorkoutResponseDto,
  RevokeShareResponseDto,
  SharePreviewDto,
  ShareResponseDto,
  SharesResponseDto,
} from "@overload/shared/contracts/sharing";
import { readJsonObject } from "./body";
import { ApiFailure } from "./errors";
import { withIdempotency } from "./idempotency";
import { requireIdempotencyKey } from "./resources";

/**
 * Friends & Workout Sharing's mobile adapters (Pitch 27 spec §8). Thin shells
 * over the modules the web's server actions call (src/lib/sharing/): the
 * account is the verified token's, every rule stays in those modules, and the
 * adapters check only a request's SHAPE.
 *
 * Retry safety: E1 is a natural-key write (one live share per workout), E3 is
 * idempotent, E6 reuses the account's open draft, and E5 — the one create
 * with no natural key — takes an Idempotency-Key. A code in a path is
 * normalized before anything reads it; a malformed one is simply not found.
 */

export const SHARING_BODY_LIMIT = 2_048;

function code(raw: string): string {
  const c = normalizeShareCode(raw);
  if (!c) throw new ApiFailure("not_found", SHARE_COPY.invalid);
  return c;
}

/** E1 `POST /shares`. */
export async function shareFromRequest(
  account: Account,
  request: Request,
): Promise<ShareResponseDto> {
  const body = await readJsonObject(request, SHARING_BODY_LIMIT);
  return { share: await shareWorkout(account, parseShareSource(body)) };
}

/** E2 `GET /shares`. */
export async function readShares(account: Account): Promise<SharesResponseDto> {
  return { shares: await listShares(account) };
}

/** E3 `DELETE /shares/{shareId}`. */
export async function revokeShareFromRequest(
  account: Account,
  shareId: string,
): Promise<RevokeShareResponseDto> {
  return { share: await revokeShare(account, shareId) };
}

/** E4 `GET /shared/{code}`: the preview. Writes nothing. */
export async function readSharePreview(
  account: Account,
  rawCode: string,
): Promise<SharePreviewDto> {
  const preview = await getSharePreview(account, code(rawCode));
  if (!preview) throw new ApiFailure("not_found", SHARE_COPY.invalid);
  return preview;
}

/** E5 `POST /shared/{code}/plan` with an `Idempotency-Key`. */
export async function addSharedToPlanFromRequest(
  account: Account,
  rawCode: string,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  const shareCode = code(rawCode);
  const body = await readJsonObject(request, SHARING_BODY_LIMIT);
  return addSharedToPlanWithKey(account, { key, code: shareCode, body });
}

/**
 * The idempotent Add to my plan both clients use: the phone with its
 * Idempotency-Key, the web with a key generated once per rendered form. One
 * mechanism and one scope, so a retry from either answers with the first
 * result (the same new session), never a second copy.
 */
export function addSharedToPlanWithKey(
  account: Account,
  args: { key: string; code: string; body: unknown },
): Promise<Response> {
  const input = parseAddToPlanInput(args.body);
  return withIdempotency(
    account,
    {
      key: args.key,
      scope: "POST /v1/shared/{code}/plan",
      body: { code: args.code, ...input },
    },
    async (tx) => ({
      status: 200,
      body: await addSharedToPlan(account, { code: args.code, ...input }, tx),
    }),
  );
}

/** E6 `POST /shared/{code}/workout`. */
export async function recordSharedFromRequest(
  account: Account,
  rawCode: string,
  request: Request,
): Promise<RecordSharedWorkoutResponseDto> {
  const shareCode = code(rawCode);
  const body = await readJsonObject(request, SHARING_BODY_LIMIT);
  return recordSharedWorkout(account, {
    code: shareCode,
    ...parseRecordInput(body),
  });
}

/** Pitch 27B: `POST /shared/{code}/block` (Add block to my plan), keyed. */
export async function addSharedBlockFromRequest(
  account: Account,
  rawCode: string,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  const shareCode = code(rawCode);
  const body = await readJsonObject(request, SHARING_BODY_LIMIT);
  return addSharedBlockWithKey(account, { key, code: shareCode, body });
}

export function addSharedBlockWithKey(
  account: Account,
  args: { key: string; code: string; body: unknown },
): Promise<Response> {
  const input = parseAddBlockInput(args.body);
  return withIdempotency(
    account,
    {
      key: args.key,
      scope: "POST /v1/shared/{code}/block",
      body: { code: args.code, ...input },
    },
    async (tx) => ({
      status: 200,
      body: await addSharedBlock(account, { code: args.code, ...input }, tx),
    }),
  );
}
