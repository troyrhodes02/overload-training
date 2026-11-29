import "server-only";
import { exportSocial } from "@/lib/data/social-access";
import type { Account } from "@/lib/data/account";
import { todayIso } from "@overload/shared/plan/calendar";
import { EXPORT_FORMAT_VERSION } from "@overload/shared/accounts/export-file";

/**
 * DATA EXPORT (Public Accounts spec §9, R7; design doc Screen 8, D4).
 *
 * "Take your data with you." A complete, private, Free export of everything
 * the acting account owns, as one versioned JSON document.
 *
 * Isolation is STRUCTURAL, not hopeful (CLAUDE.md first invariant): every row
 * is read through `account.db`, the account-scoped client, which intersects
 * each query with `userId = acting`. This module never touches the raw client,
 * never names another account's id, and never passes a `userId` of its own —
 * so by construction it can only ever see the acting account's rows (plus the
 * shared library, which it deliberately excludes below).
 *
 * It is READ-ONLY: it opens no transaction, performs no write, and changes
 * nothing. The GET /settings/export route handler streams the result as a
 * download.
 *
 * It must carry the WHOLE account, so:
 *  - It does NOT filter `deletedAt`: archived/soft-deleted exercises and gyms,
 *    and legacy rows, are part of the lifter's history and belong in the file.
 *  - It covers the same owned set as ACCOUNT_DELETION_ORDER (deletion.ts) — if
 *    a later pitch adds an owned model, the isolation coverage meta-test forces
 *    it into the suite, which should include its export line here.
 *
 * It must carry NO secrets: emails and passwords live in Supabase Auth, not in
 * our database, so no owned row holds a credential or token. `emailVerifiedAt`
 * is an app-level fact about the account and is safe to include. The shared
 * exercise library (owner null) and its image bytes are never part of the
 * export — only the account's own custom exercises are.
 *
 * It carries NO image bytes (design D4): a `FeedbackAttachment` row is included
 * for completeness (it is an owned model in ACCOUNT_DELETION_ORDER), but only
 * its metadata — the Storage object itself is not inlined, exactly as exercise
 * images are not.
 */

/** The version of the export document shape. Bump it (in the shared module) when the shape changes. */
export { EXPORT_FORMAT_VERSION };

/**
 * The export document. Each field is the account's own rows for one owned
 * model (or the single row, for the per-account singletons). Row shapes are
 * exactly the Prisma models, minus nothing — none of these tables holds a
 * secret, so the whole row is the lifter's to take.
 */
export type AccountExport = {
  formatVersion: typeof EXPORT_FORMAT_VERSION;
  /** ISO calendar date the export was produced, in the account's timezone. */
  exportedOn: string;
  profile: unknown | null;
  mesocycles: unknown[];
  sessions: unknown[];
  sessionExercises: unknown[];
  plannedCardio: unknown[];
  customExercises: unknown[];
  exerciseFavorites: unknown[];
  gyms: unknown[];
  gymExerciseBaselines: unknown[];
  loggedSessions: unknown[];
  loggedExercises: unknown[];
  loggedSets: unknown[];
  missedDayResolutions: unknown[];
  /** One-week moves on Today (OVE-240). */
  scheduleMoves: unknown[];
  goals: unknown[];
  cardioLogs: unknown[];
  tourProgress: unknown | null;
  releaseSeen: unknown | null;
  feedback: unknown[];
  /**
   * The account's own feedback attachments — metadata only. The Storage image
   * bytes are NOT inlined (design D4, consistent with exercise images), so only
   * the row fields are carried: id, feedbackId, objectPath, contentType,
   * sizeBytes, position, createdAt.
   */
  feedbackAttachments: unknown[];
  /**
   * Plans, Billing & Promo Codes: the account's own entitlement records (trial
   * and comp) and its billing mirror. These are the lifter's own account data
   * and carry NO card data — card numbers live only on Stripe's hosted pages,
   * never in our database. The Stripe customer id is the account's own billing
   * reference, safe to include in its own export.
   */
  entitlements: unknown[];
  billingAccount: unknown | null;
  promoRedemptions: unknown[];
  /**
   * Workout Plan Import & Review: the account's own import sessions (metadata +
   * the staged draft JSON — the lifter's own reviewed structure) and their
   * source parts (metadata ONLY: object path, type, size, sha, page count — the
   * stored file bytes are NEVER inlined, like exercise and feedback images), plus
   * the per-account daily usage counters. No secret and no raw bytes.
   */
  importSessions: unknown[];
  importSourceParts: unknown[];
  importUsageDays: unknown[];
  /** Mobile API retry records (Pitch 21c): the account's own stored responses. */
  apiIdempotencyKeys: unknown[];
  /** The account's own share links and their snapshots (Pitch 27). */
  workoutShares: unknown[];
  /**
   * Pitch 27B: the account's own sent invitations and blocks. Another
   * account's internal id is never exported (spec §9): the person is named by
   * username in `social`.
   */
  shareInvitations: unknown[];
  userBlocks: unknown[];
  /** Friends, requests, blocked usernames, and invitations both ways. */
  social: unknown;
};

