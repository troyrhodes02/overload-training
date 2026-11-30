import "server-only";
import type { Account } from "@/lib/data/account";
import { isUniqueViolation } from "@/lib/actions/result";
import {
  activateMesocycle,
  archiveDraftMesocycle,
  duplicateMesocycle,
} from "@/lib/plan/mesocycles";
import { getMesocycleWeek, listMesocyclesForHome } from "@/lib/plan/queries";
import { todayIso } from "@overload/shared/plan/calendar";
import { PLAN_LIBRARY_COPY } from "@overload/shared/plan/library";
import type {
  ActivateBlockResponseDto,
  ArchiveBlockResponseDto,
  DuplicateBlockResponseDto,
  PlanLibraryBlockDto,
  PlanLibraryDto,
} from "@overload/shared/contracts/plan";
import { readJsonObject } from "./body";
import { ApiFailure } from "./errors";
import { withIdempotency } from "./idempotency";
import { requireIdempotencyKey, RESOURCE_BODY_LIMIT } from "./resources";

/**
 * Pitch 27C — the Plan Library on the mobile API (spec §4). Thin adapters over
 * the one plan lifecycle (src/lib/plan/mesocycles.ts): every read and write
 * goes through the acting account's scoped client, so another account's block
 * is a 404 like a missing one. The three writes are keyed, so a retry answers
 * with the first result.
 */

/** `GET /mesocycles`: every retained block, grouped. */
export async function readPlanLibrary(
  account: Account,
): Promise<PlanLibraryDto> {
  const home = await listMesocyclesForHome(account);
  return {
    today: todayIso(account.timeZone),
    active: home.active,
    drafts: home.drafts,
    archived: home.previous,
  };
}

/** `GET /mesocycles/{id}`: one block's whole structure. */
export async function readLibraryBlock(
  account: Account,
  id: string,
): Promise<PlanLibraryBlockDto> {
  const block = await getMesocycleWeek(account, id);
  if (!block) throw new ApiFailure("not_found", PLAN_LIBRARY_COPY.notFound);
  return { today: todayIso(account.timeZone), block };
}

function parseActivateBody(body: Record<string, unknown>): {
  expectedActiveId: string | null;
  startDate: string | null;
} {
  const expected = body.expectedActiveId;
  const start = body.startDate;
  if (expected !== null && typeof expected !== "string") {
    throw new ApiFailure(
      "validation_error",
      "Say which block is active now, or null for none.",
    );
  }
  if (start !== undefined && start !== null && typeof start !== "string") {
    throw new ApiFailure("validation_error", "Enter a valid start date.", {
      startDate: "Enter a valid date.",
    });
  }
  return { expectedActiveId: expected, startDate: start ?? null };
}

/** `POST /mesocycles/{id}/activate` (keyed; RD-2, RD-9). */
export async function activateBlockFromRequest(
  account: Account,
  mesocycleId: string,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  const input = parseActivateBody(
    await readJsonObject(request, RESOURCE_BODY_LIMIT),
  );
  // Review NB2: inside withIdempotency's transaction the per-account unique
  // index (two activations racing) surfaces raw; answer it as the conflict
  // the web path gives, never an internal error. Nothing was written.
  return withIdempotency(
    account,
    {
      key,
      scope: "POST /v1/mesocycles/{id}/activate",
      body: { mesocycleId, ...input },
    },
    async (tx) => {
      const r: ActivateBlockResponseDto = await activateMesocycle(
        account,
        { mesocycleId, ...input },
        tx,
      );
      return { status: 200, body: r };
    },
  ).catch((error: unknown) => {
    if (isUniqueViolation(error)) {
      throw new ApiFailure(
        "conflict",
        "Another block became active. Review and try again.",
      );
    }
    throw error;
  });
}

/** `POST /mesocycles/{id}/duplicate` (keyed; RD-4, RD-5): a new draft. */
export async function duplicateBlockFromRequest(
  account: Account,
  mesocycleId: string,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  await readJsonObject(request, RESOURCE_BODY_LIMIT);
  return withIdempotency(
    account,
    { key, scope: "POST /v1/mesocycles/{id}/duplicate", body: { mesocycleId } },
    async (tx) => {
      const r: DuplicateBlockResponseDto = await duplicateMesocycle(
        account,
        { sourceMesocycleId: mesocycleId },
        tx,
      );
      return { status: 201, body: r };
    },
  );
}

/** `POST /mesocycles/{id}/archive` (keyed; drafts only, RD-6). */
export async function archiveBlockFromRequest(
  account: Account,
  mesocycleId: string,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  await readJsonObject(request, RESOURCE_BODY_LIMIT);
  return withIdempotency(
    account,
    { key, scope: "POST /v1/mesocycles/{id}/archive", body: { mesocycleId } },
    async (tx) => {
      const r: ArchiveBlockResponseDto = await archiveDraftMesocycle(
        account,
        { mesocycleId },
        tx,
      );
      return { status: 200, body: r };
    },
  );
}
