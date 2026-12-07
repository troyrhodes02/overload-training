---
version: 2.0.0
status: approved
author: Claude Code (unattended pipeline run)
last_updated: 2026-12-05
pitch_reference: docs/pitches/mvp-5c-native-and-sharing/28-shareable-progress-cards/pitch.md
design_reference: docs/pitches/mvp-5c-native-and-sharing/28-shareable-progress-cards/design.md
preview_reference: docs/pitches/mvp-5c-native-and-sharing/28-shareable-progress-cards/preview.tsx
prd_reference: docs/planning/prd.md (Shareable Progress Cards)
architecture_reference: docs/planning/architecture.md
linear_issue: Milestone "Pitch 28 — Shareable Progress Cards"; OVE-294, OVE-295, OVE-296, OVE-297, OVE-298; R1: OVE-299, OVE-300, OVE-301, OVE-302, OVE-303
---

# Shareable Progress Cards — Technical Specification

## 1. Summary

Shareable Progress Cards turns **one existing result** into a static 1080 × 1920 image that the lifter previews exactly and then exports: through the iOS share sheet on the iPhone, or as a download (and the browser's share sheet, where supported) on the web. A result is either a **reached goal** or **one saved set of a finished workout**, planned or Wing-It.

The core abstraction is a **card source**. It is a read-only, account-scoped DTO the server builds from existing records using existing rules: the goal's completed state, Pitch 5's qualifying performances, and the logged-workout detail. A pure shared **content model** turns a source plus the lifter's selections into the exact lines a card draws. A single shared **canvas renderer** draws those lines.

- The web runs the renderer on a page canvas.
- The iPhone runs the same code, as generated source text, on a canvas inside the app's existing `react-native-webview`. That adds no native module, so the change ships to staging as an over-the-air update.

Nothing is stored: no table, no column, no file, no photo, no card. The feature writes nothing to any database.

"Working" means:
- A Free account opens a reached goal or a finished workout, picks the result, and switches style and fields; the preview redraws.
- It downloads or shares a PNG or JPEG whose pixels are the preview's.
- The image contains only the selected lines.
- Another account's id behaves exactly like a missing one.
- Every training table is byte-identical before and after.

## 2. Problem

- The app cannot yet produce a clean image of a single result. A lifter who wants to post a goal hit screenshots a screen full of unrelated data (gym, RIR, other sets, plan names) and crops it by hand.
- The app cannot yet say which set reached a goal in a form meant for someone else. The goal page shows an e1RM and a "best" that are analysis, not a shareable fact.
- The iPhone, which is where stories are posted, has no path from a result to the share sheet.

PRD "Shareable Progress Cards": "A generated card for a goal reached or a logged set, shared through the phone's share sheet… The card contains only what the lifter selected, and nothing posts automatically." It depends on Pitch 6 (Goals) and Pitch 21 (the iPhone app and mobile API).

## 3. Scope and non-scope

**In scope**
- Card sources: a reached goal, one set of a finished workout, and a finished workout's selectable sets. These are read-only, account-scoped server functions, three mobile API GETs, and one web server action that re-reads a source.
- The shared content model (lines, defaults, words, the accessible summary, file naming, the export format, the freshness comparison) and the shared canvas renderer, plus its generated source for the iPhone's web view.
- Web: the entry buttons on goal detail (reached) and logged workout (finished), Choose a set, the composer with download and optional browser share.
- iPhone: the entry buttons on `GoalScreen` and `LoggedWorkoutScreen`, the modal Choose a set and composer, photo selection through the existing picker and manipulator, the share sheet through RN core `Share`.
- Isolation, integrity, privacy, and rendering tests. The release note. The runbook.

**Out of scope** (pitch §13, approved decisions 5–6, 14)
- Any stored card, card setting, photo, gallery, or history of exports.
- Any public or anonymous card endpoint, image URL, link, or code. This is not Pitch 27 sharing.
- PR, record, "best", e1RM, percentage, or improvement claims on a card. There is no new detection logic.
- Formats other than 9:16, and any photo pan, zoom, crop, or filter.
- Social-network APIs, automatic posting, notifications to friends.
- Cards for in-progress workouts, active goals, manually archived goals, or cardio.
- "Save Image" in the iPhone share sheet. It needs a new Info.plist key, which needs a native build (RD-12).
- Pitch 29 and later.

**Adjacent temptations:**
- Reconciling goal completion inside the card read. The goal pages already do it, and the card read stays read-only (RD-5).
- Adding a `finished`-style field to the goal DTOs. The existing `outcome` suffices.
- Server-side image rendering with `next/og`. It would upload photos (RD-2).

## 4. Core concepts

| Concept | Description |
| --- | --- |
| **Card source** | `GoalCardSourceDto` or `SetCardSourceDto` (§13). Built on read from existing records; never persisted. Ids it carries are for navigation and re-reading only and are **never drawn**. |
| **Eligible goal** | `Goal.status = archived` and `archiveReason = completed` (the completion engine's one transition). Not active, not manually archived. |
| **Achieved set** | For an eligible goal: among the goal's qualifying performances (`goalPerformances`, the ONE scope rule) dated on or before the completion date in the account's time zone, the **earliest** whose `computeGoalProgress(target, [p]).reached` is true; its `bestSet`. Null when none reaches the target now (e.g. a later correction). Uses only existing functions: no formula. |
| **Eligible set** | A `LoggedSet` whose `LoggedSession.status = complete` (planned or `wing_it`). Its exercise name, date, and values come from `getLoggedWorkoutDetail`, the History detail's own builder, so the card agrees with History (including OVE-240 moved dates and swaps). |
| **Card selection** | `{ style, date, achieved, displayName, username, branding }`. Client-only state, never sent to the server, never stored. Defaults: `dark`, date on, achieved on, identity off, branding on. |
| **Card lines** | `cardLines(source, selection, identity)`: the exact strings drawn, in order (eyebrow, name, result, second, meta, branding flag). The single source of truth for both drawing and the accessible summary. |
| **Identity** | The acting account's own `Profile.displayName` and `Profile.username`, returned in the source so the switches can show them. They are drawn only when switched on, and are never first or last name or email. |
| **Renderer** | `drawProgressCard(ctx, lines, style, assets)`: a pure function over a minimal 2D-context interface. Identical on both clients. |

## 5. States and lifecycle

No new states. The feature reads two existing ones:

| Record | State that qualifies | Anything else |
| --- | --- | --- |
| `Goal` | `archived` + `archiveReason = completed` | `invalid_state_transition` ("This goal isn't reached yet…"), no entry button |
| `LoggedSession` | `complete` | `invalid_state_transition` ("Finish this workout…"), no entry button |

Nothing transitions. A card read never calls `reconcileGoalCompletions*` (RD-5), and no write module is imported by the cards code (guard test, §14).

## 6. Data model

**No schema change, no migration, no new table, no Storage bucket.** RLS is unchanged. The derived values are below.

| Field / concept | Stored? | Computed from | Notes |
| --- | --- | --- | --- |
| Goal eligibility | no | `status`, `archiveReason` | Existing columns |
| Achieved set | no | `goalPerformances` + `computeGoalProgress` | Earliest reaching performance ≤ completion date |
| Completion date | no | `Goal.archivedAt` in the account's time zone | `toIsoDate` in tz → `formatCardDate` |
| Set date | no | `getLoggedWorkoutDetail().dateIso` | Same date History shows |
| Card lines / summary | no | source + selection | Shared pure functions |
| The image | no (device memory, then the lifter's destination) | renderer | A temporary iPhone file is deleted after the share (RD-13) |

## 7. UI integration

`preview.tsx` is binding: its card geometry, the composer hierarchy (preview → Style → Show on card → note → actions), the fixed thumb bar on phones and the two-column layout at md+, and every listed state. The design's §15 is the native contract. Departures: none.

### 7.1 Web screens

| Screen | Route | Data | Actions |
| --- | --- | --- | --- |
| W1 Goal detail (changed) | `/goals/[goalId]` | existing `getGoalDetail` (`kind: "archived"`, `outcome: "completed"`) | `Share achievement` → `/cards/goal/{goalId}` |
| W2 Logged workout (changed) | `/history/[loggedSessionId]` | existing detail (`finished`, sets) | `Share a set` → `/cards/workout/{id}` (finished and ≥1 set) |
| W3 Choose a set | `/cards/workout/[loggedSessionId]` | `getWorkoutCardSets` | row → `/cards/set/{loggedSetId}` |
| W4 Composer | `/cards/goal/[goalId]`, `/cards/set/[loggedSetId]` | `getGoalCardSource` / `getSetCardSource` | download, share, `refreshCardSourceAction` |

These are server components calling the read functions with `requireAccount()`. A `not_found` result calls `notFound()`. A `not_eligible` result renders the design's sentence with a back link. `/cards/*` is an ordinary authenticated route (the proxy's default), with `connection()` before any read.

**`ProgressCardComposer`** (a `"use client"` island) owns:
- a `<canvas width=1080 height=1920>` scaled by CSS;
- the style `ToggleGroup`, the hidden `<input type=file accept="image/*">`, the `Switch` rows, and the export buttons.

It never fetches. Its only server call is `refreshCardSourceAction`.

- **Font.** It reads the `--font-inter` custom property (next/font's family) and awaits `document.fonts.load` for weights 400, 500, and 600 before the first draw.
- **Mark.** `/brand/overload-mark.png` (same-origin, so the canvas is never tainted).
- **Photo.** An object URL of the chosen `File`, decoded with `createImageBitmap(file, { imageOrientation: "from-image" })`, drawn, and then the object URL is revoked. The bitmap lives in component state only.
- **Export.**
  - `canvas.toBlob(type, quality)` (`cardExportFormat(style)`).
  - Download: a temporary `<a download={cardFileName(...)}>`, then the URL is revoked.
  - Share: shown only if `navigator.canShare?.({ files: [probe] })`; then `navigator.share({ files: [file] })`. An `AbortError` is silent.

**shadcn additions.** `toggle-group.tsx` is added from shadcn, built on the existing `radix-ui` package (no new dependency). `Switch`, `Label`, `Alert`, `Skeleton`, and `Button` are reused. The toast uses the existing Sonner.

### 7.2 iPhone screens

| Screen | Where | Endpoint |
| --- | --- | --- |
| M1 entry buttons | `GoalScreen` (outcome completed), `LoggedWorkoutScreen` (finished, ≥1 set) | existing E3 goal and history detail |
| M2 Choose a set | modal route `progress-card?kind=workout&id=` (step 1) | `GET /cards/workouts/{id}` |
| M3 Composer | same modal (step 2), or `progress-card?kind=goal&id=` | `GET /cards/goals/{id}`, `GET /cards/sets/{id}` |

- The modal route `apps/mobile/src/app/progress-card.tsx` is registered in `RootNavigator` with `modalHeader`, like `share-workout`.
- The set flow keeps step state in the screen. The header shows "Back" when composing from the picker, and "Cancel" on step 1 or in the goal flow (RD-15).
- **`CardCanvas`** hosts a `WebView`:
  - `source={{ html }}` holding `<canvas>`, `CARD_RENDERER_SOURCE`, and a message bridge;
  - `originWhitelist={["about:*"]}`, `javaScriptEnabled`, and `onShouldStartLoadWithRequest` refusing every navigation except the initial `about:blank`;
  - `scrollEnabled={false}`, `pointerEvents="none"`, hidden from accessibility;
  - a wrapping `View` with `accessible`, `accessibilityRole="image"`, and `accessibilityLabel={cardSummary(...)}`.
- **Bridge** (JSON both ways; every message carries an `id`):
  - RN → web: `init {fonts: {400,500,600: base64 ttf}, mark: base64 png}`, `draw {lines, style, photo: base64 jpeg | null}`, `export {format, quality}`.
  - web → RN: `ready`, `drawn {id}`, `exported {id, base64}`, `failed {id, stage}`.
- **Fonts** come from the already-bundled `@expo-google-fonts/inter` TTFs via `Asset.fromModule(...).downloadAsync()` and `new File(localUri).base64()`. **Mark:** `assets/splash-icon.png` (the same glyph as the web mark), read the same way.
- **Photo** (only when `hasScreenshotModules()`, the existing guard):
  - `ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, exif: false })`;
  - `ImageManipulator.manipulate(uri).resize(coverResize(w, h))` → `saveAsync({ format: JPEG, compress: 0.9, base64: true })`;
  - the picker copy and the manipulated file are deleted at once (`deleteLocalImage`), and only the base64 string stays in screen state.
- **Share:**
  1. `refresh` (refetch the source and compare with `sameCardContent`);
  2. `export`;
  3. `new File(Paths.cache, "progress-cards", cardFileName(...)).write(base64, { encoding: "base64" })`;
  4. `Share.share({ url: file.uri }, { excludedActivityTypes: ["com.apple.UIKit.activity.SaveToCameraRoll"] })`;
  5. delete the file in `finally`. The directory is swept on composer mount.
  - `dismissedAction` is silent. `sharedAction` → `haptic.success()`.

### 7.3 Forms and validation

There is no form submission. Switch values are booleans. A style value outside `CARD_STYLES` is impossible on the client and never sent to the server.

### 7.4 User guidance

**Tour.** No tour step (design §13). The guidance ticket confirms this with `overload-onboarding` and records the reason.

**Release note** in the shared registry: id `2026-12-04-progress-cards`, title "Progress cards", significant: true. Body:

> Turn a reached goal or a set you're proud of into an image for your story. Open a reached goal or a finished workout and choose Share achievement or Share a set. You pick what's on it; your name stays off unless you add it.

### 7.5 Client scope and platform impact

**Both clients.** The shared package holds contracts, content, words, the renderer, and its generated source. The API has three read-only GETs. The web UI is W1–W4. The mobile UI is M1–M3. There is no admin surface.

## 8. Shared package (`packages/shared/src/cards/`)

| Module | Exports | Rules |
| --- | --- | --- |
| `contracts/cards.ts` | §13 DTOs | Types only |
| `cards/content.ts` | `CARD_STYLES`, `CardStyle`, `CardSelection`, `CARD_DEFAULT_SELECTION`, `cardLines`, `cardSummary`, `sameCardContent`, `formatCardDate`, `cardFileName`, `cardExportFormat`, `coverResize` | Imports only `formatWeightLbs` and shared types. No identifiers, ids, gym, RIR, or plan fields are read by `cardLines` (enforced by the types it accepts, §13). |
| `cards/copy.ts` | `CARD_COPY` (design §3 words) | — |
| `cards/render.ts` | `CARD_WIDTH = 1080`, `CARD_HEIGHT = 1920`, `CARD_SAFE`, `CARD_PALETTE`, `Card2D` (minimal context interface), `drawProgressCard` | **No runtime imports** (type imports only), so it transpiles to a standalone script. No DOM lib types. |
| `cards/render-source.generated.ts` | `CARD_RENDERER_SOURCE: string` | Generated by `npm run cards:renderer` (TypeScript `transpileModule`, ES2019, exports stripped, wrapped as `globalThis.__overloadCards = { drawProgressCard }`). A unit test regenerates it and fails if the committed file differs. |

**Renderer behavior (design §4 in code).** All of the following are drawn in this order:

1. **Background.** The style background, or for Photo: the photo cover-fit and centered, then the scrim.
2. **Branding.** The mark (64 px) and "Overload" at (96, 240).
3. **Bottom-anchored block,** inside the safe area:
   - the eyebrow;
   - the name, wrapped by measured words to ≤3 lines, stepping 72 → 56 px, with the last line ellipsized at 56;
   - the result, one line, stepping from 168 to 96 px until `measureText ≤ 888`;
   - the second line;
   - the divider and the meta line (ellipsized), only when the meta line is non-empty.
4. **Fonts.** `"${weight} ${size}px ${family}"`, with the tabular-figures feature on where supported (`ctx.fontVariantNumeric`, ignored if absent).

The renderer never reads anything but `lines`, `style`, and `assets`.

**Words.** The goal result is `formatGoalTarget(targetWeightLbs, targetReps)` ("315 lb × 1"), the existing formatter. A set result is `${formatWeightLbs(w)} lb × ${reps}`, or `${reps} reps` when the weight is null (reps 1 → "1 rep"). The achieved line is `Reached with ${formatWeightLbs} lb × ${reps}`. Dates use `formatCardDate(iso)` = "Nov 30, 2026" (en-US, UTC, on an ISO calendar date).

## 9. Authorization and access control

| Resource | Read | Create / Update / Delete |
| --- | --- | --- |
| Goal card source | Acting account only, via `account.db.goal.findUnique` (scoped); another account's or a malformed id → `not_found` | none |
| Set card source | `account.db.loggedSet.findUnique` (scoped) → its session → `getLoggedWorkoutDetail(account, …)` (scoped) | none |
| Workout card sets | `getLoggedWorkoutDetail(account, id)` | none |
| Identity | `account.db.profile.findUnique({ where: { userId: account.userId } })`, own profile only | none |

- **Capability: Free.** No capability check and no entitlement read.
- **Mobile:** the account comes from the verified bearer token (`mobileRoute`). **Web:** from `requireAccount()`.
- No id from the client is trusted beyond being looked up through the scoped client.
- A suspended account is refused by the existing pipeline and guards.
- No endpoint is public. All three are registered `auth: "account"`.

## 10. Storage model

Not touched. Photos and images are never uploaded (RD-2). The only file the feature writes is a temporary iPhone cache file holding the finished image during a share. It is deleted when the share sheet closes, and the folder is swept on the next composer open.

## 11. Server functions and API surface

**Read module `src/lib/cards/sources.ts`** (`server-only`, read-only):

```ts
type CardSourceResult<T> =
  | { kind: "ok"; source: T }
  | { kind: "not_found" }
  | { kind: "not_eligible"; reason: "goal_not_reached" | "workout_not_finished" };

getGoalCardSource(account: Account, goalId: string): Promise<CardSourceResult<GoalCardSourceDto>>;
getSetCardSource(account: Account, loggedSetId: string): Promise<CardSourceResult<SetCardSourceDto>>;
getWorkoutCardSets(account: Account, loggedSessionId: string): Promise<CardSourceResult<WorkoutCardSetsDto>>;
```

- Malformed ids return `not_found` (`isUuid`).
- `getSetCardSource` builds from `getWorkoutCardSets`, so a set and the picker can never disagree.
- An empty finished workout returns `ok` with `exercises: []`.

**Web server action** `refreshCardSourceAction({ kind: "goal" | "set", id }): Promise<ActionResult<CardSourceDto>>`:
- `requireAccount()`, then the matching read;
- `not_found` → `{ code: "not_found", message: "This result isn't available anymore." }`;
- `not_eligible` → `invalid_state_transition` with the design's sentence.

**Mobile API (`/api/mobile/v1`).** All three are Free, GET, idempotent, version-gated by the pipeline, and have no pagination (a workout is bounded by the existing 30-exercise and 20-set limits).

| Id | Method + path | 200 | Errors |
| --- | --- | --- | --- |
| C1 | `GET /cards/goals/{goalId}` | `GoalCardSourceDto` | 404 `not_found`; 400 `invalid_state_transition` (not reached) |
| C2 | `GET /cards/sets/{loggedSetId}` | `SetCardSourceDto` | 404; 400 (workout not finished) |
| C3 | `GET /cards/workouts/{loggedSessionId}` | `WorkoutCardSetsDto` | 404; 400 (not finished) |

- These are additive routes. An older app never calls them, and no existing response changes. The minimum app version is unchanged.
- All three are added to `tests/support/mobile-endpoints.ts` (`auth: "account"`) and get isolation cases.

## 12. Validation rules

| Input | Validation | Error |
| --- | --- | --- |
| `goalId`, `loggedSetId`, `loggedSessionId` | UUID, owned by the acting account | `not_found` (same body for malformed, missing, and another account's) |
| Goal state | completed | `invalid_state_transition` |
| Workout state | `complete` | `invalid_state_transition` |
| `refreshCardSourceAction.kind` | `"goal" \| "set"` | `validation_error` |
| Photo (iPhone) | the picker returned an image; manipulation succeeded | client-side "Photo failed" (no server) |
| Photo (web) | `createImageBitmap` succeeds | client-side "Photo failed" |

## 13. UI data contracts (`@overload/shared/contracts/cards`)

```ts
/** The acting account's own public profile fields (27B). Never first/last name or email. */
export type CardIdentityDto = { displayName: string | null; username: string | null };

export type GoalCardSourceDto = {
  kind: "goal";
  goalId: string;               // navigation / re-read only; never drawn
  exerciseName: string;          // archived exercises keep their name
  targetWeightLbs: number;
  targetReps: number;
  achieved: { weightLbs: number; reps: number } | null;
  reachedOnIso: string;          // YYYY-MM-DD, completion date in the account's tz
  identity: CardIdentityDto;
};

export type SetCardSourceDto = {
  kind: "set";
  loggedSetId: string;           // never drawn
  loggedSessionId: string;       // never drawn (back link)
  exerciseName: string;          // the performed exercise
  weightLbs: number | null;      // null = bodyweight (reps only)
  reps: number;
  performedOnIso: string;        // History's date for this workout
  identity: CardIdentityDto;
};

export type CardSourceDto = GoalCardSourceDto | SetCardSourceDto;

export type WorkoutCardSetsDto = {
  loggedSessionId: string;
  title: string;                 // History's workout name (back link only; never drawn)
  dateIso: string;
  exercises: {
    loggedExerciseId: string;
    exerciseName: string;
    sets: { loggedSetId: string; setNumber: number; weightLbs: number | null; reps: number }[];
  }[];                           // exercises with ≥1 set, in workout order
  identity: CardIdentityDto;
};

/** What cardLines produces — the ONLY input to drawing and to the accessible summary. */
export type CardLines = {
  eyebrow: string; name: string; result: string;
  second: string | null; meta: string | null; branding: boolean;
};
```

`cardLines(source, selection)`:
- reads only `kind`, `exerciseName`, target, achieved, weight, reps, the date, and identity;
- includes identity only when its switch is on **and** the value is non-null;
- includes the achieved line only when `selection.achieved && source.achieved`.

## 14. Testing strategy

**1. Isolation (adversarial, first).**

GIVEN accounts A and B, each with a reached goal and a finished workout:
- WHEN B calls C1/C2/C3, the web pages, and `refreshCardSourceAction` with A's ids, THEN each answers exactly as for a random UUID (same status, same body).
- A malformed id → 404.
- No token → 401.
- A suspended account → 403.

The three endpoints sit in the endpoint registry, so `mobile-api-guards` and the isolation-coverage check fail if one is unlisted or untested. The public endpoint set is unchanged.

**2. Integrity.**
- GIVEN fingerprints of every row in `goals`, `logged_sessions`, `logged_exercises`, `logged_sets`, `gym_exercise_baselines`, `mesocycles`, and `profiles`, WHEN all reads, endpoints, and the refresh action run (success, not eligible, not found, and the cross-account cases), THEN the fingerprints are unchanged.
- A static guard: `src/lib/cards/**`, `src/app/(app)/cards/**`, the card routes, and `src/components/cards/**` contain no `.create(`, `.update`, `.upsert(`, `.delete`, `$executeRaw`, `reconcileGoalCompletions`, or imports of a write module.

**3. Accuracy (integration).**
- A completed goal → its target, the earliest reaching performance, and its completion date in the account's tz (including a tz where UTC is the next day).
- A goal completed at creation → the achieved set predates creation (allowed).
- A goal whose reaching set was later corrected below the target → `achieved: null`, and the source is still `ok`.
- A manually archived goal and an active goal → `not_eligible`.
- A machine goal → measured at its gym only (via `goalPerformances`).
- Set cards:
  - the selected set's values and History's date (planned, Wing-It, moved by OVE-240);
  - a swap shows the performed exercise;
  - an archived exercise shows its name;
  - a bodyweight set → `weightLbs: null`;
  - an in-progress workout → `not_eligible`;
  - after `editLoggedSet`, a new read returns the edited values.

**4. Content and privacy (unit, shared).**
- `cardLines`:
  - the defaults exclude identity;
  - every switch combination yields only the expected strings;
  - identity appears only when switched on and present;
  - the meta line order is fixed.
- A property test over random sources and selections, with planted sentinel strings in every non-drawn field (`goalId`, `loggedSetId`, `title`, and an email-like display name only when selected): no sentinel ever appears in `CardLines` or `cardSummary` unless selected.
- There is never "PR", "record", "best", "%", or "e1RM" in any line.
- Bodyweight: "12 reps" + "Bodyweight"; 1 rep → "1 rep".
- Weights use `formatWeightLbs` (two decimals, no trailing zeros).
- `cardFileName` contains only `overload-{goal|set}-{date}.{png|jpg}`.

**5. Rendering (unit, shared, with a recording `Card2D` fake).**
- The recorded `fillText` calls equal `cardLines` (nothing else is drawn as text).
- Branding off → no mark and no wordmark.
- Long names wrap to ≤3 lines and stay inside x 96–984 and y 240–1640.
- The result shrinks to fit 888 px.
- Photo style draws the image, then the scrim, then the text.
- Dark and Light never draw an image other than the mark.
- `CARD_RENDERER_SOURCE` equals a fresh transpile of `render.ts`, and evaluating it in a sandbox exposes `drawProgressCard`, producing the same recording as the module.

**6. Web UI (Playwright against a production build, overload-dev accounts).**
- W1 and W2 buttons appear only for a reached goal and a finished workout.
- W3 lists the sets.
- W4 redraws on a toggle.
- **Download** produces a valid PNG (magic bytes, 1080 × 1920) and a JPEG for Photo (with a fixture photo carrying EXIF GPS → the downloaded file has no EXIF/GPS segment).
- Changed-since-opened: edit the set in another tab, press Download → the Alert, then the next download has the new value.
- Free account passes.

**7. Mobile (jest).**
- Entry visibility rules.
- The modal steps (goal, workout → set).
- The bridge protocol (init/draw/export, a failed stage → the Render failed banner, retry).
- The share flow: the refresh → export → write → `Share.share` order; dismiss is silent; the file is deleted on success, dismiss, and error.
- The changed banner.
- The picker: canceled, denied, and failed states, and Photo hidden without the modules.
- Accessibility labels and the summary.

**8. Regression.** The full web unit, integration, and mobile suites. The existing History, Goals, sharing, and logging tests stay green. The runtime fingerprint is unchanged.

## 15. Acceptance criteria

- [ ] A reached goal offers Share achievement (web + iPhone); an active or manually archived goal never does.
- [ ] A finished workout with saved sets offers Share a set; an in-progress workout never does.
- [ ] The goal card shows the exercise, target, optional achieved set, and completion date from authorized records only.
- [ ] The set card shows the exercise, weight in lb × reps (or reps and "Bodyweight"), and History's date.
- [ ] Display name and username are off by default and appear only when switched on; nothing else identifying can appear.
- [ ] Dark, Light, and Photo styles work; a card works without a photo; no photo is uploaded or stored.
- [ ] The iPhone sends the image to the iOS share sheet; cancel is silent.
- [ ] The web downloads a valid image; browser share is offered only where supported.
- [ ] The export is the preview's pixels: one renderer on both clients, and a re-read before export.
- [ ] Another account's ids are indistinguishable from missing ones on every path.
- [ ] No training, goal, baseline, or profile row changes during preview, export, failure, or cancel.
- [ ] Free accounts have full access.
- [ ] The release note is present; existing features pass their suites.

## 16. Explicit non-goals

- ❌ Social feeds, following, comments, likes, leaderboards. **Permanent.**
- ❌ Posting via a social API; automatic posting. **Permanent.**
- ❌ AI captions or images; program generation or coaching. **Permanent.**
- ❌ Stored cards, galleries, photo libraries, public image or card endpoints. **Permanent for this feature.**
- ❌ PR detection, new goal or progression formulas. **Permanent for this feature.**
- ❌ More formats, photo editing, Save Image on iPhone, cardio and body cards. **Deferred.**

## 17. Resolved Decisions

| # | Decision | Rationale | Authority |
| --- | --- | --- | --- |
| RD-1 | Two categories only; a set card needs a `complete` workout (planned or Wing-It). An in-progress workout gets `invalid_state_transition` and no button. | Owner run prompt, approved decisions 1 and 4 | Run prompt; pitch §18 Q6 |
| RD-2 | Images are composed **on the device**, never on the server (no `next/og`, no upload route). | Photos must not leave the device (approved decision 8; pitch §9.4 "preferred: avoid uploading") | Pitch; CLAUDE.md Storage |
| RD-3 | One renderer, in the shared package, over a minimal `Card2D` interface. The iPhone runs it as generated source text in the existing `react-native-webview` canvas. | Identical output on both clients (pitch §14 G) with **no new native module** (WebView is in every build since 21d), so the runtime fingerprint is unchanged and staging gets an OTA | Pitch §15; CLAUDE.md mobile rules; `overload-cross-platform` |
| RD-4 | Eligible goal = `archived` + `archiveReason = completed`. The achieved set = the earliest qualifying performance dated ≤ the completion date that reaches the target, via `goalPerformances` + `computeGoalProgress`. Null if none (shown without the achieved line). | Uses only the existing completion state and goal rule; never invents an achievement; a later correction can't make the card claim a set that no longer meets the target | Approved decision 3; Goals spec R11–R15 |
| RD-5 | Card reads never reconcile goal completions. | Keeps preview and export provably write-free. The goal pages and E3 already reconcile before the button can show. | Approved decision 11 |
| RD-6 | Date on and branding on by default; display name and username off. | Pitch §5 lists the date and branding as card content; approved decision 7 makes only the identity fields off by default; branding is the product's mark, not personal data | Run prompt; pitch §6.1 |
| RD-7 | Identity = the 27B display name and the username only; never first or last name or email; offered only when present. | 27B's public fields are the only identity the lifter typed for others to see | Pitch 27B; CLAUDE.md personal data |
| RD-8 | No gym, RIR, plan, block, or session name; no tags; no other sets; no PR, best, %, or e1RM on any card. | Not in the approved card contents; avoids unselected location and plan data and invented claims | Approved decisions 3, 4, 7 |
| RD-9 | 1080 × 1920 portrait, safe area y 240–1640, x 96–984. PNG for Dark and Light, JPEG q = 0.92 for Photo. | Story format and its overlay chrome; JPEG keeps photo cards small enough for the bridge and destinations | Pitch §6.4; design §4 |
| RD-10 | The photo covers the card, centered, with no pan or zoom. iPhone: picker with `exif: false`, then manipulator resize to cover 1080 × 1920 (JPEG 0.9), with temp files deleted at once. Web: `createImageBitmap` with EXIF orientation, an in-memory object URL, revoked. The canvas export carries no metadata. | No editor (decision 6); metadata dropped by re-encoding (decision 8) | Run prompt; the 21j screenshot precedent |
| RD-11 | The photo-library purpose string is **not** changed in this run. | The system picker (PHPicker) does not prompt, so the string is not shown for this flow. Changing `app.config.ts` moves the runtime fingerprint and needs a native build. The next native build updates it to mention card backgrounds (owner note). | Approved decision 8 (no build for a dev dependency) |
| RD-12 | "Save Image" is excluded from the iPhone share sheet (`excludedActivityTypes`). | Without `NSPhotoLibraryAddUsageDescription`, choosing it crashes the app; adding the key needs a native build. Save to Files, Messages, AirDrop, and Instagram remain. Re-enable after the next build adds the key. | Approved decision 9; Pitch §7 ("a supported image-saving or sharing path") |
| RD-13 | The iPhone writes the image to `Paths.cache/progress-cards/`, shares the file URL through RN core `Share`, and deletes it in `finally`. The folder is swept on open. | The share sheet needs a file. Core `Share` avoids `expo-sharing` (a new native module). | Approved decision 8; existing `export-file.ts` pattern |
| RD-14 | Freshness: the client re-reads the source before every export. If `sameCardContent` is false, it redraws, shows the banner, and exports nothing until pressed again. | Guarantees the export equals what the lifter saw and reflects the latest values (decision 11, failure "record changed") | Pitch §10, §16 I |
| RD-15 | The iPhone composer is one modal route (`progress-card`) with an internal two-step state for the set flow, not a nested stack. | Keeps the modal self-contained and returns exactly to the source; mirrors `share-workout` | `overload-mobile-ui`; existing modal pattern |
| RD-16 | The iPhone style control is the app's JS `SegmentedControl`; the web uses shadcn `ToggleGroup` (added from the existing `radix-ui` package). | No new native module or npm dependency | CLAUDE.md "no new libraries without flagging" |
| RD-17 | iPhone fonts: the already-bundled Inter TTFs read via `expo-asset` (already linked through `expo`), injected as `FontFace`. Web: next/font's Inter via `--font-inter`. | The same typeface on both clients; no new font files. Declaring `expo-asset` in `apps/mobile/package.json` is allowed only if the runtime fingerprint is unchanged (checked in the ticket); otherwise the import is resolved through `expo`'s dependency and the reason recorded. | Brand system (Inter only) |
| RD-18 | No tour step; one significant release note. | The entry points are contextual, and most accounts have no reached goal yet | `overload-onboarding`; design §13 |
| RD-19 | Card constants (size, safe area, palette, JPEG quality) live in `packages/shared/src/cards/render.ts` and `content.ts`, not `method-note.md`. | No later pitch consumes them, and they are not training constants | CLAUDE.md (method-note is for constants a later pitch consumes) |
| RD-20 | Error mapping: not eligible → `invalid_state_transition` (400 on mobile, as the existing table maps it); not found → 404. | Existing codes; the lifter's own record may say "not reached" without leaking anything cross-account | `contracts/errors.ts`; api-conventions |
| RD-21 | The web `/cards/*` pages are full pages, not dialogs; the selections are not persisted (a reload resets them). | Real URLs, back behavior, no storage | Design §7; approved decision 11 |
| RD-22 | Two pinned guards gain one exact entry each (OVE-296). `invariant-guards` (Goals: no "achievement" gamification words) ignores only `CARD_COPY.shareAchievement(Hint)`. `deliberate-absences` lists the composer's photo `type="file"` input. The Storage and upload pin is unchanged. | The pitch (§133) names the reached-goal action "Share achievement". The photo input is not an upload: it decodes on the device, and `cards-guards` forbids Storage, the raw client, and uploads in card code. | Pitch §133, RD-2, RD-10; CLAUDE.md (no new upload kinds) |
| RD-23 | The iPhone bridge sends the photo as its own `photo` message (once per photo), and `draw` carries only `{lines, style}`. Init, photo, and draw are answered `done {id}`; export is answered `exported {id, base64}`; any failure is `failed {id, stage}`. The page runs requests one at a time, in order. `expo-asset` is declared in `apps/mobile/package.json` (a one-line lockfile change), because the iOS runtime fingerprint stayed `2e4a65d9cd` with it (OVE-297). | A photo is about 1 MB of base64, so resending it on every switch toggle would slow each redraw. The ordered queue keeps an export behind the latest drawing. | §7.2 (protocol detail); RD-17 (the fingerprint condition) |
| RD-24 | Review of PR #414 (all 8 findings fixed). **Web:** when the browser refuses `navigator.share` after the re-read (`NotAllowedError`, Safari's expired click), the encoded file is kept and the lifter is asked to choose Share… again (`CARD_COPY.shareReady`). That next click shares it at once, and any change to the card discards it. A failed drawing disables export until Try again redraws. **iPhone:** card reads don't refetch on focus or reconnect, and a loaded composer is never replaced by a refetch error. A reloaded web view settles the old page's requests. The style is fixed while preparing. An ineligible source at Share shows its own words. Identity switches use trimmed values. **Shared:** `ellipsize` cuts by code point. | The re-read must stay before every export (RD-14), and Safari only allows `navigator.share` straight from a click. A second click is the honest fallback; nothing exports without a re-read except within those few seconds. The rest are correctness fixes. | `/review` on PR #414; `/overload-review-audit` (all VALID and IN_SCOPE) |
| RD-25 | Three templates (Classic, Spotlight, Panel), chosen independently from the background. Classic is the shipped layout; Spotlight is centered around the figure; Panel puts all text in a bottom panel and leaves the top clear for media. | They differ in composition, hierarchy, and treatment, and each suits a background (Classic for Dark and Light, Spotlight for a big number, Panel for photos and videos). Three meet the requirement without a design library. | Owner R1 §1C; design §16.4 |
| RD-26 | `CardStyle` becomes `CardBackground` (dark, light, photo, video), and the template is a separate choice. Defaults: Classic on Dark. | A template must work on every background, so they are two axes. The defaults keep the shipped look. | Owner R1 §1C; design §16.5 |
| RD-27 | Branding is mandatory: the switch and `CardSelection.branding` are removed, and each template places the lockup itself (Classic top-left, Spotlight centered at the floor, Panel inside the panel), readable on media through scrims, panel fills, and a text shadow. No paid removal. | Owner R1 §1D. Integrated, not a watermark. | Owner R1 §1D; design §16.6 |
| RD-28 | One overlay for video, drawn by the same renderer: `background = "video"` draws the scrims, text, and lockup on a transparent canvas, and each client composites that overlay over every frame. | The video carries exactly the preview's text, from `cardLines`, with no second layout implementation. | RD-3; owner R1 §1F |
| RD-29 | Video output: 1080 × 1920, 30 fps, at most 30 s (the first 30 s of a longer clip), at least 1 s, input ≤ 1 GB, and **silent**. iPhone: MP4 (H.264) through AVFoundation. Web: MP4 where `MediaRecorder` supports it, otherwise WebM. | The story size and length most apps accept, reliable to encode on a phone. Silence avoids recording other people's voices and music in a gym, and the web's canvas recording has no audio anyway, so both clients match. | Owner R1 §1F ("reasonable, documented limits"); design §16.7 |
| RD-30 | Any frame shape is cover-fit and centered (no stretch, no letterbox), the same rule as photos (RD-10), after applying the track's orientation. | Predictable, matches photos, and verified by the harness for rotated portrait, landscape, and 4K-sized inputs. | Owner R1 §1F; RD-10 |
| RD-31 | iPhone capture uses the system camera (`UIImagePickerController` via `expo-image-picker`, photo or video, 30 s cap) and the system photo picker (no library permission). The strings are: camera "Overload uses the camera only when you take a photo or video for a progress card."; microphone "The camera asks for the microphone when you record a video. Overload makes card videos without sound."; photos "Overload opens your photos only when you choose a screenshot for feedback or a photo or video for a progress card." | Native, familiar, and no custom camera UI. iOS requires the microphone string for video capture even though the export is silent. | Owner R1 §1E; `overload-mobile-ui` |
| RD-32 | `NSPhotoLibraryAddUsageDescription` ("Overload saves a progress card to your photos only when you choose Save Image or Save Video.") is added, and the Save to Camera Roll exclusion is removed for builds that have it. This supersedes RD-11 and RD-12. | The native build that R1 needs anyway makes it possible. | RD-12 follow-up; owner R1 §1E |
| RD-33 | The iPhone video compositor is a local Expo module (`apps/mobile/modules/overload-card-video`, Swift, AVFoundation + Core Image), and the preview player is `expo-video`. No FFmpeg, no cloud service. | AVFoundation is the platform's own encoder: small, fast, hardware-accelerated, and on-device. FFmpeg kits are large, and the community one was retired in 2025. `expo-video` is the SDK's supported player. | Owner R1 §2 (no new infrastructure service); `overload-cross-platform` |
| RD-34 | Native capability is detected at runtime: `cardMediaSupport()` checks for the module. A build without it keeps Photo from the library and shows no camera or video options. A staging OTA is published only for the new build's runtime (the update script refuses others). | An older Overload Dev build attached to Metro must not crash on a missing permission string or module. OTAs can't add native code. | Owner R1 §5; memory of the update script's fingerprint check |
| RD-35 | The web composes and exports video in the browser: a canvas draws each frame plus the overlay, recorded by `MediaRecorder` from `captureStream(30)` in real time. No WebCodecs or muxing dependency. | Works in Safari and Chrome today with no new library. Real time (≤ 30 s) is acceptable, and the UI says to keep the tab open. | Owner R1 §1F.9; CLAUDE.md (no unflagged libraries) |
| RD-36 | Entry points: one share icon per screen (History workout: a menu with structure and set card; goal: the composer), plus a per-set path (iPhone: Edit set's "Share as card" for a finished workout from History; web: a card icon on each finished set row). | Icon-led and contextual, fewer large buttons, and Pitch 27's structure share kept. Edit set already is "the selected set" on the iPhone, so no new gesture is needed. | Owner R1 §1A; design §16.2 |
| RD-37 | The iPhone template carousel is a paging `ScrollView` of the templates. The settled page holds the live canvas (and video), and the neighbours are snapshots from the same renderer (`snapshots` bridge request). It is one VoiceOver adjustable element. | A real swipe feel with one web view, and pixel-true neighbours. | Owner R1 §1B; design §16.3 |
| RD-38 | Details are toggle chips on both clients, and the identity chips appear only when the profile has a value and start off. | Compact and recognizable, with RD-6 and RD-7 unchanged. | Owner R1 §1B, §1G |
| RD-39 | Every export re-reads first (RD-14). For video, the re-read happens before encoding starts, so a changed source never costs a full encode. | Accuracy, and wasted work avoided. | RD-14; owner R1 §1G |
| RD-40 | Temporary media lives only in `Paths.cache/progress-cards/`, plus the picker's own copy, which is deleted when it's replaced, removed, or the composer closes. The overlay and output are deleted after the share sheet closes or on cancel, and the folder is swept on open. Web media is memory or object URLs, revoked on change and unmount. | No lasting copies and no upload. | RD-13; owner R1 §1E, §1F.10 |
| RD-41 | The video preview is muted and loops the span. With Reduce Motion on, it holds the first frame. | No surprise sound, and it respects the motion setting. | `overload-mobile-ui`; design §16.9 |
| RD-42 | The release note `2026-12-04-progress-cards` (not yet in Production) is rewritten to cover templates and video. Still no tour step. | One note per shipped feature; it must still be re-dated at the release. | RD-18; `overload-onboarding` |
| RD-43 | The macOS harness is the automated proof of the native compositor (the same Swift file). The EAS development build proves that it compiles for iOS. The physical-device camera, export, and share checks are owner checks. | A run can't drive a camera or a share sheet. The same source file on macOS AVFoundation proves the composition logic. | CLAUDE.md verification honesty |
| RD-44 | Web set-row card links pass `?from=workout` so the composer's back link returns to the workout instead of the picker. | Fewer taps back to where the lifter was. | Design §16.2 |
| RD-45 | The web template tiles are a fixed three-column grid, not the preview's horizontal scroll row. | All three fit at 390 px, so nothing hides off-screen and arrow keys still move the radio. Checked in the browser at 390 px and 1280 px. | Implementation (OVE-300); design §16.3 intent |
| RD-46 | The native module also exposes `cameraAvailable()` (`UIImagePickerController.isSourceTypeAvailable(.camera)`, on the main queue). The app calls it before the camera. | `expo-image-picker` sets the camera source without checking, and UIKit raises (the app ends) where there is no camera, as on a simulator or a restricted device. Design §16.5 requires a message there. It changed the runtime fingerprint, so the Overload Dev build was rebuilt. | Design §16.5; `expo-image-picker` iOS source |
| RD-47 | The export's Cancel shows "Cancel" but is spoken as "Cancel making the video" (`cancelExportLabel`). | The composer's header has its own Cancel, which closes the modal. Two controls with one name are ambiguous to VoiceOver. | Design §16.9; `overload-mobile-ui` |
| RD-48 | The iPhone carousel keeps one live canvas, fixed over the settled page, with snapshot images on every page under it. The canvas hides while a page slides. | Moving the canvas between pages would remount its web view (and reload the fonts) on every change. One web view (RD-37) is kept. | RD-37; implementation (OVE-302) |
| RD-49 | The video preview also holds its first frame while a video is being made. Snapshots of a video background draw the overlay over the card's dark (`CARD_PALETTE.dark.background`). | Less work on the device during the export. The theme guard forbids new color literals. | RD-41; `tests/theme.test.ts` |
| RD-50 | The independent R1 review's five findings were fixed before staging, not deferred. The fixes: Share busy from tap to sheet (iPhone), web Cancel after the clip's end settling, detail switches disabled while preparing (web), Cancel during the overlay write, and locked native state. A stale web media pick is also released. | Each could make a wrong or stuck export, or put a switched-off detail on a shared video. The Swift fix changed the fingerprint once more, so the Overload Dev build is `f3cdf8d0`, not `a9256c0b`. | Review (OVE-303); RD-39, RD-40 |
| RD-51 | Spotlight is replaced by a sports-broadcast scoreboard. It has a header with the lockup and a fixed **TRAINING HIGHLIGHT** tag; a blue title slab with the eyebrow and the exercise name in capitals; a board with **WEIGHT** (with "lb" on the same baseline) and **REPS** split by a divider; the second line under a hairline; and a footer with the meta line and three accent bars. `CardLines.figure` becomes `CardLines.stats`. A bodyweight set shows `LOAD · Bodyweight` and `REPS`, so the word appears once. TRAINING HIGHLIGHT is decoration, the same on every card. It is not a new fact, and `cardSummary` is unchanged. | The owner approved this direction and rejected a typographic tweak and a bottom-aligned poster. Splitting the same formatted numbers keeps every value traceable to `result`. | Owner request; design §16.4.1 (OVE-305) |
| RD-52 | Spotlight on Photo and Video keeps the frame visible. Its panels (an opaque slab, and a board at 74 % dark) carry the text, and darkening is limited to a short top fade and a bottom fade below the board. On Dark and Light, three faint accent bands fill the empty middle. No image analysis decides placement. The layout is fixed. | The owner asked for layered translucent panels with the media still visible. Contrast comes from the panels, not from a full-card scrim. | Owner request; design §16.4.1, §16.5 |
| RD-53 | "Update Overload to use the camera and video" is correct behavior: it appears when the running binary lacks the `OverloadCardVideo` module. Build `f3cdf8d0` contains the module; this was verified in its IPA, in `ExpoModulesProvider`, and in the module name on both sides. A development build loads Metro's JavaScript without checking the runtime, so an older Overload Dev binary can run R1 JavaScript and show the note. More → Diagnostics now has a **Native capabilities** section: the build runtime, the JavaScript runtime (from Metro's or the update's manifest), the photo picker, card camera and video, and video playback. When both runtimes are known and differ, it says to install the latest Overload Dev build. The change is JavaScript only, so no new build is needed. | The cause is a device/build state the code cannot fix, so the code makes it visible instead of guessing. The cause on the owner's phone stays **unverified** until Diagnostics is read on it. | OVE-304; evidence in runbook §9 |
| RD-54 | Cards show pounds only ("lb"). The owner's request mentioned kg, but Overload stores and enters every weight in pounds (`weightLbs`), and no unit preference exists. A kg card would need a unit setting the product does not have. | No unit conversion is added in a card refinement. A later pitch that adds units would give `CardStat.unit` a second value. | CLAUDE.md (weights are pounds); spec §4 |
| RD-55 | Compact overlays, from the owner's review on a real iPhone. In all three templates the type and panels shrink about 25–35 % inside the unchanged 1080 × 1920 canvas. On media, the full-card scrim drops to a whisper (8 %, or 6 % for Panel). Classic and Spotlight darken only from just above their text block to the bottom, plus a top fade behind the lockup (55 % held to y 330, clear by y 460; the independent review found the first 340 px fade left the wordmark at 1.6 : 1 on a white frame). No canvas text is under 22 px. Sizes are named constants (`CLASSIC`, `SPOTLIGHT_SIZE`, `PANEL`), and tests pin the reduction against R1. | The owner approved all three designs, but the overlays hid the photo. Shrinking the graphics, not the canvas, keeps exports at story size. Local fades keep text contrast at 4.5 : 1 or better on a white frame, and the wordmark above 3 : 1; tests compute both from the drawn gradients. | Owner feedback 2026-12-05; design §16.4.2 (OVE-306) |
| RD-56 | Camera and video were unavailable because the installed Overload Dev binary is pre-R1. The owner's Diagnostics read build runtime `2e4a65d9cd` (builds `c22ac9a0` and `f4c6f802`), photo picker Available, card camera and video missing, with R1 JavaScript from Metro. Development builds now `autoIncrement` their build number, and Diagnostics shows **Installed build** (the binary's own version and build number). The owner installs the R3 build (runbook §9.8). | Every dev build was "0.1.0 (1)", so neither the owner nor iOS could tell the binaries apart. A dev client never checks that Metro's JavaScript matches the binary. | Owner's Diagnostics 2026-12-05; OVE-307 |
| RD-57 | Media framing: `CardFraming = {mode: "fill" \| "fit", zoom, x, y, flip}`. Zoom is 1–4× of Fill's or Fit's own size. `x` and `y` are card pixels from center, clamped to the overhang, so Fill never shows an empty edge and Fit never leaves the card. Fit shows `CARD_FIT_BACKDROP` (`#0b0b0c`). Flip mirrors the media only. Switching mode re-centres at 1× and keeps the flip. Reset restores the default. One placement rule (`placeCardMedia` in render.ts, mirrored in `CardVideoComposer.swift`) frames the photo export, web video frames, and iPhone video frames. `framing-fixtures.json` is checked by both the web unit tests and the Swift harness. | Owner-approved controls (2026-12-05). One rule in two languages, pinned by shared fixtures, keeps preview and export identical. Supersedes "no pan or zoom" in RD-10 and RD-30 for these controls only. | Owner R3 §2; RD-10, RD-30 |
| RD-58 | Framing is client state per composer: the same across templates, reset when new media is chosen, and cleared when media is removed. It is never sent or stored. The video overlay ignores it, because the compositor frames the clip. | Simple and private; matches the "nothing stored" model (RD-2). | Owner R3 §4; RD-2 |
| RD-59 | iPhone Adjust mode: an **Adjust** chip beside the media chip. In the mode, the card takes one-finger drag and two-finger pinch about the fingers (React Native `PanResponder`, no new library). The template pager and the screen's scroll pause. A toolbar of Fill/Fit, Flip, Reset, and Done replaces Share. VoiceOver gets an adjustable zoom plus four move actions. Web: an **Adjust** panel with pointer drag, two-finger pinch, Ctrl/⌘-wheel, a 100–400 % slider, keyboard arrows and +/−, Fill/Fit, Flip, Reset, and Done. | Familiar photo-editor patterns. Pausing the carousel is how the gestures never fight template swiping. No new dependency is needed for two-finger gestures. | Owner R3 §2–§3; CLAUDE.md (no new libraries without a decision) |
| RD-60 | A picked iPhone photo keeps twice the size that covers the card (`CARD_PHOTO_DETAIL = 2`, never upscaled), so a 2× zoom stays at native sharpness. | The R1 resize to exactly cover made any zoom soft. Twice the cover size is about a 12 MP photo's own size. | RD-10; owner R3 §2 |
| RD-61 | The native module's `videoInfo(uri)` returns the clip's displayed size (track orientation applied) and its length. The iPhone preview places its `VideoView` with `placeCardMedia` on those numbers, so the preview frames exactly what `exportVideo` frames. `exportVideo` takes `framing`; when it is absent (older JavaScript), the clip is Filled and centered. | The picker's reported size can differ from the oriented track. The export reads the oriented track, so the preview must use the same size. | RD-30, RD-33 |
| RD-62 | While adjusting a photo on the iPhone, the web-view canvas redraws with only the latest framing in flight (the coalesced draws), so the preview stays the exported pixels. The video preview is a native view and moves without redrawing the overlay. | Exact preview/export equivalence for photos without a second drawing path. | RD-3, RD-28 |
| RD-63 | R3 changes native code (Swift framing, `videoInfo`), so it needs a new staging Overload Dev build with every card capability (camera, picker, `expo-video`, the compositor, and add-to-Photos). The staging update is published only for that build's runtime. Older dev builds receive nothing. | An over-the-air update can't add native code, and an incompatible update must never reach an older binary. | RD-50, RD-53; owner R3 §6 |
| RD-64 | Review fixes (R3). On the iPhone, the composer sheet can't be swiped away while adjusting. Video Adjust is offered only when the installed module can frame the export (`videoInfo` present); an older binary keeps photo Adjust only. A picked photo keeps at most 4096 × 4096 pixels, in its own shape and never below its cover size. On the web, closing Adjust drops any finger still down, and the preview is an `application` region while adjusting. | Each closes a way the preview and the export could differ, or a gesture could go astray: a downward drag closing the sheet, an R1 binary ignoring the framing, a panorama overflowing iOS's web-view canvas, or a stale finger turning a drag into a pinch. | Independent review; RD-53, RD-57, RD-60 |
| RD-65 | **Gesture ownership (iPhone).** The composer is a **full-screen modal** (`presentation: "fullScreenModal"`), so no sheet can drag, bounce, or dismiss. While adjusting, the screen's `ScrollView` and the template pager have `scrollEnabled={false}`, and the framing surface keeps the touch responder (`onResponderTerminationRequest → false`). The gesture stays on React Native's responder system: `react-native-gesture-handler` and Reanimated are in build 0.1.0 (2) but aren't needed. | The owner's two-finger gesture was cut off and the sheet moved, because UIKit's sheet pan competes with any in-sheet gesture and can cancel its touches. A full-screen modal removes that pan entirely, without native code. A gesture library adds a root view and native setup but no capability this gesture needs. | Owner R4 §1; RD-59, RD-64 |
| RD-66 | **One continuous pinch and pan.** `framingFromPointers` zooms by the ratio of the finger spread about the starting midpoint, then pans by the midpoint's travel. Every touch move computes from the gesture's start, so pinch and pan are simultaneous and never accumulate error. A finger added or lifted re-anchors the gesture at the current framing and fingers, so nothing jumps. Bounds are `clampCardFraming`'s (RD-57). Each move updates a **live framing** that only the media layers read. The composer's state (the state line, the toolbar, and the exports) takes the framing when the fingers lift. | Smoothness: a move touches only the media layer, never the card's graphics or the whole screen. Determinism: one pure function, tested, shared with the web. | Owner R4 §1; RD-57, RD-59 |
| RD-67 | **Template-switch flicker: cause and fix.** Cause (R1–R3): one live canvas sat over the pager. It was hidden while a page slid, and JPEG snapshots stood in for every page. When a swipe settled, the canvas reappeared still showing the previous template until the web view redrew the new one. Snapshots were missing (blank cards) after any change, and in Video mode the playing clip vanished while sliding. Fix: one web view spans the pager's pages with **a canvas per template**, each drawing its template's graphics. The media is a layer under every page: a photo as an `<img>` in the web view, placed by `placeCardMedia` with CSS, and a video as an expo-video `VideoView` per page, all sharing one player. A swipe moves finished cards; settling sends nothing to the web view. The graphics are drawn only when their content changes (lines, background, or position), never for the template or the framing. Exports draw the whole card fresh in an off-screen canvas. | It removes the stand-ins, the late redraw, and the hide-and-show, rather than masking them. Sharing one player keeps the clip playing, without a restart, across templates. | Owner R4 §2; RD-37, RD-62 (superseded for the iPhone preview) |
| RD-68 | **Position model.** `CardPosition` is one of nine values: `top`, `middle`, or `bottom`, crossed with `left`, `center`, or `right`. `CardDesign.position?` holds it, and an absent position means the template's default: Classic `bottom-left`, Spotlight `bottom-left`, Panel `bottom-center`. Every default draws exactly what R3 drew. Position is composer state, `null` until the lifter picks a cell. Once picked, it holds across templates and media changes. It is never sent or stored. | The defaults keep the approved looks pixel for pixel, and one choice that carries across templates is what "compare templates" needs. | Owner R4 §3; RD-2, RD-58 |
| RD-69 | **Per-template placement.** Classic: the text block's rows align with the column (left at the safe left, centered, or right at the safe right), and the rule keeps the safe width. Vertically, the block's bottom sits at the safe bottom; its top at the top of the region below the lockup (`CARD_SAFE.top` + lockup + 56 px), or it is centered in that region. The lockup stays top left. Spotlight: the slab and board move together, left edges aligned, within the safe width, between the header rule (+40 px) and the footer (−28 px). The header and footer don't move. Panel: center columns keep the full R3 width (72–1008). The left and right columns fit the content, between 600 px and the full width, flush to 72 or 1008. Vertically it sits within `CARD_SAFE`. | Each template keeps its internal layout and identity, branding stays visible and separate from the block, and nothing can leave the safe area. | Owner R4 §3–§4; RD-25, RD-27, RD-55 |
| RD-70 | **Scrims follow the block** (photo and video). Classic at the bottom: R3's `bottomFade`. At the top: deepest at the card's top (0.70), 0.58 through the block, clear 200 px below. In the middle: a band, clear 200 px above, 0.58 across the block, clear 200 px below. Spotlight at the bottom: R3's gradient. Elsewhere: a footer fade (R3's values at the footer) and a 0.30 band behind the slab and board. Panel: unchanged (its panel carries its own background). | Text keeps at least the R3 contrast wherever it sits, and the frame stays clear elsewhere. | RD-55; owner R4 §3 |
| RD-71 | **The Position control.** A 3 × 3 grid of 44-point (iPhone) or 44-pixel (web) cells. Each cell is a radio button named by its place ("Bottom left"). On the web it is a `radiogroup` with a roving tab stop and two-dimensional arrow keys. The current name shows beside the label. It is hidden in Adjust mode. | One compact, familiar control. Each cell is announced by its place, and the arrow keys mirror the grid. | Owner R4 §3; WAI-ARIA radio group |
| RD-72 | **R4 is JavaScript only.** No Swift, native module, or dependency changes, so the runtime stays `4f0548ab4d9ee727de57f7cd31fbb60741653ad6` and no new build is needed. The staging update is published for that runtime only, after the fingerprint is checked. The iPhone video overlay already carries the position (it is drawn by the shared renderer), and the compositor frames the clip with `placeCardMedia` as before. | An over-the-air update can't add native code, and none is needed. | RD-63; owner R4 §1, §7 |
| RD-73 | **Verification of exports.** Real browser tests (system Chrome, Playwright) cover two pages. The iPhone's own web-view page: the preview, made of the media layer and the per-template canvases, is compared pixel by pixel with its exported image, across positions and templates. The web recorder: a decoded frame of a recorded video is compared with the preview drawing. The Swift harness composites an overlay drawn by the shared renderer at a non-default position, and checks it on the first and last frames of a real export. The WebKit-on-iPhone behaviour, the gestures, and the swipe stay unverified until the owner checks them. | Exports are checked as real pixels, not just state. What can only run on the phone is reported as unverified. | CLAUDE.md verification honesty; owner R4 §6 |
| RD-74 | **R5 root cause and the new limit.** The owner's 47-second card stopped early because R1 exported only the first 30 s (RD-29). The exporter received `maxSeconds: 30` from JavaScript and kept exactly 0:00–0:30, with no frozen or black frames: the Swift harness and a 47-second probe confirm it. The composer had shown the source length. R5 raises the limit to **60 s** on both clients. A clip of 60 s or less is used whole, and the 1 s minimum and 1 GB maximum stay. RD-29 is superseded for length only. | 60 s is one Instagram Story segment, and the installed exporter already handles it (the probe exported 47 s whole when given 60). The fault was the mismatch between what the composer said and what the file held, so R5 fixes that too (RD-76). | Owner R5 report and approval (Option A); RD-29 |
| RD-75 | **Clip model (shared, `cards/video.ts`).** `CardClip = { start, end }` in seconds of the source. `defaultCardClip(seconds)` is `{0, min(seconds, 60)}`. `moveClipEdge(clip, edge, t, seconds)` moves one handle. It quantizes to 0.1 s, except at the source's end, which may be fractional. It stops at the 1 s minimum. Past 60 s it carries the other handle along. `moveClip(clip, delta, seconds)` slides the range inside the source. `clampCardClip` repairs any range, and both clients only ever hold clamped ranges. The clip is composer state: it is never sent or stored, and it resets with new media. | One pure model for both clients and every test: the limits can't drift between the iPhone, the web, and the exporter. | Design §19.1, §19.3; RD-58 |
| RD-76 | **Honest length.** The media chip reads `Video · m:ss` of the **exported** length. One export line (`cardExportLine`) states the range whenever the background is a video: "Exports the whole clip · 0:47", "Exports 0:00.0–1:00.0 of 1:12 · Up to 60 s" (untrimmed longer source), or "Exports 0:12.4–0:52.4 of 1:12". The preview loops exactly `[start, end)`. `firstSeconds` is removed. | The defect was a true number shown for the wrong thing. Every place a length appears now describes the file the lifter will get. | Owner R5 ("never silently truncate", "clearly display which duration will actually export") |
| RD-77 | **Change media.** iPhone: with media chosen, a Media row (label "Photo or video") holds **Change**, then **Adjust** (moved from the Background row) and **Trim**. Change opens the action sheet: Take Photo or Video, Choose from Library, Remove Photo or Video, and Cancel. The media chip in the Background row only selects the media; with no media it still opens the add menu. Web: "Photo or video…" adds; with media it becomes **Change…**, and a new **Remove** button sits beside it. A change keeps the template, details, and position. It resets framing (RD-58) and the clip, closes Adjust and Trim, and makes the new media the background. A cancelled or failed pick changes nothing. Remove returns to Dark. | The old route to replace media was a tap on an already-selected chip, which nobody found. One visible control, with the same words on both clients, keeps the composer open and keeps the lifter's other choices. | Owner R5 (Change media); design §19.2 |
| RD-78 | **Camera at 60 s without a rebuild.** `launchCameraAsync({ videoMaxDuration: 60 })` is an argument that the installed expo-image-picker passes straight to `UIImagePickerController.videoMaximumDuration` (`ImagePickerModule.swift`). Its only limit applies with `allowsEditing`, which cards don't use. It needs no native change and reaches build 1.0.0 (4) over the air. | Verified in the installed module's source, and it matches the export limit, so a recording is never longer than a card can use. | Owner R5 Step 1; expo-image-picker 58 source |
| RD-79 | **Native start time (Step 2).** `OverloadCardVideo` gains:<br>• `exportVideo({ startSeconds })`: exports `[start, start + min(remaining, maxSeconds))`, with the start clamped to the clip;<br>• `videoThumbnails(uri, times, maxWidth, outputDir)`: JPEG frames written by `AVAssetImageGenerator` with the track's orientation applied, `null` for a frame it can't make;<br>• `supportsClipRange()` → `true`.<br>JavaScript offers Trim only when `supportsClipRange` and `videoThumbnails` exist. `exportCardVideo` sends `startSeconds` and `maxSeconds = end − start` there. On a build without them it refuses a non-default clip (`CardVideoFailed`) rather than export a different range. The Swift change changes the fingerprint, so a new staging development build is required (owner-authorized). Production would need a new store build. | An Expo record ignores unknown fields, so an old binary would silently export from 0:00 if given a start. The flag makes that impossible. Thumbnails come from the same module, so no new library (expo-image) is added. | Owner R5 Step 2; RD-34, RD-64 pattern; CLAUDE.md "no new libraries without flagging" |
| RD-80 | **iPhone Trim.** The Trim chip opens Trim mode, like Adjust: the chips are replaced by the readout and the timeline, the scroll and the pager are paused, and the footer is Cancel, Reset, Done.<br>**Timeline.** It spans the source, with eight frames. The handles and the range body use React Native's responder system (RD-65): drag a handle, or drag the body to slide.<br>**Preview.** The video layer loops `[start, end)` from the player's `timeUpdate` every 0.1 s. While dragging it pauses on the moving edge.<br>**Limits.** A haptic selection tick marks a limit. VoiceOver adjusts each handle by 0.5 s.<br>**Frames** are made once per video when Trim first opens, and deleted with it. | It mirrors Adjust, which the owner already approved. Frames once per video keep long sources cheap: 8 frames whatever the length. A 0.1 s tick keeps the loop within about 3 frames of the end. | Design §19.3; RD-65 |
| RD-81 | **Web Trim.**<br>• **Panel.** The Trim button toggles a panel, like the Adjust panel.<br>• **Handles.** They are `role="slider"`: ← and → move 0.5 s, Page Up and Page Down move 5 s, and Home and End go to a limit. Pointer drag on a handle or the range body.<br>• **Frames.** Drawn in the tab from a second, hidden `<video>` on the same object URL, by seeking. They are released with the media.<br>• **Preview.** Loops `[start, end)`.<br>• **Recorder.** Seeks to `start`, records until `currentTime ≥ end`, with progress over `end − start`. | Parity with the iPhone in the same words and rules. Nothing leaves the tab. | Design §19.4; RD-35 |
| RD-82 | **Privacy (R5).**<br>• Frames exist only in the app cache folder `progress-card-frames/` (iPhone) or in tab memory (web). They are deleted when the media changes or is removed, and when the composer closes; the open sweep removes any left over.<br>• The clip range is never sent or stored. No new permission.<br>• Camera recordings remain the picker's cache copy, deleted as before (RD-40). | Trimming adds derived images of the lifter's video, so they get the same lifetime as the video itself. | RD-36, RD-40; CLAUDE.md personal data |
| RD-83 | **Verification (R5).**<br>• **Swift harness:** a 47 s source exports 47 s whole; a 72 s source exports 60 s; a start of 10 s on a 72 s source exports 10–70 s, with content seconds checked frame by frame; thumbnails are made at the requested times with the orientation applied.<br>• **Shared unit tests:** the clip model and the export line.<br>• **iPhone tests:** 47 s and 72 s sources, the chip, the export line, Change, the Trim gating and gestures, and the export arguments.<br>• **Web tests:** the same, plus the recorder's start and stop.<br>• **Unverified:** the iPhone preview's loop accuracy, gesture feel, and frame quality need the owner's device checks. | Measured outputs, not only state. What needs a phone is reported as unverified. | RD-73; CLAUDE.md verification honesty |
| RD-84 | **Delivery (R5).**<br>• **Step 1** is JavaScript only. It is published to the Expo `staging` channel for runtime `4f0548ab…` after the fingerprint check, and reaches the current Overload Dev build.<br>• **Step 2** changes the native module. A new staging development build is made (`eas build --profile development`), then a staging update for its runtime.<br>• **Not done:** no Production merge, OTA, or TestFlight.<br>• **What's New:** the provisional entry is held out of any Production release until a build with trimming ships. | The owner approved two steps on staging only. Older builds stay correct on Step 1 (RD-79). | Owner R5 release boundaries |

## 18. Open questions

None blocking. Owner follow-ups (also in the PR owner notes):
1. ~~At the next native build: add `NSPhotoLibraryAddUsageDescription`…~~ Done in R1 (RD-31, RD-32).
2. Physical-device checks (share sheet destinations, Instagram Story placement, VoiceOver) are unverified until the owner runs the runbook.

## 19. Tickets

These are split by area (`overload-cross-platform`), in dependency order. The Linear ids are recorded in the PR owner notes once created.

1. **OVE-294 — Card sources, contracts, and mobile API.** `contracts/cards.ts`, `cards/content.ts` + `copy.ts`, `src/lib/cards/sources.ts`, C1–C3, `refreshCardSourceAction`, the registry, and the isolation, integrity, and accuracy tests.
2. **OVE-295 — Shared renderer and generated source.** `cards/render.ts`, the generator script, `render-source.generated.ts`, and the recording and parity tests. Blocked by 1 (`CardLines`).
3. **OVE-296 — Web composer and entry points.** W1–W4, `toggle-group`, the download and share, Playwright. Blocked by 1, 2.
4. **OVE-297 — iPhone composer and share sheet.** M1–M3, `CardCanvas`, photo, `Share`, jest. Blocked by 1, 2.
5. **OVE-298 — User guidance and runbook.** Release note, tour decision, `runbook.md`. Blocked by 3, 4.

**R1 tickets (2026-12-05):**
1. **OVE-299:** shared templates, mandatory branding, and video limits.
2. **OVE-300:** web share icons, composer, and video. Blocked by OVE-299.
3. **OVE-301:** iPhone native video module, permissions, and Overload Dev build. Blocked by OVE-299.
4. **OVE-302:** iPhone share icons, carousel, camera, and video cards. Blocked by OVE-299 and OVE-301.
5. **OVE-303:** guidance, runbook, and staging delivery. Blocked by OVE-300 and OVE-302.

## 20. Future considerations

- A later native build re-enables Save Image and updates the purpose strings, with no code change beyond flipping the exclusion constant.
- The `Card2D` renderer can draw other formats (a square post) by adding a layout, without touching sources.
- Cards stay a pure presentation layer. Any future "record" card must reuse an authoritative record rule that exists by then, never one written for cards.

## 21. Refinement R1: templates, video, camera, and icon-led entry points (2026-12-05)

The owner approved R1 after the first version worked on a real iPhone. Design §16 and the preview's "R1" screens are the UI contract. This section is the technical contract, and it wins over §1–§20 where they differ. RD-25 to RD-44 record the decisions.

**Client scope:** web and iPhone.

**Capability:** Free (unchanged). Shares stay user-initiated; nothing is posted automatically.

**What doesn't change:**
- No server change: no schema, migration, route, contract, or mobile API endpoint. The three card reads (C1–C3) and `refreshCardSourceAction` are reused as they are.
- No write to `LoggedSet`, `Goal`, baselines, blocks, or progression.
- Nothing is uploaded, stored, or persisted.
- The cross-account isolation suite already covers C1–C3 and stays green. R1 adds no owned model and no endpoint.

### 21.1 Shared package (`packages/shared/src/cards/`)

`content.ts`:
- `CARD_TEMPLATES = ["classic", "spotlight", "panel"]` and `CardTemplate`. `CARD_DEFAULT_TEMPLATE = "classic"`.
- `CARD_BACKGROUNDS = ["dark", "light", "photo", "video"]` and `CardBackground`. These replace `CARD_STYLES` and `CardStyle`. `CARD_DEFAULT_BACKGROUND = "dark"`.
- `CardSelection` loses `branding`, because branding is mandatory (RD-27). `CARD_DEFAULT_SELECTION = { date: true, achieved: true, displayName: false, username: false }`.
- `CardLines` loses `branding` and gains `stats: CardStat[]`, the Spotlight scoreboard (revised by RD-51; it replaced the first R1 `figure` split):
  - a weighted set: `WEIGHT "225" "lb"`, then `REPS "5"`;
  - a bodyweight set: `LOAD "Bodyweight"` (a word, `word: true`), then `REPS "12"`;
  - a goal: the target, split the same way.

  `stats` is derived from the same numbers and formatters as `result` and is never a new value. `cardSummary` always ends with "Overload".
- `cardImageFormat(background)`: PNG for dark and light, JPEG 0.92 for photo. It is called for the image of a still card, and for the transparent PNG overlay of a video card.
- `cardFileName(source, extension)`, where the extension is `png`, `jpg`, `mp4`, or `webm`.

`video.ts` (new; pure, so both clients and tests share it):

```ts
export const CARD_VIDEO = {
  width: 1080, height: 1920, fps: 30,
  maxSeconds: 30, minSeconds: 1,
  maxBytes: 1024 * 1024 * 1024, // 1 GB
  webBitsPerSecond: 8_000_000,
} as const;

export type CardVideoCheck = "ok" | "too-short" | "too-large";
export function checkCardVideo(input: { seconds: number; bytes: number | null }): CardVideoCheck;
/** Seconds the card uses: the first 30 s at most. */
export function cardVideoSpan(seconds: number): number;
/** "0:24", "1:12" (whole seconds, floor). */
export function formatClipLength(seconds: number): string;
/** The MediaRecorder type to use, best first: MP4/H.264, MP4, WebM VP9, WebM VP8, WebM. */
export function pickRecorderType(isSupported: (mime: string) => boolean):
  { mime: string; extension: "mp4" | "webm" } | null;
```

`render.ts`:
- The signature becomes `drawProgressCard(ctx, lines, { template, background }, assets)`.
- For `background = "video"` it clears the canvas and draws only the template's media scrims, text, and lockup. The result is the **transparent overlay** composited on every frame (RD-28).
- `photo` draws the cover photo under the same scrims. Each template's media scrim follows design §16.5, and text on media gets `shadowColor rgba(0,0,0,0.4)`, `shadowBlur 12`.
- `Card2D` gains the members it now uses: `clearRect`, `beginPath`, `moveTo`, `lineTo`, `arcTo`, `closePath`, `fill`, and optional `shadowColor` and `shadowBlur`. A browser `CanvasRenderingContext2D` already satisfies them, and so does the iPhone web view.
- The generated source is regenerated, and the parity test still applies.

`copy.ts`: the §16.8 words.

### 21.2 Web

**Entry points (design §16.2).**
- `history/[loggedSessionId]/page.tsx`:
  - `WorkoutShareMenu` (client) renders the share icon button and a shadcn `DropdownMenu`.
  - "Share workout structure" runs the existing Pitch 27 flow through a `useShareWorkout(source)` hook extracted from `ShareWorkoutButton`, whose behavior is unchanged.
  - "Share a set as a card" links to `/cards/workout/{id}`.
  - Each set row of a finished workout gets an icon `Link` to `/cards/set/{loggedSetId}?from=workout`; the composer's back link then returns to the workout.
- `goals/[goalId]/page.tsx`: the compact share button.

**Composer.** `progress-card-composer.tsx` is rebuilt around the same state model plus:
- `template`, `background`, and `media`, where `media` is `{ kind: "photo", bitmap } | { kind: "video", url, seconds, bytes }`. The URL is an object URL of the picked file. It is revoked on change and on unmount.
- `drawFailed` and `prepared` keep their earlier meaning (RD-24).
- Template tiles are live mini renders: the same renderer drawing at a 270 × 480 backing size.

**Video preview.** A hidden, muted, looping `<video playsinline>` drives a requestAnimationFrame loop. Each frame draws the video cover-fit, then the cached overlay canvas, onto the preview canvas. The loop seeks to 0 at the 30 s span. The overlay is redrawn only when the lines, template, or background change.

**Video export** (`components/cards/card-video.ts`):
- `recordCardVideo({ video, overlay, seconds, type, onProgress, signal })` draws frames as above onto a 1080 × 1920 canvas. It records `canvas.captureStream(30)` with `MediaRecorder` (type from `pickRecorderType`, `videoBitsPerSecond` 8 Mbps), from 0 to the span, and returns a `Blob`.
- Frames are pumped with `requestVideoFrameCallback` where it exists, otherwise `requestAnimationFrame`.
- Progress is `currentTime / span`. An aborted signal stops the recorder and discards the chunks.
- No browser with MediaRecorder, or no supported type, shows "Couldn't make the video…". Photo and the still templates keep working.
- Download uses an object URL of the blob. Share uses `navigator.share({ files: [File] })` where `canShare` accepts it, with RD-24's two-click fallback.

**Limits on the web:**
- `checkCardVideo` on `file.size` and the decoded duration.
- A file the browser can't decode (a `loadedmetadata` error or timeout) gives "Couldn't use that video".
- Photos keep `createImageBitmap(file, { imageOrientation: "from-image" })`.

### 21.3 iPhone

**Native.**
- **Local Expo module** `apps/mobile/modules/overload-card-video` (`expo-module.config.json`, a podspec, and Swift):
  - `CardVideoComposer.swift` uses AVFoundation and Core Image only. It is compiled and tested on macOS by `apps/mobile/modules/overload-card-video/test/run.sh`.
  - `OverloadCardVideoModule.swift` is the Expo Modules API surface:
    - `exportVideo({ sourceUri, overlayUri, outputUri, maxSeconds, minSeconds }) → { uri, seconds }`;
    - the `onProgress { progress }` event (about 6.7 per second);
    - `cancel()`.
  - Errors are `ERR_CARD_VIDEO_CANCELLED`, `_TOO_SHORT`, `_NO_VIDEO`, `_OVERLAY`, and `_EXPORT`.
- **The compositor:**
  - an `AVMutableComposition` with the video track only (the export is silent, RD-29);
  - the first ≤ 30 s, with the track's `preferredTransform`;
  - `AVMutableVideoComposition(asset:applyingCIFiltersWithHandler:)`, which places each frame cover-centered on 1080 × 1920 and composites the overlay `CIImage` over it;
  - `AVAssetExportSession`, `AVAssetExportPresetHighestQuality`, `.mp4` (H.264), 30 fps, `shouldOptimizeForNetworkUse`.
- **`expo-video` (~58.0.14):** the composer's preview player (`VideoView`, muted, looping the span, `contentFit="cover"`), behind the transparent card web view.
- **`app.config.ts`, both targets:** the `expo-image-picker` plugin sets the camera, microphone, and photos strings (RD-31). `ios.infoPlist.NSPhotoLibraryAddUsageDescription` is added (RD-32).
- **The runtime fingerprint changes.** A new **Overload Dev** build (EAS `development` profile) is required. A staging OTA is published only for the new runtime (RD-34).

**JS.**
- `src/cards/card-media.ts` replaces `card-photo.ts`. `pickCardMedia(from: "camera" | "library")` resolves to:
  - `{ kind: "photo", base64, width, height }` (the existing resize and `exif: false` path);
  - `{ kind: "video", uri, seconds, bytes, width, height }`;
  - or `null` (cancelled), `"denied"`, `"no-camera"`, `"too-short"`, `"too-large"`, or `"failed"`.

  The camera is `launchCameraAsync({ mediaTypes: ["images", "videos"], videoMaxDuration: 30, quality: 1, exif: false })` after `requestCameraPermissionsAsync`. The library is `launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 1, exif: false })`.
- `src/cards/card-video.ts` wraps the module with `requireOptionalNativeModule`. `cardMediaSupport()` returns `{ camera, video }`, both false when the module is missing (an older build). Those builds keep Photo from the library and never see the camera or video options (RD-34).
- **The bridge:**
  - `draw` carries `{ lines, template, background }`;
  - a new `snapshots { templates, width, height }` request draws each template into an offscreen canvas and returns JPEG base64s for the carousel's neighbour pages. Video uses a dark backdrop.
- **`CardCanvas`:**
  - takes `template` and `background`;
  - `exportImage(background)` gives the overlay PNG when `background` is video;
  - renders a `VideoView` under the transparent web view when a video is set;
  - gains `snapshots()`.
- **`ProgressCardScreen`** (design §16.3):
  - a pager over `CARD_TEMPLATES` (horizontal `ScrollView`, `pagingEnabled`). The live canvas shows on the settled page, and snapshot `Image`s on the others;
  - page dots and the name;
  - VoiceOver `adjustable` with increment and decrement actions;
  - the background chips and `ActionSheetIOS` media menu;
  - detail chips (`accessibilityRole="switch"`).
- **Export:**
  - Image: as before, through `shareCardFile`.
  - Video:
    1. re-read;
    2. write the overlay PNG;
    3. `exportVideo` with progress and **Cancel**;
    4. `Share.share({ url })`;
    5. delete the overlay, the output, and (on close) the picked media.
- **`card-share.ts`:** `shareCardFile(file)` handles images and videos. The Save-to-Camera-Roll exclusion is dropped when the module exists, because that build has the add-photos string.
- **Routes:** `progress-card?kind=set&id={loggedSetId}` opens the composer on one set. Edit set (from History, finished workout) links there. `LoggedWorkoutScreen` and `GoalScreen` use `headerActions` with an icon `Button` (`expo-symbols` `square.and.arrow.up`); the workout's opens `ActionSheetIOS`.

### 21.4 Tests (additions)

- **Shared (web unit):**
  - every template × goal and set × each background draws through the recording context with no throw, inside the safe area, and with the lockup on every background (mandatory branding);
  - video draws no opaque background fill;
  - `stats` for weighted, bodyweight, and goal sources (RD-51);
  - `cardSummary` ends with "Overload";
  - `checkCardVideo` boundaries (0.99 s, 1 s, 30 s, 31 s, 1 GB ± 1 byte), `cardVideoSpan`, `formatClipLength`, and `pickRecorderType` order and fallbacks;
  - identity off by default and no branding switch;
  - regenerated-source parity.
- **Web (Playwright, production build, overload-dev):**
  - the share menu, the set-row card link, and the goal button;
  - each template downloads a 1080 × 1920 PNG;
  - a photo exports a JPEG;
  - a portrait and a landscape test video (generated by the macOS harness) export a **playable** video. The check decodes the downloaded file in the browser, confirms the duration and 1080 × 1920 dimensions, samples frames for the lockup and text pixels at the start and the end, and confirms the landscape video is center-cropped;
  - a 40 s clip gives a ≤ 30.5 s output, a too-large file is refused, and Cancel downloads nothing;
  - re-validation redraws on a changed set.
- **Native harness (macOS, `swiftc`):** the compositor on portrait (rotated), landscape, 4K-sized, 40 s, and 0.5 s inputs. It checks the size, codec, silence, duration cap, overlay in the first and last frames, orientation, no stretch, the too-short refusal, and that cancel leaves no file.
- **iPhone (jest):**
  - the carousel changes template and the adjustable actions work;
  - the chips;
  - the media menu: camera, library, remove, and cancel;
  - camera denied (Open Settings), no camera, and an unsupported build hiding the camera and video;
  - photo from the camera;
  - video picked and recorded, too short, too large, and over 30 s ("First 30 s of …");
  - the video export path calls the module with the overlay, shows progress, cancels, shares an `.mp4`, and deletes its files;
  - a module failure shows the error and Try again;
  - re-validation before the video export;
  - Save Image offered only with the module;
  - the entry points: the action sheet, Share as card in Edit set (finished History sets only), and the goal header icon.
- **Guards:**
  - a test pins that `cards/` code on both clients calls no upload or network API besides the two card reads (no `fetch`, `FormData`, or storage client in the card modules);
  - the existing isolation suite and the invariant guards stay green.
- **Device:** the real camera, library, export, share sheet, and Save Video are **unverified** until the owner runs the runbook on a physical iPhone.

### 21.5 Acceptance criteria (R1)

1. The History workout shows one share icon with a menu for structure and set card. A finished set opens a card from its own row or Edit set. The goal uses a share icon. No large share buttons remain.
2. The composer offers Classic, Spotlight, and Panel. On the iPhone they are a swipeable pager with dots and the template name. Each works for goal and set cards on every background.
3. No branding switch exists, and every image and every video frame carries the lockup.
4. On the iPhone, a lifter can take a photo, record a video, or choose either from the library. Permission denial, no camera, and cancel are handled.
5. A video background previews live and exports a playable MP4, 1080 × 1920, ≤ 30 s, silent, with the text and lockup in every frame. It shares through the iOS sheet. Progress and Cancel are shown.
6. The web composes video too and downloads or shares an MP4, or a WebM where MP4 isn't available.
7. Every export re-reads the source first, identity starts off, and nothing new is drawn beyond `cardLines`.
8. Nothing is uploaded, stored, or written. The full suite is green.

### 21.6 Revision: camera/video diagnosis, broadcast Spotlight, compact overlays (2026-12-05)

Tickets: OVE-304 (camera and video on the owner's iPhone), OVE-305 (Spotlight broadcast), OVE-306 (compact overlays). Decisions RD-51 to RD-55.

- **Shared** (`content.ts`, `render.ts`): `CardStat` and `cardStats`; the new `drawSpotlight`; compact Classic and Panel; the media scrims; the `SPOTLIGHT`, `SPOTLIGHT_SIZE`, `CLASSIC`, `PANEL`, `CARD_TOP_FADE`, and `CARD_HIGHLIGHT_TAG` constants. `render-source.generated.ts` is regenerated, and the web, the iPhone WebView, image exports, and video overlays all draw with it.
- **iPhone** (`src/diagnostics/native-capabilities.ts`, Diagnostics screen): the Native capabilities section (RD-53). It is JavaScript only, so the runtime stays `a2f8b038` and no new build is needed.
- **Tests:**
  - `stats` content for every source kind;
  - the Spotlight composition on all four backgrounds: header, slab, board, divider, same-baseline unit, footer;
  - bodyweight, goal, 9999.99 × 99, and a long name;
  - the media scrims and the middle left clear;
  - the compact reduction against R1, with identity, date, lockup, and values kept on every template and background;
  - the capability rows, the mismatch message, and never a mismatch claimed when a runtime is unknown;
  - the module name matching on both sides.
- **Acceptance:**
  1. Spotlight matches design §16.4.1 on every background and card kind.
  2. All three templates match §16.4.2, and the preview, export, and video overlay are the same drawing.
  3. Diagnostics names the build and JavaScript runtimes and the card modules.
  4. The owner's iPhone checks (runbook §9) are **unverified** until the owner runs them.


### 21.7 Refinement R3: native media fix and framing controls (2026-12-05)

Tickets:
- OVE-307: native media availability and identifiable builds;
- OVE-308: the framing engine;
- OVE-309: iPhone Adjust mode;
- OVE-310: web Adjust, docs, and delivery.

Decisions are RD-56 to RD-64. Design §17 and the preview's R3 screens are the contract.

**Shared (`packages/shared/src/cards/`)**
- **`content.ts`:**
  - `CardFraming`;
  - `CardDesign.framing?` (applies to the photo background only);
  - `CARD_PHOTO_DETAIL = 2` (`coverResize` keeps twice the cover size).
- **`render.ts`:**
  - `CARD_FRAMING_LIMITS` (1–4), `DEFAULT_CARD_FRAMING`, and `CARD_FIT_BACKDROP`;
  - `clampCardFraming`, `placeCardMedia`, and `drawCardMedia`;
  - `Card2D` gains `translate` and `scale`, used only for the media flip, inside `save`/`restore`;
  - the default framing draws exactly what R1 drew.
- **`framing.ts`:** pinch about a focal point, pan, Fit/Fill, flip, reset, `isDefaultCardFraming`, VoiceOver steps (`CARD_FRAMING_STEP`: 1.25× zoom, 60 px move), `describeCardFraming`, and `cardPixelsPerPoint`.

**iPhone**
- **Native module:**
  - `exportVideo({…, framing?})` frames every frame with `placeCardMedia` and the backdrop;
  - `videoInfo(uri)` returns `{width, height, seconds}` as the clip plays.
- **Composer:**
  - framing state;
  - the Adjust chip and Adjust mode (§17.2);
  - the canvas draws with `design.framing`, coalescing draws;
  - `CardVideoLayer` is positioned and flipped by the same placement on the clip's `videoInfo` size;
  - the export passes `framing`.
- **Diagnostics:** an Installed build row.
- **`eas.json`:** the development profile sets `autoIncrement`.

**Web**
- The composer has framing state and the Adjust panel (§17.3).
- `drawVideoFrame` draws with `drawCardMedia` and the framing, for the preview, the recording, and the tiles.
- Still cards pass `framing` in the design.

**Tests**
- Placement fixtures: web unit tests and the Swift harness.
- Clamps:
  - zoom limits;
  - Fill never blank, at any zoom or offset;
  - Fit inside the card;
  - the aspect ratio is kept.
- Gestures:
  - pinch keeps the point under the fingers;
  - pan bounds;
  - Fit/Fill re-centres and keeps the flip;
  - flip and reset.
- Renderer:
  - the default framing equals R1;
  - the flip wraps only the photo;
  - text, lockup, and scrims are identical under any framing;
  - the video overlay ignores framing.
- Swift harness, on real exported frames: flip, position, Fit backdrop, and zoom about the center, plus `videoInfo` for rotated and landscape clips.
- iPhone composer:
  - the Adjust chip appears only on media;
  - Adjust pauses the pager and Share;
  - the controls change the framing;
  - the export passes it;
  - new media resets it.
- Web composer: the Adjust panel and its controls, and the framing in the exported image.

**Acceptance (owner, on the iPhone)**
1. Diagnostics shows the new Installed build and runtime, with camera, video, and playback Available.
2. Photo and video: pinch, drag, Fit/Fill, Flip, and Reset; the templates still swipe outside Adjust mode.
3. Exports (image and video) match the framed preview on every frame. The text and the lockup are never mirrored.

Device behaviour stays unverified until the owner checks it.

### 21.8 Refinement R4: fluid gestures, seamless templates, and position (2026-12-05)

Tickets:
- OVE-311: placement in the shared renderer;
- OVE-312: iPhone gestures, carousel, and the Position control;
- OVE-313: web Position, docs, and delivery.

Decisions are RD-65 to RD-73. Design §18 and the preview's R4 screens are the contract.

**Shared (`packages/shared/src/cards/`)**
- **`content.ts`:** `CARD_POSITIONS` (the nine values, in reading order), `CardPosition`, and `CardDesign.position?`.
- **`render.ts`:**
  - `CARD_TEMPLATE_POSITION` (the defaults) and `resolveCardPosition(template, position)`;
  - each template computes its block's size, then places it by RD-69, with scrims by RD-70;
  - the lockup is always drawn;
  - an absent position, or the default one, draws exactly what R3 drew.
- **`copy.ts`:** `CARD_COPY.position` (label, hint, and the nine names).

**iPhone**
- **Navigation:** `progress-card` is presented as `fullScreenModal` (RD-65).
- **The web-view page (`bridge.ts`).** Requests:
  - `init`;
  - `photo`: the base64 JPEG, decoded once. It is the `<img>` source on every page and the export's image;
  - `layout {pages: [{left, top, width, height, radius}]}`: page boxes in CSS pixels;
  - `draw {lines, designs[]}`: one design per page. A photo design draws its graphics as the transparent overlay, and its page shows the backdrop and the `<img>`;
  - `media {framing}`: the page places the `<img>` on every page with `placeCardMedia` in CSS percentages and `scaleX(-1)` for the flip. Nothing is redrawn;
  - `export {lines, design, mime, quality}`: draws the whole card off screen, photo included, and encodes it.

  `snapshots` is removed.
- **`CardCanvas`:** the web view spans the pager's content (`CARD_TEMPLATES.length × pageWidth`). It sends `draw` only when the lines, background, or position change, and `media` for every live framing. Its handle offers `exportImage(background)` only.
- **The pager (`TemplatePager`):** native page frames (border, backdrop), the video layer (one player, a `VideoView` clipped to each page), then the web view. No snapshots and no hidden-while-sliding canvas.
- **`FramingSurface`:** reports each live framing (`onLive`) and commits on release (`onCommit`). VoiceOver steps commit at once.
- **`PositionGrid`:** in the composer, under Background; hidden in Adjust mode.

**Web**
- The composer has position state (`null` = the template's default). `drawCard` and the tiles pass `position`, and so do the video preview and the recorder's overlay.
- **`PositionGrid`:** a radiogroup beside Background, with a roving tab stop and 2D arrow keys.

**Tests**
- **Renderer:**
  - 9 positions × 3 templates × goal and set cards, including long names and bodyweight sets: the block stays in its safe region, the text is in its third of the card, the lockup is drawn, identity stays off by default, and the defaults equal R3;
  - scrims for top, middle, and bottom.
- **Gestures (pure):**
  - simultaneous pinch and pan;
  - a change of direction mid-gesture;
  - the focal point stays put;
  - bounds in Fill and Fit, with Flip;
  - a re-anchor when a finger is added or lifted.
- **iPhone composer:**
  - full-screen presentation;
  - Adjust disables the scroll and the pager, and the surface keeps the responder;
  - live moves don't redraw the card or re-render the composer, and the framing commits on release;
  - a template swipe sends no draw and doesn't remount the web view;
  - the media and framing are kept across templates;
  - the Position grid's radios, the position carried across templates, and the position in the export.
- **Bridge page:** layout, per-page draw, CSS media placement, and an export that redraws the whole card.
- **Web composer:** the Position radiogroup and its keys, and position in the preview, tiles, download, and recording.
- **Real exports (RD-73):**
  - Playwright: iPhone page preview against its export, and web video frames against the preview;
  - the Swift harness with a renderer-made overlay.

**As built (2026-12-06).** These refine the plan above; none changes a decision.
- **`media` is a direct call, not a queued request:** `window.__overloadMedia(framing)` has no id and gets no reply, and the app sends it at most once per animation frame.
- **`FramingSurface` writes moves to a live-framing store (`live-framing.ts`):** the photo and video layers subscribe to it. It calls `onCommit` when the last finger lifts and on each VoiceOver step, instead of taking an `onLive` callback.
- **The generated renderer also exposes `placeCardMedia`,** so the page places the photo with the shared rule.
- **The web `PositionGrid` sits in its own row after Background** (above Details), which works at every width. Left and Right step through the cells in reading order across rows; Up and Down change row; Home and End jump to the first and last cell.
- **Both clients show the current position's name beside the "Position" label** (design §18.4).
- **Review fixes:**
  - **The photo is decoded once:** the page decodes it from one blob URL that every page's image and the export share, and revokes the URL when the photo changes.
  - **Stale queued requests are dropped:** a request queued for a web-view page that has since reloaded is rejected as reloaded, never sent to the new page before its `init`.
  - **A golden test** pins every default drawing (3 card types × 3 templates × 4 backgrounds) to hashes recorded from R3's renderer.
  - **Letter-spaced rows** are centered or right-aligned by their ink, without the spacing after the last letter.
  - **Tapping the shown default cell chooses it.**

**Acceptance (owner, on the iPhone):** see runbook §9.9 (R4-1 to R4-4). Device behaviour stays unverified until the owner checks it.


### 21.9 Refinement R5: longer videos, trimming, and Change media (2026-12-06)

The tickets are OVE-324 (investigation and docs), OVE-325 (Step 1), OVE-326 (native), OVE-327 (iPhone Trim), OVE-328 (web Trim), and OVE-329 (review and delivery). The decisions are RD-74 to RD-84. Design §19 and the preview's R5 screens are the contract.

**Shared (`packages/shared/src/cards/`)**
- **`video.ts`:**
  - `CARD_VIDEO.maxSeconds = 60`, plus `trimStepSeconds = 0.5` and `trimFrames = 8`;
  - `CardClip`, `defaultCardClip`, `clampCardClip`, `moveClipEdge`, and `moveClip`;
  - `clipLength`, `isWholeClip`, `isDefaultCardClip`, `formatClipTime` (`m:ss.s`), and `cardExportLine`;
  - `cardVideoSpan` stays and now returns at most 60 s. `isTrimmed` is removed.
- **`copy.ts`:** `CARD_COPY.mediaRow`, `change`, `changeHint`, `remove`, `exportWhole`, `exportRange`, `exportLimit`, and `trim` (`action`, `actionHint`, `start`, `end`, `length`, `limit`, `startHandle`, `endHandle`, `handleHint`, `cancel`, `reset`, and `done`). `firstSeconds` is removed.

**iPhone, Step 1 (JavaScript only)**
- **`card-media.ts`:** the camera's `videoMaxDuration` is 60. `withDisplaySize` also takes the module's `seconds` when it is finite, so the clip model uses the asset's exact length.
- **`ProgressCardScreen`:**
  - `clip` state resets with new media;
  - the chip label and the export line come from the clip;
  - the Media row holds Change, Adjust, and Trim;
  - Change opens the sheet (RD-77);
  - the media chip only selects the media once it is chosen.
- **`CardCanvas` and `CardVideoLayer`:** `video.span` is replaced by `video.clip {start, end}` (and an optional `scrub`). The layer loops `[start, end)`, and its still frame is `start`.
- **`exportCardVideo({ clip })`** sends `maxSeconds = end − start`, and `startSeconds` only when the build supports ranges (RD-79).

**Native, Step 2 (`modules/overload-card-video`)**
- **`CardVideoComposer.swift`:**
  - `CardVideoOptions.startSeconds`, and the export range from it;
  - `cardVideoThumbnails(url, times, maxWidth, outputDir)`.
- **`OverloadCardVideoModule.swift`:**
  - the `startSeconds` field;
  - the `videoThumbnails` and `supportsClipRange` functions.
- **`index.ts`:** their types.
- **The harness (`test/main.swift`):** R5 cases (RD-83).

**iPhone, Step 2 (Trim)**
- **`cardMediaSupport().videoTrim`.**
- **`cardVideoFrames(uri, seconds)`** writes the frames into `progress-card-frames/`. They are deleted on media change, on close, and by the open sweep.
- **`TrimTimeline` and `TrimBar`** (`TrimControls.tsx`).
- **Trim mode in the composer.**

**Web**
- **Step 1:**
  - the clip state, the chip, and the export line;
  - **Change…** and **Remove**;
  - the preview loops the clip.
- **Step 2:**
  - `card-trim.tsx` (`TrimPanel` and `TrimTimeline`, with the frames drawn from a second element);
  - `recordCardVideo({ clip })` starts at `start` and stops at `end`.

**Tests:** RD-83.

**Acceptance (owner):** runbook §9.11. Device behaviour stays unverified until the owner checks it.

#### 21.9.1 As built (2026-12-06)

The implementation follows the plan above. Where it refines a name or a detail, this list is the record:

- **Shared (`video.ts`).** Added `cardTrimTargetAt` (what a touch moves: a handle within 22 points, the range inside it, else the nearer end) and `dragCardTrim` (one drag step: the clip, whether a limit stopped or carried it, and the edge time to hold the preview on). Both clients use them, so the gesture rules are one definition. Added `cardTrimFrameTimes` (the middle of each eighth). `isTrimmed` and `firstSeconds` are gone; `cardVideoSpan` is now min(seconds, 60).
- **The exporter call.** `exportCardVideo` sends `maxSeconds` = the range's length. A range that runs to the clip's end asks for 0.5 s more (capped at 60), so a picker length rounded down never shaves the last frame; the module stops at the real end. It sends `startSeconds` only when the start is after 0:00 **and** `supportsClipRange()` is true; otherwise a later start is refused before the module runs (RD-79). A range from 0:00 makes exactly the call R1–R4 made.
- **Native.** `videoThumbnails(uri, times, maxSide, directoryUri, prefix)`:
  - local file URLs only, a folder inside the app's caches directory, at most 32 times, and a prefix of letters, digits, and "-" (no path parts);
  - JPEG quality 0.7, longest side at most 512 (the app asks for 160), and ±0.25 s seek tolerance;
  - upright, using the track's transform.

  The capability is `supportsClipRange()` (true) together with `videoThumbnails`. A negative or non-finite `startSeconds` is 0. A start that leaves under 1 s is refused (`ERR_CARD_VIDEO_TOO_SHORT`), never moved.
- **iPhone.**
  - The frames module is `card-frames.ts` (`makeCardFrames`, `discardCardFrames`, `clearCardFrames`), injected through `CardMediaKit.makeFrames`. Each clip's frames go in a folder of their own (`progress-card-frames/<name>/`), so the image cache never shows stale ones. Change and Remove also delete them directly, not only the old clip's cleanup. A result that lands after the clip changed deletes its own folder and is never shown.
  - `TrimControls` holds the readout, timeline, and handles; `TrimBar` holds Cancel, Reset, and Done. Trim's Cancel is spoken "Cancel trim", because the header's Cancel (close the composer) stays available, as it does in Adjust.
  - While Trim is open, Share is replaced by the bar (as in Adjust) and the template pager is disabled.
- **Web.**
  - `card-trim.tsx` holds `TrimPanel` and `makeWebCardFrames`. The frames are JPEG data URLs in memory only; nothing is written.
  - While a handle moves, the preview is given a 0.05 s range at the edge and held still.
  - The Position grid is set aside while Trim is open (as in Adjust). Download and Share are disabled until Done or Cancel, as on the iPhone, and the panel's buttons and keys are inert while an export runs, so a file always has the range the line names.
  - `recordCardVideo`'s `clip` is optional and defaults to `defaultCardClip`, so existing callers are unchanged.
- **The preview's loop.** Neither client uses the player's own loop, which would wrap to 0:00 and briefly show footage before a later start. The iPhone seeks back to the start on `playToEnd`. The web restarts when the element ends, and keeps the last picture while a seek is in flight.
- **Independent review (OVE-329).** It found nothing blocking, and its five findings are fixed with tests:
  - the preview's native loop (both clients);
  - web export while Trim is open;
  - web frames kept after a media change;
  - the iPhone frames folder race;
  - the thumbnails folder confined to the caches directory.

  One unrelated fix rides along: a video picked before the web page's fonts load is no longer refused as unusable (the recorder check had waited for them since R1).
- **Tests (RD-83), as run:**
  - shared: 31 tests in `cards-video.test.ts`;
  - iPhone: R5 Step 1 (9) and Step 2 (18) in `progress-cards.test.tsx`;
  - web composer: R5 (6 + 8) in `cards-composer-framing.test.tsx`, and the preview loop in `cards-video-preview.test.ts`;
  - iPhone preview loop: `card-video-layer.test.tsx`;
  - Chrome e2e: a range recording, and frames from the right moments;
  - macOS harness: 47 → 47.0 s, 72 → 60.0 s, ranges by frame color, refusals, cancel mid-range, and thumbnails (order, colour, size, upright);
  - a real-browser download check on `overload-dev` (runbook §9.11.3).