/**
 * Assembles the acting account's complete export. Every read is through
 * `account.db` with no `where` clause of this module's own — the scoped client
 * supplies `userId`, so a cross-account row is unreachable here. The one
 * exception is `customExercises`, which filters `isCustom: true` so the shared
 * library (which scoped reads also return) is excluded; a custom exercise is
 * always owned (DB CHECK), so this never narrows to another account.
 */
export async function buildAccountExport(
  account: Account,
): Promise<AccountExport> {
  const db = account.db;
  const [
    profile,
    mesocycles,
    sessions,
    sessionExercises,
    plannedCardio,
    customExercises,
    exerciseFavorites,
    gyms,
    gymExerciseBaselines,
    loggedSessions,
    loggedExercises,
    loggedSets,
    missedDayResolutions,
    scheduleMoves,
    goals,
    cardioLogs,
    tourProgress,
    releaseSeen,
    feedback,
    feedbackAttachments,
    entitlements,
    billingAccount,
    promoRedemptions,
    importSessions,
    importSourceParts,
    importUsageDays,
    apiIdempotencyKeys,
    workoutShares,
    shareInvitations,
    userBlocks,
    social,
  ] = await Promise.all([
    db.profile.findUnique({ where: { userId: account.userId } }),
    db.mesocycle.findMany(),
    db.session.findMany(),
    db.sessionExercise.findMany(),
    db.plannedCardio.findMany(),
    // Scoped reads see library ∪ own; custom rows are always owned (DB CHECK),
    // so this excludes the shared library without narrowing to another account.
    db.exercise.findMany({ where: { isCustom: true } }),
    db.exerciseFavorite.findMany(),
    db.gym.findMany(),
    db.gymExerciseBaseline.findMany(),
    db.loggedSession.findMany(),
    db.loggedExercise.findMany(),
    db.loggedSet.findMany(),
    db.missedDayResolution.findMany(),
    db.scheduleMove.findMany(),
    db.goal.findMany(),
    db.cardioLog.findMany(),
    db.tourProgress.findUnique({ where: { userId: account.userId } }),
    db.releaseSeen.findUnique({ where: { userId: account.userId } }),
    db.feedback.findMany(),
    // The whole row is metadata only — id, feedbackId, objectPath, contentType,
    // sizeBytes, position, createdAt, plus the owner stamp. There is NO bytes
    // column: the Storage image itself is never inlined (design D4), so the
    // full row carries no bytes and no secret. Read through account.db like
    // every other section.
    db.feedbackAttachment.findMany(),
    // Plans, Billing: owned entitlement rows + the Stripe mirror (no card data).
    db.entitlement.findMany(),
    db.billingAccount.findUnique({ where: { userId: account.userId } }),
    db.promoRedemption.findMany(),
    // Plan Import: session metadata + the staged draft JSON (the lifter's own
    // reviewed structure), SELECTED to exclude internal machinery — the lease
    // token, model id/prompt version, token counts, attempt count, and error
    // category are the pipeline's own accounting, not the lifter's content, and
    // are left out (also keeping the opaque "token" field names out of the file).
    db.importSession.findMany({
      omit: {
        leaseToken: true,
        leaseExpiresAt: true,
        modelId: true,
        promptVersion: true,
        inputTokens: true,
        outputTokens: true,
        attemptCount: true,
        errorCode: true,
      },
    }),
    // Source-part metadata only (no bytes — the stored file is never inlined).
    db.importSourcePart.findMany(),
    db.importUsageDay.findMany(),
    db.apiIdempotencyKey.findMany(),
    db.workoutShare.findMany(),
    db.shareInvitation.findMany({
      select: {
        id: true,
        userId: true,
        kind: true,
        title: true,
        snapshot: true,
        status: true,
        createdAt: true,
        respondedAt: true,
        updatedAt: true,
      },
    }),
    db.userBlock.findMany({
      select: { id: true, userId: true, createdAt: true },
    }),
    exportSocial(account),
  ]);

  return {
    formatVersion: EXPORT_FORMAT_VERSION,
    // The export date in the account's own timezone (the only authority for
    // "today"), computed here to avoid importing the db-bound account module.
    exportedOn: todayIso(account.timeZone),
    profile,
    mesocycles,
    sessions,
    sessionExercises,
    plannedCardio,
    customExercises,
    exerciseFavorites,
    gyms,
    gymExerciseBaselines,
    loggedSessions,
    loggedExercises,
    loggedSets,
    missedDayResolutions,
    scheduleMoves,
    goals,
    cardioLogs,
    tourProgress,
    releaseSeen,
    feedback,
    feedbackAttachments,
    entitlements,
    billingAccount,
    promoRedemptions,
    importSessions,
    importSourceParts,
    importUsageDays,
    apiIdempotencyKeys,
    workoutShares,
    shareInvitations,
    userBlocks,
    social,
  };
}

// The file name and format version live in the shared package (Pitch 21j
// RD-12), so the web download and the iPhone share sheet agree.
export { exportFilename } from "@overload/shared/accounts/export-file";
