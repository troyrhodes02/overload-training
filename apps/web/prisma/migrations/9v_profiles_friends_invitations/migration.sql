-- Pitch 27B — Profiles, Friends & In-App Sharing (spec §2). Additive only.
-- Profile fields, a third share kind (block), friendships (un-owned, one row
-- per pair), user blocks (owned by the blocker), and direct share invitations
-- (owned by the sender, addressed to one recipient, each carrying its own
-- frozen snapshot). RLS is enabled with no policies on every new table, so
-- the anon-key Data API sees nothing; only Prisma (bypassing RLS) reaches them,
-- and only src/lib/data/social-access.ts touches the other side's rows.

CREATE TYPE "IncomingSharePolicy" AS ENUM ('anyone', 'friends', 'nobody');
CREATE TYPE "FriendshipStatus" AS ENUM ('pending', 'accepted');
CREATE TYPE "ShareInvitationStatus" AS ENUM ('pending', 'accepted', 'declined', 'withdrawn');

-- New enum values. A value added in this transaction can't be referenced as a
-- literal before commit, so nothing below compares a column to 'block' except
-- through ::text.
ALTER TYPE "WorkoutShareKind" ADD VALUE 'block';
ALTER TYPE "auth_throttle_action" ADD VALUE 'people_search';
ALTER TYPE "auth_throttle_action" ADD VALUE 'social_send';

-- Profiles: public fields the owner types, and two privacy choices.
ALTER TABLE "profiles"
  ADD COLUMN "display_name" TEXT,
  ADD COLUMN "bio" TEXT,
  ADD COLUMN "discoverable" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "incoming_shares" "IncomingSharePolicy" NOT NULL DEFAULT 'anyone';
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_display_name_check"
  CHECK ("display_name" IS NULL OR char_length("display_name") BETWEEN 1 AND 40);
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_bio_check"
  CHECK ("bio" IS NULL OR char_length("bio") BETWEEN 1 AND 160);

-- Links for a whole block.
ALTER TABLE "workout_shares" ADD COLUMN "source_mesocycle_id" UUID;
ALTER TABLE "workout_shares" ADD CONSTRAINT "workout_shares_source_mesocycle_id_fkey"
  FOREIGN KEY ("source_mesocycle_id") REFERENCES "mesocycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "workout_shares" DROP CONSTRAINT "workout_shares_kind_source_check";
ALTER TABLE "workout_shares" ADD CONSTRAINT "workout_shares_kind_source_check" CHECK (
  ("kind"::text = 'template' AND "source_logged_session_id" IS NULL AND "source_mesocycle_id" IS NULL)
  OR ("kind"::text = 'structure' AND "source_session_id" IS NULL AND "source_mesocycle_id" IS NULL)
  OR ("kind"::text = 'block' AND "source_session_id" IS NULL AND "source_logged_session_id" IS NULL)
);
CREATE UNIQUE INDEX "workout_shares_one_live_per_mesocycle"
  ON "workout_shares" ("source_mesocycle_id") WHERE "revoked_at" IS NULL;
CREATE TRIGGER "workout_shares_same_owner_source_mesocycle_id"
  BEFORE INSERT OR UPDATE OF "source_mesocycle_id", "user_id" ON "workout_shares"
  FOR EACH ROW EXECUTE FUNCTION "overload_assert_same_owner"('mesocycles', 'source_mesocycle_id', 'false');

-- Friendships: one row per pair (user_low < user_high), un-owned.
CREATE TABLE "friendships" (
    "id" UUID NOT NULL,
    "user_low" UUID NOT NULL,
    "user_high" UUID NOT NULL,
    "requested_by" UUID NOT NULL,
    "status" "FriendshipStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "accepted_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "friendships_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "friendships_order_check" CHECK ("user_low" < "user_high"),
    CONSTRAINT "friendships_requested_by_check" CHECK ("requested_by" IN ("user_low", "user_high")),
    CONSTRAINT "friendships_accepted_check" CHECK (("status" = 'accepted') = ("accepted_at" IS NOT NULL))
);
CREATE UNIQUE INDEX "friendships_pair_key" ON "friendships" ("user_low", "user_high");
CREATE INDEX "friendships_user_high_idx" ON "friendships" ("user_high");
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_user_low_fkey"
  FOREIGN KEY ("user_low") REFERENCES "profiles"("user_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_user_high_fkey"
  FOREIGN KEY ("user_high") REFERENCES "profiles"("user_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "friendships" ENABLE ROW LEVEL SECURITY;

-- Blocks: owned by the blocker.
CREATE TABLE "user_blocks" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "blocked_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "user_blocks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "user_blocks_not_self_check" CHECK ("user_id" <> "blocked_user_id")
);
CREATE UNIQUE INDEX "user_blocks_user_id_blocked_user_id_key" ON "user_blocks" ("user_id", "blocked_user_id");
CREATE INDEX "user_blocks_blocked_user_id_idx" ON "user_blocks" ("blocked_user_id");
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "profiles"("user_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blocked_user_id_fkey"
  FOREIGN KEY ("blocked_user_id") REFERENCES "profiles"("user_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "user_blocks" ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER "user_blocks_user_id_immutable" BEFORE UPDATE OF "user_id" ON "user_blocks"
  FOR EACH ROW EXECUTE FUNCTION "overload_user_id_immutable"();

-- Direct share invitations: owned by the sender, addressed to one recipient.
CREATE TABLE "share_invitations" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "kind" "WorkoutShareKind" NOT NULL,
    "title" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "source_id" UUID,
    "status" "ShareInvitationStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responded_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "share_invitations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "share_invitations_not_self_check" CHECK ("user_id" <> "recipient_id"),
    CONSTRAINT "share_invitations_title_check" CHECK (char_length("title") BETWEEN 1 AND 80),
    CONSTRAINT "share_invitations_snapshot_check" CHECK (jsonb_typeof("snapshot") = 'object'),
    CONSTRAINT "share_invitations_responded_check" CHECK (("status" = 'pending') = ("responded_at" IS NULL))
);
CREATE UNIQUE INDEX "share_invitations_one_pending"
  ON "share_invitations" ("user_id", "recipient_id", "kind", "source_id")
  WHERE "status" = 'pending' AND "source_id" IS NOT NULL;
CREATE INDEX "share_invitations_recipient_idx" ON "share_invitations" ("recipient_id", "status", "created_at" DESC);
CREATE INDEX "share_invitations_user_id_idx" ON "share_invitations" ("user_id", "created_at" DESC);
ALTER TABLE "share_invitations" ADD CONSTRAINT "share_invitations_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "profiles"("user_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "share_invitations" ADD CONSTRAINT "share_invitations_recipient_id_fkey"
  FOREIGN KEY ("recipient_id") REFERENCES "profiles"("user_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "share_invitations" ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER "share_invitations_user_id_immutable" BEFORE UPDATE OF "user_id" ON "share_invitations"
  FOR EACH ROW EXECUTE FUNCTION "overload_user_id_immutable"();
