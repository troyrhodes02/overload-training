import "server-only";
import { DomainError, isUuid } from "@/lib/actions/result";
import type { Account } from "@/lib/data/account";
import {
  ACTIVE_DAY_LOCKED,
  PLAN_BUILDER_COPY,
} from "@overload/shared/plan/builder-copy";
import { sameMembers } from "@overload/shared/plan/order";
import type { MesocycleStatusValue } from "@overload/shared/enums";
import {
  copyName,
  DEFAULT_DELOAD_EVERY_WEEKS,
  DEFAULT_LENGTH_WEEKS,
  PLAN_NAME_MAX,
  parseDayOfWeek,
  parseName,
  parsePlannedExercise,
  type PlannedExerciseInput,
} from "@overload/shared/plan/validation";
import {
  inTx,
  invalid,
  isForeignKeyViolation,
  isUniqueViolation,
  mapDbErrors,
  plannedExerciseCopies,
  plannedExerciseSourceSelect,
  requireEditableMesocycle,
  type Db,
} from "./write-support";
import { addPlannedCardio } from "./cardio";
import { createMesocycle } from "./mesocycles";

/**
 * The Session / SessionExercise write module (Split & Mesocycle Builder).
 * Plan rows are written only here and in ./mesocycles.ts (spec D66).
 *
 * Invariants:
 *  - Zero or one session per weekday (spec D14). Placing a session on an
 *    occupied day never overwrites silently: without `replace` it is a
 *    `conflict` naming the occupant; with `replace` on a draft the occupant
 *    moves to "Not on the schedule" — it is kept, never deleted (spec D15,
 *    D56). On the ACTIVE block `replace` is refused (A4b RD-2): a session's
 *    weekday never changes there (OVE-138).
 *  - Removing a session or a planned exercise is plan authoring: it deletes
 *    plan rows only, never an Exercise, a Gym, or another mesocycle's rows
 *    (spec D24, D25, D53). Logged history references sessions with
 *    onDelete: Restrict, so a session that has been trained can't be removed.
 *  - Archived mesocycles are read-only.
 *  - Nothing here reads or writes logged history, goals, or gym baselines.
 *  - Every function takes the acting Account (Multi-User Foundation); another
 *    account's session, slot, or exercise is "not found". Each also accepts
 *    an optional transaction client so callers compose.
 */

const SESSION_NOT_FOUND = "That session doesn't exist.";

/** Loads a session whose mesocycle is editable (draft or active). */
export async function requireEditableSession(
  account: Account,
  sessionId: string,
  tx: Db,
) {
  const session = isUuid(sessionId)
    ? await tx.session.findUnique({
        where: { id: sessionId },
        select: { id: true, name: true, dayOfWeek: true, mesocycleId: true },
      })
    : null;
  if (!session) throw new DomainError("not_found", SESSION_NOT_FOUND);
  const meso = await requireEditableMesocycle(account, session.mesocycleId, tx);
  return { ...session, mesocycleStatus: meso.status };
}

/**
 * Why an active block's weekdays are fixed (OVE-138 / audit F-T5); the words
 * live in the shared builder copy (A4b RD-14).
 */
export { ACTIVE_DAY_LOCKED };

function parseDay(raw: unknown): number | null {
  const day = parseDayOfWeek(raw);
  if (!day.ok) throw invalid(day.details);
  return day.value;
}

/**
 * Frees `dayOfWeek` for `sessionId` (null = a new session). If another session
 * holds the day: without `replace`, a conflict naming it; with `replace` on a
 * draft, that session moves off the schedule. `status` is the LOCKED block's:
 * on the active block `replace` is refused (A4b RD-2), because moving the
 * occupant off its weekday would turn the weeks it was trained into missed
 * days (OVE-138), the same reason moveSession refuses a day change there.
 */
