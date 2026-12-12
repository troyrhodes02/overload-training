# Release — Workout Corrections & Recovery + Progress Card R5 (web + API; iPhone build 1.0.0 (5))

**Scope:**
- **Workout Corrections & Recovery** (OVE-316..323, staging #454):
  - Resume for an unfinished workout in History;
  - every Finish asks first;
  - Change exercise after sets are logged (the sets move unchanged);
  - Edit workout for a finished workout, which stays finished, writes no baseline and deletes nothing.
- **Progress Card R5** (OVE-324..329, staging #455–#457):
  - card videos up to 60 s, a line that says exactly what will export, and Change media;
  - Trim with a frame timeline on the web and the iPhone;
  - the native exporter's start time (Swift).
- **Free:** no capability gate.
- **No migration:** the only `schema.prisma` change is a doc comment.
- **No change** to the environment, providers, billing, or app-config.

**Two releases, both authorized by the owner on 2026-12-07:**
- **Release A (this PR):** the website and the mobile API. The routes are additive. Both What's New entries are **held** (§1).
- **Release B:** Production build **1.0.0 (5)**, with a new native runtime (§6). The held notes follow once testers have the build.

## 1. Release branch

`release/workout-corrections-card-trim` is cut from `main` `66e8624` (the Pitch 28 What's New release). It cherry-picks with `-x`, in order, every feature commit on staging after the last sync (`b1031b4`):

| Staging commit | PR | What |
| --- | --- | --- |
| `937f8e3` | #454 | Workout Corrections & Recovery: Resume, Finish confirm, Change exercise, Edit workout (web, API, iPhone) |
| `2c2e11e` | #455 | R5 Step 1: 60 s card videos, the export line, Change media |
| `3622b66` | #456 | R5 Step 2: Trim, native start time, frame timeline (web and iPhone) |
| `e2187ad` | #457 | R5 staging delivery record (runbook §9.11.3) |

- **All four applied without conflict.**
- **The code tree equals `staging` `e2187ad` outside `docs/`,** except for one release commit, which removes the two provisional What's New entries:
  - `2026-12-06-workout-corrections`;
  - `2026-12-06-card-video-trim`.
- **Release notes on this branch are identical to `main`.**
- **Why the notes are held:** the iPhone reads release notes from the API, so shipping them now would tell builds 1.0.0 (1)–(4) about screens they lack (21l RD-25 precedent).
- **Not included:** the staging-only records #453 and the earlier record sections.
- **No migration:** `main` and Production both hold 33 migrations, latest `9w`.
- **No dependency change:** `package.json` and `package-lock.json` are unchanged.

## 2. Gates (release branch, 2026-12-07)

| Gate | Result |
| --- | --- |
| Prettier, TypeScript | Pass |
| ESLint | 0 errors. Two warnings, both pre-existing, in files the release doesn't touch (`history-week.ts`, `social/validate.ts`) |
| Workspace boundaries | Pass |
| Unit tests | web and shared **3,260 / 3,260** (202 suites); mobile **1,092 / 1,092** (76 suites) |
| Integration, including the cross-account isolation suite | **2,207 / 2,207** (133 suites). The three new mobile routes are in `isolation/mobile-api.int.test.ts` and the mobile endpoint registry |
| Native exporter (Swift harness on macOS) | **ALL PASSED**, including start time, thumbnails, too-short refusal, and export cancellation |
| Production build and client-bundle secret check | Pass |
| Diff secret scan | No key, token, JWT, connection string, or `NEXT_PUBLIC_` addition. The only added URL is the staging dev build page in the runbook |
| Independent review (fresh reviewer, release diff) | **Ship.** No blocking or should-fix findings; two low (§5) |

**Earlier reviews:** Workout Corrections OVE-323 (#454), and R5 Step 2 (#456), whose five findings were fixed with tests.

## 3. Owner acceptance

- **Approval:** the owner approved the complete Production release of both features on 2026-12-07.
- **Device checks recorded before that approval:**
  - Workout Corrections runbook §3, Checks 1–10;
  - R5 runbook §9.11.1 and §9.11.2.

  Neither is recorded as performed. The staging verification was automated, plus real-Chrome checks of the web Trim. **No physical-device behaviour is claimed** (§9).

## 4. Read-only Production integrity baseline (before the merge)

**Method:** `vercel env run --environment production`, run from an empty scratch folder so that no local `.env` file applies, with these scripts:
- `docs/releases/maintenance-2026-11-30/prod-audit.cjs`;
- `docs/releases/pitch-28/prod-integrity.cjs`.

Both refuse anything but overload-prod, run in `BEGIN TRANSACTION READ ONLY`, and print only aggregates and hashes.

| Check (2026-12-07 13:57 UTC) | Result |
| --- | --- |
| Identity | overload-prod, Postgres 17.11, read-only on. 33 migrations, 0 unfinished, latest `9w_privacy_defaults` |
| Training data | 812 logged sets (hash `3d23ea0e…`), 70 workouts, 424 logged exercises, 88 gym baselines, 14 profiles, 5 active blocks, 0 accounts with two active |
| Per-table fingerprints (cutoff `2026-12-07T13:57:02Z`) | 15 tables hashed row by row. Logged sets `9d59ad41…`, logged exercises `e8aac253…`, workouts `7162f90c…`, goals `5434b740…`, baselines `fb1d2844…`. 0 rows changed since the cutoff |
| RLS | 37 tables, 0 without RLS, 0 policies |
| Switches | Free-Pro period **on**. Stripe billing **off**. Tour auto-start off. No minimum or latest app version. No maintenance |
| Older checks | 0 days both skipped and trained (the 2 known shifted pairs are unchanged). 0 workouts created on an archived block after its last change |

**Live API before the merge:**
- `app-config`: minimum and latest `0.0.0`, plan import off, maintenance off, signup public, tour auto-start false.
- Old-client calls without a token (`X-Overload-App-Version: 1.0.0`): `401` on `/me`, `/today` and `/release-notes`.
- `/workouts/{id}/edits` and `/logged-exercises/{id}/correction-candidates` answer `404`, because those routes don't exist yet.
- `/`, `/login`, `/privacy` and `/pricing` answer 200; `/dashboard` redirects to sign-in (307).

## 5. Compatibility, risk, rollback

**Installed iPhone builds 1.0.0 (1)–(4)** never receive this JavaScript: no Production update is published, and build (4)'s runtime differs from this release's. Their API is compatible:
- **New routes:** three routes are added (correction, correction-candidates, and the keyed workout edits) and registered in the isolation suite.
- **Additive changes:**
  - `?purpose=edit` on exercise-candidates;
  - `primaryMuscle` on the logged-workout detail;
  - `requiresExternalWeight` on the add-exercise candidates.
- **One behaviour correction:** `swapped` is now false for a Wing-It exercise. An old build then stops saying "(as planned)" or showing a swap marker on a Wing-It row, which is the intended fix (OVE-317).
- **No change** to `lib/api` auth, `proxy.ts`, `auth-routes.ts`, the version gate, or app-config.

**Data:**
- Live logging is unchanged. A correction repoints a `LoggedExercise` and never writes a `LoggedSet`.
- An Edit workout save runs in one transaction under the workout lock. It never writes the `LoggedSession` row, never deletes, and never writes a baseline.
- Existing rows are untouched by the deployment itself. No migration and no backfill.

**Trim on old builds:** builds without `supportsClipRange` and `videoThumbnails` never show Trim. `startSeconds` is sent only to a build that supports it. Builds (1)–(4) run their own embedded JavaScript anyway.

**Review findings (both low):**
1. Edit workout accepts `add_set` for a removed (hidden) Wing-It row by its id. After a correction to the same exercise, that could show two cards of one exercise. The editor never offers a removed row, because the detail filters them out. Only a hand-crafted request for the caller's own workout reaches it, and no set or baseline is lost. Follow-up: run the duplicate check after `add_set` as well.
2. Web lifters get Edit workout and Change exercise before the What's New note, which is held until build (5) reaches testers. This is intended; re-adding the notes is §9.

**Web rollback:** Vercel → promote the current Production deployment of `66e8624`, recorded in §7. There is no database change to undo.

## 6. Release B — iPhone build 1.0.0 (5)

- **Runtime:** this branch's Production runtime is `bf0aa15a16c217029a857da0223375859672757c`, computed with `EXPO_NO_DOTENV=1` and the Production target variables. Build (4) is on `ce409536…`. The Swift exporter change (start time, thumbnails, `supportsClipRange`) can reach testers only through a build.
- **Build:** run `npx eas-cli build --platform ios --profile production --non-interactive` from `apps/mobile` on `main` after this merge. The version stays 1.0.0, and EAS auto-increments the build number remotely (4 → 5).
- **Inspect the IPA before submitting:**
  - bundle id, channel and runtime;
  - the native module;
  - the purpose strings (unchanged from build (4));
  - the Production API and Supabase values;
  - no secret in the bundle.
- **Submit** with `eas env:exec production "EAS_BUILD_PROFILE=production npx eas-cli submit …"`.
- **App Store Connect:** adding the build to **iOS Overload Beta**, and any Beta App Review, happen in App Store Connect. This Mac has no App Store Connect access.
- **No Production update is needed:** build (5) embeds the reviewed JavaScript.

Results: §7 onward, recorded after the release.

## 7. Release A result (2026-12-07)

- **Merge:** #458 was squash-merged as `main` `e617f30` (parent `66e8624`). Its tree is identical to the reviewed and gated head `f09a72d`. `main` had not moved since the gates ran.
- **Deployment:** Vercel Production `overload-training-k5kzd2c95` is **Ready** and serves `www.overloadtraining.app`. The apex domain redirects to www (308). The GitHub deployment for `e617f30` reports `success`.
- **Rollback target:** `overload-training-b72mhbsw3` (`66e8624`).

| Check (no account signed in, nothing written) | Result |
| --- | --- |
| `GET /api/mobile/v1/app-config` | **Byte-identical** to the response before the merge |
| Old-client calls (`X-Overload-App-Version: 1.0.0`, no token) | `401` on `/me`, `/today`, `/release-notes` and `/me/social` |
| The three new routes | `401` without a token on `POST /workouts/{id}/edits`, `PUT /logged-exercises/{id}/correction` and `GET …/correction-candidates`. `401` with an invalid bearer token on the edits route. `400` without a version header |
| Pages | `/`, `/login`, `/signup`, `/privacy` and `/pricing` answer 200. `/dashboard` and `/history/{id}/edit` redirect to sign-in (307) |
| `/privacy` | Unchanged and still correct: "Last updated December 6, 2026", and the progress-cards section is intact. Trim's frames are temporary copies on the device, which the "Making the card" paragraph already covers. Workout Corrections collects nothing new |
| Release notes | The catalog is unchanged from `66e8624`, because the notes are held |

**Read-only audit after the release** (14:08 UTC; the same two scripts and cutoff as §4):

| Check | Result |
| --- | --- |
| Identity | overload-prod, read-only on. **33 migrations, latest `9w_privacy_defaults`: no migration was needed or applied** |
| **Training data** | **All 15 fingerprinted tables are identical to the baseline row for row, with 0 rows changed since the cutoff.** That covers logged sets, logged exercises, workouts, goals, blocks, planned sessions and their exercises, gyms, gym baselines, cardio, missed-day resolutions, schedule moves, exercises, profiles and entitlements. 812 sets, hash `3d23ea0e…`, unchanged |
| RLS | 37 tables, 0 without RLS, 0 policies |
| Switches | **Unchanged:** Free-Pro period on, Stripe billing off, tour auto-start off, no minimum or latest app version, no maintenance |
| Older consistency checks | Unchanged: 0 days both skipped and trained; 0 workouts created on an archived block after its last change |

**Staging sync:** #459 (`7842ca5`) brought the record into staging. Staging keeps its two provisional notes until the note release.

## 8. Release B result: iPhone build 1.0.0 (5)

| Step | Result |
| --- | --- |
| Source | `main` `e617f30`, a clean checkout |
| EAS build | **`a5e01aaa-88f5-43cc-a2fd-270593fcc19d`**, FINISHED 2026-12-07 14:17 UTC, SDK 58, profile `production`, store distribution. https://expo.dev/accounts/wtrhodes/projects/overload/builds/a5e01aaa-88f5-43cc-a2fd-270593fcc19d |
| Version and build | **1.0.0 (5)** (remote build number 4 → 5) |
| Runtime | **`bf0aa15a16c217029a857da0223375859672757c`**, read from the IPA (`EXUpdates.bundle/fingerprint`). It equals the local Production fingerprint of `e617f30`. Build (4) is on `ce409536…` |
| Bundle and channel | `app.overloadtraining`, display name Overload. Expo channel `production`, update URL `u.expo.dev/3b322e4a…`. No update is published for this runtime, so the build runs its embedded bundle |
| Purpose strings | Camera, microphone, photo picker and add-to-Photos: the same four strings as build (4) and `app.config.ts`. No location or contacts string |
| Other Info.plist | `ITSAppUsesNonExemptEncryption` false. ATS has no arbitrary loads (local networking only, as before). `UIBackgroundModes` is empty |
| Native code | `ExpoVideo.framework`, and the `OverloadCardVideo` module, including `supportsClipRange` and `startSeconds`, linked into the app binary |
| Bundle secret scan | Exactly one JWT, the Production anon key (`role: anon`, ref `ycxvdiklpefyhdclxyau`). The API base is `https://www.overloadtraining.app`. No service-role key, Stripe or webhook secret, database URL, model key or private key. The one `sb_secret_` hit is supabase-js's own prefix check |
| Upload | **Done.** EAS submission `1371be9f-9eb4-414e-b9ef-353920d1d03a` to App Store Connect app `6839827459`, using the EAS-stored API key `T84ALB3H7M`. It finished 2026-12-07 16:35 UTC with "Your binary has been successfully uploaded to App Store Connect". A first attempt never reached EAS (its local process ended), so there is exactly one submission for build 5 |
| Apple processing, external group, Beta App Review | **Pending: owner.** This Mac has no App Store Connect access, so processing, adding the build to **iOS Overload Beta**, and any Beta App Review can't be seen or done by the run. **Distribution is not claimed** |
| Production OTA | **None published, and none needed:** build (5) embeds the reviewed JavaScript |
| Testers and groups | The run added, removed or changed no tester or group |

## 9. Owner actions in App Store Connect, then the What's New notes

1. **Processing.** In App Store Connect → Overload → TestFlight → iOS builds, wait until **1.0.0 (5)** has finished processing. If you're asked about export compliance, answer that there is no non-exempt encryption. Optionally, paste this as "What to Test": *New in this build: fix a workout after you log it (History → a finished workout → Edit workout), Change exercise on a card that already has sets, and a confirmation on every Finish. Progress card videos can run up to 60 seconds, Change swaps the photo or video, and Trim picks which part of a video the card uses.*
2. **External group.** In TestFlight → External Testing → **iOS Overload Beta** → Builds, add **1.0.0 (5)**. If App Store Connect asks to submit it for Beta App Review, confirm.
   - The permissions are unchanged from build (4), so a review may be quick or skipped.
   - The reviewer account (`apple_reviewer`) has no workout history. If Apple asks how to reach the new screens, use this review note: *"Edit workout and progress cards need a finished workout. On Today, start a workout (the planned one on a Friday or Monday, or a Wing-It workout on any day), log one set, and finish; then open History, open that workout, and tap Edit workout or the share icon."* The run didn't seed the account, because that would be a Production data write.
   - Don't remove testers, add a public link, or touch builds (2)–(4).
3. **Check that it's live:** the build shows **Testing** in the group, and the group still lists its testers.
4. **Send back one of these:**
   - "1.0.0 (5) available";
   - "in Beta App Review";
   - Apple's exact rejection reason.
5. **Then the notes** (done by the run, once you say "available"):
   - mark draft PR #460 ready, re-dating both entries if availability falls after 2026-12-07, and merge it into `main`;
   - verify the deployed catalog;
   - sync `main` into `staging`, resolving `entries.ts` to `main`'s version.

   Until then, builds (1)–(4) never see the notes.

**Rollback (Release B):**
- In App Store Connect, expire build (5) or remove it from the group. Build (4) stays available.
- There is no Expo update to roll back.
- Once merged, the notes are removed by reverting their commit. Dismissed entries only record a seen point.
