# Overload 2.0 · A3b — Add an exercise to a planned workout (runbook)

What the owner does outside the codebase. Production is not authorized for Overload 2.0. The Production section is documentation for a future, owner-approved release, and no run executes it.

## 1. Staging (done by the run)

- Migration `9x_planned_added_exercises` is applied to **overload-dev** with the guarded wrapper (`npm run db:migrate:dev -- --confirm-ref <dev ref> --execute`) before PR 2 merges into `staging`.
- The staging web deploys from `staging`. The iPhone gets the UI (PR 3) through a staging OTA on dev build 0.1.0 (4). There is no native change.

## 2. Owner checks on staging (after PR 3)

Use a staging account with an active block and today's session.

1. **Add during a workout (web and iPhone):**
   - Start today's workout and tap **Add exercise** in the action row.
   - The picker says "Added to this workout only. Your plan stays the same."
   - Choose an exercise that isn't in the workout. It appears at the end with an **Added** tag, set rows 1, 2, 3, **+ Add set**, and no target.
   - Log two sets.
2. **The plan is unchanged:** open Plan → the block → the session. The added exercise is not there.
3. **Already in the workout:** add the workout's own planned exercise. The picker shows it as "In this workout", and choosing it opens its card. Nothing is added.
4. **Remove:** add another exercise and tap **Remove** before logging. It leaves the workout. Adding it again brings it back.
5. **Finish:** finish the workout. The summary and History show the added exercise, with its tag and sets, in its place. An added exercise with no sets doesn't appear.
6. **Edit workout:** open the finished workout in History → Edit, add an exercise with a set, and save. The workout stays finished on the same day, and the exercise shows as Added.
7. **Progression:** the added exercise has no progress, hold or deload call. Its sets appear in that exercise's history and records.
8. **VoiceOver (iPhone):** the tag reads "Added to this workout". Add exercise is announced in the action row and the All exercises sheet.

## 3. Production (future, owner-approved release only; never run by a pipeline)

1. Set `app-config`'s minimum supported app version to 1.0.0 (3) or later. Build 1.0.0 (2) would show an added exercise with a made-up 1–N rep target (spec RD-A3b-8).
2. On a device, check how the installed Production builds (1.0.0 (3) to (5), the workout screen from before A3) show a planned workout with an added exercise: its sets, no target, and Remove. If one of them misstates it, raise the minimum version past it.
3. Take a database backup immediately before.
4. Apply the pending migrations in order. `9x_planned_added_exercises` follows `9w_privacy_defaults`:
   `DIRECT_URL="<overload-prod migration connection>" npx prisma migrate deploy`
   Apply it before any web build that reads `added_at` deploys; such a build fails against a database without the column.
5. Verify:
   - `logged_exercises.added_at` exists, is nullable, and every row is NULL;
   - the constraint `logged_exercises_added_shape_check` exists;
   - `logged_sessions_kind_shape_check` allows a planned workout's `gym_id` and still requires it on a Wing-It workout;
   - `\df+ overload_logged_exercise_snapshot_matches_kind` shows the 9x body;
   - the trigger `logged_exercises_snapshot_matches_kind` lists `added_at` in its `UPDATE OF` columns.
6. Deploy the web release, then publish the Production OTA (a human step).

**Rollback:** the column is additive. If the release must be withdrawn, redeploy the previous web build. The column, both CHECKs and the trigger stay; they accept every row the previous build writes. Planned workouts started under the new build keep their gym on the workout row. The previous build doesn't update that row when the gym changes, and its unfinished list and Recent read the row first, so for such a workout changed after the rollback they could name the earlier gym. The sets and baselines are unaffected. Never drop the column while any row has `added_at` set.