export async function clearDayFor(
  input: {
    mesocycleId: string;
    status: MesocycleStatusValue;
    dayOfWeek: number | null;
    replace: boolean;
    sessionId?: string;
  },
  tx: Db,
): Promise<{ displacedId: string | null }> {
  if (input.dayOfWeek === null) return { displacedId: null };
  const occupant = await tx.session.findFirst({
    where: {
      mesocycleId: input.mesocycleId,
      dayOfWeek: input.dayOfWeek,
      ...(input.sessionId ? { id: { not: input.sessionId } } : {}),
    },
    select: { id: true, name: true },
  });
  if (!occupant) return { displacedId: null };
  if (!input.replace) {
    throw new DomainError(
      "conflict",
      PLAN_BUILDER_COPY.occupiedDayTitle(input.dayOfWeek, occupant.name),
      { occupiedBy: occupant.name, dayOfWeek: String(input.dayOfWeek) },
    );
  }
  if (input.status === "active") {
    throw new DomainError(
      "invalid_state_transition",
      PLAN_BUILDER_COPY.activeDayTaken(input.dayOfWeek, occupant.name),
    );
  }
  await tx.session.update({
    where: { id: occupant.id },
    data: { dayOfWeek: null },
  });
  return { displacedId: occupant.id };
}

/**
 * A day taken between the read and the write → the same conflict. Exported
 * for callers that compose in their own transaction (the mobile adapters'
 * keyed writes), which map the error once that transaction has ended.
 */
export function sessionDayRaceError(error: unknown): DomainError | null {
  return isUniqueViolation(error)
    ? new DomainError(
        "conflict",
        "That day already has a session. Review and try again.",
      )
    : null;
}

function dayRace<T>(tx: Db | undefined, run: () => Promise<T>): Promise<T> {
  return mapDbErrors(tx, run, sessionDayRaceError);
}

/** New sessions go after the existing ones (stable order, spec review #6). */
async function nextSessionPosition(mesocycleId: string, tx: Db) {
  const last = await tx.session.aggregate({
    where: { mesocycleId },
    _max: { position: true },
  });
  return (last._max.position ?? -1) + 1;
}

export async function addSession(
  account: Account,
  input: {
    mesocycleId: string;
    name: unknown;
    dayOfWeek: unknown;
    replace?: boolean;
  },
  tx?: Db,
): Promise<{ id: string }> {
  const details: Record<string, string> = {};
  const name = parseName(input.name, details);
  if (Object.keys(details).length > 0) throw invalid(details);
  const dayOfWeek = parseDay(input.dayOfWeek);
  return dayRace(tx, () =>
    inTx(account, tx, async (t) => {
      const m = await requireEditableMesocycle(account, input.mesocycleId, t);
      await clearDayFor(
        {
          mesocycleId: m.id,
          status: m.status,
          dayOfWeek,
          replace: input.replace === true,
        },
        t,
      );
      const session = await t.session.create({
        data: {
          userId: account.userId,
          mesocycleId: m.id,
          name,
          dayOfWeek,
          position: await nextSessionPosition(m.id, t),
        },
        select: { id: true },
      });
      return { id: session.id };
    }),
  );
}

export async function renameSession(
  account: Account,
  input: { sessionId: string; name: unknown },
  tx?: Db,
): Promise<{ id: string }> {
  const details: Record<string, string> = {};
  const name = parseName(input.name, details);
  if (Object.keys(details).length > 0) throw invalid(details);
  return inTx(account, tx, async (t) => {
    const s = await requireEditableSession(account, input.sessionId, t);
    await t.session.update({ where: { id: s.id }, data: { name } });
    return { id: s.id };
  });
}

export async function moveSession(
  account: Account,
  input: { sessionId: string; dayOfWeek: unknown; replace?: boolean },
  tx?: Db,
): Promise<{ id: string; displacedId: string | null }> {
  const dayOfWeek = parseDay(input.dayOfWeek);
  return dayRace(tx, () =>
    inTx(account, tx, async (t) => {
      const s = await requireEditableSession(account, input.sessionId, t);
      if (s.dayOfWeek === dayOfWeek) return { id: s.id, displacedId: null };
      if (s.mesocycleStatus === "active") {
        throw new DomainError("invalid_state_transition", ACTIVE_DAY_LOCKED);
      }
      const { displacedId } = await clearDayFor(
        {
          mesocycleId: s.mesocycleId,
          status: s.mesocycleStatus,
          dayOfWeek,
          replace: input.replace === true,
          sessionId: s.id,
        },
        t,
      );
      await t.session.update({ where: { id: s.id }, data: { dayOfWeek } });
      return { id: s.id, displacedId };
    }),
  );
}

