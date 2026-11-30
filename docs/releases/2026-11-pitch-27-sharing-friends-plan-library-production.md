# Release — Pitch 27A + 27B + 27C: Workout Sharing, Friends, Profiles & Plan Library (web + API + migrations 9u, 9v, 9w)

**Scope:** the website and the versioned mobile API gain:
- workout sharing by private link or code (27A);
- minimal profiles, username search, friends, blocking, privacy controls, direct in-app sharing, and whole-block sharing (27B);
- the Plan Library with safe activation, duplicate, and archive, plus private-by-default profiles (27C).

Production gets migrations `9u_workout_sharing`, `9v_profiles_friends_invitations`, and `9w_privacy_defaults`, in that order, **before** the code.

**No native distribution:** no Production Expo update, no iOS build, no TestFlight submission, and no tester or channel change. TestFlight 1.0.0 (2) testers keep their installed app unchanged.

## Release branch

`release/27-sharing-friends-plan-library` is cut from `main` `f7d7624` (the Pitch 26 release) and cherry-picks, in order, every staging commit after the Pitch 26 sync (`0d073bd`):

| Staging commit | PR | What |
| --- | --- | --- |
| `4e9109a` | #388 | Pitch 27A feature (web + iPhone; 9u) |
| `affe961` | #394 | 27A staging delivery record |
| `fbfb795` | #395 | Mobile dark-mode button contrast chore (`apps/mobile` only) |
| `33dff26` | #396 | Chore delivery record |
| `d4423cf` | #397 | Pitch 27B feature (web + iPhone; 9v) |
| `d3c9ed7` | #398 | 27B staging delivery record |
| `b911b64` | #399 | Pitch 27C feature (web + iPhone; 9w) |
| `66307ed` | #400 | 27C staging delivery record |

One release commit then replaces the three staging release notes with one web note (§1). A second adds this record, the read-only audit, and the owner acceptance record in the three runbooks.

All eight applied without conflict. The release tree equals staging `66307ed` except for:
- the established staging-only differences: the reserved "Overload on iPhone" note, the 21l runbook status, the 26 runbook line, and the Pitch 25 and Pitch 26 release-result sections;
- the release note;
- these documents.

**Why the chore is included.** It is `apps/mobile` only, but the 27B and 27C iPhone screens are built on its shared `Button`, `headerActions`, and `primaryText` rules. Leaving it out would leave `main` with mobile code that doesn't compile. It changes no native runtime: the fingerprint is unchanged, and its staging update ran on runtime `2e4a65d9…`. It is **not distributed** by this release. It reaches testers only with a separately approved native release, like the Pitch 25 and 26 iPhone screens already on `main`.

**Not included:** the reserved "Overload on iPhone" note (21l release B), staging-only 21l docs, Pitch 28, and native configuration. `app.json`, `eas.json`, the runtime version, and every package manifest are unchanged.

## Owner acceptance (staging, physical iPhone)

| Pitch | Check | Result |
| --- | --- | --- |
| 27A | Check 1: share a planned workout from the iPhone, then review and import an independent copy on the website | **Passed** (owner) |
| 27A | Check 2: share a finished workout's structure on the iPhone | **Not performed** by the owner (see below) |
| 27B | Check 1: find a user by username, send and accept a friend request, share a workout directly, import a copy | **Passed** (owner, 2026-11-29) |
| 27B | Check 2: share a whole block, preview and accept it, import it as a draft without replacing the active block | **Passed** (owner, 2026-11-29) |
| 27C | Check 1: Plan Library groups, cancel changes nothing, activate moves the previous block to Archived, History intact | **Passed** (owner, 2026-11-29) |
| 27C | Check 2: the You tab, finding Friends, Profile, and Shared with me, hidden from search and friends-only by default, dark-mode readability | **Passed** (owner, 2026-11-29) |
| Chore | App-wide dark-mode accessibility on a physical device | Implemented and tested; **no standalone comprehensive device sign-off** recorded |

The owner accepted the navigation decision: five fixed native tabs, with **You** fifth, and no scrolling tab bar.

**Decision: 27A Check 2 is not a release blocker for this web/API release.**
- **No rule makes it a gate.** The canonical policy (CLAUDE.md → Branching and release workflow) gates promotion on the owner's approval of the feature on staging, which the owner gave for 27A–27C together.
- **What the repo does require is met.** Logged-history paths must be verified on staging with real-shaped data, and ownership paths with two accounts. The staging smoke did that with `p27-smoke-a/b`:
  - a structure share carries only exercises and set counts;
  - Record my workout prepares empty rows and writes no `LoggedSet`;
  - another account gets not-found;
  - the record says `finished`, not `status`.
