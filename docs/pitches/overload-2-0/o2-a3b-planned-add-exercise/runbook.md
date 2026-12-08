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

1. Confirm that `app-config`'s minimum supported app version is 1.0.0 (3) or later. Builds before Wing-It can't show an open-ended exercise inside a planned workout (spec RD-A3b-8).
2. Take a database backup immediately before.
3. Apply the pending migrations in order. `9x_planned_added_exercises` follows `9w_privacy_defaults`:
   `DIRECT_URL="<overload-prod migration connection>" npx prisma migrate deploy`
4. Verify:
   - `logged_exercises.added_at` exists, is nullable, and every row is NULL;
   - the constraint `logged_exercises_added_shape_check` exists;
   - `\df+ overload_logged_exercise_snapshot_matches_kind` shows the 9x body;
   - the trigger `logged_exercises_snapshot_matches_kind` lists `added_at` in its `UPDATE OF` columns.
5. Deploy the web release, then publish the Production OTA (a human step).

**Rollback:** the column is additive. If the release must be withdrawn, redeploy the previous web build. The column, CHECK and trigger stay; they accept every row the previous build writes. Never drop the column while any row has `added_at` set.
