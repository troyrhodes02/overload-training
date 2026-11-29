"use server";

import { refresh } from "next/cache";
import { requireAccount } from "@/lib/data/account";
import {
  DomainError,
  toActionResult,
  type ActionResult,
} from "@/lib/actions/result";
import {
  parseShareSource,
  revokeShare,
  shareWorkout,
} from "@/lib/sharing/shares";
import { parseRecordInput, recordSharedWorkout } from "@/lib/sharing/imports";
import { addSharedToPlanWithKey } from "@/lib/api/mobile/sharing";
import { parseIdempotencyKey } from "@/lib/api/mobile/idempotency";
import { ApiFailure } from "@/lib/api/mobile/errors";
import { normalizeShareCode } from "@overload/shared/sharing/code";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import type {
  AddSharedToPlanResponseDto,
  RecordSharedWorkoutResponseDto,
  ShareDto,
} from "@overload/shared/contracts/sharing";
import type { ErrorCode } from "@overload/shared/contracts/errors";

/*
 * Friends & Workout Sharing server actions (Pitch 27). Each re-checks the auth
 * session FIRST and calls the same modules the mobile API calls. The acting
 * account is the session's; nothing here takes an account id, and a share is
 * reached only by its code (the one sanctioned cross-account read, inside
 * src/lib/sharing via src/lib/data/workout-share-access.ts).
 */

/** Share a planned session (template) or a finished workout (structure). */
export async function shareWorkoutAction(
  source: unknown,
): Promise<ActionResult<ShareDto>> {
  const account = await requireAccount();
  const result = await toActionResult(
    () => shareWorkout(account, parseShareSource(source)),
    SHARE_COPY.createFailed,
  );
  if (result.ok) refresh();
  return result;
}

/** Stop sharing one of the account's links. Copies already taken stay. */
export async function revokeShareAction(input: {
  shareId: string;
}): Promise<ActionResult<{ id: string; revoked: true }>> {
  const account = await requireAccount();
  const result = await toActionResult(() =>
    revokeShare(account, input.shareId),
  );
  if (result.ok) refresh();
  return result;
}

function code(raw: unknown): string {
  const c = normalizeShareCode(raw);
  if (!c) throw new DomainError("not_found", SHARE_COPY.invalid);
  return c;
}

/**
 * Add to my plan. `requestKey` is generated once per rendered form, so a
 * double submit or a retry answers with the first copy (the mobile API's own
 * Idempotency-Key mechanism and scope).
 */
export async function addSharedToPlanAction(input: {
  code: string;
  requestKey: string;
  version: string;
  mesocycleId: string | null;
  dayOfWeek: number | null;
}): Promise<ActionResult<AddSharedToPlanResponseDto>> {
  const account = await requireAccount();
  const result = await toActionResult(async () => {
    const key = parseIdempotencyKey(input.requestKey);
    if (key instanceof ApiFailure) {
      throw new DomainError(
        "validation_error",
        "Reload the page and try again. Nothing was added.",
      );
    }
    const res = await addSharedToPlanWithKey(account, {
      key,
      code: code(input.code),
      body: {
        version: input.version,
        mesocycleId: input.mesocycleId,
        dayOfWeek: input.dayOfWeek,
      },
    });
    const body = (await res.json()) as
      | AddSharedToPlanResponseDto
      | {
          error: {
            code: ErrorCode;
            message: string;
            details?: Record<string, string>;
          };
        };
    if ("error" in body) {
      const c = body.error.code;
      // An unexpected failure stays generic (toActionResult's own message).
      if (c === "internal_error" || c === "unauthorized") {
        throw new Error("Add to my plan failed.");
      }
      throw new DomainError(c, body.error.message, body.error.details);
    }
    return body;
  });
  if (result.ok) refresh();
  return result;
}

/** Record my workout: a prepared workout with empty rows. */
export async function recordSharedWorkoutAction(input: {
  code: string;
  version: string;
  date: string;
  gymId: string;
}): Promise<ActionResult<RecordSharedWorkoutResponseDto>> {
  const account = await requireAccount();
  const result = await toActionResult(() =>
    recordSharedWorkout(account, {
      code: code(input.code),
      ...parseRecordInput(input),
    }),
  );
  if (result.ok) refresh();
  return result;
}
