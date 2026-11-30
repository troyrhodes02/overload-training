# Native release: TestFlight 1.0.0 (3), Pitches 25, 26, 27A–27C and the dark-mode contrast chore

**Scope:** one new Production iOS build for the existing external TestFlight testers. It carries the iPhone screens of:
- Pitch 25: Wing-It workouts, plus the accepted logging fixes OVE-273, OVE-274 and OVE-275;
- Pitch 26: History calendar;
- Pitch 27A: share a planned workout, or a finished workout's structure, by link or code;
- Pitch 27B: profiles, friends, blocking, direct in-app sharing, and whole-block sharing;
- Pitch 27C: Plan Library, safe activation, privacy settings, and the You tab;
- the mobile dark-mode button contrast and accessibility chore.

The web and the mobile API for all of it are already in Production, and so are migrations 9t, 9u, 9v and 9w.

**Not in it:**
- no Production Expo update and no channel change;
- no migration, environment change, or minimum-app-version change;
- the automatic tour stays off;
- no public App Store release;
- no Pitch 28.

**Previous external build:** 1.0.0 (2), EAS `7cfe93fd-6c0a-446a-a134-ef050bdc0ca7`, from `b23beaa`, runtime `920ec3f2fadf247795ba7876b975db0d35706fec`.

## 1. Source