/**
 * A new, independent session copied from `sessionId`'s plan (spec D26–D29):
 * named "<name> Copy", with each planned exercise copied field by field —
 * exercise, position, sets, rep range. An archived exercise is copied as-is,
 * so the copy shows the same repair slot (never dropped, swapped, or
 * un-archived). Nothing else is copied: no logged history, gym, weight,
 * progression, or completion exists on a plan to copy, and none is read.
 */
export async function duplicateSession(
  account: Account,
  input: { sessionId: string; dayOfWeek: unknown; replace?: boolean },
  tx?: Db,
): Promise<{ id: string }> {
  const dayOfWeek = parseDay(input.dayOfWeek);
  return dayRace(tx, () =>
    inTx(account, tx, async (t) => {
      const source = await requireEditableSession(account, input.sessionId, t);
      await clearDayFor(
        {
          mesocycleId: source.mesocycleId,
          status: source.mesocycleStatus,
          dayOfWeek,
          replace: input.replace === true,
        },
        t,
      );
      const copy = await t.session.create({
        data: {
          userId: account.userId,
          mesocycleId: source.mesocycleId,
          name: copyName(source.name),
          dayOfWeek,
          position: await nextSessionPosition(source.mesocycleId, t),
        },
        select: { id: true },
      });
      const slots = await t.sessionExercise.findMany({
        where: { sessionId: source.id },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: plannedExerciseSourceSelect,
      });
      if (slots.length > 0) {
        await t.sessionExercise.createMany({
          data: plannedExerciseCopies(account, copy.id, slots),
        });
      }
      return { id: copy.id };
    }),
  );
}

/**
 * Logged history references sessions with onDelete: Restrict, so removing a
 * trained session fails; exported for composing callers (see above).
 */
export function removeSessionError(error: unknown): DomainError | null {
  return isForeignKeyViolation(error)
    ? new DomainError(
        "invalid_state_transition",
        PLAN_BUILDER_COPY.sessionHasHistory,
      )
    : null;
}

/** Deletes the session and (by cascade) its planned exercises. */
export async function removeSession(
  account: Account,
  input: { sessionId: string },
  tx?: Db,
): Promise<{ id: string; mesocycleId: string }> {
  return mapDbErrors(
    tx,
    () =>
      inTx(account, tx, async (t) => {
        const s = await requireEditableSession(account, input.sessionId, t);
        // Its one-week moves (OVE-240) are planning facts about this session
        // only; they go with it. Logged history still blocks the delete below.
        await t.scheduleMove.deleteMany({ where: { sessionId: s.id } });
        await t.session.delete({ where: { id: s.id } });
        return { id: s.id, mesocycleId: s.mesocycleId };
      }),
    removeSessionError,
  );
}

/* ------------------------------------------------------------------------ */
/* Planned exercises (SessionExercise)                                       */
/* ------------------------------------------------------------------------ */

const SLOT_NOT_FOUND = "That planned exercise doesn't exist.";
const ALREADY_IN_SESSION = "Already in this session.";

/** Loads a planned exercise whose mesocycle is editable. */
async function requireEditableSlot(
  account: Account,
  sessionExerciseId: string,
  tx: Db,
) {
  const slot = isUuid(sessionExerciseId)
    ? await tx.sessionExercise.findUnique({
        where: { id: sessionExerciseId },
        select: {
          id: true,
          sessionId: true,
          exerciseId: true,
          session: { select: { mesocycleId: true } },
        },
      })
    : null;
  if (!slot) throw new DomainError("not_found", SLOT_NOT_FOUND);
  await requireEditableMesocycle(account, slot.session.mesocycleId, tx);
  return slot;
}