- **The check was about the iPhone,** whose screens are not distributed here.

It is recorded as not performed, never as passed. An optional owner check after the release, on the website: History → a finished workout → Share → as a friend, open it → Record my workout. Their workout shows the same exercises with empty sets.

## 1. Release note

`2026-11-29-friends-sharing-plan-library`, **"Friends, workout sharing & Plan Library on the web"**, `significant: false`, `audience: "internal"`, at the top of the list.

> On the website, add friends by username (profiles stay hidden from search until you turn it on) and send them a workout or a whole training block, or share one with a private link. They review it and add their own copy; your weights, reps, and history are never shared. Your Plan Library keeps your active, draft, and archived blocks, and asks before replacing the one you're training.

- **Why one note, for the web, not significant:** this follows the Pitch 25/26 pattern. The installed iPhone app reads What's New too, and must not open a dialog about screens it doesn't have. The note replaces the three staging notes (`2026-11-28-share-a-workout`, `2026-11-29-find-friends-share-in-overload`, `2026-11-29-plan-library`).
- **The iPhone's own note:** the iPhone gets its own note with its native release.
- **Re-dating:** if the merge happens after 2026-11-29, re-date the id and date to the merge day first.

## 2. Production migrations

| Migration | What it does | Existing rows written |
| --- | --- | --- |
| `9u_workout_sharing` | New enum `WorkoutShareKind`. New owned table `workout_shares`, with: deny-all RLS; RESTRICT to `profiles`; SET NULL to `sessions` and `logged_sessions`; owner-immutable and same-owner triggers; a unique code; one live share per source. New nullable `logged_exercises.prepared_sets`, with a CHECK that allows it only on open-ended exercises. | None. All `prepared_sets` are NULL, so the CHECK validates. |
| `9v_profiles_friends_invitations` | Enums `IncomingSharePolicy`, `FriendshipStatus`, `ShareInvitationStatus`, plus new values `block`, `people_search`, and `social_send`. On `profiles`: `display_name` and `bio` (nullable, length CHECKs), and `discoverable` / `incoming_shares` (NOT NULL with defaults; PG 17 adds these without rewriting the table). `workout_shares.source_mesocycle_id`, with the kind/source CHECK re-created to allow `block` on the new, empty table. New tables `friendships` (un-owned, one row per pair), `user_blocks`, and `share_invitations`, each with RLS on, no policy, and RESTRICT foreign keys to `profiles`. | None beyond the column defaults |
| `9w_privacy_defaults` | `profiles.privacy_chosen_at` (nullable). Backfill: a row that differs from 9v's defaults is stamped as an explicit choice; every other row becomes `discoverable = false`, `incoming_shares = 'friends'`. New defaults: `false` and `'friends'`. | `profiles` privacy columns only |

None of them drops, renames, or truncates a table or column, and none cascades onto logged history.

