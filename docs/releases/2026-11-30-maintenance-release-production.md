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

## 6. iPhone (#407 native half): recommendation, not done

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

- **State:** Linear is still at its free-plan cap (275 issues; nothing archived yet), so the two regression tickets could not be created. Their text is in the staging maintenance record §4.
- **When there is room:** each ticket keeps three states apart:
  1. fixed on staging (now);
  2. released on Production web/API (after this PR);
  3. distributed to iPhone testers (#407 only, after §6).
- **OVE-182** is Done on staging. It is released when this PR deploys.
