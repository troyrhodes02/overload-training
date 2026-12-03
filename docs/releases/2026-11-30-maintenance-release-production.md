# Release — post-TestFlight maintenance fixes #406, #407, #408 (web + API; no migration; no native distribution)

**Scope:** three fixes found by the post-TestFlight audit (`2026-11-30-post-testflight-maintenance.md` on staging), already merged and deployed on `staging`:

| Staging commit | PR | What |
| --- | --- | --- |
| `2632da4` | #406 | A workout start is serialized with a skip, schedule move, missed-day answer, or block activation (archive). The same day can no longer be both skipped and trained, and no workout starts on a block being archived |
| `d3fb940` | #407 | The web Settings "Profile & privacy" form and the iPhone My profile screen send only the fields changed since the form loaded or last saved. A bio edit no longer writes back stale privacy choices |
| `3bc4c07` | #408 (OVE-182) | Mobile API idempotency records are kept 7 days, pruned on each keyed create (outside the claim transaction), and expired keys are ignored |

**Not included:** the staging maintenance record (#409), Pitch 28, any native configuration, and any environment, flag, billing, or version change.

**No native distribution.** No Expo `production` update, no iOS build, and no App Store Connect change. The iPhone half of #407 reaches testers only through the separately approved update in §6.

## 1. Release branch

`release/post-testflight-maintenance` is cut from `main` `1cd0dcb` (native release B). It cherry-picks the three commits above with `-x`, then adds this record and the read-only audit script (`docs/releases/maintenance-2026-11-30/prod-audit.cjs`).

- **No conflicts.**
- **The code tree equals `staging` `bb4ef29` outside `docs/`.** `git diff release staging -- . ':!docs'` is empty. Every remaining difference is a staging-only document.
- **No migration.** Nothing under `apps/web/prisma/` changes.
- **No sensitive file changes.** No `.env`, `app.json`, `app.config`, `eas.json`, package manifest, lockfile, `next.config`, or `vercel.json` change.

## 2. Gates (release branch, 2026-11-30)

| Gate | Result |
| --- | --- |
| Prettier | Pass |
| ESLint (all workspaces) | 0 errors. 2 warnings, both pre-existing and in files this release doesn't touch (`history-week.ts`, `shared/social/validate.ts`) |
| TypeScript (all workspaces) | Pass |
| Workspace boundaries (`verify:workspaces`) | Pass |
| Web unit | **2,972 / 2,972** (188 suites) |
| Mobile unit | **922 / 922** (69 suites) |
| Integration, including the cross-account isolation suite | **2,128 / 2,128** (130 suites, 532 s). Includes `schedule-start-serialization` (7 deterministic two-order cases), the mobile idempotency isolation tests, and the demo-seed statement budget (OVE-212) |
| Production build, client-bundle secret check | Pass |
| Independent review (fresh reviewer, release diff only) | **Nothing blocking.** Three low findings (§7) |

## 3. Staging acceptance (staging `bb4ef29`, overload-dev)

Disposable accounts `mr-race-today`, `mr-race-missed`, `mr-priv-a`, `mr-priv-b` (`npm run dev:test-account`), plus the existing `21h-library`. Requests used the mobile API on the stable staging URL, with app version header 1.0.0.

**Skip/start (#406): 5/5, plus two archive-race runs. Both orders were seen.**
- **Today, skip and start sent together (101 ms apart):** the start won and the skip was refused (`invalid_state_transition`). The day is trained, not skipped. A skip retried alone is still refused.
- **Missed day, skip and log-it-late sent together (26 ms apart):** the skip won and the late start was refused. The day is skipped, not trained.
- **Activation of a copy, which archives the active block, together with a start:**
  - *Run 1:* both succeeded. The workout committed **before** the archive, a legitimate order.
  - *Run 2 (start sent 150 ms later):* the start was refused ("That workout isn't part of your active plan").
  - In both runs, 0 workouts exist after the archive.
- **Across all of overload-dev:** 0 planned days are both resolved and trained.

**What the runs prove.** A request from outside cannot prove two requests overlapped on the server. The integration suite proves that deterministically by watching `pg_stat_activity` for the lock wait. The staging runs prove the outcome on the deployed code.

**Privacy (#407): API 9/9, web 5/5.**
- **API (the contract both fixed clients use):**
  - an explicit privacy edit saves;
  - a later bio-only save keeps it;
  - a name-only save keeps restored private choices.
- **Isolation:**
  - `mr-priv-b` finds `mr-priv-a` only while discoverable;
  - B's view of A carries only username, display name, bio, relationship, and `canSend`, with no privacy or account fields;
  - B's own profile is untouched.
- **Web, two browser windows on one account** (local production build of the release code against overload-dev, because staging's Deployment Protection blocks a browser):
  1. Window 1 opens on the private defaults.
  2. Window 2 turns on search and "Anyone", and saves.
  3. Window 1, still showing the old values, edits only the bio and saves. It then shows the stored privacy.
  4. After a reload, window 2's choices survived.
  5. Window 2's later privacy-only save kept window 1's bio.
- **One retry:** the first web attempt timed out on a click in window 2, with no failed assertion (first-login latency). The rerun passed 5/5.
- **iPhone screen:** covered by the mobile unit tests. Not run on a device or simulator, so **unverified on a device**.

**Idempotency (#408).**
- `21h-library` held 3 records older than 7 days, 8 in all.
- One keyed `POST /gyms` pruned the 3. Its replay with the same key returned the identical gym, leaving 6 records, all live.

## 4. Read-only Production integrity assessment

- **When and how:** 2026-12-01 04:14 UTC, through `vercel env run --environment production` with the audit script.
- **Safety:** it refuses anything but `overload-prod` (`ycxvdiklpefyhdclxyau`), runs in `BEGIN TRANSACTION READ ONLY`, and reports aggregates only.

| Check | Result |
| --- | --- |
| Identity | overload-prod, Postgres 17.11, read-only on. 33 migrations, 0 unfinished, latest `9w_privacy_defaults` |
| **Planned day both skipped and trained (§3A query)** | **0** |
| Planned day both shifted and trained | 2 pairs in 2 accounts. Both workouts are finished and started after the resolution, none within 5 s. **Expected, not a race:** a shift carries the occurrence forward and it stays trainable; only `skipped` refuses a start |
| Workout created on a block after its last change while the block is archived | **0**. 35 planned workouts sit on archived blocks, all history from before the archive; 1 of them is still in progress |
| Missed-day resolutions / schedule moves | 28 skipped, 8 shifted / 3 moves |
| Idempotency records | 10 (2 accounts), oldest 3 days, **0 older than 7 days**. The release prunes nothing at first |
| Privacy | 9 profiles private (hidden, friends-only, unchosen); 2 chose discoverable, one with "Anyone" and one with "Friends" |
| Training data | 680 logged sets (hash `c053e9af66ef1da5ee820fd47a6c08eb`), 59 workouts, 370 logged exercises, 74 gym baselines, 11 profiles, 5 active blocks, 0 accounts with two active |
| RLS | 37 tables, 0 without RLS, 0 policies |
| Switches (Vercel Production, `Config` values) | Free-Pro period **on**. Stripe billing **off**. Tour auto-start off. No minimum or latest app version set, so the gate is 0.0.0 |

**No remediation is needed:** no inconsistent historical record was found.

## 5. Compatibility, risk, rollback

- **Installed iPhone builds 1.0.0 (1)/(2)/(3)** (runtime `920ec3f2…`, all on Production): no endpoint, request shape, response shape, or error code changes.
  - A start refused by the new checks answers with codes the app already handles (`invalid_state_transition`, `validation_error`).
  - The old builds keep sending all four profile fields. The server already accepted that, so their behavior is unchanged until §6.
- **Database:** one more statement per new workout (the post-lock read). `resolveMissedDay` now takes the block lock before reading. The review traced every lock holder and found no lock-order inversion.
- **Rollback:** Vercel → Deployments → promote the current Production deployment back. Nothing to undo in the database.
  - Rows the prune deleted are expired records that nothing reads.
  - Resolutions and workouts written under the new code are ordinary rows.

## 6. iPhone (#407 native half): published 2026-12-03 (result in §11)

- **The change is JavaScript only.** The Production fingerprint of this branch is `920ec3f2fadf247795ba7876b975db0d35706fec`, identical to builds (1), (2), and (3). It was computed with `EXPO_NO_DOTENV=1`, see below.
- **A local export of the Production iOS bundle succeeded.** It was read-only and published nothing.

**Recommendation: a JavaScript-only `production`-channel update through the canonical script, not a new build.**
- **Who gets it:** only builds on runtime `920ec3f2…` listening to `production`, which means builds (1)–(3) and therefore the two external testers.
- **When:** at their next launch. The update downloads on launch and applies on the following cold start.
- **Effect on build (2):** it also carries the Pitch 25–27 screens already in build (3). Both builds end up with identical JavaScript.
- **What it doesn't touch:** no version change, no minimum-version change, no Beta App Review, and no TestFlight group change.
- **Rollback:** `eas update:roll-back-to-embedded --channel production --platform ios`. This channel has no earlier update, so phones return to their built-in bundle.

**Proposed owner steps, after this release is merged (separate approval):**
1. `git switch main && git pull`, then confirm the tree is clean and `HEAD` is the release merge.
2. From the repository root:
   ```sh
   EXPO_NO_DOTENV=1 npm run mobile:update:production -- --message "Profile saves keep privacy choices made elsewhere"
   ```
   `EXPO_NO_DOTENV=1` is needed on this Mac. `apps/mobile/.env.local` holds the staging anon key, so without it the Production config refuses to load and the script stops, failing safe, before publishing.
3. The script must print `Runtime 920ec3f2fa: 3 Production build(s) can receive this update.` Stop if it doesn't.
4. On a tester iPhone: open Overload, close it, and open it again. Then More → About shows the new update. In My profile, change the bio and check that the privacy choices are unchanged.

## 7. Review findings (all low; none blocks this release)

1. **Text typed in the profile form during an in-flight save is replaced by the stored value** when the save returns. The fields stay editable while saving (`privacy-form.tsx`, `MyProfileScreen.tsx`). The window is one round trip.
   - **Recommendation:** ship, and follow up by disabling the fields while saving.
   - The Production bug this release fixes (silent privacy overwrite) is worse.
2. **A create can fail when a prune has failed and an expired key is reused.** It needs a failed prune plus a reused key older than 7 days, and the app's keys are per intent and in memory. Practically unreachable.
3. **Resubmitting an identical create more than 7 days after the form opened** now makes a second record instead of a replay. Negligible.
4. **Older start-rule gaps, not introduced here:** an occurrence dropped past the week by a shift can still be started, and the "day has come" check uses the authored date for a shifted occurrence. Record only.

## 8. Production release checklist (owner)

1. Approve, then merge this PR into `main` (squash).
2. Vercel Production deployment reaches **Ready** on www and the apex domain.
3. The run verifies, without writing anything:
   - `/api/mobile/v1/app-config` is unchanged;
   - a request without a token gets 401 on `/workouts` and `/me/social`;
   - the read-only audit again shows 0 skipped-and-trained days and unchanged training-data counts and hashes (re-hash rows created before the pre-check, if lifters have logged since);
   - the free-Pro period is still on and Stripe billing off.
4. On an installed TestFlight build: open Today and History.
5. Sync `main` into `staging` without overwriting staging-only docs.
6. Update the maintenance record and Linear (§9).

## 9. Linear

- **At release time (2026-12-01):** Linear was still at its free-plan cap (275 issues; nothing archived yet), so the two regression tickets could not be created. Their text is in the staging maintenance record §4.
- **When there is room:** each ticket keeps three states apart:
  1. fixed on staging (now);
  2. released on Production web/API (after this PR);
  3. distributed to iPhone testers (#407 only, after §6).
- **OVE-182** is Done on staging. It is released when this PR deploys.
- **After the release (2026-12-03):** see §10.

## 10. Production result (2026-12-03, staging-only section)

The owner approved the merge and deploy of #410, subject to a fresh preflight.

**Preflight (before merge).**
- PR #410 was open, mergeable, and `CLEAN`, with head `ff28619`. `main` was still `1cd0dcb` and `staging` still `bb4ef29`, the same refs the gates and the independent review ran on.
- The release code still equaled staging outside `docs/`. There was no migration, env, package, or app-config change, and the marketing version is still 1.0.0.
- The Vercel preview check passed.

**Release.**
- **Merge:** squash-merged as `main` `dccf057` (parent `1cd0dcb`). Its tree is identical to the reviewed head `ff28619`.
- **Deployment:** Vercel Production `overload-training-niffcv5km` is **Ready** and serves `www.overloadtraining.app` and `overloadtraining.app` (the apex redirects to www). The GitHub deployment for `dccf057` reported `success`.
- **Rollback target:** `overload-training-67qi4lbhf` (`1cd0dcb`, Ready).

**Non-destructive Production checks (no account signed in, nothing written).**

| Check | Result |
| --- | --- |
| `GET /api/mobile/v1/app-config` | Byte-identical to the pre-merge response: minimum and latest `0.0.0`, plan import off, maintenance off, signup public, `tourAutoStart` false |
| Old-client requests, header `X-Overload-App-Version: 1.0.0`, no token | `401 unauthorized` ("Sign in to continue.") on `GET /me`, `/me/social`, `/today`, `POST /workouts`, `PATCH /me/social`, and `POST /gyms` with an `Idempotency-Key` |
| No version header | `400 validation_error`, unchanged behavior: the version check runs before auth |
| Public pages | `/`, `/login`, `/signup`, `/privacy` 200. `/dashboard` 307 to `/login` |

**Read-only audit after the release** (2026-12-03 02:42 UTC). This used the §4 script plus a re-hash of the rows that existed at the pre-check (04:14 UTC on 2026-12-01).

| Check | Result |
| --- | --- |
| Identity | overload-prod, Postgres 17.11, read-only on. **33 migrations, 0 unfinished, latest `9w_privacy_defaults`.** `main` holds the same 33, so **no migration is needed** |
| **Logged sets present at the pre-check** | **680, hash `c053e9af66ef1da5ee820fd47a6c08eb`: identical. 0 of them edited since** |
| New activity since the pre-check | 32 sets, 2 workouts, 12 logged exercises, 1 new profile, 1 resolution, 1 idempotency record. Totals: 712 sets, 61 workouts, 382 logged exercises, 75 gym baselines, 12 profiles, 5 active blocks, 0 accounts with two active |
| **Planned day both skipped and trained** | **0** |
| Planned day both shifted and trained | 2 pairs, the same two as at the pre-check. Expected |
| Workout created on an archived block after its last change | **0** |
| Missed-day resolutions / schedule moves | 29 skipped, 8 shifted / 4 moves |
| Idempotency records | 11, oldest 5 days, **0 older than 7 days**. The first prune has nothing to remove |
| Privacy | 10 private (the new account is on the private defaults); the same 2 discoverable choices as before ("Anyone" and "Friends") |
| RLS | 37 tables, 0 without RLS, 0 policies |
| Switches | Free-Pro period **on**. Stripe billing **off**. Tour auto-start off. No minimum or latest app version set |

**Mobile compatibility.**
- The API contract is unchanged, and app-config and every old-client response are unchanged.
- Installed builds 1.0.0 (1)–(3) keep working without an update.
- **Not verified on a device:** opening Today and History on an installed TestFlight build (checklist item 4) is still an owner step.

**Distribution status.**

| Fix | Staging | Production web/API | iPhone testers |
| --- | --- | --- | --- |
| #406 skip/start race | Fixed | **Released** (`dccf057`) | Server-side, so already in effect for every build |
| #407 privacy overwrite | Fixed | **Released**: web form and server | **Published 2026-12-03** as an Expo `production` update (§11). Each phone applies it on a later cold start |
| #408 idempotency retention (OVE-182) | Fixed | **Released** | Server-side, so already in effect |

**Not done at the web release:** no Expo update (published separately, §11), no iOS build, no App Store Connect or TestFlight change, no minimum-version change, no Production data change, no migration, and no Pitch 28.

**Follow-ups kept open.**
1. **Profile form typing during a save** (§7, finding 1). The owner accepted it as non-blocking. Fix: disable the fields while a save is in flight, on web and iPhone.
2. Review findings 2–4 (§7), recorded only.
3. ~~The iPhone update in §6.~~ Published, §11.

**Linear.**
- The owner archived 30 closed issues: OVE-5…35 except 15, 16, 18, and 20, plus OVE-43, 61, and 80. The team is at **245 of 250**.
- The two regression tickets and four follow-ups were not created at this point. They were created at the closeout (§12).
- OVE-182 carries a Production-release comment.

## 11. iPhone update result (2026-12-03, staging-only section)

The owner authorized one Production Expo update to deliver the native half of #407. It was published with the canonical script from a clean `main` at `dccf057`:

```sh
EXPO_NO_DOTENV=1 npm run mobile:update:production -- --message "Profile saves keep privacy choices made elsewhere"
```

**Checks before publishing.**

| Check | Result |
| --- | --- |
| Channel | `production` maps to branch `production`. Not paused, and no earlier update (phones were on their embedded bundles) |
| Production builds | (1) `1ba23ab8` from `ee38aa4`, (2) `7cfe93fd` from `b23beaa`, (3) `4dd33648` from `c2f3eb6`. All FINISHED, profile `production`, channel `production`, runtime `920ec3f2fadf247795ba7876b975db0d35706fec` |
| Runtime of `dccf057` | `920ec3f2fadf247795ba7876b975db0d35706fec`, with `EXPO_NO_DOTENV=1` and the Production target forced. Identical to all three builds, so there is no native change |
| Contents vs. build (3) | The #407 fix (`MyProfileScreen.tsx`, `@overload/shared/social/profile-changes`) and the "Overload on iPhone" What's New note. The note has been live on Production web since #404 and is written for both clients. The `eas.json` `ascAppId` change only affects submitting builds: it isn't bundled and isn't a fingerprint input |
| Contents vs. build (2) | The same, plus the Pitch 25–27 and dark-mode JavaScript already in build (3). The runtime is the same, and the API those screens use is live on Production |
| Configuration | The EAS `production` environment check passed (`EXPO_PUBLIC_OVERLOAD_ENV`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`). The config evaluates as Overload / `app.overloadtraining` / 1.0.0 / fingerprint runtime policy |
| Bundle scan (local Production export, same EAS env, dotenv off) | One JWT in the bundle, decoded: ref `ycxvdiklpefyhdclxyau`, role `anon`. 0 Stripe secret or webhook keys, 0 Anthropic keys, 0 Postgres URLs, 0 `service_role`, 0 server env names. One `sb_secret_` hit is supabase-js's own prefix check, not a key. The source commit `dccf057` is inlined |
| Gates at `dccf057` | Typecheck and format pass. Lint has 0 errors; its 2 warnings were already there, in files this release doesn't touch. Mobile unit 922/922. Workspace guards pass |

**Published.**

| | |
| --- | --- |
| Update group | `3a091d71-66a7-4a2e-ad3a-3888a6215307` |
| iOS update ID | `01a23d91-ff09-724e-ba07-346115dc4419` |
| Branch / channel | `production` / `production` |
| Runtime | `920ec3f2fadf247795ba7876b975db0d35706fec` (the script reported "3 Production build(s) can receive this update") |
| Message | `dccf057 Profile saves keep privacy choices made elsewhere` |
| Commit | `dccf05741f52c4d70214177657b2204508e3c151` |
| Bundle | `entry-d9cdab09f9b6b7d3f94d8a41b8534aac.hbc`, the same hash as the scanned local export. No new assets |
| Dashboard | https://expo.dev/accounts/wtrhodes/projects/overload/updates/3a091d71-66a7-4a2e-ad3a-3888a6215307 |

**Checks after publishing.**
- **Phone-style request:** a manifest request sent the way an installed build sends it (`expo-runtime-version` `920ec3f2…`, `expo-channel-name: production`) returns update `01a23d91…` for Overload 1.0.0 `app.overloadtraining`. The `staging` channel serves nothing for that runtime.
- **Production web:** `app-config` is byte-identical to the pre-release snapshot (minimum and latest `0.0.0`, `tourAutoStart` false). An old-client request without a token still gets 401. The Production deployment is still `niffcv5km`.
- **No build and no submission:** the EAS build list still ends at build (3) `4dd33648` from 2026-11-30. There was no App Store Connect, TestFlight group or tester change.
- **Nothing else changed:** no minimum-version change, no billing change, and no Production data change.

**Rollback:** `cd apps/mobile && npx eas-cli update:roll-back-to-embedded --channel production --platform ios`. Phones go back to their embedded bundle on a later cold start.

**Owner device check: passed 2026-12-03 (§12).** The steps the owner followed on an installed TestFlight build:
1. Open Overload, wait a few seconds on Today, then close it fully (swipe it away) and open it again. The update downloads on the first launch and applies on the next cold start.
2. More → About should show update `01a23d91…` on channel `production`.
3. Change only the bio in My profile and save. The search and "who can send you workouts" choices are unchanged. A good test: change a privacy choice on the web first, then edit the bio on the phone without reopening the screen.
4. Open Today and History (checklist item 4).

## 12. Closeout (2026-12-03, staging-only section)

**Owner acceptance on a physical iPhone: all green.**
- Production update group `3a091d71` is installed and running.
- A bio edit on the iPhone keeps privacy settings changed on the website (#407).
- Today loads normally.
- History and the workout calendar load correctly (checklist item 4).

**State verified at closeout.**

| Surface | State |
| --- | --- |
| Production web/API | `main` `dccf057`, Vercel deployment `niffcv5km`. `app-config`: minimum version `0.0.0`, tour auto-start off, maintenance off |
| Staging | Code equals `main`, and `main` is an ancestor of `staging`. Only staging-only docs differ |
| iPhone (`production` channel) | One update on the branch: group `3a091d71` (iOS `01a23d91…`), runtime `920ec3f2…`, for builds 1.0.0 (1)–(3). No new binary and no submission |

**The three fixes are released and verified.**

| Fix | Production web/API | iPhone | Linear |
| --- | --- | --- | --- |
| #406 skip/start race | Released (`dccf057`) | Server-side, so in effect for every build | OVE-288 (Done) |
| #407 privacy overwrite | Released (`dccf057`) | Update `3a091d71`, owner-verified | OVE-289 (Done) |
| #408 idempotency retention | Released (`dccf057`) | Server-side | OVE-182 (Done) |

**Linear.**
- **Tickets created**, after a duplicate search (including archived issues) found none:
  - OVE-288, the skip/start race (Done, High; links #406 and #410; related OVE-240);
  - OVE-289, the privacy overwrite (Done, Medium; links #407, #410 and the Expo update; it also records the accepted typing-during-save follow-up);
  - Backlog follow-ups:
    - OVE-290, iPhone light-mode status chips below AA;
    - OVE-291, web dark `text-primary` at 4.1:1;
    - OVE-292, raw Pressables fading on press;
    - OVE-293, the `import-errors` PdfEngineError flake.
- **Archiving:** the Linear integration has no archive operation for issues, so none were archived in this run, and nothing was deleted.
  - 30 issues are archived. All of them were closed before 2026-11-03, and all were archived at 2026-12-01 11:23 UTC.
  - **237 closed issues remain active** (236 Done, 1 Canceled). All of them except OVE-15, 16 and 18 were closed on or after 2026-11-04, so none has yet been closed for a full month. OVE-15, 16 and 18 were closed in October but edited on 2026-11-12.
  - The owner's one-month auto-archive should take them in order from about 2026-12-04, if Linear measures a month from closing. OVE-15, 16 and 18 may wait until about 2026-12-12 if it measures from the last update.
- **Done audit:** no unreleased fix or unfinished acceptance sits behind a Done status.
  - Staging's code equals `main`, so every fix merged to staging is on Production.
  - All mobile code on `main` has reached testers, through build (3) and update `3a091d71`.
  - The open owner work stays active: OVE-264 (Check B, tour decision, 21l closeout) and OVE-104 (Terms).
- **Count:** **251 active issues** against the free plan's 250 (236 Done, 1 Canceled, 14 Backlog). Linear still accepted these creates. Auto-archive will bring the count down.

**Open work after the maintenance release** (Backlog, active):
- **Bugs and chores:**
  - OVE-290, OVE-291, OVE-292, OVE-293;
  - OVE-172, the reps message above 1,000;
  - OVE-175, the QA reset unlink;
  - OVE-73, exercise-history reads (performance);
  - the typing-during-save follow-up, recorded in OVE-289 and §7.
- **Blocked:** OVE-79, admin account deletion (needs an upstream amendment).
- **Owner and product decisions:**
  - OVE-20, plan edits on an active block;
  - OVE-69, advice around a scheduled deload;
  - OVE-238, editable custom exercises and gyms;
  - OVE-239, "Not logged" wording;
  - OVE-104, the Terms page;
  - OVE-264, the 21l closeout;
  - versioning before the next build (maintenance record §3C).