**9w on Production.** 9v gives every existing profile `true` / `anyone`, and nothing on Production can change those values between 9v and 9w (the old code doesn't know the columns). So 9w finds no explicit choice to keep: **every existing account lands hidden from search and friends-only**, with `privacy_chosen_at` empty, and new accounts get the same defaults. This is the approved outcome (27C spec RD-12 to RD-14).

**Order: migrations first, then the code.** The new code reads:
- `logged_exercises.prepared_sets` on every workout read;
- the profile columns and social tables.

The old Production code keeps working on the migrated schema (§5).

### Read-only pre-check by the run

Run on 2026-11-29 at 20:52 UTC, aggregates only, `BEGIN TRANSACTION READ ONLY`, through `vercel env run --environment production`, with `docs/releases/pitch-27/prod-audit.cjs`.

**Database and migration state**
- **Postgres:** 17.11.
- **Migrations:** 30 applied, none unfinished, latest `9t_wing_it_workouts`.
- **Not yet present:** `9u`, `9v`, `9w`, and none of their tables, columns, or types.

**Training data**

| What | Count | Hash |
| --- | --- | --- |
| Logged sets | 641 | values `961a1fff2430d2908b719062c8d78c56`, links `061f16e5fbb0b94fe22714c9de4c087c` |
| Logged sessions | 54 (50 complete) | `aa9cfdea7be8d8dda9e672ee52893c2e` |
| Logged exercises | 333 | `d229d4c21acded32590a923e861e296b` |
| Gym baselines | 72 | `48b645c6edf74a2d58203121e068aa07` |
| Mesocycles | 13 (5 active, 3 drafts, 5 archived; no account with two active) | `454e9e11a7d70b73fabe6b5f50ba461d` |

**Other counts:** 11 profiles, 11 gyms, 8 goals, 2 cardio logs, 0 billing accounts, 4 open comps.

**Security and settings**
- **RLS:** 33 public tables, all with RLS on, and 0 policies.
- **Switches:** free-Pro period `true`; Stripe billing not `true`; tour auto-start not `true`.

The historical baseline (623 sets, hash `d560383f…`) is superseded by lifters' normal logging since 2026-11-28. The fresh baseline is the owner's step 4, taken immediately before the migration.

## 3. Production migration runbook (owner-operated)

The run does **not** apply these migrations. Run them in your own Terminal, from the checkout on `release/27-sharing-friends-plan-library`. The run leaves it there. Local Production `.env` files stay quarantined; you paste the URL into a hidden prompt, so it is never stored in a file or your shell history. The guarded `db:migrate:dev` wrapper refuses Production by design. Don't use it here.

1. **Backup.**
   - Supabase dashboard → `overload-prod` (ref `ycxvdiklpefyhdclxyau`) → Database → Backups.
   - Confirm there is a backup from the last few minutes, or take one on demand.
   - Note its time.
2. **Shell and identity.**
   ```bash
   cd ~/Dev/overload-training && git branch --show-current     # release/27-sharing-friends-plan-library
   ls apps/web/prisma/migrations | tail -4                      # 9t_… 9u_… 9v_… 9w_… migration_lock.toml
   cd apps/web
   read -rs 'DIRECT_URL?overload-prod DIRECT_URL (hidden): '; echo
   export DIRECT_URL; export DATABASE_URL="$DIRECT_URL"
   node -e 'const u=new URL(process.env.DIRECT_URL);const s=u.hostname+" "+decodeURIComponent(u.username);if(!s.includes("ycxvdiklpefyhdclxyau")||s.includes("vdxrmfadikwzodjljbdi")||u.port==="6543"){console.error("STOP: not the overload-prod direct/session connection");process.exit(1)}console.log("OK overload-prod", u.hostname, u.port||"5432")'
   ```
   Use the direct or session-pooler URL (port 5432), not the transaction pooler (6543). Continue only on `OK overload-prod`.
3. **Status (read-only).**
   ```bash
   npx prisma migrate status
   ```
   Continue only if the pending list is exactly `9u_workout_sharing`, `9v_profiles_friends_invitations`, `9w_privacy_defaults`.
4. **Fresh baseline (read-only).**
   ```bash
   node ../../docs/releases/pitch-27/prod-audit.cjs baseline > ~/.overload-prod/p27-before.json && cat ~/.overload-prod/p27-before.json
   node ../../docs/releases/pitch-27/prod-audit.cjs verify
   ```
   `verify` should show `applied_from_9t` = `9t_wing_it_workouts` only, and `rls_off` 0.
5. **Apply.**
   ```bash
   npx prisma migrate deploy
   ```
   It applies the three pending migrations in order. Never use `migrate dev`, `db push`, or `migrate reset`. If it stops with an error, stop there and report the message. Each migration runs in its own transaction, so a failed one leaves nothing partial.
6. **Verify (read-only).**
   ```bash
   npx prisma migrate status                                          # Database schema is up to date!
   node ../../docs/releases/pitch-27/prod-audit.cjs baseline > ~/.overload-prod/p27-after.json
   diff ~/.overload-prod/p27-before.json ~/.overload-prod/p27-after.json && echo "TRAINING DATA IDENTICAL"
   node ../../docs/releases/pitch-27/prod-audit.cjs verify
   ```
   **The diff.** It is empty, so you see `TRAINING DATA IDENTICAL`. A lifter logging during those minutes would change only the counts they touched; say so if that happens.

   **What `verify` must show:**

   | Item | Expected |
   | --- | --- |
   | `migrations.applied` | 33 |
   | `applied_from_9t` | `9t_wing_it_workouts,9u_workout_sharing,9v_profiles_friends_invitations,9w_privacy_defaults` |
   | `unfinished` | 0 |
   | `public_tables` | `tables` 37, `rls_off` 0, `policies` 0 |
   | `new_tables` | the four tables, each `rls: true` |
   | `new_columns` | `discoverable` default `false`, `incoming_shares` default `'friends'::"IncomingSharePolicy"`, `privacy_chosen_at` present (`timestamp with time zone`), `prepared_sets` present |
   | `privacy` | one row: `discoverable false`, `incoming_shares friends`, `chosen false`, `n` = the profile count from step 4 |
   | `new_rows` | every count 0 |
   | `constraints.n` | 15 |
   | `foreign_keys.n` | 10 |
   | `indexes.n` | 8 |
   | `triggers.n` | 6 |
   | `enums` | `WorkoutShareKind` = `template,structure,block`; `IncomingSharePolicy` = `anyone,friends,nobody`; `auth_throttle_action` ends with `people_search,social_send` |

7. **Clear the connection.**
   ```bash
   unset DIRECT_URL DATABASE_URL     # or close the Terminal window
   ```
8. **Tell the run "migrations 9u, 9v, 9w applied"** and paste the two `verify` outputs (they contain no secrets or personal data). The run then:
   - re-checks read-only;
   - re-dates the note if needed;
   - merges the release PR;
   - verifies the deployment;
   - syncs `main` into `staging`.

**If the privacy result differs** (any row other than `false | friends | chosen false`), stop. Do not merge, and do not run any corrective `UPDATE` without a separate decision.

## 4. Production environment

No environment variable change:
- `OVERLOAD_FREE_PRO_PERIOD=true` and Stripe billing off stay exactly as they are;
- `minimumAppVersion` stays `0.0.0`, and tour auto-start stays off.

There is no change to providers, billing, entitlements, comps, or Expo channels.

## 5. Compatibility

**Old code after the migrations** (the window between step 5 and the deploy, and any rollback). Proven by the run: `main`'s code passes its integration suite on a database with 9u, 9v, and 9w applied (§8 has the counts). The Prisma client generated from `main`'s schema reads and writes only the columns it knows:
- signups insert profiles with the new private defaults;
- account deletion is unaffected, because the new RESTRICT foreign keys point at tables the old code can't fill.

**TestFlight 1.0.0 (2):**
- every mobile change is additive:
  - five Plan Library routes, the sharing routes, and the profile, friends, and invitation routes;
  - `preparedSets` on a card, and `finished` on a logged-workout detail (deliberately not `status`, which that build uses with `"status" in` to tell a record from a workout).
- `main`'s own mobile API integration tests run unchanged against the release code (§8).
- The installed build never calls the new routes. No existing field was renamed, removed, or retyped.
- `GET /plan` keeps its shape.

## 6. Post-release verification (run, non-destructive)

- `app-config` unchanged.
- New and existing mobile routes answer a JSON 401 without a token; unknown paths 404.
- The public pages render; signed-out app routes redirect to `/login`.
- Production aggregates are read before and after, read-only.
- Free-Pro period and checkout state are unchanged.

No Production test account is authorized for writes, so the run makes no signed-in check, creates no share, profile, or friendship, and writes no data. The signed-in checks are the owner's (§9).

## 7. Rollback

- **Code:** promote the previous Production deployment (`f7d7624`, `dpl_FzeymNwzhzEsahDEYquXh3KSCVuV`) in Vercel, or revert through a PR. The old code runs on the migrated schema (§5).
  - Shares, friendships, and invitations created meanwhile stay stored but unused.
  - Profiles stay private.
  - Blocks activated through the new dialog are ordinary active and archived blocks.
- **Caveat (independent review):** once friendships, blocks, invitations, or shares exist, the old code's account deletion would hit the new RESTRICT foreign keys and refuse. It fails loudly and loses nothing, but the deletion can't finish. The old code also cancels a Stripe subscription before that transaction; none exist while billing is off. So don't roll back past this release once social rows exist, or remove that account's social rows first with a reviewed one-off.
- **Schema:** don't roll back. The migrations only add, and dropping the new tables would destroy lifters' shares and friendships.
- **Last resort:** restore the step 1 backup. It loses anything written after it.

## 8. Gates run on the release branch (2026-11-29)

| Gate | Result |
| --- | --- |
| Format | Pass |
| Lint | 0 errors. 2 warnings: `_last` in `history-week.ts` (already on `main`) and an unused disable in shared `social/validate.ts` |
| Typecheck, workspace guards | Pass, 23/23 |
| Web unit | **2,962/2,962** (full rerun). The first full run had 1 failure: `import-errors.test.ts` got a `PdfEngineError`, the known PDF-engine flake in this environment. It passed on the full rerun |
| Mobile unit | **920/920** |
| Integration, full suite | **2,114/2,115. The suite did not fully pass:** the one failure is `schedule-adjustments › skip ahead › a skip and a start sent together never both happen` (details below) |
| Old code on the new schema | `main`'s code and its full integration suite, on a database with 9u, 9v, and 9w applied (§5): **1,808/1,812**. The 4 failures are expected: the race test above, plus 3 that pin `main`'s own schema shape (no drift from `main`'s `schema.prisma`; "26 same-owner triggers", now 29; and `main`'s generic trigger fixture, which can't build rows for the new tables). The release's updated copies of those 3 pass. Logging, history integrity, progression, goals, deletion, export, signup, isolation, and the mobile API all pass |
| Old mobile contract | `main`'s 16 mobile API integration suites against the release code: **588/588** |
| Web production build, client-bundle secret check | Pass |
| Diff secret scan | Clean. No env, `app.json`, `eas.json`, `app.config`, package manifest, lockfile, `next.config`, or `vercel.json` change |
| Independent review | No blocking findings (below) |
| Vercel preview | Ready for `3c3ad70`. `app-config` 200; `/mesocycles` and `/people/search` give a JSON 401 without a token; `/login` 200 |

**The race test.**
- **Reproduced on untouched `main`** (`f7d7624`, the Production code): it failed in 4 of 5 runs today. The two writes for the same planned day (a skip-ahead and a workout start, sent together) both succeed.
- **Not a regression from this release:** Pitch 27 doesn't touch `schedule-adjustments.ts`, `sessions.ts`, or that test.
- **Effect if it happens:** a day can be both "skipped" and trained. The logged workout is intact.
- **Follow-up:** worth fixing as a small chore outside this release. Note that it fails at any time of day, not only near the UTC date boundary as earlier records suggested.

**Independent review.** Nothing blocking.
- **Non-blocking:**
  - Migrate before merging, because `main` deploys on merge and the new code needs the schema. That is this release's order.
  - The rollback caveat in §7.
- **Nits:**
  - The note wording was sharpened (hidden-by-default, and "weights, reps, and history").
  - An account deletion racing an incoming invitation fails loudly and can be retried, with nothing lost.

## 9. Owner checks after the release (signed in, website)

1. **Plan:** Plan Library shows your Active, Drafts, and Archived blocks.
2. **Profile:** Settings → Profile & privacy shows **hidden from search** and **Friends only** (every existing account starts there).
3. **People and sharing:** People → Find people says you're hidden until you turn search on; Shared with me and Shared by me open.

Optional: share a workout link from Plan and open it signed out, which asks you to sign in.

## 10. Release result (2026-11-29)

- **Migrations (owner):**
  - The owner took a fresh Supabase backup of `overload-prod` (`ycxvdiklpefyhdclxyau`), then ran `npx prisma migrate deploy`, which applied `9u_workout_sharing`, `9v_profiles_friends_invitations`, and `9w_privacy_defaults`.
  - `migrate status` then reported all 33 migrations applied and the schema up to date.
  - The owner's before and after `baseline` files were identical ("TRAINING DATA IDENTICAL"), and `verify` was green.
  - The owner then cleared `DIRECT_URL` and `DATABASE_URL` from the shell.
- **Independent check before the merge (run, read-only, `vercel env run` with `prod-audit.cjs`):**
  - Postgres 17.11.
  - 33 migrations applied and 0 unfinished; `9t`, `9u`, `9v`, `9w` present.
  - 37 public tables, 0 without RLS, 0 policies; the 4 new tables have RLS.
  - New columns and defaults as specified (`discoverable` `false`, `incoming_shares` `'friends'`, `privacy_chosen_at` null).
  - **Privacy: one row.** All 11 profiles are hidden from search, Friends only, with no recorded choice.
  - 0 shares, friendships, blocks, or invitations; `prepared_sets` null everywhere; no display name or bio.
  - 15/15 constraints, 10 foreign keys (RESTRICT on account links, SET NULL on share sources), 8/8 indexes, 6/6 triggers. Enums match the specification, including `auth_throttle_action` with `people_search` and `social_send`.
- **Training data:**
  - Since the 20:52 UTC pre-check, one account started a workout (02:38 UTC) and logged 7 sets: 648 sets, 55 workouts (50 complete), 339 logged exercises, 73 baselines.
  - The rows that existed at the pre-check, re-hashed alone, are unchanged: 641 sets (`961a1fff2430d2908b719062c8d78c56`, links `061f16e5fbb0b94fe22714c9de4c087c`, 0 edited since), 54 workouts (`aa9cfdea…`), 333 logged exercises (`d229d4c2…`), 72 baselines (0 updated since).
  - Mesocycles: 13 (5 active, 3 drafts, 5 archived), never two active for one account; hash `454e9e11…` unchanged.
  - Other counts: 11 profiles, 11 gyms, 8 goals, 2 cardio logs, 0 billing accounts, 4 open comps.
- **Gates re-run on `429fd3c` before the merge:**
  - Format and typecheck pass; lint 0 errors.
  - Web unit 2,962/2,962; mobile unit 920/920.
  - The full integration suite was not re-run, because the code tree is identical to the one gated in §8 (2,114/2,115, the known race test).
- **Release:**
  - #401 squash-merged into `main` as `c2f3eb6c87fab89759ce2105f972f2603bf64f41`; its tree is identical to the release head `429fd3c`.
  - Production deployment `dpl_AyfQKxJhHyuR4ya7hQFoaV5ZdSX2` is Ready (build 1m 18s), aliased to `www.overloadtraining.app` and `overloadtraining.app`. The apex answers 308 to `www`.
- **Verified by the run (non-destructive, no token, no writes):**
  - `app-config` 200 and unchanged: `minimumAppVersion` `0.0.0`, `tourAutoStart: false`, signup public, plan import off, maintenance off.
  - All 25 new mobile API route files answer a JSON 401 `unauthorized` on their own methods (GET, POST, or DELETE): people, friends, blocks, invitations, shares, shared, `me/social`, `social/counts`, and the mesocycle list, detail, activate, archive, and duplicate routes.
  - Existing routes (`/me`, `/today`, `/history`, `/exercises`, `/gyms`, `/goals`) answer a JSON 401, including with a bad token.
  - App version `1.0.0` and `0.9.0` get 401, not 426. A missing version header gets 400; an unknown mobile path gets a JSON 404.
  - `/`, `/pricing`, `/privacy`, `/changelog`, `/login`, `/signup`, `/support` answer 200.
  - Signed out, `/people`, `/people/blocked`, `/people/<name>`, `/share`, `/share/<code>`, `/shared`, `/shared/<id>`, `/mesocycles`, `/today`, `/history` redirect to `/login`.
  - `/pricing` still says Pro is included for everyone at no charge.
  - Production switches (booleans only): free-Pro period `true`, Stripe billing not `true`, tour auto-start not `true`, no minimum app version set. Five Secret-type values can't be pulled by the CLI, so they weren't read.
  - The audits re-run after the deploy were unchanged: schema, privacy (one row, 11), 0 social rows, and the pre-check rows' hashes.
- **Release note:** `2026-11-29-friends-sharing-plan-library`, `internal`, not significant: in-app What's New only, with no dialog. The public `/changelog` still shows its pre-launch state, as intended for internal notes; the reserved "Overload on iPhone" note is absent from it and from `main`.
- **Logs:** the CLI query for the new deployment, by deployment and by environment, returned 0 records despite about 60 requests the run had just made. That is inconclusive, not proof of zero errors.
- **Not verified by the run:** any signed-in check on Production. No Production test account is authorized, and the run used no tester credentials. The owner checks are §9.
- **Native:** no Production Expo update, iOS build, TestFlight submission, tester or group change, channel remap, minimum-version change, or tour auto-start. Testers stay on 1.0.0 (2). The 27A–27C iPhone screens, and the dark-mode chore (which has no standalone device sign-off), wait for a separately approved native release.
- **27A Check 2** (a finished workout's structure, on the iPhone) was not performed, and stays recorded that way.
- **Sync:** `main` merged into `staging` with a merge commit. Staging adopts the combined web note and keeps the reserved "Overload on iPhone" note, the 21l docs, and the Pitch 25/26 result sections.
- **Follow-up:** the `schedule-adjustments` skip/start race (§8) is a small, separate chore.
