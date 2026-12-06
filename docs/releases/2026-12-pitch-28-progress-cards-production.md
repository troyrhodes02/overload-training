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
