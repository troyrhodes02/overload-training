import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { assertTestDatabaseUrl } from "./assert-test-db";

/**
 * A Prisma client bound explicitly to TEST_DATABASE_URL via a per-test
 * datasource override. It is built from the throwaway database only and never
 * reads DATABASE_URL (the app singleton in src/lib/db.ts is not imported here).
 */
export const APP_TABLES = [
  "mesocycles",
  "sessions",
  "session_exercises",
  "exercises",
  "gyms",
  "gym_exercise_baselines",
  "logged_sessions",
  "logged_exercises",
  "logged_sets",
  "goals",
  "cardio_logs",
  "planned_cardio",
  "missed_day_resolutions",
  // OVE-240: one-week moves.
  "schedule_moves",
  // Multi-User Foundation
  "exercise_favorites",
  "profiles",
  // Onboarding Tour
  "tour_progress",
  // What's New
  "release_seen",
  // Admin Center & Feedback (TRUNCATE does not fire the append-only trigger)
  "feedback",
  "admin_audit_entries",
  // Public Accounts: the un-owned pre-auth rate limiter.
  "auth_throttle",
  // Plans, Billing & Promo Codes: owned billing tables (also reachable via the
  // profiles CASCADE, listed for clarity) and the un-owned Stripe event ledger
  // (no FK to profiles, so it must be truncated explicitly).
  "entitlements",
  "billing_accounts",
  "promo_redemptions",
  "webhook_events",
  // Workout Plan Import & Review: owned import tables (parts/sessions reachable
  // via the profiles CASCADE, listed for clarity) and the un-owned global spend
  // ledger (no FK to profiles, so it must be truncated explicitly).
  "import_source_parts",
  "import_sessions",
  "import_usage_days",
  "import_spend_ledger",
  // Signup hardening 2a: the un-owned one-trial-per-person claims (no FK to
  // profiles, so it must be truncated explicitly).
  "trial_claims",
  // Mobile API (Pitch 21c): owned retry records (reachable via the profiles
  // CASCADE, listed for clarity).
  "api_idempotency_keys",
  // Friends & Workout Sharing (Pitch 27): owned share links.
  "workout_shares",
] as const;

/** Tables that belong to no account (spec 17 R11): no owner column at all. */
export const ADMIN_ONLY_TABLES: readonly string[] = ["admin_audit_entries"];

/**
 * Every application table with no owner column: the admin audit log (spec 17
 * R11) and the pre-auth rate limiter (Public Accounts R5). Neither carries a
 * user_id; both are sanctioned un-owned infrastructure.
 */
export const UNOWNED_TABLES: readonly string[] = [
  ...ADMIN_ONLY_TABLES,
  "auth_throttle",
  // Plans, Billing & Promo Codes: the Stripe event-id ledger has no owner.
  "webhook_events",
  // Workout Plan Import & Review: the global provider-spend ledger has no owner.
  "import_spend_ledger",
  // Signup hardening 2a: one-trial-per-person claims have no owner column.
  "trial_claims",
];

let client: PrismaClient | undefined;

export function getTestPrisma(): PrismaClient {
  if (!client) {
    const connectionString = assertTestDatabaseUrl();
    const adapter = new PrismaPg({ connectionString });
    client = new PrismaClient({ adapter });
  }
  return client;
}

export async function disconnectTestPrisma(): Promise<void> {
  if (client) {
    await client.$disconnect();
    client = undefined;
  }
}

/** Reset all application tables between tests. */
export async function truncateAll(): Promise<void> {
  const prisma = getTestPrisma();
  const list = APP_TABLES.map((t) => `"${t}"`).join(", ");
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE;`,
  );
}
