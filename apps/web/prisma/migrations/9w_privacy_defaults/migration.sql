-- Pitch 27C RD-12 / RD-13: private-by-default social settings, after 9v.
-- Additive: a nullable column, two default changes, and data updates on the
-- two 27B privacy columns only. 9v is not edited (overload-dev's migration
-- history stays consistent).

-- When the lifter last chose a privacy setting themselves (RD-14).
ALTER TABLE "profiles" ADD COLUMN "privacy_chosen_at" TIMESTAMPTZ;

-- Rollout backfill. A row that differs from 9v's defaults (discoverable,
-- anyone) was chosen on purpose: keep it and record the choice.
UPDATE "profiles" SET "privacy_chosen_at" = now()
  WHERE "discoverable" = false OR "incoming_shares" <> 'anyone';

-- Every other row never chose: hidden from search, friends only. On
-- Production (9v and 9w together) this is every existing account.
UPDATE "profiles" SET "discoverable" = false, "incoming_shares" = 'friends'
  WHERE "privacy_chosen_at" IS NULL;

-- New accounts start private too.
ALTER TABLE "profiles" ALTER COLUMN "discoverable" SET DEFAULT false;
ALTER TABLE "profiles" ALTER COLUMN "incoming_shares" SET DEFAULT 'friends';
