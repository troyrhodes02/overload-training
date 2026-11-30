import "server-only";
import { createHash } from "node:crypto";
import { accountToday, type Account } from "@/lib/data/account";
import { readShareByCode } from "@/lib/data/workout-share-access";
import { addDays } from "@overload/shared/plan/calendar";
import { SHARED_WORKOUT_DAYS_BACK } from "@overload/shared/sharing/limits";
import {
  canonicalSnapshot,
  parseAnySnapshot,
  snapshotExercises,
  type AnySnapshot,
  type ShareSnapshotExercise,
} from "@overload/shared/sharing/snapshot";
import type {
  ShareBlockOptionDto,
  SharedExerciseDto,
  SharePreviewDto,
} from "@overload/shared/contracts/sharing";

/**
 * The recipient's preview of a share (Pitch 27 spec §7.3, RD-7). READ ONLY:
 * it writes nothing, not even a "viewed" mark. What it shows of the share is
 * the snapshot alone (via the one cross-account read); everything else —
 * blocks, days, gyms, exercise availability — is the ACTING account's own
 * data, read through its scoped client.
 *
 * null = no share has this code (or it is malformed): the caller says "isn't
 * valid". A revoked or expired share is `{ status: "unavailable" }`, with no
 * snapshot (RD-26).
 */

/** The version a preview hands out and an import must send back. */
export function snapshotVersion(snapshot: AnySnapshot): string {
  return createHash("sha256")
    .update(canonicalSnapshot(snapshot))
    .digest("hex")
    .slice(0, 16);
}

export async function getSharePreview(
  account: Account,
  rawCode: string,
): Promise<SharePreviewDto | null> {
  const share = await readShareByCode(account, rawCode);
  if (!share) return null;
  const snapshot = parseAnySnapshot(share.snapshot);
  if (!share.live || !snapshot || snapshot.kind !== share.kind) {
    return { status: "unavailable" };
  }
  return previewFromSnapshot(account, snapshot, { isOwn: share.isOwn });
}

/**
 * The live preview body for any snapshot (a 27A link or a 27B invitation):
 * the snapshot as the recipient sees it, plus the ACTING account's own
 * options (blocks and days for a template, gyms and dates for a structure).
 * Read only.
 */
export async function previewFromSnapshot(
  account: Account,
  snapshot: AnySnapshot,
  context: { isOwn: boolean },
): Promise<SharePreviewDto> {
  const entries = snapshotExercises(snapshot);
  const libraryIds = entries.flatMap((e) =>
    "library" in e.ref ? [e.ref.library] : [],
  );
  const today = accountToday(account);
  const [library, blocks, gyms] = await Promise.all([
    libraryIds.length > 0
      ? account.db.exercise.findMany({
          where: { id: { in: libraryIds }, isCustom: false, deletedAt: null },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    snapshot.kind === "template" ? blockOptions(account) : Promise.resolve([]),
    snapshot.kind === "structure"
      ? account.db.gym.findMany({
          where: { deletedAt: null },
          orderBy: [{ name: "asc" }, { id: "asc" }],
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);
  const names = new Map(library.map((l) => [l.id, l.name]));
  const withRanges = snapshot.kind !== "structure";
  const dto = (e: ShareSnapshotExercise, i: number): SharedExerciseDto => {
    const libraryId = "library" in e.ref ? e.ref.library : null;
    return {
      position: i + 1,
      name: (libraryId && names.get(libraryId)) || e.name,
      primaryMuscle: e.primaryMuscle,
      equipmentType: e.equipmentType,
      custom: libraryId === null,
      sets: e.sets,
      repRange:
        withRanges && e.repMin !== undefined && e.repMax !== undefined
          ? { min: e.repMin, max: e.repMax }
          : null,
      available: libraryId === null || names.has(libraryId),
    };
  };

  return {
    status: "live",
    kind: snapshot.kind,
    title: snapshot.title,
    version: snapshotVersion(snapshot),
    isOwn: context.isOwn,
    exercises: entries.map(dto),
    ...(snapshot.kind === "block"
      ? {
          block: {
            lengthWeeks: snapshot.lengthWeeks,
            deloadEveryWeeks: snapshot.deloadEveryWeeks,
            sessions: snapshot.sessions.map((sn) => ({
              name: sn.name,
              dayOfWeek: sn.dayOfWeek,
              exercises: sn.exercises.map(dto),
            })),
            cardio: snapshot.cardio,
          },
        }
      : {}),
    options: {
      blocks,
      gyms,
      today,
      earliestDate: addDays(today, -SHARED_WORKOUT_DAYS_BACK),
    },
  };
}

/** The account's draft and active blocks, active first, with each weekday's session. */
async function blockOptions(account: Account): Promise<ShareBlockOptionDto[]> {
  const rows = await account.db.mesocycle.findMany({
    where: { status: { in: ["draft", "active"] } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      status: true,
      sessions: { select: { name: true, dayOfWeek: true } },
    },
  });
  return rows
    .sort(
      (a, b) => Number(b.status === "active") - Number(a.status === "active"),
    )
    .map((m) => ({
      id: m.id,
      name: m.name,
      status: m.status,
      days: [1, 2, 3, 4, 5, 6, 7].map((dayOfWeek) => ({
        dayOfWeek,
        occupiedBy:
          m.sessions.find((s) => s.dayOfWeek === dayOfWeek)?.name ?? null,
      })),
    }));
}
