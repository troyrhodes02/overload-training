import "server-only";
import { DomainError, isUniqueViolation } from "@/lib/actions/result";
import { inAccountTx, type Account } from "@/lib/data/account";
import type { AccountTx } from "@/lib/data/account-db";
import { readShareByCode } from "@/lib/data/workout-share-access";
import { resolveSharedExercises } from "@/lib/exercises/exercises";
import { prepareSharedWorkout } from "@/lib/logging/wing-it";
import { importSharedSession } from "@/lib/plan/sessions";
import { SHARE_COPY } from "@overload/shared/sharing/copy";
import {
  parseShareSnapshot,
  type ShareSnapshot,
} from "@overload/shared/sharing/snapshot";
import type { WorkoutShareKindValue } from "@overload/shared/enums";
import type {
  AddSharedToPlanResponseDto,
  RecordSharedWorkoutResponseDto,
} from "@overload/shared/contracts/sharing";
import { snapshotVersion } from "./preview";

/**
 * The recipient's two imports (Pitch 27 spec §7.3–§7.5). Each runs in ONE
 * transaction of the ACTING account: the share row is read with FOR SHARE
 * (so a revoke waits for it, or wins before it), the snapshot is validated
 * and checked against the version the preview showed, and the domain writer
 * creates the account's own rows. Imported rows reference only the account's
 * own rows and library exercises — never the share or anything of the
 * sender's (RD-8). A failure leaves nothing behind.
 */

async function liveSnapshot(
  account: Account,
  input: { code: string; version: string },
  kind: WorkoutShareKindValue,
  tx: AccountTx,
): Promise<ShareSnapshot> {
  const share = await readShareByCode(account, input.code, {
    db: tx,
    lock: true,
  });
  if (!share) throw new DomainError("not_found", SHARE_COPY.invalid);
  const snapshot = parseShareSnapshot(share.snapshot);
  if (!share.live || !snapshot || snapshot.kind !== share.kind) {
    throw new DomainError("not_found", SHARE_COPY.unavailable);
  }
  if (snapshot.kind !== kind) {
    throw new DomainError(
      "validation_error",
      kind === "template"
        ? "This shared workout can be recorded, not added to a plan."
        : "This shared workout can be added to a plan, not recorded.",
    );
  }
  if (snapshotVersion(snapshot) !== input.version) {
    throw new DomainError("conflict", SHARE_COPY.changed);
  }
  return snapshot;
}

/* ----------------------------------------------------------- inputs ---- */

function obj(raw: unknown): Record<string, unknown> {
  return typeof raw === "object" && raw !== null && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

function version(raw: unknown): string {
  if (typeof raw === "string" && /^[0-9a-f]{16}$/.test(raw)) return raw;
  throw new DomainError(
    "validation_error",
    "Open the shared workout again and try again. Nothing was changed.",
    { version: "Send the version the preview returned." },
  );
}

export type AddToPlanInput = {
  version: string;
  /** null = a new draft block. */
  mesocycleId: string | null;
  dayOfWeek: number | null;
};

export function parseAddToPlanInput(raw: unknown): AddToPlanInput {
  const o = obj(raw);
  const mesocycleId =
    o.mesocycleId === null || o.mesocycleId === undefined
      ? null
      : typeof o.mesocycleId === "string"
        ? o.mesocycleId
        : "";
  const day = o.dayOfWeek;
  return {
    version: version(o.version),
    mesocycleId,
    dayOfWeek:
      day === null || day === undefined
        ? null
        : typeof day === "number"
          ? day
          : Number.NaN,
  };
}

export type RecordInput = { version: string; date: string; gymId: string };

export function parseRecordInput(raw: unknown): RecordInput {
  const o = obj(raw);
  return {
    version: version(o.version),
    date: typeof o.date === "string" ? o.date : "",
    gymId: typeof o.gymId === "string" ? o.gymId : "",
  };
}

/* ---------------------------------------------------------- imports ---- */

/** Add to my plan: an independent copy of a shared template. */
export async function addSharedToPlan(
  account: Account,
  input: { code: string } & AddToPlanInput,
  tx?: AccountTx,
): Promise<AddSharedToPlanResponseDto> {
  const run = () =>
    inAccountTx(account, tx, async (t) => {
      const snapshot = await liveSnapshot(account, input, "template", t);
      const ids = await resolveSharedExercises(
        account,
        snapshot.exercises.map((e) => e.ref),
        t,
      );
      return importSharedSession(
        account,
        {
          mesocycleId: input.mesocycleId,
          dayOfWeek: input.dayOfWeek,
          name: snapshot.title,
          exercises: snapshot.exercises.map((e, i) => ({
            exerciseId: ids[i],
            plannedSets: e.sets,
            targetRepMin: e.repMin ?? 1,
            targetRepMax: e.repMax ?? 1,
          })),
        },
        t,
      );
    });
  if (tx) return run();
  try {
    return await run();
  } catch (error) {
    // Defensive only: the block's row lock (requireEditableMesocycle) already
    // serializes every session write in a block, so the day check and the
    // insert can't interleave. Kept so a bare call answers like a taken day.
    if (isUniqueViolation(error)) {
      throw new DomainError(
        "conflict",
        "That day already has a session. Review and try again.",
      );
    }
    throw error;
  }
}

/** Record my workout: a prepared workout from a shared structure. */
export async function recordSharedWorkout(
  account: Account,
  input: { code: string } & RecordInput,
): Promise<RecordSharedWorkoutResponseDto> {
  const run = () =>
    account.db.$transaction(async (t) => {
      const snapshot = await liveSnapshot(account, input, "structure", t);
      const ids = await resolveSharedExercises(
        account,
        snapshot.exercises.map((e) => e.ref),
        t,
      );
      return prepareSharedWorkout(
        account,
        {
          gymId: input.gymId,
          date: input.date,
          exercises: snapshot.exercises.map((e, i) => ({
            exerciseId: ids[i],
            sets: e.sets,
          })),
        },
        t,
      );
    });
  try {
    return await run();
  } catch (error) {
    // A concurrent Record (a double tap, the web and the phone) won the
    // one-open-Wing-It index: run again, which now reuses that draft.
    if (isUniqueViolation(error)) return run();
    throw error;
  }
}
