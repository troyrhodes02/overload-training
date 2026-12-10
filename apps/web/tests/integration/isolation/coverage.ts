/**
 * Cross-account isolation coverage registry (Multi-User Foundation spec
 * §14.2). Every owned model must appear here with the suite files that prove
 * a second account can't read, change, enumerate, or detect it. The coverage
 * meta-test fails when the schema gains an owned model this registry lacks —
 * so a later pitch that adds one must add its isolation tests too.
 * Accounts (Pitch 9): account-deletion.int.test.ts proves deletion removes
 * every owned model of the acting account and nothing of another's.
 * Personalization & Navigation Polish (Pitch 10): greeting.int.test.ts proves
 * the greeting reads only the acting account's profile and logged sessions;
 * profile.int.test.ts covers the new Profile.appearance column.
 * Open signup & usernames (OVE-50): profile.int.test.ts covers
 * Profile.username — unique across accounts, never readable or changeable by
 * another account, and the availability check answers yes/no only.
 * Onboarding Tour (Pitch 11): tour.int.test.ts proves an account's
 * TourProgress can't be read, changed, or detected by another.
 * What's New (Pitch 12): release-notes.int.test.ts proves an account's
 * ReleaseSeen can't be read, changed, or detected by another, and that one
 * account's dialog never moves another's seen point.
 * Faster Logging UX (Pitch 13): no new owned model; logging.int.test.ts proves
 * the card's "Last time" context and working weight read only the acting
 * account's LoggedExercise/LoggedSet/GymExerciseBaseline rows.
 * Exercise History & PR Intelligence (Pitch 16): no new owned model;
 * exercise-history.int.test.ts proves another account sees none of the
 * acting account's sessions, records, calls, scopes, or goals on a shared
 * library exercise, and that its custom exercise and gym ids read as missing.
 * Overload 2.0 A4 (History → Exercises): no new owned model; new read paths
 * only. exercise-history.int.test.ts proves listLoggedExercises and
 * newBestSetsFor return nothing of another account's lifts, custom
 * exercises, gyms, dates or new-best flags; history-row-facts.int.test.ts
 * proves the week's rowFacts and the record's newBestSet never mention
 * another account's sets; mobile-api.int.test.ts covers GET /history/exercises.
 * Admin Center & Feedback (Pitch 17): feedback.int.test.ts proves another
 * account can't read, count, change, or detect an account's Feedback, and
 * that the admin-only AdminAuditEntry is unreachable through account.db.
 * Feedback screenshots (OVE follow-up): feedback.int.test.ts also proves
 * another account can't read, count, change, or detect a FeedbackAttachment,
 * and can't attach one to this account's feedback (same-owner trigger).
 * Public Accounts (Pitch 18): Profile.emailVerifiedAt rides the existing
 * Profile coverage (profile.int.test.ts). AuthThrottle is deliberately
 * UN-OWNED (a pre-auth rate limiter with no userId, classified in scope.ts's
 * UNOWNED_SYSTEM_MODELS like AdminAuditEntry), so it is NOT an owned model and
 * must NOT appear in this registry; public-accounts.int.test.ts instead proves
 * it has deny-all RLS, holds no personal data, and is unreachable from
 * account.db.
 * Mobile API & Auth Foundation (Pitch 21c): ApiIdempotencyKey is owned;
 * mobile-idempotency.int.test.ts proves another account's key is invisible
 * (B replaying A's key gets B's own result and A's row is untouched), and
 * isolation/mobile-api.int.test.ts covers every mobile endpoint.
 * Trial notices (OVE-112): Profile.trialEndingNoticeAt / trialEndedNoticeAt
 * ride the Profile coverage; trial-notices.int.test.ts proves one account's
 * notice state is never read, moved, or revealed by another.
 * Overload 2.0 B (Profile & Friends): no new owned model; new owner-only
 * reads. profile-summary.int.test.ts proves the profile summary and the
 * friend count never read or reveal another account's rows;
 * friend-canary.int.test.ts proves a friend, a requester, a stranger and a
 * blocked or blocking account read none of the owner's training data through
 * any mobile GET route or profile read; send-to-person.int.test.ts proves
 * Send a workout from a profile always sends as the session's account and
 * reaches only the sender's own sources; mobile-api.int.test.ts covers
 * GET /me/profile-summary.
 */
