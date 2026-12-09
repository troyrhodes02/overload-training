import "server-only";
import { isUuid, type DomainError } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import type { AccountTx } from "@/lib/data/account-db";
import { createMesocycle, updateMesocycleDetails } from "@/lib/plan/mesocycles";
import {
  addSession,
  addSessionExercise,
  duplicateSession,
  moveSession,
  removeSession,
  removeSessionError,
  removeSessionExercise,
  renameSession,
  reorderSessionExercises,
  replaceSessionExercise,
  sessionDayRaceError,
  slotRaceError,
  updateSessionExercise,
} from "@/lib/plan/sessions";
import {
  addPlannedCardio,
  plannedCardioDayRaceError,
  removePlannedCardio,
  updatePlannedCardio,
} from "@/lib/plan/cardio";
import { PLAN_LIBRARY_COPY } from "@overload/shared/plan/library";
import type {
  PlanWriteResponseDto,
  RemovePlannedCardioResponseDto,
  RemovePlannedExerciseResponseDto,
  RemoveSessionResponseDto,
  ReorderPlannedExercisesResponseDto,
  SetSessionDayResponseDto,
} from "@overload/shared/contracts/plan";
import type {
  AddPlannedExerciseRequest,
  AddSessionRequest,
  CreateBlockRequest,
  PlannedCardioRequest,
  PlannedExercisePrescriptionRequest,
  RenameSessionRequest,
  ReplacePlannedExerciseRequest,
  SessionDayRequest,
  UpdateBlockDetailsRequest,
} from "@overload/shared/contracts/requests";
import type { SplitTypeValue } from "@overload/shared/enums";
import { readJsonObject } from "./body";
import { apiJson, ApiFailure, shapeError } from "./errors";
import { withIdempotency, type IdempotentBody } from "./idempotency";
import { requireIdempotencyKey, RESOURCE_BODY_LIMIT } from "./resources";

/**
 * Overload 2.0 A4b — the plan builder on the mobile API (spec §8–§10). Thin
 * shells over the web's own plan write modules (src/lib/plan/mesocycles.ts,
 * sessions.ts, cardio.ts), unchanged in what they allow: the account is the
 * verified token's, every read and write runs on its scoped client under the
 * block's row lock, and every rule stays in the lib. Each adapter only
 *
 *   1. checks the path's ids belong together (`requirePlanPath`);
 *   2. checks the body's SHAPE (`readJsonObject`, field types);
 *   3. claims the `Idempotency-Key` for a create or a remove (RD-4);
 *   4. calls the lib function, in the claim's transaction when keyed.
 *
 * Successful writes answer ids only and the app refetches (RD-9). Plan
 * building is Free (RD-6): nothing here checks a capability or reads
 * progression.
 */

/** E9's body is a list of up to a few dozen ids. */
export const REORDER_BODY_LIMIT = 16 * 1024;

/* ------------------------------------------------------------------------ */
/* Path membership                                                          */
/* ------------------------------------------------------------------------ */

export type PlanPath = {
  mesocycleId: string;
  sessionId?: string;
  sessionExerciseId?: string;
  plannedCardioId?: string;
};

/** The one 404 per resource kind: a path answers with its LAST id's kind. */
const NOT_FOUND = {
  block: PLAN_LIBRARY_COPY.notFound,
  session: "That session isn't in your plan.",
  slot: "That planned exercise isn't in your plan.",
  cardio: "That planned cardio isn't in your plan.",
} as const;

function leafKind(path: PlanPath): keyof typeof NOT_FOUND {
  if (path.sessionExerciseId !== undefined) return "slot";
  if (path.plannedCardioId !== undefined) return "cardio";
  if (path.sessionId !== undefined) return "session";
  return "block";
}

/**
 * Checks that the path's ids name the acting account's rows AND belong
 * together (a session of this block, a slot of this session, cardio of this
 * block), with scoped reads. A non-UUID, a missing id, another account's id,
 * or ids that don't belong together all answer the SAME 404 for the path's
 * resource kind (RD-8). Sessions never change blocks and slots never change
 * sessions, so the check can't go stale before the write, which re-locks the
 * block itself.
 */
