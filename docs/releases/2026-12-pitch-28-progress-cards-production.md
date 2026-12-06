# Release — Pitch 28: Shareable Progress Cards (web + API + privacy policy; iPhone build 1.0.0 (4))

**Scope:**
- A reached goal or one set of a finished workout becomes a 1080×1920 image or a short silent video. The lifter shares it from the website or the iPhone.
- This includes R0, R1, the R1 revision, R3, and R4, plus the OVE-315 privacy-policy correction.
- **Free:** no capability gate, and nothing is stored.
- **No migration**, and no environment, provider, billing, or app-config change.

The release has two parts, both owner-authorized on 2026-12-06:
- **Release A (this PR):** the website, the three read-only mobile GETs, the shared renderer, and the corrected `/privacy`. The What's New entry is **held** (§1).
- **Release B:** Production build **1.0.0 (4)**. It carries a new native runtime (§6). The held note follows once testers have the build.

## 1. Release branch

`release/pitch-28-progress-cards` is cut from `main` `dccf057` (the maintenance release). It cherry-picks with `-x`, in order, every Pitch 28 and OVE-315 commit on staging after the last sync (`d9ec09a`):

| Staging commit | PR | What |
| --- | --- | --- |
| `bcf8998` | #414 | R0: card sources, contracts, mobile API, renderer, composers |
| `cd0e79e` | #421 | R0 staging record |
| `a0c5b7e` | #422 | R1: templates, video cards, camera, share icons, native module |
| `012cb3c` | #428 | R1 staging record |
| `32430cb` | #431 | R1 revision: Diagnostics, broadcast Spotlight, compact overlays |
| `04f6e42` | #432 | R1 revision record |
| `181ec29` | #438 | R3: framing (zoom, move, Fit/Fill, Flip), identifiable dev builds |
| `8ac6937` | #439 | R3 record |
| `222d684` | #445 | R4: continuous pinch and pan, live template pages, Position |
| `39abacb` | #446 | R4 record |
| `80a76a3` | #447 | Owner acceptance (runbook §9.10) and readiness (§10) |
| `852f2da` | #448 | OVE-315: privacy policy (camera, microphone, Photos) |