export const ISOLATION_COVERAGE: Record<string, string[]> = {
  // Friends & Workout Sharing (Pitch 27): sharing.int.test.ts proves another
  // account can't list, revoke, refresh, or detect a share by id, that a code
  // reveals only its snapshot, and that imports create only the recipient's
  // own rows; mobile-api.int.test.ts covers every share endpoint.
  WorkoutShare: [
    "sharing.int.test.ts",
    "mobile-api.int.test.ts",
    "account-deletion.int.test.ts",
  ],
  // Profiles, Friends & In-App Sharing (Pitch 27B): social.int.test.ts proves
  // the scoped client sees only the account's own invitations and blocks and
  // refuses friendships; mobile-api.int.test.ts covers every social endpoint;
  // export.int.test.ts proves the export carries no other account's id.
  ShareInvitation: [
    "social.int.test.ts",
    "mobile-api.int.test.ts",
    "export.int.test.ts",
  ],
  UserBlock: [
    "social.int.test.ts",
    "mobile-api.int.test.ts",
    "export.int.test.ts",
  ],
  Mesocycle: ["plan.int.test.ts", "account-deletion.int.test.ts"],
  Session: ["plan.int.test.ts", "account-deletion.int.test.ts"],
  SessionExercise: ["plan.int.test.ts", "account-deletion.int.test.ts"],
  PlannedCardio: ["plan.int.test.ts", "account-deletion.int.test.ts"],
  Exercise: ["library.int.test.ts", "account-deletion.int.test.ts"],
  ExerciseFavorite: ["library.int.test.ts", "account-deletion.int.test.ts"],
  Gym: ["gyms.int.test.ts", "account-deletion.int.test.ts"],
  GymExerciseBaseline: ["logging.int.test.ts", "account-deletion.int.test.ts"],
  LoggedSession: [
    "logging.int.test.ts",
    "account-deletion.int.test.ts",
    "greeting.int.test.ts",
  ],
  LoggedExercise: ["logging.int.test.ts", "account-deletion.int.test.ts"],
  LoggedSet: ["logging.int.test.ts", "account-deletion.int.test.ts"],
  MissedDayResolution: ["logging.int.test.ts", "account-deletion.int.test.ts"],
  // OVE-240: one-week moves (Train today / Swap days).
  ScheduleMove: [
    "schedule-adjustments.int.test.ts",
    "account-deletion.int.test.ts",
  ],
  CardioLog: ["logging.int.test.ts", "account-deletion.int.test.ts"],
  Goal: ["goals.int.test.ts", "account-deletion.int.test.ts"],
  Profile: [
    "profile.int.test.ts",
    "account-deletion.int.test.ts",
    "greeting.int.test.ts",
    "trial-notices.int.test.ts",
  ],
  TourProgress: ["tour.int.test.ts", "account-deletion.int.test.ts"],
  ReleaseSeen: ["release-notes.int.test.ts", "account-deletion.int.test.ts"],
  Feedback: ["feedback.int.test.ts", "account-deletion.int.test.ts"],
  FeedbackAttachment: ["feedback.int.test.ts", "account-deletion.int.test.ts"],
  // Plans, Billing & Promo Codes (Pitch 19): billing.int.test.ts proves a second
  // account can't read, count, change, or detect an account's Entitlement,
  // BillingAccount, or PromoRedemption. WebhookEvent is deliberately UN-OWNED
  // (a Stripe event ledger with no userId, classified in UNOWNED_SYSTEM_MODELS),
  // so it is NOT in this registry; billing.int.test.ts instead proves it has
  // deny-all RLS and is unreachable from account.db.
  Entitlement: ["billing.int.test.ts", "account-deletion.int.test.ts"],
  BillingAccount: ["billing.int.test.ts", "account-deletion.int.test.ts"],
  PromoRedemption: ["billing.int.test.ts", "account-deletion.int.test.ts"],
  // Workout Plan Import & Review (Pitch 22): plan-import.int.test.ts proves a
  // second account can't read, list, search, change, confirm, discard, or detect
  // an account's ImportSession, ImportSourcePart, or ImportUsageDay — by id, by
  // relation, by object path. ImportSpendLedger is deliberately UN-OWNED (a
  // global spend ledger with no userId, classified in UNOWNED_SYSTEM_MODELS), so
  // it is NOT in this registry; plan-import.int.test.ts instead proves it has
  // deny-all RLS and is unreachable from account.db.
  ImportSession: ["plan-import.int.test.ts", "account-deletion.int.test.ts"],
  ImportSourcePart: ["plan-import.int.test.ts", "account-deletion.int.test.ts"],
  ImportUsageDay: ["plan-import.int.test.ts", "account-deletion.int.test.ts"],
  ApiIdempotencyKey: [
    "mobile-idempotency.int.test.ts",
    "account-deletion.int.test.ts",
  ],
};