export async function requirePlanPath(
  account: Account,
  path: PlanPath,
  tx?: AccountTx,
): Promise<void> {
  const db = tx ?? account.db;
  const missing = () => new ApiFailure("not_found", NOT_FOUND[leafKind(path)]);
  const ids = [
    path.mesocycleId,
    path.sessionId,
    path.sessionExerciseId,
    path.plannedCardioId,
  ].filter((id) => id !== undefined);
  if (!ids.every((id) => isUuid(id))) throw missing();

  const block = await db.mesocycle.findUnique({
    where: { id: path.mesocycleId },
    select: { id: true },
  });
  if (!block) throw missing();
  if (path.sessionId !== undefined) {
    const session = await db.session.findUnique({
      where: { id: path.sessionId },
      select: { mesocycleId: true },
    });
    if (session?.mesocycleId !== block.id) throw missing();
  }
  if (path.sessionExerciseId !== undefined) {
    const slot = await db.sessionExercise.findUnique({
      where: { id: path.sessionExerciseId },
      select: { sessionId: true },
    });
    if (path.sessionId === undefined || slot?.sessionId !== path.sessionId) {
      throw missing();
    }
  }
  if (path.plannedCardioId !== undefined) {
    const cardio = await db.plannedCardio.findUnique({
      where: { id: path.plannedCardioId },
      select: { mesocycleId: true },
    });
    if (cardio?.mesocycleId !== block.id) throw missing();
  }
}

/* ------------------------------------------------------------------------ */
/* Body shapes (types only; the shared parsers check the values)            */
/* ------------------------------------------------------------------------ */

type Body = Record<string, unknown>;

function text(body: Body, field: string): string {
  const value = body[field];
  if (typeof value !== "string") {
    throw shapeError(field, `Send ${field} as a string.`);
  }
  return value;
}

function count(body: Body, field: string): number {
  const value = body[field];
  if (typeof value !== "number") {
    throw shapeError(field, `Send ${field} as a number.`);
  }
  return value;
}

/** A required date that may be null (none). */
function dateOrNull(body: Body, field: string): string | null {
  const value = body[field];
  if (value !== null && typeof value !== "string") {
    throw shapeError(field, `Send ${field} as a date or null.`);
  }
  return value;
}

/** A weekday 1–7 as a number, or null for "Not on the schedule". */
function dayOrNull(body: Body): number | null {
  const value = body.dayOfWeek;
  if (value !== null && typeof value !== "number") {
    throw shapeError("dayOfWeek", "Send dayOfWeek as a number or null.");
  }
  return value;
}

function optionalReplace(body: Body): boolean | undefined {
  const value = body.replace;
  if (value !== undefined && typeof value !== "boolean") {
    throw shapeError("replace", "Send replace as true or false.");
  }
  return value;
}

function sessionDay(body: Body): SessionDayRequest {
  const replace = optionalReplace(body);
  return {
    dayOfWeek: dayOrNull(body),
    ...(replace === undefined ? {} : { replace }),
  };
}

function prescription(body: Body): PlannedExercisePrescriptionRequest {
  return {
    plannedSets: count(body, "plannedSets"),
    targetRepMin: count(body, "targetRepMin"),
    targetRepMax: count(body, "targetRepMax"),
  };
}

function cardioBody(body: Body): PlannedCardioRequest {
  const value = body.dayOfWeek;
  if (typeof value !== "number") {
    throw shapeError("dayOfWeek", "Send dayOfWeek as a number.");
  }
  return {
    dayOfWeek: value,
    type: text(body, "type"),
    durationMin: count(body, "durationMin"),
  };
}

/* ------------------------------------------------------------------------ */
/* Keyed writes                                                             */
/* ------------------------------------------------------------------------ */

/**
 * A create or remove claimed with its `Idempotency-Key` (RD-4): the path
 * check and the lib call run in the claim's transaction, so a retry answers
 * the first result, even after the row it removed is gone. The lib functions
 * map database races to friendly errors only in a transaction they opened, so
 * `mapError` does it here, once the claim's transaction has ended.
 */