**Built from:** `main` `c2f3eb6` (#401), a clean checkout. `main` and `staging` had the same app code; they differed only in the reserved release note and staging-only docs.

**Mobile commits since build (2), all released to Production on the web and API after owner acceptance:**
- OVE-266 (#359);
- Pitch 25 (#377), including OVE-273, OVE-274 and OVE-275;
- Pitch 26 (#386);
- Pitch 27A–27C, with the dark-mode chore (#401).

**Native inputs unchanged:**
- No change since `b23beaa` to `app.config.ts`, `eas.json` (before this release), any `package.json`, or the lockfile.
- The local Production fingerprint equals build (2)'s (`eas fingerprint:compare`), so the new JavaScript needs no new native module.
- Recording `ascAppId` in `eas.json` (§3) leaves the fingerprint unchanged.

## 2. Gates (2026-11-30, on `c2f3eb6`)

| Gate | Result |
| --- | --- |
| Format, typecheck | Pass |
| Lint | 0 errors (1 old warning) |
| Workspace guards | 23/23 |
| Web unit | 2,962/2,962 |
| Mobile unit | 920/920 (includes the 1.0.0 (2) legacy fixtures and the dark-mode guard) |
| Integration, full suite (isolation included) | **2,114/2,115. Not fully green:** the one failure is `schedule-adjustments › skip ahead › a skip and a start sent together never both happen` (§6) |
| Production API, every call the app makes | All 84 calls in `apps/mobile/src` map to a route and an exported method. Live on `www.overloadtraining.app` with no token: 81 answer a JSON 401 `unauthorized`, `app-config` answers 200, and the sign-up and reset routes exist (GET 405; nothing was submitted) |
| Production schema (read-only audit) | 33 migrations, `9t`–`9w` present, 0 unfinished. 37 tables, 0 without RLS, 0 policies. Privacy: one row, all 11 profiles hidden from search, friends only, no recorded choice. 0 social rows. 15 constraints, 10 foreign keys, 8 indexes, 6 triggers |
| Production data | Lifters are logging normally (652 sets). The 641 sets, 54 workouts, 333 logged exercises and 72 baselines from the pre-migration check still hash identically (0 edited) |
| Production switches (booleans only) | Free-Pro period `true`; Stripe billing, tour auto-start and a minimum app version not set |
| Build configuration (`eas config`, production) | Overload, `app.overloadtraining`, 1.0.0, channel `production`, store distribution, EAS environment `production`, auto-increment, fingerprint runtime policy. Export compliance: `usesNonExemptEncryption: false` |
| iOS export (`expo export`, EAS `production` environment) | Pass, 4.3 MB Hermes bundle |
| Bundle scan | Exactly one JWT, the public anon key (`role: anon`, ref `ycxvdiklpefyhdclxyau`). API origin `https://www.overloadtraining.app`. No service-role key, Stripe or webhook secret, database URL, model API key, private key, Expo token, or test account. The staging origin and ref appear only as constants in `packages/shared/src/mobile/environment.ts`, as in build (2); a Production build refuses them. `sb_secret_` is supabase-js's own guard string |
| Independent release review (read-only) | No blocking findings. Two should-fix items and one nit are recorded in §6 and §8 |

## 3. Build and submission

| | |
| --- | --- |
| Version and build | **1.0.0 (3)** (remote build number 2 → 3) |
| EAS build | `4dd33648-ea6f-4a45-a2ec-c0914880cfe6`, FINISHED 2026-11-30 14:30 UTC, SDK 58 |
| Source | `c2f3eb6c87fab89759ce2105f972f2603bf64f41` |
| Bundle id, team | `app.overloadtraining`, SN5HAL87NN (EAS-managed certificate and profile, valid to 2027-11-14) |
| Runtime fingerprint | `920ec3f2fadf247795ba7876b975db0d35706fec`, the same as 1.0.0 (2) |
| Channel | `production`. It maps to branch `production`, which has no updates, so both builds run their embedded bundles. No mapping changed |
| App Store Connect app | `6839827459`, the same app as builds 1 and 2. Now recorded in `eas.json` (`submit.production.ios.ascAppId`) |
| EAS submission | `aeabc07f-5bfb-4dc9-b882-6cfc33f98810`, using the EAS-stored App Store Connect API key `T84ALB3H7M` |

**About the submission:**
- The run's first `--auto-submit` was refused because `ascAppId` wasn't set for a non-interactive submit; that is now recorded.
- A second try was refused because EAS's "What to Test" field needs the Enterprise plan.
- The third submit was scheduled.

**This Mac has no App Store Connect access of its own.** Processing, the external group, Beta App Review and tester availability can only be confirmed in App Store Connect (§7).

## 4. Native What's New

The reserved 21l note, re-dated and moved to the top:

| | |
| --- | --- |
| id | `2026-11-30-overload-on-iphone` |
| title | Overload on iPhone |
| body | The private iPhone beta for invited testers now has Wing-It workouts, the History calendar, friends and workout sharing (a workout or a whole block), and the Plan Library under You, plus clearer dark-mode buttons. Sharing sends a copy of a plan, never your weights, reps, or history, and your profile stays hidden from search and friends-only until you change it. Testers can update in TestFlight. |
| significant | `true`: one dialog, on the web and in the app (21l RD-24) |
| audience | `internal` |

**How the note ships:**
- The app reads notes from the API, so the note is a web release, not part of the binary.
- Per 21l RD-25, it merges to `main` only once 1.0.0 (3) is available to the external group. Otherwise the dialog would tell testers to update before there is anything to update to.
- Re-date it if it merges after 2026-11-30.
- It doesn't repeat the web-only notes: it names the iPhone screens.

## 5. Compatibility

- **1.0.0 (2):**
  - The API is unchanged by this release.
  - The 1.0.0 (2) contract suites passed at the web releases (588/588 on #401), and the mobile legacy fixtures pass.
  - Testers who don't update keep working.
- **Both builds report version 1.0.0.** A minimum-app-version setting can't separate (2) from (3); see §8.
- **Upgrading from (2) to (3):**
  - no storage format change;
  - the `more` route keeps its path (only its label is now "You");
  - every new route is additive.

## 6. Known issues and acceptance caveats

- **Skip/start race (existing, server-side):**
  - A skip-ahead and a workout start sent at the same moment for the same planned day can both succeed. The day is then both "skipped" and trained.
  - The logged workout is intact, and no set is lost or changed.
  - The bug is in Production already (web and 1.0.0 (2)). This build doesn't change it and makes it no more likely.
  - Under the beta triage policy (21l runbook §9), it is neither Critical (no data shown to the wrong account, no set lost or changed) nor a Blocker (sign-in and logging work). **Not a release blocker. It needs a ticket in the cleanup run (§8).**
- **Pitch 27A Check 2** (a finished workout's structure, on the iPhone) **was not performed** by the owner. It is covered by integration tests and the two-account staging smoke test. It is not reported as passed.
- **The dark-mode contrast chore** had no standalone, exhaustive physical-device sign-off. Its screens were seen in dark mode during the 27C Check 2 (You, Profile & privacy, Shared with me). It is not reported as passed.

## 7. Owner actions (App Store Connect; this Mac has no ASC access)

1. **Processing.** In App Store Connect → Overload → TestFlight → iOS builds, wait until **1.0.0 (3)** has finished processing. Apple emails when it's done.
   - If asked about export compliance, answer: no non-exempt encryption (the build already declares it).
   - Optionally paste "What to Test" (EAS can't set it on this plan): *New in this build: Wing-It workouts (start a workout from Today without a plan), History → Calendar, You → Friends, Shared with me and your profile, and the Plan Library under Plan. Sharing sends a copy of a plan, never your weights, reps or history; your profile stays hidden from search and friends-only unless you change it.*
2. **External group.** In TestFlight → External Testing → the existing external group (it is named **iOS Overload Beta**; the 21l runbook planned "Friends") → Builds, add **1.0.0 (3)**.
   - If App Store Connect asks to submit it for Beta App Review, confirm. Test Information and the reviewer account are unchanged from build (2).
   - Don't remove testers, don't add a public link, and don't touch build (2).
3. **Check that it's live.** The build shows **Testing** (or "Ready to Test") in that group, and the group still lists its two testers.
4. **Send back:** "1.0.0 (3) available" with the status App Store Connect shows, or "in Beta App Review", or Apple's exact rejection reason.

**After that, the run:**
- merges the note release (re-dated if needed);
- checks Production;
- syncs `main` into `staging`;
- completes §9;
- updates Linear.

**Your owner check, once installed:** §9.

## 8. Handoff to the post-TestFlight cleanup run (do not start before 1.0.0 (3) is with the testers)

> Audit all unresolved Linear bugs, chores, partially completed tickets, stale issues, and unrecorded regressions. Validate each against the current code, reproduce legitimate defects, close or update obsolete issues with evidence, and implement valid fixes through reviewed PRs.

**Needs a ticket. Searched 2026-11-30, none exists:** the `schedule-adjustments` skip/start race above.
- Searches for "skip", "race" and "schedule-adjustments" found only OVE-240 (Done), which introduced skip-ahead.
- The test fails on `main` in about 4 of 5 runs, at any hour.
- Linear is at the free-plan issue limit, so the cleanup run must make room first.

**Also from this release's review:**
- **Profile form saves both privacy fields with every save** (`apps/mobile/src/social/MyProfileScreen.tsx`). They hold the values shown when the screen opened. If the lifter changed privacy on the web meanwhile, a bio edit on the phone writes the older choice back. The save writes only what is on screen, and nothing turns on by itself. Should-fix.
- **App version stays 1.0.0 across builds**, so `MOBILE_MIN_APP_VERSION` can't require (3) over (2). Decide the versioning before the next build.
- **Earlier follow-ups:**
  - light-mode status chips under AA;
  - raw Pressables fade on press;
  - web dark `text-primary` 4.1:1;
  - OVE-182 (idempotency pruning);
  - OVE-239;
  - OVE-69;
  - OVE-20;
  - the `import-errors` PdfEngineError flake.

## 9. Result

| Step | Status |
| --- | --- |
| Gates | Done (§2). Integration 2,114/2,115, the known race |
| EAS build | **Done**: `4dd33648-ea6f-4a45-a2ec-c0914880cfe6`, 1.0.0 (3) |
| Upload to App Store Connect | **Done**: EAS submission `aeabc07f-5bfb-4dc9-b882-6cfc33f98810`, FINISHED 2026-11-30 14:46 UTC, app `6839827459` |
| Apple processing | **Done.** Confirmed by the owner in App Store Connect on 2026-11-30 |
| External group | **Available.** Build 1.0.0 (3) shows green **Testing** in the external group **iOS Overload Beta**, which still has its **2 testers**. Build (2) remains available as Testing. Build 3 is assigned to both the internal and the external groups. Confirmed by the owner; this Mac has no App Store Connect access |
| Tester preservation | No tester or group was added, removed, or changed by the run |
| Native release note on Production | **Released.** #404 squash-merged into `main` as `1cd0dcb07851d413e9684ef065b3f4596921b072` on 2026-11-30, after the owner confirmed availability. Production deployment `dpl_7yTB2TWUJk9ETyYq7BPE1R5UCdzJ` is Ready on `www.overloadtraining.app` and `overloadtraining.app`. The deployed catalog's top entry is `2026-11-30-overload-on-iphone` (significant, internal); it opens once in What's New on the web and in the app |

**Owner check on the installed build** (one pass, your own account, no workout needed): update Overload in TestFlight and open it.
1. **You → About this app** shows version 1.0.0 and build 3, Environment Production, and channel `production`.
2. **Today** offers a Wing-It workout. Look; don't start one unless you're training.
3. **History → Calendar** shows this month.
4. **You** shows Friends and Shared with me, and your profile shows hidden from search and Friends only.
5. **Plan → Plan Library** lists your blocks.

**Pass:** all five are there and your data is your own.

**Checks after the note release (run, non-destructive, 2026-11-30):**
- **Public routes:** `/`, `/pricing`, `/privacy`, `/changelog`, `/login`, `/signup`, `/support` answer 200, and the apex answers 308 to `www`. `/changelog` doesn't show the note, as intended for internal notes. `/pricing` still says Pro is included at no charge.
- **App config:** `app-config` is unchanged: minimum and latest version `0.0.0`, `tourAutoStart: false`, signup public, plan import off, maintenance off.
- **Mobile API:** `/release-notes`, `/me`, `/today`, `/mesocycles`, `/people`, `/history/calendar` answer a JSON 401 without a token.
- **Production switches (booleans only):** free-Pro period `true`. Stripe billing, tour auto-start, and a minimum app version are not set.
- **Production data (read-only aggregates):**
  - 33 migrations, 0 tables without RLS.
  - 652 sets, 56 workouts, 13 blocks, never two active for one account.
  - 11 profiles, 4 open comps, 0 billing accounts.
  - Privacy: 10 profiles hidden from search and friends-only with no recorded choice. One lifter turned on "People can find me" themselves (recorded choice; incoming shares still friends-only). Defaults were not changed.
- **Not done by the run:** no binary built or submitted after build 3, no Expo update, no tester or group change, no App Store submission.
- **Sync:** `main` merged into `staging` with a merge commit (#405). Staging keeps its staging-only docs.

**The owner's check on the installed build** (above) is the remaining acceptance step. 27A Check 2 and the dark-mode chore's standalone device sign-off are still not performed (§6).
