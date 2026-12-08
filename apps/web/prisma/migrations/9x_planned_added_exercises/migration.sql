-- Overload 2.0 A3b (OVE-343): an exercise added to a planned workout.
-- HAND-WRITTEN, reviewed. After 9w.
--
-- Additive only. No table or column is dropped, renamed, or truncated, and no
-- existing row is rewritten: every existing logged exercise has added_at NULL.
--
--   logged_exercises.added_at: when the lifter added this exercise to a
--     PLANNED workout (during it, or later in Edit workout). An added exercise
--     is open-ended, like a Wing-It workout's: no plan snapshot and no planned
--     SessionExercise (CHECK). It never changes once written (trigger), so an
--     exercise can't become "added", or stop being added, after it exists.
--   The 9t trigger's rule is extended: a planned workout's exercise keeps its
--     plan snapshot UNLESS it was added; a Wing-It workout's exercise has no
--     snapshot and is never marked added. Every planned exercise that is not
--     added stays exactly as protected as under 9t.
--
--   logged_sessions.gym_id on a PLANNED workout: 9t required it NULL, so the
--     gym chosen at start lived only on the workout's exercises, and a planned
--     session with no exercises lost it. A planned workout may now keep its
--     gym on its own row too (the app writes it at start, resume and gym
--     change, equal to its exercises' gym). A Wing-It workout's shape is
--     unchanged. Existing planned rows (gym_id NULL) stay valid.
--
-- No new table, so no RLS change (every table stays deny-all).
-- Applied to production only by a human, from the runbook, after a backup.
-- ASCII only: the embedded test Postgres runs in WIN1252.

ALTER TABLE "logged_exercises" ADD COLUMN "added_at" TIMESTAMPTZ;

ALTER TABLE "logged_sessions" DROP CONSTRAINT "logged_sessions_kind_shape_check";
ALTER TABLE "logged_sessions" ADD CONSTRAINT "logged_sessions_kind_shape_check" CHECK (
  "kind" = 'planned'
  OR ("kind" = 'wing_it' AND "session_id" IS NULL AND "mesocycle_id" IS NULL AND "gym_id" IS NOT NULL)
);

ALTER TABLE "logged_exercises" ADD CONSTRAINT "logged_exercises_added_shape_check" CHECK (
  "added_at" IS NULL
  OR ("planned_sets" IS NULL AND "target_rep_min" IS NULL AND "target_rep_max" IS NULL
      AND "session_exercise_id" IS NULL)
);

CREATE OR REPLACE FUNCTION "overload_logged_exercise_snapshot_matches_kind"() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = public
  AS $$
DECLARE
  parent_kind "LoggedSessionKind";
BEGIN
  IF TG_OP = 'UPDATE' AND NEW."added_at" IS DISTINCT FROM OLD."added_at" THEN
    RAISE EXCEPTION 'logged_exercises.added_at is immutable'
      USING ERRCODE = 'check_violation';
  END IF;
  SELECT "kind" INTO parent_kind FROM "logged_sessions" WHERE "id" = NEW."logged_session_id";
  IF parent_kind IS NULL THEN
    RETURN NEW; -- the foreign key reports a missing parent
  END IF;
  IF parent_kind = 'wing_it' AND NEW."planned_sets" IS NOT NULL THEN
    RAISE EXCEPTION 'a Wing-It workout exercise has no plan snapshot'
      USING ERRCODE = 'check_violation';
  END IF;
  IF parent_kind = 'wing_it' AND NEW."added_at" IS NOT NULL THEN
    RAISE EXCEPTION 'a Wing-It workout exercise is never marked added'
      USING ERRCODE = 'check_violation';
  END IF;
  IF parent_kind = 'planned' AND NEW."planned_sets" IS NULL AND NEW."added_at" IS NULL THEN
    RAISE EXCEPTION 'a planned workout exercise keeps its plan snapshot'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER "logged_exercises_snapshot_matches_kind" ON "logged_exercises";
CREATE TRIGGER "logged_exercises_snapshot_matches_kind"
  BEFORE INSERT OR UPDATE OF "planned_sets", "target_rep_min", "target_rep_max", "logged_session_id", "added_at"
  ON "logged_exercises"
  FOR EACH ROW EXECUTE FUNCTION "overload_logged_exercise_snapshot_matches_kind"();

REVOKE ALL ON FUNCTION "overload_logged_exercise_snapshot_matches_kind"() FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION "overload_logged_exercise_snapshot_matches_kind"() FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION "overload_logged_exercise_snapshot_matches_kind"() FROM authenticated;
  END IF;
END $$;
