# Pitch 27 — Friends & Workout Sharing: Runbook

What the owner does outside the codebase. Staging only: **no Production release, migration, Expo `production` update, build, or TestFlight change is authorized by this run.**

## 1. Status

| Item | State |
| --- | --- |
| Feature PR into `staging` | Merged: #388 → staging `4e9109a` (2026-11-28) |
| Migration `9u_workout_sharing` on `overload-dev` | Applied by the run through `scripts/operator/migrate-dev`; RLS on, no policy, anon Data API returns `[]` |
| Staging web deployment | `dpl_2V3r6yDXW3oJwsZhShWRrbnpqayD` Ready on the stable staging alias |
| Expo **staging** update (runtime `2e4a65d9cd…`, unchanged) | Published: group `54b2801d-faa2-40c9-a926-83ba550b0bef`, iOS `01a224f0-331d-78f8-a44f-15a38f0a5f39`; build c22ac9a0 receives it (no new build) |
| Owner iPhone Check 1 (share a planned workout) | Passed (owner): shared from the iPhone, then reviewed and imported as an independent copy on the website |
| Owner iPhone Check 2 (share a finished workout's structure) | **Not performed** by the owner. Covered by integration tests and the two-account staging smoke (§9); not a blocker for the web/API release (see the release record) |
| Production web/API release + Production migration 9u | Release prepared together with 27A–27C (web + API, migrations 9u → 9v → 9w): `docs/releases/2026-11-pitch-27-sharing-friends-plan-library-production.md`. The owner applies the migrations; the release PR merges only after they are verified. Native distribution pending (separate approval) |
| Native Production distribution | Not authorized; never bundled into the Pitch 25 + 26 native release without approval |
| Linear | Milestone "Pitch 27 — Friends & Workout Sharing" only: the workspace is at the free-plan issue limit, so no tickets could be created |

## 2. Owner iPhone acceptance (one at a time)

Use the Overload Dev build (c22ac9a0) with the staging update loaded (§8), and two disposable staging accounts (§3). Web links on staging are behind Vercel Deployment Protection: open them in Safari where you are signed in to Vercel, or paste the link or code into the app (More → Open a shared workout).

### Check 1 — Share a planned workout

Use **Account A = `p27-owner-a@example.com`** and **Account B = `p27-owner-b@example.com`** (§9).

1. Sign in on the iPhone as **Account A**. Plan → open **Upper A** (several exercises with different sets and rep ranges) → **Share** (top right).
2. The Share workout screen shows the code. Tap **Share link…** → Copy (or send it to yourself in Messages).
3. Sign out (More → Sign out) and sign in as **Account B**. More → **Open a shared workout** → paste the link → **Open**. (Or: in Safari, open the link; sign in as B when asked; you return to the shared workout.)
4. Check the preview: "Template", exercises in A's order, each with its sets × rep range.
5. **Add to my plan** → pick a block (or "A new draft block") → leave **Not on the schedule** (or a free day; days with a session say "Has …" and can't be picked) → **Add to my plan**.
6. The session opens in B's plan: same exercises, order, sets, and rep ranges.
7. On the website as B (Plan → the block → the session), change a set count. Sign back in as A: A's Upper A is unchanged.
8. As A: More → **Shared workouts** → the link → **Stop sharing** → confirm.
9. As B: the copied session is still there. Opening the old link now says "This shared workout is no longer available."

**Pass:** a template can be privately shared, reviewed, imported, and independently owned.

### Check 2 — Share a finished workout's structure (only after Check 1 passes)

Presented after Check 1 passes.

## 3. Staging test accounts

Disposable `overload-dev` accounts (password files in `~/.overload-dev/accounts/`, never printed). Create them on the day of testing so the seeded plan is anchored to that day:

```bash
cd ~/Dev/overload-training
set -a; . apps/web/.env.overload-dev; set +a
npm run dev:test-account -- --email p27-a@example.com --profile standard --confirm-ref vdxrmfadikwzodjljbdi --execute
npm run dev:test-account -- --email p27-b@example.com --profile gym --confirm-ref vdxrmfadikwzodjljbdi --execute
sed -n 's/^PASSWORD=//p' ~/.overload-dev/accounts/p27-a@example.com.txt | tr -d '\n' | pbcopy
```

The accounts the run prepared are listed in §9.

## 4. Production migration plan (future, not authorized)

Migration `9u_workout_sharing` is additive: a new owned table `workout_shares` (deny-all RLS, owner-immutable and same-owner triggers, unique code, one live share per source) and a nullable column `logged_exercises.prepared_sets` with a CHECK that only allows it on open-ended exercises. No existing row is written; nothing is dropped, renamed, or cascaded.

When the owner approves the Production release:

1. Take a backup immediately before (Supabase → Database → Backups), and record the logged-set count and hash with the read-only audit used for Pitches 25 and 26.
2. Apply `apps/web/prisma/migrations/9u_workout_sharing/migration.sql` to Production (`npx prisma migrate deploy` against the Production `DIRECT_URL`, by the owner).
3. Verify: `workout_shares` exists with `relrowsecurity = true`; `SELECT count(*) FROM workout_shares` is 0; `logged_exercises.prepared_sets` exists and is NULL everywhere; the logged-set count and hash are unchanged.
4. Only then deploy the web/API release. The release code reads `prepared_sets` on every workout read, so **the migration must land first**.

## 5. Production release notes (future)

- Promotion follows `docs/pipeline/production-promotion-prompt.md`: a release branch from `main` with only Pitch 27's changes and migration 9u.
- The release note `2026-11-28-share-a-workout` is re-dated to its Production day and worded for the clients that release reaches. If the iPhone screens wait for a native release, say "on the website" (the Pitch 25/26 pattern) and add the iPhone note with the native release.
- Backward compatibility: every mobile change is additive (six new endpoints; `preparedSets` on a card; `finished` on a logged workout). TestFlight 1.0.0 (2) never calls the new endpoints. Its card reads a prepared workout's `plannedSets` (the row count) as before. The new record field is deliberately not called `status`, because 1.0.0 (2) uses `"status" in` to tell a record from a workout.
- Deep links: the Production build's scheme is `overload`, so `overload://share/<code>` will work there with no native change. Universal Links (`https://…/share/<code>` opening the app) need an associated-domains entitlement and a new build; they are not part of this pitch.
- Pitch 27 is **not** part of the combined Pitch 25 + 26 native release unless the owner says so.
- **Native dependency:** the iPhone's Record my workout opens the native Wing-It workout screen, and native Wing-It (Pitch 25) is not distributed yet. Pitch 27's iPhone screens can ship only with or after the Pitch 25 native release.
- **Owner decision to confirm (independent review #3):** a recorded workout dated in the past applies a machine's gym baseline when its set is saved, exactly as logging a missed day late does (spec RD-21), so a backdated log can replace a newer baseline at that gym. The run kept the existing baseline rule (changing it would change baseline semantics, which the pitch excludes). If you'd rather a backdated shared workout never touch a baseline, say so and it becomes a small follow-up.
- **Small follow-up (review nit):** `workout_shares` has only partial indexes on its two source columns, so deleting a session or a logged workout scans that table for the SET NULL. Negligible at today's size; a plain index can go in a later migration.

## 6. Device-only verification (owner, not verifiable by the run)

- VoiceOver: the share code is read in groups; each exercise row reads its name and sets; check rows announce "selected"; Stop sharing and errors are announced.
- Dynamic Type at the largest sizes: the code wraps at a group; rows wrap rather than truncate.
- Light and dark appearance on M1, M3, M4a, M4b, M5.
- The system share sheet (Copy, Messages) and the deep link `overload-dev://share/<code>` from Notes or Messages, signed in and signed out (signed out: sign in, and the shared workout opens).

## 7. Beta feedback question (record only; not built)

For external testers, later:

> "When using a workout shared by someone you trained with, what information would be most helpful while entering your own results?"
> 1. Exercises and number of sets only.
> 2. Exercises and sets, with the other person's results shown separately.
> 3. The other person's results prefilled as editable values.
> 4. Something else.
> 5. I wouldn't use this feature.
>
> Follow-up: "Why would you prefer that option?"

V1 ships option 1 (spec RD-2 to RD-4). An answer does not change V1: showing another person's numbers would need its own decision and its own privacy review.

## 8. Independent review record

An independent review of the whole feature diff found **no blocking defect**. What it found, and what happened:

| # | Finding | Outcome |
| --- | --- | --- |
| 1 | Web Share dialog kept saying "stopped" after Stop sharing and Share again (a new live link) | Fixed: the dialog remounts per link |
| 2 | iPhone import screens showed a skeleton forever when the preview failed or the share was revoked | Fixed: one shared preview-state rule for M3, M4a, M4b; test added |
| 3 | A backdated recorded workout applies the gym baseline (like logging late) | Kept (RD-21); owner decision listed in §5 |
| 4 | Day-race error mapping unreachable with a caller transaction | No change needed: the block's row lock serializes every session write; comment corrected |
| 5 | Reusing an open Wing-It draft skipped the "another workout has saved sets" refusal | Fixed; test added |
| 6 | Two same-named custom exercises in a template made the import impossible | Fixed: each resolves to a distinct exercise; test added |
| 7 | Nits: stale comment, pending link re-queued after sign-out, two messages, screen-reader text for the code, cap race, partial indexes, localhost fallback | Comment, re-queue, messages, and screen-reader text fixed; the cap race is harmless (at most one extra link), the index is a §5 follow-up, and the URL fallback matches the existing Stripe link helper |

## 9. Staging delivery record

**Delivered 2026-11-28 (staging only).**

- Feature PR #388 (squash `4e9109a`) with ticket PRs #389 (domain, migration, mobile API), #390 (web), #391 (iPhone), #392 (release note, runbook), #393 (review fixes). Linear: milestone "Pitch 27 — Friends & Workout Sharing" only (issue limit).
- Migration `9u_workout_sharing` applied to `overload-dev` (dry run, then `--execute`); verified read-only: `workout_shares` RLS on, 0 policies, 3 triggers, `logged_exercises.prepared_sets` present; the anon REST read of `workout_shares` returns `[]`.
- Staging web `dpl_2V3r6yDXW3oJwsZhShWRrbnpqayD` Ready. Smoke: app-config unchanged (minimum 0.0.0, tour auto-start off); `/shares` and `/shared/<code>` answer 401 without a token; a signed-out `/share/<code>` goes to `/login?next=/share/<code>`, other paths to `/login`.
- Authenticated staging flow (accounts `p27-smoke-a` / `p27-smoke-b`, app version header 1.0.0): template share; a repeat returns the same code; B sharing or revoking A's items → 404; B's list empty; B's preview has none of A's ids; Add to my plan created a new draft block and session, and a replay with the same key returned it; a structure share carries only exercises and set counts (no weight/reps/RIR keys, no source id); Record my workout prepared an in-progress workout with 3 empty rows per exercise, and a repeat returned the same workout; after A revoked, B's preview says unavailable and B's copy stays; the logged-workout record says `finished: true` with no `status` key.
- Browser (local production build against `overload-dev`, Playwright, 390 px light and 1280 px dark): 14/14 checks — sign-in returns to the share; template preview with block and day (Not on the schedule default, occupied days disabled); structure preview with "numbers aren't included" and Record my workout (date bounded); invalid code; code-entry error; the Share dialog (link, code, explanation, Escape closes); Settings → Shared workouts.
- Expo staging update: group `54b2801d-faa2-40c9-a926-83ba550b0bef`, iOS update `01a224f0-331d-78f8-a44f-15a38f0a5f39`, runtime `2e4a65d9cda7675d9e8a7f1725dcc6b64468ac6c` (unchanged), commit `4e9109a`; Overload Dev build `c22ac9a0` receives it.
- Owner accounts (made 2026-11-28, `standard` and `gym` profiles): `p27-owner-a@example.com` (active block with Upper A, Lower A, Upper B, Lower B) and `p27-owner-b@example.com` (a different week layout; Mon, Thu, Fri free). Passwords in `~/.overload-dev/accounts/`.
- Not done by the run (device-only, §6): VoiceOver, Dynamic Type, appearance, the system share sheet, and the deep link on a real iPhone.