/**
 * The library contract (spec D19): only an existing, ACTIVE exercise can be
 * planned. An archived exercise is never offered or re-planned, and nothing
 * here ever reactivates one (spec D36).
 */
async function requireActiveExercise(exerciseId: unknown, tx: Db) {
  const row =
    typeof exerciseId === "string" && isUuid(exerciseId)
      ? await tx.exercise.findUnique({
          where: { id: exerciseId },
          select: { id: true, deletedAt: true },
        })
      : null;
  if (!row) throw new DomainError("not_found", "That exercise doesn't exist.");
  if (row.deletedAt !== null) {
    throw new DomainError("validation_error", "That exercise is archived.", {
      exerciseId: "That exercise is archived.",
    });
  }
  return row;
}

/** One occurrence of an exercise per session (spec D20). */
async function requireNotInSession(
  sessionId: string,
  exerciseId: string,
  tx: Db,
  exceptSlotId?: string,
) {
  const existing = await tx.sessionExercise.findFirst({
    where: {
      sessionId,
      exerciseId,
      ...(exceptSlotId ? { id: { not: exceptSlotId } } : {}),
    },
    select: { id: true },
  });
  if (existing) {
    throw new DomainError("validation_error", ALREADY_IN_SESSION, {
      exerciseId: ALREADY_IN_SESSION,
    });
  }
}

/**
 * A duplicate inserted between the check and the write → the same error.
 * Exported for composing callers (see sessionDayRaceError).
 */
export function slotRaceError(error: unknown): DomainError | null {
  return isUniqueViolation(error)
    ? new DomainError("validation_error", ALREADY_IN_SESSION, {
        exerciseId: ALREADY_IN_SESSION,
      })
    : null;
}

function slotRace<T>(tx: Db | undefined, run: () => Promise<T>): Promise<T> {
  return mapDbErrors(tx, run, slotRaceError);
}

function parsePlan(raw: {
  plannedSets?: unknown;
  targetRepMin?: unknown;
  targetRepMax?: unknown;
}): PlannedExerciseInput {
  const parsed = parsePlannedExercise(raw);
  if (!parsed.ok) throw invalid(parsed.details);
  return parsed.value;
}

/** Adds an exercise at the end of the session, with the sets and reps typed. */
export async function addSessionExercise(
  account: Account,
  input: {
    sessionId: string;
    exerciseId: unknown;
    plannedSets: unknown;
    targetRepMin: unknown;
    targetRepMax: unknown;
  },
  tx?: Db,
): Promise<{ id: string }> {
  const plan = parsePlan(input);
  return slotRace(tx, () =>
    inTx(account, tx, async (t) => {
      const session = await requireEditableSession(account, input.sessionId, t);
      const exercise = await requireActiveExercise(input.exerciseId, t);
      await requireNotInSession(session.id, exercise.id, t);
      const last = await t.sessionExercise.aggregate({
        where: { sessionId: session.id },
        _max: { position: true },
      });
      const slot = await t.sessionExercise.create({
        data: {
          userId: account.userId,
          sessionId: session.id,
          exerciseId: exercise.id,
          position: (last._max.position ?? -1) + 1,
          ...plan,
        },
        select: { id: true },
      });
      return { id: slot.id };
    }),
  );
}

export async function updateSessionExercise(
  account: Account,
  input: {
    sessionExerciseId: string;
    plannedSets: unknown;
    targetRepMin: unknown;
    targetRepMax: unknown;
  },
  tx?: Db,
): Promise<{ id: string }> {
  const plan = parsePlan(input);
  return inTx(account, tx, async (t) => {
    const slot = await requireEditableSlot(account, input.sessionExerciseId, t);
    await t.sessionExercise.update({ where: { id: slot.id }, data: plan });
    return { id: slot.id };
  });
}

