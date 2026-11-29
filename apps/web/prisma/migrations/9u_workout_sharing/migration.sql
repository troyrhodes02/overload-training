-- Friends & Workout Sharing (Pitch 27). HAND-WRITTEN, reviewed.
--
-- Additive only. Nothing is dropped, renamed, truncated, or cascaded, and no
-- existing row is written.
--
--   1. workout_shares (OWNED by the sender): a private, revocable code over a
--      frozen, minimal snapshot of one workout (a planned session template,
--      or a finished workout's structure: exercise identities, order, and set
--      counts, never performance). The recipient never reads the source rows;
--      src/lib/data/workout-share-access.ts is the only reader of another
--      account's row and returns the snapshot only. Source references are
--      SET NULL (a removed plan session leaves the snapshot working) and
--      same-owner; one live (unrevoked) share per source.
--   2. logged_exercises.prepared_sets: how many empty set rows a prepared
--      (shared-structure) Wing-It exercise shows. A layout fact, never a
--      target: only allowed on open-ended exercises (planned_sets IS NULL).
--
-- Deny-all RLS like every table (no policy), the shared user_id-immutable and
-- same-owner triggers, and a RESTRICT foreign key to profiles (account
-- deletion removes these rows first, in its own transaction).
-- Applied to production only by a human, from the runbook, after a backup.
-- ASCII only: the embedded test Postgres runs in WIN1252.

CREATE TYPE "WorkoutShareKind" AS ENUM ('template', 'structure');

CREATE TABLE "workout_shares" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "WorkoutShareKind" NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "source_session_id" UUID,
    "source_logged_session_id" UUID,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "workout_shares_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "workout_shares_code_check" CHECK ("code" ~ '^[0-9A-HJKMNP-TV-Z]{20}$'),
    CONSTRAINT "workout_shares_title_check" CHECK (char_length("title") BETWEEN 1 AND 80),
    CONSTRAINT "workout_shares_snapshot_check" CHECK (jsonb_typeof("snapshot") = 'object'),
    CONSTRAINT "workout_shares_kind_source_check" CHECK (
      ("kind" = 'template' AND "source_logged_session_id" IS NULL)
      OR ("kind" = 'structure' AND "source_session_id" IS NULL)
    )
);

CREATE UNIQUE INDEX "workout_shares_code_key" ON "workout_shares" ("code");
CREATE INDEX "workout_shares_user_id_idx" ON "workout_shares" ("user_id");
CREATE UNIQUE INDEX "workout_shares_one_live_per_session"
  ON "workout_shares" ("source_session_id") WHERE "revoked_at" IS NULL;
CREATE UNIQUE INDEX "workout_shares_one_live_per_logged_session"
  ON "workout_shares" ("source_logged_session_id") WHERE "revoked_at" IS NULL;

ALTER TABLE "workout_shares" ADD CONSTRAINT "workout_shares_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "profiles"("user_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "workout_shares" ADD CONSTRAINT "workout_shares_source_session_id_fkey"
  FOREIGN KEY ("source_session_id") REFERENCES "sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "workout_shares" ADD CONSTRAINT "workout_shares_source_logged_session_id_fkey"
  FOREIGN KEY ("source_logged_session_id") REFERENCES "logged_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Deny-all RLS: no policy, so Supabase's Data API (anon key) reaches nothing.
ALTER TABLE "workout_shares" ENABLE ROW LEVEL SECURITY;

-- An owned row never changes owner (shared trigger, 9_account_ownership_2_enforce).
CREATE TRIGGER "workout_shares_user_id_immutable" BEFORE UPDATE OF "user_id" ON "workout_shares"
  FOR EACH ROW EXECUTE FUNCTION "overload_user_id_immutable"();

-- Every owned parent has the same owner (shared trigger).
CREATE TRIGGER "workout_shares_same_owner_source_session_id"
  BEFORE INSERT OR UPDATE OF "source_session_id", "user_id" ON "workout_shares"
  FOR EACH ROW EXECUTE FUNCTION "overload_assert_same_owner"('sessions', 'source_session_id', 'false');
CREATE TRIGGER "workout_shares_same_owner_source_logged_session_id"
  BEFORE INSERT OR UPDATE OF "source_logged_session_id", "user_id" ON "workout_shares"
  FOR EACH ROW EXECUTE FUNCTION "overload_assert_same_owner"('logged_sessions', 'source_logged_session_id', 'false');

-- Prepared set rows (layout only) on open-ended exercises.
ALTER TABLE "logged_exercises" ADD COLUMN "prepared_sets" INTEGER;
ALTER TABLE "logged_exercises" ADD CONSTRAINT "logged_exercises_prepared_sets_check" CHECK (
  "prepared_sets" IS NULL OR ("prepared_sets" BETWEEN 1 AND 20 AND "planned_sets" IS NULL)
);