async function keyed<T extends IdempotentBody>(
  account: Account,
  args: { key: string; scope: string; body: unknown },
  status: 200 | 201,
  run: (tx: AccountTx) => Promise<T>,
  mapError: (error: unknown) => DomainError | null = () => null,
): Promise<Response> {
  // Only an error the write itself raised is mapped: a collision on the key's
  // own claim (say, an expired record the best-effort prune missed) must not
  // read as "That day already has a session" (PR review, OVE-350).
  let writeError: unknown = NO_WRITE_ERROR;
  try {
    return await withIdempotency(account, args, async (tx) => {
      try {
        return { status, body: await run(tx) };
      } catch (error) {
        writeError = error;
        throw error;
      }
    });
  } catch (error) {
    if (error !== writeError) throw error;
    throw mapError(error) ?? error;
  }
}

const NO_WRITE_ERROR = Symbol("no write error");

/* ------------------------------------------------------------------------ */
/* E1–E2: blocks                                                            */
/* ------------------------------------------------------------------------ */

/** E1 `POST /mesocycles` (keyed): a new draft; a preset adds empty sessions. */
export async function createBlockFromRequest(
  account: Account,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  const body = await readJsonObject(request, RESOURCE_BODY_LIMIT);
  const startDate =
    body.startDate === undefined ? null : dateOrNull(body, "startDate");
  const input: CreateBlockRequest = {
    name: text(body, "name"),
    splitType: text(body, "splitType") as SplitTypeValue,
    lengthWeeks: count(body, "lengthWeeks"),
    deloadEveryWeeks: count(body, "deloadEveryWeeks"),
    startDate,
  };
  return keyed(
    account,
    { key, scope: "POST /v1/mesocycles", body: input },
    201,
    async (tx): Promise<PlanWriteResponseDto> =>
      createMesocycle(account, input, tx),
  );
}

/** E2 `PUT /mesocycles/{mesocycleId}/details`: the details, replaced whole. */
export async function updateBlockDetailsFromRequest(
  account: Account,
  path: { mesocycleId: string },
  request: Request,
): Promise<Response> {
  const body = await readJsonObject(request, RESOURCE_BODY_LIMIT);
  const input: UpdateBlockDetailsRequest = {
    name: text(body, "name"),
    startDate: dateOrNull(body, "startDate"),
    lengthWeeks: count(body, "lengthWeeks"),
    deloadEveryWeeks: count(body, "deloadEveryWeeks"),
  };
  await requirePlanPath(account, path);
  const r: PlanWriteResponseDto = await updateMesocycleDetails(account, {
    mesocycleId: path.mesocycleId,
    ...input,
  });
  return apiJson(r);
}

/* ------------------------------------------------------------------------ */
/* E3–E7: sessions                                                          */
/* ------------------------------------------------------------------------ */

/** E3 `POST /mesocycles/{mesocycleId}/sessions` (keyed). */
export async function addSessionFromRequest(
  account: Account,
  path: { mesocycleId: string },
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  const body = await readJsonObject(request, RESOURCE_BODY_LIMIT);
  const input: AddSessionRequest = {
    name: text(body, "name"),
    ...sessionDay(body),
  };
  return keyed(
    account,
    {
      key,
      scope: "POST /v1/mesocycles/{mesocycleId}/sessions",
      body: { ...path, ...input },
    },
    201,
    async (tx): Promise<PlanWriteResponseDto> => {
      await requirePlanPath(account, path, tx);
      return addSession(
        account,
        { mesocycleId: path.mesocycleId, ...input },
        tx,
      );
    },
    sessionDayRaceError,
  );
}

/** E4 `PATCH /mesocycles/{mesocycleId}/sessions/{sessionId}`: rename. */
export async function renameSessionFromRequest(
  account: Account,
  path: { mesocycleId: string; sessionId: string },
  request: Request,
): Promise<Response> {
  const body = await readJsonObject(request, RESOURCE_BODY_LIMIT);
  const input: RenameSessionRequest = { name: text(body, "name") };
  await requirePlanPath(account, path);
  const r: PlanWriteResponseDto = await renameSession(account, {
    sessionId: path.sessionId,
    ...input,
  });
  return apiJson(r);
}

/**
 * E5 `DELETE /mesocycles/{mesocycleId}/sessions/{sessionId}` (keyed). A
 * session with logged workouts can't be removed (history is never detached).
 */