/**
 * Points a slot at a different (active) exercise, keeping its sets, rep range,
 * and position: the repair path for an archived exercise (spec D58).
 */
export async function replaceSessionExercise(
  account: Account,
  input: { sessionExerciseId: string; exerciseId: unknown },
  tx?: Db,
): Promise<{ id: string }> {
  return slotRace(tx, () =>
    inTx(account, tx, async (t) => {
      const slot = await requireEditableSlot(
        account,
        input.sessionExerciseId,
        t,
      );
      const exercise = await requireActiveExercise(input.exerciseId, t);
      if (exercise.id === slot.exerciseId) return { id: slot.id };
      await requireNotInSession(slot.sessionId, exercise.id, t, slot.id);
      await t.sessionExercise.update({
        where: { id: slot.id },
        data: { exerciseId: exercise.id },
      });
      return { id: slot.id };
    }),
  );
}

/** Rewrites positions as 0..n-1 in the current order. */
async function renumber(sessionId: string, tx: Db) {
  const slots = await tx.sessionExercise.findMany({
    where: { sessionId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    select: { id: true, position: true },
  });
  for (const [i, slot] of slots.entries()) {
    if (slot.position !== i) {
      await tx.sessionExercise.update({
        where: { id: slot.id },
        data: { position: i },
      });
    }
  }
}

/** Removes the slot from the plan. The Exercise row is never touched. */
export async function removeSessionExercise(
  account: Account,
  input: { sessionExerciseId: string },
  tx?: Db,
): Promise<{ id: string; sessionId: string }> {
  return inTx(account, tx, async (t) => {
    const slot = await requireEditableSlot(account, input.sessionExerciseId, t);
    await t.sessionExercise.delete({ where: { id: slot.id } });
    await renumber(slot.sessionId, t);
    return { id: slot.id, sessionId: slot.sessionId };
  });
}

/** Swaps a slot with its neighbor; a no-op at either end (spec D52). */
export async function moveSessionExercise(
  account: Account,
  input: { sessionExerciseId: string; direction: unknown },
  tx?: Db,
): Promise<{ id: string }> {
  if (input.direction !== "up" && input.direction !== "down") {
    throw invalid({ direction: "Choose up or down." });
  }
  const step = input.direction === "up" ? -1 : 1;
  return inTx(account, tx, async (t) => {
    const slot = await requireEditableSlot(account, input.sessionExerciseId, t);
    await renumber(slot.sessionId, t);
    const ordered = await t.sessionExercise.findMany({
      where: { sessionId: slot.sessionId },
      orderBy: { position: "asc" },
      select: { id: true, position: true },
    });
    const i = ordered.findIndex((s) => s.id === slot.id);
    const j = i + step;
    if (j < 0 || j >= ordered.length) return { id: slot.id };
    await t.sessionExercise.update({
      where: { id: ordered[i].id },
      data: { position: ordered[j].position },
    });
    await t.sessionExercise.update({
      where: { id: ordered[j].id },
      data: { position: ordered[i].position },
    });
    return { id: slot.id };
  });
}

const ORDER_INVALID = "Send the session's planned exercises in order.";
const ORDER_CHANGED =
  "The exercises in this session changed. Review and try again.";

/** A list of distinct UUIDs, or a validation_error on `order`. */
function parseOrder(raw: unknown): string[] {
  if (!Array.isArray(raw) || !raw.every((id) => isUuid(id))) {
    throw invalid({ order: ORDER_INVALID });
  }
  const ids = raw as string[];
  if (new Set(ids).size !== ids.length) {
    throw invalid({ order: ORDER_INVALID });
  }
  return ids;
}

/**
 * Absolute reorder (A4b spec §9.1, RD-3): `order` must be exactly the
 * session's current slot ids (a permutation). Positions are rewritten 0..n-1
 * in that order, under the block lock. A list that doesn't match (a slot added
 * or removed elsewhere) is a `conflict` and changes nothing. Re-sending the
 * same order is a no-op, so a retry is safe. The web keeps the relative
 * moveSessionExercise above.
 */
export async function reorderSessionExercises(
  account: Account,
  input: { sessionId: string; order: unknown },
  tx?: Db,
): Promise<{ id: string; order: string[] }> {
  const order = parseOrder(input.order);
  return inTx(account, tx, async (t) => {
    const session = await requireEditableSession(account, input.sessionId, t);
    const slots = await t.sessionExercise.findMany({
      where: { sessionId: session.id },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      select: { id: true, position: true },
    });
    if (
      !sameMembers(
        slots.map((s) => s.id),
        order,
      )
    ) {
      throw new DomainError("conflict", ORDER_CHANGED);
    }
    const position = new Map(slots.map((s) => [s.id, s.position]));
    for (const [i, id] of order.entries()) {
      if (position.get(id) !== i) {
        await t.sessionExercise.update({
          where: { id },
          data: { position: i },
        });
      }
    }
    return { id: session.id, order };
  });
}

/* ------------------------------------------------------------------------ */
/* Shared templates (Friends & Workout Sharing, Pitch 27 spec §7.4)          */
/* ------------------------------------------------------------------------ */

export type SharedSessionInput = {
  /** One of the account's draft or active blocks; null = a new draft block. */
  mesocycleId: string | null;
  /** 1..7, or null for "Not on the schedule". */
  dayOfWeek: unknown;
  name: string;
  /** Exercise ids the account can use (resolveSharedExercises), in order. */
  exercises: {
    exerciseId: string;
    plannedSets: number;
    targetRepMin: number;
    targetRepMax: number;
  }[];
};

/**
 * A shared workout template becomes a NEW, independent session in the acting
 * account's own plan. Runs inside the caller's transaction (the import's).
 *
 *  - Destination: a draft or active block of the account (archived refused),
 *    or a new draft block (default length and cadence, custom split, no
 *    start date) that the lifter finishes and activates later.
 *  - Day: a free weekday or not on the schedule. An occupied day is a
 *    `conflict` naming the session there — `replace` is NEVER used here, so
 *    nothing in the plan is moved, replaced, or edited (RD-23). On an active
 *    block, the new session counts from the day it was created (existing
 *    rule), so no trained week becomes missed.
 *  - Each slot is validated with the builder's own planned-exercise rules.
 * Reads or writes nothing of logged history, goals, or gym baselines, and
 * nothing of any other account.
 */
export async function importSharedSession(
  account: Account,
  input: SharedSessionInput,
  tx: Db,
): Promise<{
  mesocycleId: string;
  sessionId: string;
  createdMesocycle: boolean;
}> {
  const details: Record<string, string> = {};
  const name = parseName(input.name, details);
  if (Object.keys(details).length > 0) throw invalid(details);
  const dayOfWeek = parseDay(input.dayOfWeek);
  if (input.exercises.length === 0) {
    throw new DomainError("validation_error", "This workout has no exercises.");
  }
  const seen = new Set<string>();
  const slots = input.exercises.map((e) => {
    if (seen.has(e.exerciseId)) {
      throw new DomainError(
        "validation_error",
        "An exercise appears twice in this workout.",
      );
    }
    seen.add(e.exerciseId);
    return { exerciseId: e.exerciseId, ...parsePlan(e) };
  });

  let mesocycleId: string;
  let status: MesocycleStatusValue = "draft";
  let createdMesocycle = false;
  if (input.mesocycleId === null) {
    const created = await createMesocycle(
      account,
      {
        name: `${name.slice(0, PLAN_NAME_MAX - BLOCK_SUFFIX.length).trimEnd()}${BLOCK_SUFFIX}`,
        lengthWeeks: DEFAULT_LENGTH_WEEKS,
        deloadEveryWeeks: DEFAULT_DELOAD_EVERY_WEEKS,
        startDate: null,
        splitType: "custom",
      },
      tx,
    );
    mesocycleId = created.id;
    createdMesocycle = true;
  } else {
    const locked = await requireEditableMesocycle(
      account,
      input.mesocycleId,
      tx,
    );
    mesocycleId = locked.id;
    status = locked.status;
  }
  await clearDayFor({ mesocycleId, status, dayOfWeek, replace: false }, tx);
  const session = await tx.session.create({
    data: {
      userId: account.userId,
      mesocycleId,
      name,
      dayOfWeek,
      position: await nextSessionPosition(mesocycleId, tx),
    },
    select: { id: true },
  });
  await tx.sessionExercise.createMany({
    data: plannedExerciseCopies(account, session.id, slots),
  });
  return { mesocycleId, sessionId: session.id, createdMesocycle };
}

const BLOCK_SUFFIX = " block";

/** One session of a shared block, its exercises resolved to the account's own. */
export type SharedBlockSessionInput = {
  name: string;
  dayOfWeek: number | null;
  exercises: {
    exerciseId: string;
    plannedSets: number;
    targetRepMin: number;
    targetRepMax: number;
  }[];
};

/**
 * Pitch 27B (spec §5, RD-9, RD-32): a shared BLOCK as a new, independent
 * DRAFT block of the acting account, in the caller's transaction. The draft
 * is created as "custom" (so no preset sessions are added), then given the
 * shared split label; then every session on its day with its exercises, and
 * every planned cardio row through the validated path. It never activates the
 * draft and never touches another block. Each value is validated by the same
 * parsers the plan builder uses; a bad one refuses the whole import.
 */
export async function importSharedBlock(
  account: Account,
  input: {
    name: string;
    lengthWeeks: number;
    deloadEveryWeeks: number;
    splitType: string;
    sessions: SharedBlockSessionInput[];
    cardio: { dayOfWeek: number; type: string; durationMin: number }[];
  },
  tx: Db,
): Promise<{ mesocycleId: string; name: string }> {
  const created = await createMesocycle(
    account,
    {
      name: input.name,
      lengthWeeks: input.lengthWeeks,
      deloadEveryWeeks: input.deloadEveryWeeks,
      startDate: null,
      splitType: "custom",
    },
    tx,
  );
  const meso = await tx.mesocycle.update({
    where: { id: created.id },
    data: { splitType: parseSplitLabel(input.splitType) },
    select: { id: true, name: true },
  });
  const days = new Set<number>();
  let position = 0;
  for (const s of input.sessions) {
    const details: Record<string, string> = {};
    const name = parseName(s.name, details);
    if (Object.keys(details).length > 0) throw invalid(details);
    const dayOfWeek = parseDay(s.dayOfWeek);
    if (dayOfWeek !== null) {
      if (days.has(dayOfWeek)) {
        throw new DomainError(
          "validation_error",
          "This block has two workouts on one day, so it can't be added.",
        );
      }
      days.add(dayOfWeek);
    }
    const seen = new Set<string>();
    const slots = s.exercises.map((e) => {
      if (seen.has(e.exerciseId)) {
        throw new DomainError(
          "validation_error",
          "An exercise appears twice in one workout of this block.",
        );
      }
      seen.add(e.exerciseId);
      return { exerciseId: e.exerciseId, ...parsePlan(e) };
    });
    const session = await tx.session.create({
      data: {
        userId: account.userId,
        mesocycleId: meso.id,
        name,
        dayOfWeek,
        position: position++,
      },
      select: { id: true },
    });
    if (slots.length > 0) {
      await tx.sessionExercise.createMany({
        data: plannedExerciseCopies(account, session.id, slots),
      });
    }
  }
  for (const c of input.cardio) {
    await addPlannedCardio(
      account,
      {
        mesocycleId: meso.id,
        dayOfWeek: c.dayOfWeek,
        type: c.type,
        durationMin: c.durationMin,
      },
      tx,
    );
  }
  return { mesocycleId: meso.id, name: meso.name };
}

function parseSplitLabel(raw: string): "ppl" | "arnold" | "bro" | "custom" {
  return raw === "ppl" || raw === "arnold" || raw === "bro" ? raw : "custom";
}