- **All twelve applied without conflict.**
- **The code tree equals `staging` `852f2da` outside `docs/`,** except for one release commit that removes the `2026-12-04-progress-cards` What's New entry. Release notes on this branch are identical to `main`.
- **Why the note is held:** the iPhone reads release notes from the API, so shipping it now would tell builds 1.0.0 (1)–(3) about screens they lack. This follows the 21l RD-25 precedent.
- **Not included:** the staging-only maintenance records (#412, #413).
- **No migration:** `apps/web/prisma` is unchanged, so `main` and Production both hold 33 migrations (latest `9w`).
- **Dependencies:** the only new package is `expo-video` 58.0.14, used by the iPhone app. `expo-asset` was already in the lockfile and is now declared.
- **The website gains no package.**

## 2. Gates (release branch, 2026-12-06)

| Gate | Result |
| --- | --- |
| Prettier, ESLint, TypeScript | Pass. One warning, pre-existing (`history-week.ts`) |
| Workspace boundaries | Pass |
| Unit tests | web and shared **3,180 / 3,180** (196 suites); mobile **1,045 / 1,045** (73 suites) |
| Integration, including the cross-account isolation suite | **2,158 / 2,158** (131 suites). The three card routes are in `isolation/mobile-api.int.test.ts` and the mobile endpoint registry |
| Production build and client-bundle secret check | Pass |
| Diff secret scan | No key, token, JWT, connection string, or `NEXT_PUBLIC_` addition. Added URLs appear only in tests, docs, and the podspec homepage |
| Independent review (fresh reviewer, release diff) | **Ship.** Four low findings (§5) |

Earlier reviews of each round: #420, #427, #429 and #430, #437, #444, plus the OVE-315 policy review (#448).

## 3. Owner acceptance

- **Owner-verified on a physical iPhone, 2026-12-06** (runbook §9.10):
  - continuous pinch and pan;
  - flicker-free template swiping with framing kept;
  - all nine positions;
  - a saved photo matches the preview;
  - an exported video plays in Photos with framing, statistics, and branding.
- **Not performed:** camera capture, VoiceOver, the web checks, and Safari video.
- **Approval:** the owner approved the complete Production release of R0–R4 and OVE-315.

## 4. Read-only Production integrity baseline (before the merge)

**Method:** `vercel env run --environment production` with `docs/releases/maintenance-2026-11-30/prod-audit.cjs` and `docs/releases/pitch-28/prod-integrity.cjs`. Both refuse anything but overload-prod, run in `BEGIN TRANSACTION READ ONLY`, and print aggregates and hashes only.

| Check (2026-12-06 16:14 UTC) | Result |
| --- | --- |
| Identity | overload-prod, Postgres 17.11, read-only on. 33 migrations, 0 unfinished, latest `9w_privacy_defaults` |
| Training data | 787 logged sets (hash `dd0a7345…`), 68 workouts, 412 logged exercises, 85 gym baselines, 13 profiles, 5 active blocks, 0 accounts with two active |
| Per-table fingerprints (cutoff `2026-12-06T16:14:13Z`) | 15 tables hashed row by row: logged sets, exercises, and sessions; goals; blocks, sessions, and session exercises; gyms; baselines; cardio; missed-day resolutions; schedule moves; exercises; profiles; entitlements |
| RLS | 37 tables, 0 without RLS, 0 policies |
| Switches | Free-Pro period **on**. Stripe billing **off**. Tour auto-start off. No minimum or latest app version |
| Planned day both skipped and trained | 0 (the 2 known shifted pairs are unchanged) |

**Live API before the merge:**
- `app-config`: minimum and latest `0.0.0`, plan import off, maintenance off, signup public, tour auto-start false.
- Old-client calls without a token: 401 on `/me`, `/today`, and `/release-notes`.
- `/cards/goals/{id}`: 404 (the route doesn't exist yet).

## 5. Compatibility, risk, rollback

- **Installed iPhone builds 1.0.0 (1)–(3)** (runtime `920ec3f2…`) see no change:
  - the three card routes are new, and nothing changes under `lib/api`, `lib/mobile`, `proxy.ts`, or `auth-routes.ts`;
  - the only contract change is the addition of `contracts/cards.ts`;
  - app-config is unchanged.
- **Review findings (all low):**
  1. A timing-sensitive mobile test failed once under parallel load. It passed 3/3 alone and in the gate run.
  2. After this merge, a JavaScript update from `main` can't reach builds (1)–(3), because the runtime differs. A hotfix for them would branch from `dccf057`.
  3. The web card action has no direct two-account test. It wraps the same scoped `sources.ts` functions that the mobile isolation suite covers.
  4. The policy describes iPhone features slightly before build (4) arrives, which is disclosure rather than omission.
- **Web rollback:** Vercel → promote `overload-training-niffcv5km` (`dccf057`, Ready). There is no database change to undo.

## 6. Release B — iPhone build 1.0.0 (4)

- **Runtime:** the Production runtime of this branch is `ce409536efdf6e624890a4fec5a82fbad2868664`, computed with `EXPO_NO_DOTENV=1` and the Production target variables. Builds (1)–(3) are on `920ec3f2fadf247795ba7876b975db0d35706fec`.
- **What the build carries:** `expo-video`, the `overload-card-video` module, the camera and microphone strings, and the add-to-Photos string. None of these can reach those builds by an update.
- **Build:** `npx eas-cli build --platform ios --profile production --non-interactive` from `apps/mobile` on `main` after this merge. The version stays 1.0.0, and the build number is auto-incremented remotely.
- **Inspect the IPA before submitting:**
  - bundle id `app.overloadtraining`;
  - channel `production` and the runtime above;
  - the module and frameworks;
  - the purpose strings;
  - Production API and Supabase values;
  - no secret in the bundle.
- **Submit** with `eas env:exec production "EAS_BUILD_PROFILE=production npx eas-cli submit …"`.
- **App Store Connect:** adding the build to the external group **iOS Overload Beta**, and any Beta App Review, happen in App Store Connect. This Mac has no App Store Connect access.
- **No Production update is needed:** build (4) embeds the reviewed JavaScript.

Results: §7 onward, recorded after the release.

## 7. Release A result (2026-12-06)

- **Merge:** #449 squash-merged as `main` `2f48887` (parent `dccf057`). Its tree is identical to the reviewed and gated head `202f158`. `main` had not moved since the gates.
- **Deployment:** Vercel Production `overload-training-c50ukt2hv` is **Ready**, serving `www.overloadtraining.app` and `overloadtraining.app`. The GitHub deployment for `2f48887` reports `success`.
- **Rollback target:** `overload-training-niffcv5km` (`dccf057`).

| Check (no account signed in, nothing written) | Result |
| --- | --- |
| `/privacy` | 200. It shows "Progress cards: photos, videos, the camera, and the microphone", the new short-version bullet, the corrected "What we don't collect", and "Last updated December 6, 2026". The old "the iPhone app doesn't use your camera" wording is gone |
| `GET /api/mobile/v1/app-config` | **Byte-identical** to the pre-merge response: minimum and latest `0.0.0`, plan import off, maintenance off, signup public, `tourAutoStart` false |
| Old-client calls (`X-Overload-App-Version: 1.0.0`, no token) | `401 unauthorized` on `/me`, `/today`, `/release-notes`, and `/me/social` |
| The three new card routes | `401 unauthorized` without a token or with an invalid bearer token. POST answers `405`: the routes are read-only |
| No version header | `400`, unchanged |
| Public and signed-in pages | `/`, `/login`, `/signup`, `/privacy` 200. `/dashboard` and `/cards/goal/{id}` 307 to sign-in |

**Read-only audit after the release** (16:28 UTC, the same two scripts as §4):

| Check | Result |
| --- | --- |
| Identity | overload-prod, read-only on. **33 migrations, latest `9w_privacy_defaults`: no migration was needed or applied** |
| **Training data** | **All 15 fingerprinted tables are identical to the baseline, row for row.** That covers logged sets, logged exercises, workouts, goals, blocks, planned sessions and their exercises, gyms, gym baselines, cardio, missed-day resolutions, schedule moves, exercises, profiles, and entitlements. **0 rows changed since the cutoff.** 787 sets, hash `dd0a7345…`, unchanged |
| RLS | 37 tables, 0 without RLS, 0 policies |
| Switches | **Unchanged:** Free-Pro period on, Stripe billing off, tour auto-start off, no minimum or latest app version, no maintenance |
| Older consistency checks | 0 days both skipped and trained; 0 workouts created on an archived block after its last change |

**Mobile compatibility:** app-config and every old-client response are unchanged. The What's New list served to the app is unchanged, because the note is held. Installed builds 1.0.0 (1)–(3) keep working without an update.

## 8. Release B result: iPhone build 1.0.0 (4)

| Step | Result |
| --- | --- |
| Source | `main` `2f48887`, a clean checkout |
| EAS build | **`90435bbd-bd61-4c8b-99c9-b72102d64662`**, FINISHED 2026-12-06 16:35 UTC, SDK 58, profile `production`, store distribution. https://expo.dev/accounts/wtrhodes/projects/overload/builds/90435bbd-bd61-4c8b-99c9-b72102d64662 |
| Version and build | **1.0.0 (4)** (remote build number 3 → 4) |
| Runtime | **`ce409536efdf6e624890a4fec5a82fbad2868664`**, read from the IPA (`EXUpdates.bundle/fingerprint`). It equals the local Production fingerprint. Builds (1)–(3) are on `920ec3f2…` |
| Bundle and channel | `app.overloadtraining`, display name Overload. Expo channel `production`, update URL `u.expo.dev/3b322e4a…`. The `production` branch has no updates, so the build runs its embedded bundle |
| Purpose strings in the IPA | The camera, microphone, photo-picker, and add-to-Photos strings match `app.config.ts`. No location or contacts string |
| Other Info.plist differences from build (3) | Only an empty `UIBackgroundModes` array, which `expo-video` writes when background playback is off: no background mode. ATS is unchanged (no arbitrary loads). `ITSAppUsesNonExemptEncryption` false |
| Native modules | `ExpoVideo.framework`, and the `OverloadCardVideo` module is linked into the app binary |
| Bundle secret scan | Exactly one JWT, the Production anon key (`role: anon`, ref `ycxvdiklpefyhdclxyau`), the same as a local Production export. No service-role key, Stripe or webhook secret, database URL, model key, or private key |
| Upload | **Done:** EAS submission `b41a06dc-2a56-45ff-9801-d84955cf65c0` to App Store Connect app `6839827459` with the EAS-stored API key `T84ALB3H7M`. "Your binary has been successfully uploaded to App Store Connect" |
| Apple processing, external group, Beta App Review | **Available.** On 2026-12-06 the owner confirmed in App Store Connect that 1.0.0 (4) shows **Testing**, assigned to the internal group **Team (Expo)** and the external group **iOS Overload Beta**. This Mac has no App Store Connect access, so this rests on the owner's confirmation |
| Production OTA | **None published, and none needed:** build (4) embeds the reviewed JavaScript |
| Testers and groups | No tester or group was added, removed, or changed by the run |

## 9. Owner actions in App Store Connect, then the What's New note

1. **Processing.** In App Store Connect → Overload → TestFlight → iOS builds, wait until **1.0.0 (4)** has finished processing. If asked about export compliance, answer: no non-exempt encryption. Optionally paste "What to Test": *New in this build: progress cards. Tap the share icon on a reached goal or a finished workout, or share one of its sets, to make an image or a short silent video. Try a photo or video background, pinch and move it, and change where the text sits. Save Image and Save Video ask once for permission to add to Photos; Take Photo or Video asks for the camera.*
2. **External group.** In TestFlight → External Testing → **iOS Overload Beta** → Builds, add **1.0.0 (4)**. If App Store Connect asks to submit it for Beta App Review, confirm.
   - The new camera, microphone, and add-to-Photos permissions make a review likely.
   - **The reviewer account (`apple_reviewer`) has no workout history, so it can't reach a card.** Add a Review Note: *"Progress cards need a reached goal or a finished workout. On Today, start a workout (the planned one on a Friday or Monday, or a Wing-It workout on any day), log one set, and finish; then open History, open that workout, and tap the share icon."* Seeding the account would be a Production data write; it wasn't done.
   - Don't remove testers, add a public link, or touch builds (2) and (3).
3. **Check that it's live.** The build shows **Testing** in the group, and the group still lists its two testers.
4. **Send back** one of:
   - "1.0.0 (4) available";
   - "in Beta App Review";
   - Apple's exact rejection reason.
5. **Then the note** (the run, on "available"): merge the open What's New PR into `main`. It adds `2026-12-06-progress-cards`, re-dated to the real day if availability comes later. Verify that `/api/mobile/v1/release-notes` serves it, and sync `main` into `staging`. Until then, builds (1)–(3) never see it.

**Rollback (release B):**
- In App Store Connect, expire build (4) or remove it from the group. Builds (2) and (3) stay available.
- No Expo update exists to roll back.
- The note, once merged, is removed by reverting its commit before anyone dismisses it. Dismissed entries only record a seen point.

## 10. What's New note result (2026-12-06)

- **Trigger:** the owner confirmed 1.0.0 (4) as Testing in iOS Overload Beta (§8). Only then was #450 marked ready and merged into `main`.
- **Date:** availability came on 2026-12-06, so the entry keeps its id `2026-12-06-progress-cards` and its date. It is significant and internal.
- **Before the merge:** Production ran `2f48887`. Its catalog's newest entry was `2026-11-30-overload-on-iphone`, with no progress-cards entry. Builds (1)–(3) were never shown the note.
- **After the merge:** see the release PR #450 and §11.

## 11. Final result (2026-12-06, staging-only section)

| Step | Result |
| --- | --- |
| Release A still live before the note | Production `2f48887`. `/privacy` showed the progress-cards section, dated December 6, 2026. App-config byte-identical |
| TestFlight | **1.0.0 (4) Testing** in Team (Expo) and **iOS Overload Beta**. Confirmed by the owner in App Store Connect; this Mac has no App Store Connect access |
| Note release | #450 marked ready only after that confirmation. Gates: unit (web 3,181, mobile 1,045), Prettier, TypeScript, ESLint, the production build, `verify:client-bundle`, and the release-note integration tests (39/39). It was squash-merged as `main` `66e8624`, whose tree is identical to the reviewed head `8c4ccb0` |
| Deployment | Vercel Production `overload-training-b72mhbsw3` **Ready** on www and the apex domain. The GitHub deployment for `66e8624` reports `success`. Rollback target `overload-training-c50ukt2hv` (`2f48887`) |
| Note served only after the merge | Before: Production's catalog (`2f48887`) had `2026-11-30-overload-on-iphone` as its newest entry. After: the deployed `66e8624` catalog has `2026-12-06-progress-cards` (significant, internal) at the top. `/api/mobile/v1/release-notes` serves that catalog unchanged. The public `/changelog` correctly shows no internal entry |
| How the note was verified | Through the deployed commit, not a signed-in request. An authenticated call would write Production data (an auth session, and `touchLastActive` on the profile), so no Production account was signed in. The owner's device check confirms it in the app |
| Production data | A read-only audit at 16:55 UTC shows all 15 fingerprinted tables identical to the 16:14 baseline, with 0 rows changed or added. 33 migrations, latest `9w`. RLS 37/0/0. Free-Pro on, billing off, tour auto-start off, no minimum app version |
| Sync | #452 (`b1031b4`). The `entries.ts` conflict was resolved to `main`'s file, so staging's unreleased `2026-12-04-progress-cards` entry is gone. Staging and `main` hold identical code |

**Owner device acceptance of 1.0.0 (4): pending.** No device check has been run or claimed. Use §9 step 5.