export async function removeSessionFromRequest(
  account: Account,
  path: { mesocycleId: string; sessionId: string },
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  return keyed(
    account,
    {
      key,
      scope: "DELETE /v1/mesocycles/{mesocycleId}/sessions/{sessionId}",
      body: path,
    },
    200,
    async (tx): Promise<RemoveSessionResponseDto> => {
      await requirePlanPath(account, path, tx);
      return removeSession(account, { sessionId: path.sessionId }, tx);
    },
    removeSessionError,
  );
}

/**
 * E6 `PUT /mesocycles/{mesocycleId}/sessions/{sessionId}/day` (absolute; the
 * same day is a no-op). Refused on the active block (OVE-138).
 */
export async function setSessionDayFromRequest(
  account: Account,
  path: { mesocycleId: string; sessionId: string },
  request: Request,
): Promise<Response> {
  const body = await readJsonObject(request, RESOURCE_BODY_LIMIT);
  const input = sessionDay(body);
  await requirePlanPath(account, path);
  const r: SetSessionDayResponseDto = await moveSession(account, {
    sessionId: path.sessionId,
    ...input,
  });
  return apiJson(r);
}

/** E7 `POST /mesocycles/{mesocycleId}/sessions/{sessionId}/duplicate` (keyed). */
export async function duplicateSessionFromRequest(
  account: Account,
  path: { mesocycleId: string; sessionId: string },
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  const body = await readJsonObject(request, RESOURCE_BODY_LIMIT);
  const input = sessionDay(body);
  return keyed(
    account,
    {
      key,
      scope: "POST /v1/mesocycles/{mesocycleId}/sessions/{sessionId}/duplicate",
      body: { ...path, ...input },
    },
    201,
    async (tx): Promise<PlanWriteResponseDto> => {
      await requirePlanPath(account, path, tx);
      return duplicateSession(
        account,
        { sessionId: path.sessionId, ...input },
        tx,
      );
    },
    sessionDayRaceError,
  );
}

/* ------------------------------------------------------------------------ */
/* E8–E12: planned exercises                                                */
/* ------------------------------------------------------------------------ */

type SessionPath = { mesocycleId: string; sessionId: string };
type SlotPath = SessionPath & { sessionExerciseId: string };

/**
 * E8 `POST …/sessions/{sessionId}/exercises` (keyed). The exercise must be the
 * library's or the account's own, and not archived; another account's custom
 * exercise is a 404 like a missing one.
 */
export async function addPlannedExerciseFromRequest(
  account: Account,
  path: SessionPath,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  const body = await readJsonObject(request, RESOURCE_BODY_LIMIT);
  const input: AddPlannedExerciseRequest = {
    exerciseId: text(body, "exerciseId"),
    ...prescription(body),
  };
  return keyed(
    account,
    {
      key,
      scope: "POST /v1/mesocycles/{mesocycleId}/sessions/{sessionId}/exercises",
      body: { ...path, ...input },
    },
    201,
    async (tx): Promise<PlanWriteResponseDto> => {
      await requirePlanPath(account, path, tx);
      return addSessionExercise(
        account,
        { sessionId: path.sessionId, ...input },
        tx,
      );
    },
    slotRaceError,
  );
}

/**
 * E9 `PUT …/sessions/{sessionId}/exercises/order` (absolute, RD-3): the
 * session's whole order. A list that isn't the current slots is a 409.
 */
export async function reorderPlannedExercisesFromRequest(
  account: Account,
  path: SessionPath,
  request: Request,
): Promise<Response> {
  const body = await readJsonObject(request, REORDER_BODY_LIMIT);
  if (!Array.isArray(body.order)) {
    throw shapeError("order", "Send order as a list of ids.");
  }
  await requirePlanPath(account, path);
  const r: ReorderPlannedExercisesResponseDto = await reorderSessionExercises(
    account,
    { sessionId: path.sessionId, order: body.order },
  );
  return apiJson(r);
}

/** E10 `PATCH …/exercises/{sessionExerciseId}`: sets and rep target. */
export async function updatePlannedExerciseFromRequest(
  account: Account,
  path: SlotPath,
  request: Request,
): Promise<Response> {
  const body = await readJsonObject(request, RESOURCE_BODY_LIMIT);
  const input = prescription(body);
  await requirePlanPath(account, path);
  const r: PlanWriteResponseDto = await updateSessionExercise(account, {
    sessionExerciseId: path.sessionExerciseId,
    ...input,
  });
  return apiJson(r);
}

/**
 * E11 `PUT …/exercises/{sessionExerciseId}/exercise` (absolute; the same
 * exercise is a no-op): the repair path, keeping sets, reps, and position.
 */
export async function replacePlannedExerciseFromRequest(
  account: Account,
  path: SlotPath,
  request: Request,
): Promise<Response> {
  const body = await readJsonObject(request, RESOURCE_BODY_LIMIT);
  const input: ReplacePlannedExerciseRequest = {
    exerciseId: text(body, "exerciseId"),
  };
  await requirePlanPath(account, path);
  const r: PlanWriteResponseDto = await replaceSessionExercise(account, {
    sessionExerciseId: path.sessionExerciseId,
    ...input,
  });
  return apiJson(r);
}

/** E12 `DELETE …/exercises/{sessionExerciseId}` (keyed). The Exercise stays. */
export async function removePlannedExerciseFromRequest(
  account: Account,
  path: SlotPath,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  return keyed(
    account,
    {
      key,
      scope:
        "DELETE /v1/mesocycles/{mesocycleId}/sessions/{sessionId}/exercises/{sessionExerciseId}",
      body: path,
    },
    200,
    async (tx): Promise<RemovePlannedExerciseResponseDto> => {
      await requirePlanPath(account, path, tx);
      return removeSessionExercise(
        account,
        { sessionExerciseId: path.sessionExerciseId },
        tx,
      );
    },
  );
}

/* ------------------------------------------------------------------------ */
/* E13–E15: planned cardio                                                  */
/* ------------------------------------------------------------------------ */

type CardioPath = { mesocycleId: string; plannedCardioId: string };

/** E13 `POST /mesocycles/{mesocycleId}/planned-cardio` (keyed). */
export async function addPlannedCardioFromRequest(
  account: Account,
  path: { mesocycleId: string },
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  const body = await readJsonObject(request, RESOURCE_BODY_LIMIT);
  const input = cardioBody(body);
  return keyed(
    account,
    {
      key,
      scope: "POST /v1/mesocycles/{mesocycleId}/planned-cardio",
      body: { ...path, ...input },
    },
    201,
    async (tx): Promise<PlanWriteResponseDto> => {
      await requirePlanPath(account, path, tx);
      return addPlannedCardio(
        account,
        { mesocycleId: path.mesocycleId, ...input },
        tx,
      );
    },
    (error) => plannedCardioDayRaceError(error, input.dayOfWeek),
  );
}

/**
 * E14 `PUT /mesocycles/{mesocycleId}/planned-cardio/{plannedCardioId}`
 * (keyed: a day change replaces the row, so a retry by id would be a 404).
 * Answers the new id when the day changed.
 */
export async function updatePlannedCardioFromRequest(
  account: Account,
  path: CardioPath,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  const body = await readJsonObject(request, RESOURCE_BODY_LIMIT);
  const input = cardioBody(body);
  return keyed(
    account,
    {
      key,
      scope:
        "PUT /v1/mesocycles/{mesocycleId}/planned-cardio/{plannedCardioId}",
      body: { ...path, ...input },
    },
    200,
    async (tx): Promise<PlanWriteResponseDto> => {
      await requirePlanPath(account, path, tx);
      return updatePlannedCardio(
        account,
        { plannedCardioId: path.plannedCardioId, ...input },
        tx,
      );
    },
    (error) => plannedCardioDayRaceError(error, input.dayOfWeek),
  );
}

/** E15 `DELETE /mesocycles/{mesocycleId}/planned-cardio/{plannedCardioId}` (keyed). */
export async function removePlannedCardioFromRequest(
  account: Account,
  path: CardioPath,
  request: Request,
): Promise<Response> {
  const key = requireIdempotencyKey(request);
  return keyed(
    account,
    {
      key,
      scope:
        "DELETE /v1/mesocycles/{mesocycleId}/planned-cardio/{plannedCardioId}",
      body: path,
    },
    200,
    async (tx): Promise<RemovePlannedCardioResponseDto> => {
      await requirePlanPath(account, path, tx);
      return removePlannedCardio(
        account,
        { plannedCardioId: path.plannedCardioId },
        tx,
      );
    },
  );
}
