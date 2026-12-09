# Overload 2.0 · A5 — Help & Learning Center (spec)

**Version:** 0.1 (draft, 2026-12-09)
**Status:** In review (docs only; nothing is built; no migration applied).
**Linear:** OVE-360 (these documents). Implementation issues are created from §16 when the slice is scheduled.
**Pitch:** [pitch.md](pitch.md). **Design:** [design.md](design.md). **UI preview:** [preview.tsx](preview.tsx) (the visual contract; read it before any UI ticket).
**Program:** [../README.md](../README.md) (OD-2, OD-4, OD-10, OD-11, OD-15), [../phase-3-architecture.md](../phase-3-architecture.md) §3, §4, §6, §8 and §13, the A1 contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md).
**Client scope:** both (web phone, tablet and desktop; the public web; iPhone).
**Capabilities:** none new. Help, tours, the invitation and contextual help are Free. Calls stay behind `progression_insights`; the recommendation sheet exists only where the server already returned a call.
**Migrations:** one, additive: two nullable columns on `tour_progress` for the invitation (§5). **It needs an independent migration review before it is applied to `overload-dev`**, and the owner applies it to Production. This PR applies nothing.
**Native build:** none (every iPhone change ships by staging OTA).

## 1. Summary

A5 builds the Help & Learning Center the owner made mandatory (brief §8, OD-10). One typed catalogue of 63 articles in eight topics lives in `packages/shared/src/help/`, rendered by the iPhone, the signed-in web and a public `/help`. Search matches natural phrasing deterministically on the client. "?" buttons open help sheets in place; in a workout the sheet repeats the call's own evidence and never leaves the workout. Articles deep-link into each app. The single 11-step tour becomes five short tours, and existing accounts see a one-time "Overload 2.0 is here" card on Today.

Content needs no API: it ships in the shared package and the app bundle, so an OTA carries it. The server gains one small piece of state, the invitation's "shown" time per platform, through two nullable columns, an optional field on `GET /me` and one idempotent endpoint.

## 2. Problem

See [pitch.md](pitch.md) §1 and the shipped inventory in [design.md](design.md) §3. In short: Help is a contact card; nothing explains a call where it appears; the tour is one long walk that cannot be aimed at a task or explain what moved; existing lifters are never told the app changed; earlier slices deferred their articles here; and signed-out visitors have only `/support`.

## 3. Scope and non-scope

**In scope:** design.md §6 to §15 on both clients and the public web; the shared modules in §7 and §8; the 63 articles in §9; the invitation's migration, server code and API in §5 and §6; the tours in §12; the guidance in design §23; the tests and baselines in §15.

**Not in scope** (pitch §4): any AI, chatbot or generated text; any paid gate; A4c's units article (RD-A5-20); A6 (Free/Pro audit and unified lists); B (profile-first You); C (help for opt-in visibility, written with C); D (landing Help links, the public frame's restyle); a search service, search analytics or stored queries; any change to the engine, entitlements, billing, sharing rules or a logged-history write path.

## 4. Core concepts

- **Article.** A typed, version-controlled record in the shared package: id, title, one-sentence summary, topic, question phrasings, synonyms, body blocks, deep links per platform, related ids, audience, tour, last reviewed. Content, never a database row.
- **Topic.** One of eight fixed groups, in the architecture's order.
- **Value placeholder.** A named slot in article text (`{{progressSessions}}`) filled from the progression config and other shared constants at render time, so a number in Help is the number the engine uses.
- **Destination.** A named place in the app (`historyExercises`, `planChangeWeek`, …) with a web route and an iPhone route, or none on a platform. Articles name destinations, never URLs.
- **Context.** A named contextual entry point (`workout.call`, `workout.rir`, …) mapping a "?" to an article and a sheet. Code references contexts by id; a test pins every id.
- **Personal fact.** One of two article slots filled, signed in only, from the lifter's own data the client already holds: the active block's name and deload cadence, and the exercise the article was opened for. Never on the public web.
- **Tour.** A named, ordered list of tour step ids with a title, an estimated length and an icon. Steps keep their shared words and per-client placement (Pitch 11, 21k).
- **The Overload 2.0 invitation.** A one-time Today card for accounts that existed before A5 reached their environment, shown once per account per platform.

## 5. Data model

### 5.1 Why a migration

"Once per account per platform" (architecture §8) needs per-account state with a web value and an iPhone value. The architecture names two candidates; neither holds it without a change:

- **`ReleaseSeen`** has one forward-only seen point per account, shared with What's New. A reserved id would move What's New's point (hiding or replaying release notes), and one point cannot be seen on the web but unseen on the iPhone.
- **`TourProgress`** has one offer time, shared with the first-run tour. Reusing `offeredAt` would end a new account's first tour or re-arm it.
- **Device storage** (the iPhone's storage, the browser's `localStorage`) is per device and per browser, and resets on reinstall or a new browser, so it shows the card again on every new browser and phone: "once per account" fails.

So A5 adds two nullable columns to `TourProgress` (RD-A5-12). If the migration review rejects them, the fallback is device storage keyed by the account id, with the per-device behaviour above recorded as a known difference; nothing else in this spec changes.

### 5.2 Schema change

```prisma
model TourProgress {
  // …unchanged fields…

  /// Overload 2.0 A5 invitation, web (any browser). Set when the card first
  /// appeared on the web, or at signup for an account created after A5 (never
  /// shown). NULL = due. Presentation state only; never read by anything else.
  overload2InviteWebAt DateTime? @map("overload2_invite_web_at") @db.Timestamptz
  /// The same for the iPhone app.
  overload2InviteIosAt DateTime? @map("overload2_invite_ios_at") @db.Timestamptz
}
```

```sql
-- Migration: the next free name after A4c's 9y (9z_overload2_invitation if 9y
-- exists when A5's migration PR is written; RD-A5-12).
ALTER TABLE "tour_progress"
  ADD COLUMN "overload2_invite_web_at" TIMESTAMPTZ,
  ADD COLUMN "overload2_invite_ios_at" TIMESTAMPTZ;
-- tour_progress already has RLS enabled with no policies and its user_id
-- immutability trigger (9d). Nothing else changes: no backfill, no default,
-- no constraint, no data rewritten.
```

- **Additive and reversible:** two nullable columns, no default, no backfill. Every existing row reads as due, which is the intent: existing accounts are invited.
- **New accounts** (created after the A5 code is live in an environment): the profile-establishment path in `src/lib/data/account.ts` that creates the due `TourProgress` row also sets both columns to the creation time, so a new account is never invited (it gets the first-run tour instead).
- **Accounts with no row** (they predate the tour, Pitch 11): due. Marking them shown **creates** the row with `offeredAt` set to now and no outcome, so the first-run tour can never become due as a side effect (`getTourAutoStart` needs `offeredAt` NULL).
- **Account deletion** already removes `tour_progress` (the deletion module's steps); no change. **Export** includes the row as it is, so the two fields appear in the export file; the export test's expected keys are updated.
- **Derived values:** none stored. The columns are presentation state, like `trialEndingNoticeAt`.

| Field | Stored? | Source | Notes |
|---|---|---|---|
| Invitation due (web / iPhone) | no | `overload2Invite{Web,Ios}At IS NULL` (or no row) | computed on read |
| Invitation shown time | yes | the first display on that platform, or signup after A5 | never moves again |
| Help content, search index, reading time | no | the shared catalogue at render time | no database, no search service |

## 6. Server and API

### 6.1 Web server (`apps/web/src/lib/tour/invitation.ts`, server-only)

```ts
export type InvitationPlatform = "web" | "ios";

/** True when the acting account's invitation is due on this platform. */
export async function getOverload2InvitationDue(
  account: Account,
  platform: InvitationPlatform,
): Promise<boolean>;

/**
 * The card appeared: stamp this platform's column if it is still NULL.
 * Creates the row (offeredAt = now, no outcome) for an account without one.
 * Idempotent: a repeat answers { spent: false } and changes nothing.
 */
export async function markOverload2InvitationShown(
  account: Account,
  platform: InvitationPlatform,
  tx?: AccountTx,
): Promise<{ spent: boolean }>;
```

- Both run on `account.db` (scoped): the acting account only, no id input. `platform` is validated against the two values (`validation_error` otherwise); it is content, not identity.
- `markOverload2InvitationShown`: `updateMany({ where: { userId, overload2InviteXAt: null } })`; when no row exists, `create` inside the same scoped transaction; a unique violation from a concurrent create re-runs as the update (the `logSet` pattern). Never touches `outcome`, `outcomeAt` or an existing `offeredAt`.
- **Server action** (`src/app/(app)/tour-actions.ts`): `markOverload2InvitationShownAction(): Promise<ActionResult<{ spent: boolean }>>`, always `"web"`.
- **Today** (`src/app/(app)/page.tsx`) reads `getOverload2InvitationDue(account, "web")` with the data Today already has, and renders the card only when `invitationVisible(...)` (§7.6) is true.

### 6.2 Mobile API (additive within v1)

| Change | Contract (`packages/shared/src/contracts/account.ts`) | Behaviour |
|---|---|---|
| `GET /api/mobile/v1/me`: `tour` gains an optional field | `TourStateDto = { autoStart: boolean; overload2Invitation?: boolean }` | `true` when the iPhone invitation is due for the acting account; always present from an A5 server |
| New `POST /api/mobile/v1/me/tour/invitation` | `TourInvitationResponseDto = { spent: boolean }` | `markOverload2InvitationShown(account, "ios")`; no body; idempotent (a repeat answers `{ spent: false }`); retry-safe by construction |

- Both go through the standard pipeline: the bearer token verified with `supabase.auth.getUser`, the account from the verified user, 401 `unauthorized`, 403 `account_suspended`, 426 `upgrade_required` below the minimum version, the error envelope. The new route is added to `tests/support/mobile-endpoints.ts`.
- **No content endpoint.** Articles, topics, tours and search ship in the bundle (RD-A5-26). The support address keeps coming from `app-config` (21j).
- **Backward compatibility:** installed builds (1.0.0 (4), (5), the staging development build) ignore the new field and never call the endpoint. A new app on an older server reads a missing field as "not due" and shows no invitation.

### 6.3 Unchanged reads used in new places

- The workout's and exercise page's call (`OccurrenceProgressionDto.recommendation`, `tag`, `rirEffect`, `suggestion`; the exercise page's `HistoryNextDto`) feed the recommendation sheet. No new field, no new gate: the sheet appears only when `recommendation` is non-null, which a Free account never receives.
- Today's block card data (active block name and `deloadEveryWeeks`) and the exercise name already on screen feed the personal facts (§8.7). On the web's in-app article page (`/you/help/[articleId]?exercise=<uuid>`), the exercise name is read with a scoped `account.db.exercise.findFirst` (library or the account's own custom exercise); any other id resolves to nothing and the general label shows.
- `supportEmail()` (web) and `app-config.supportEmail` (iPhone) feed Email support.

## 7. Shared package: `packages/shared/src/help/`

Source-only and platform-independent like the rest of the package: no React, no React Native, no `next`, no DOM, no `process.env` beyond `NODE_ENV` (rule B3e, enforced by lint and `scripts/workspace-boundaries.mjs`). Imports allowed: `../progression/config`, `../plan/validation` (`DEFAULT_DELOAD_EVERY_WEEKS`), `../billing/plans` (`TRIAL_DURATION_DAYS`), `../design/icons` (concept names), `../tour/tours` (tour ids).

### 7.1 Types (`types.ts`)

```ts
export type HelpTopicId =
  | "getting-started" | "logging" | "progress" | "plans"
  | "goals" | "sharing" | "account" | "privacy";

export type HelpPlatform = "web" | "ios";
export type HelpAudience = "all" | "free" | "pro"; // informational only; Help is never gated

/** Inline text: plain words, **bold**, and {{valueName}} placeholders. No links, no HTML. */
export type HelpText = string;

export type HelpBlock =
  | { type: "p"; text: HelpText; platforms?: HelpPlatform[] }
  | { type: "h"; text: HelpText }
  | { type: "steps"; items: HelpText[]; platforms?: HelpPlatform[] }
  | {
      type: "callout";
      tone?: "note" | "progress" | "deload" | "holdFlat" | "deloadWeek";
      lead?: HelpText;          // bold first sentence
      text: HelpText;
      fact?: "deloadCadence";   // personal fact slot (§8.7); `text` is the general fallback
    };

export type HelpDeepLink = {
  destination: HelpDestinationId;
  /** Label template; "{exercise}" is filled only from a personal fact. */
  label: string;
  /** The general label when the personal fact is absent. */
  fallbackLabel?: string;
};

export type HelpArticle = {
  readonly id: string;            // kebab-case, unique, permanent, never "topic"
  readonly title: string;         // ≤ 72 characters
  readonly summary: string;       // one sentence, ≤ 180 characters; the snippet and the sheet's lead
  readonly topic: HelpTopicId;
  readonly questions: readonly string[]; // 3–6 phrasings a lifter would type
  readonly synonyms: readonly string[];  // extra words search should match
  readonly body: readonly HelpBlock[];   // ≤ ~250 words rendered
  readonly deepLinks: readonly HelpDeepLink[]; // first is primary; per-platform availability from the destination
  readonly tour?: TourId;
  readonly related: readonly string[];   // 1–4 article ids
  readonly audience: HelpAudience;
  readonly lastReviewed: string;         // YYYY-MM-DD
};
```

### 7.2 Modules

| Module | Contents |
|---|---|
| `topics.ts` | `HELP_TOPICS`: id, title, icon concept, one-line blurb, in the architecture's order |
| `articles/<topic>.ts` (8 files) | the articles of one topic, in display order |
| `catalog.ts` | `HELP_ARTICLES` (all, topic order then file order), `helpArticle(id)`, `articlesInTopic(topic)`, `HELP_SUGGESTED` (four chip phrases with their target ids), `validateHelpCatalog()` returning every problem (like `ReleaseNotesError`) |
| `values.ts` | `HELP_VALUES` (§8.2) and `renderHelpText(text, values)` → segments (`{ text, bold }[]`) |
| `destinations.ts` | `HELP_DESTINATIONS` (§8.5) and `resolveDestination(id, platform, params?)` |
| `synonyms.ts` | `HELP_SYNONYMS` (term groups) and `HELP_STOPWORDS` |
| `search.ts` | `normalizeHelpText`, `buildHelpIndex(articles)`, `searchHelp(query, index)` (§8.4) |
| `contextual.ts` | `HELP_CONTEXTS` (§8.7) and `recommendationHelp(input)` → the sheet model |
| `reading.ts` | `readingMinutes(article)`, `updatedLabel(article)` (§8.6) |
| `invitation.ts` | `OVERLOAD_2_INVITATION` words and tour id; `invitationVisible(state)` (§7.6) |
| `copy.ts` | `HELP_COPY`: every UI word on the Help screens (§7.5) |

### 7.3 Rendering

Both clients render `HelpBlock[]` with their own components (`ArticleBody`), from `renderHelpText` segments. Bold is the only inline mark. Blocks with `platforms` render only on those platforms; the public web is `"web"`. A callout `tone` draws the shipped tag (Progress, Deload, Hold — trend flat, Deload week) before its text.

### 7.4 Tours (`packages/shared/src/tour/`)

See §12. `tours.ts` is new; `content.ts` keeps the step words.

### 7.5 Shared words (`help/copy.ts`)

"Help & guides", "Search help or ask a question", "Search help", "Guided tours", "Topics", "Suggested", "Best match", "More results", "Read the guide", "Read the full guide", "Related", "Help article", "{n} min read", "{n} min", "Updated for Overload 2.0", "replay any time", "{n} sec", "{n} articles", "No guides match “{q}”.", "Try fewer words, or one of these:", "Not what you need?", "Ask us; a person reads every question", "Still stuck?", "Still stuck? Ask us", "Still stuck? Contact us", "Send feedback", "Email support", "This guide has moved.", "Go to Help & guides", "Share this guide", "Link copied", "Back to the set", "Take the {length} tour", "on the Overload website", "{n} guides found", "No guides found", "Questions". Invitation: "Overload 2.0 is here", "See what moved in 60 seconds. Shown once.", "Take the tour", "Not now". The recommendation sheet titles and explanations are in `contextual.ts` (§8.7).

### 7.6 Invitation visibility (`help/invitation.ts`)

```ts
export function invitationVisible(s: {
  due: boolean;                 // server: this platform's column is NULL
  workoutInProgress: boolean;   // Today already knows
  firstRunTourDueOrActive: boolean;
}): boolean {
  return s.due && !s.workoutInProgress && !s.firstRunTourDueOrActive;
}
```

The card calls the mark (server action on the web, `POST /me/tour/invitation` on iPhone) once when it first renders. A failed mark is not retried in a loop and never hides Today; the card stays for the visit.

## 8. Catalogue rules

### 8.1 Article content rules (`overload-help-content`)

- **Voice:** explain, never coach. Second person, present tense, no advice on how to train, no motivation, no medical advice, no promises, no emoji.
- **Structure:** the one-sentence answer first; then steps or explanation; then the deep link, the tour and Related. About 250 words at most.
- **Product words:** session, block, deload, Hold — trend flat, gym-specific weight, Wing-It, Correct, Swap.
- **Free and Pro:** a Pro feature is described accurately and named as part of Pro. No price anywhere in an article; on iPhone no purchase link and never "upgrade now". The free-Pro period is never described except through the shipped plan copy, which articles do not reproduce: "Check your plan and access" points at Settings, where `billingCopy` already says it.
- **Billing answers are true in every state** (RD-A5-27): "If you subscribe on the Overload website…", never "subscriptions are available".
- **Privacy topics** say exactly what the shipped rules allow (`overload-design-system`, Social surfaces) and change in the same change as any Phase C rule.
- **Unshipped features are never described as available.** A4c's units preference is not mentioned until A4c ships (RD-A5-20).

### 8.2 Values (`values.ts`)

| Placeholder | Source | Today |
|---|---|---|
| `{{minSessions}}` | `MIN_QUALIFYING_SESSIONS` | 2 |
| `{{progressSessions}}` | `PROGRESS_CONSECUTIVE_SESSIONS` | 2 |
| `{{deloadSessions}}` | `DELOAD_CONSECUTIVE_SESSIONS` | 2 |
| `{{stallWindow}}` | `STALL_WINDOW_SESSIONS` | 3 |
| `{{progressIncrementLb}}` | `PROGRESS_INCREMENT_LBS` | 5 |
| `{{deloadWeekPercent}}` | `Math.round(SCHEDULED_DELOAD_FACTOR * 100)` | 90 |
| `{{loadStepLb}}` | `LOAD_STEP_LBS` | 5 |
| `{{rirAtLimit}}` | `RIR_AT_LIMIT` | 0 |
| `{{rirToSpare}}` | `RIR_TO_SPARE_MIN` | 2 |
| `{{defaultDeloadEvery}}` | `DEFAULT_DELOAD_EVERY_WEEKS` (`plan/validation.ts`) | 5 |
| `{{trialDays}}` | `TRIAL_DURATION_DAYS` (`billing/plans.ts`) | 14 |
| `{{e1rmFormula}}` | the words "weight × (1 + reps ÷ 30)", kept beside `estimateOneRepMax` and pinned by a test that evaluates both | Epley |

A test renders every article and fails on an unknown placeholder, and fails if article source text contains a literal rule number in a rule phrase (`/\b\d+\s+sessions?\b/`, `/\+\s?\d+\s?lb\b/`, `/\b\d+\s?%/`, `/\bevery\s+\d+(st|nd|rd|th)\b/`) outside a placeholder.

### 8.3 Validation (`validateHelpCatalog`, run by a unit test)

- ids kebab-case, ≤ 64, unique, not `topic`; titles ≤ 72, unique; summary one sentence ≤ 180;
- topic valid; every topic has at least one article; questions 3–6, each unique across the catalogue; synonyms lower-case;
- related ids exist, are not self, 1–4; tours exist; deep-link destinations exist;
- every placeholder resolves; rendered body ≤ 300 words; no emoji (`\p{Extended_Pictographic}`); no "$", "/mo", "/yr", "upgrade now", "AI", "chatbot" or "coach" in any text;
- `lastReviewed` is a real date, not in the future, and no older than `HELP_REVIEW_WINDOW_DAYS` (180) before the test's clock (RD-A5-24);
- every `HELP_SUGGESTED` phrase's best search match is its target article, and **every article's first question returns that article as the best match** (self-retrieval).

### 8.4 Search (`search.ts`)

Deterministic, synchronous, pure. No AI, no network, no storage, no logging (RD-A5-4).

1. **Normalize:** Unicode NFKD, strip marks, lower-case, curly quotes to straight, "&" to "and", every character outside `[a-z0-9+]` to a space, collapse spaces.
2. **Tokenize:** split on spaces; drop `HELP_STOPWORDS` (a fixed list: a, an, the, to, of, in, on, for, is, are, was, it, my, i, me, do, does, did, can, how, what, why, when, where, which, this, that, with, after, before, and, or, about, again); stem with a fixed suffix rule (strip "ing", "ed", "es", "s" when the token is longer than 4 characters).
3. **Expand:** each token, and each multi-word phrase in the query that appears in `HELP_SYNONYMS`, adds its group's terms (for example `deload` ↔ `lighter`, `back off`, `lower the weight`; `rir` ↔ `reps in reserve`, `in reserve`; `swap` ↔ `replace`, `switch`; `correct` ↔ `fix`, `wrong exercise`, `pencil`; `e1rm` ↔ `1rm`, `one rep max`, `estimated max`; `block` ↔ `mesocycle`, `program`; `pro` ↔ `premium`, `subscription`, `paid`; `iphone` ↔ `app`, `phone`, `mobile`).
4. **Index** (`buildHelpIndex`, built once per process and memoised): per article, each term with its best field weight: title 6, question phrasings 5, synonyms 4, summary 2, body 1.
5. **Score** each article: for each query token, the best matching term weight × the match quality: exact 1.0; prefix 0.8 (only the last query token, at least 3 characters, so results follow typing); typo 0.6 (Damerau–Levenshtein ≤ 1 for 4–7 characters, ≤ 2 for 8 or more; never for shorter tokens). Sum, then multiply by `0.5 + 0.5 × coverage` (the share of query tokens that matched). Add a phrase bonus of 8 when the whole normalized query is a substring of the normalized title or one question.
6. **Results:** score ≥ `HELP_MIN_SCORE` (3), sorted by score, then catalogue order (stable); at most 8.
7. **Best match:** the first result when its score ≥ `HELP_BEST_MIN` (8) and it is at least 1.25 × the second's (or there is no second). Otherwise every result is a plain row.
8. **Highlights:** for the best match, the character ranges in its summary whose normalized words matched a query token (after expansion).
9. **Empty query:** no results (the home screen shows instead).

The constants are exported and pinned by tests. Tuning them is a reviewed change with the self-retrieval test green.

### 8.5 Destinations (`destinations.ts`)

| id | Label | Web | iPhone |
|---|---|---|---|
| `today` | Open Today | `/` | `/today` |
| `workout` | Open your workout | the workout in progress (`/log/{id}`), else `/` | `/workout/{id}`, else `/today` |
| `history` | Open History | `/history` | `/history` |
| `historyCalendar` | Open the calendar | `/history?view=calendar` | `/history?view=calendar` |
| `historyExercises` | Open History → Exercises | `/history/exercises` | `/history?view=exercises` |
| `exerciseHistory` | See {exercise} history | `/history/exercises/{exerciseId}` | `/history/exercise-history/{exerciseId}` |
| `plan` | Open Plan | `/plan` | `/plan` |
| `planChangeWeek` | Change this week | `/plan` | `/plan-this-week` |
| `planLibrary` | Open Plan Library | `/plan` | `/plan/library` |
| `planImport` | Import a plan | `/plan/import` | none (web only) |
| `exercises` | Open Exercises | `/exercises` | `/plan/exercises` |
| `gyms` | Open Gyms | `/gyms` | `/plan/gyms` |
| `goals` | Open Goals | `/goals` | `/goals` |
| `newGoal` | Set a goal | `/goals/new` | `/goal-new` |
| `you` | Open You | `/you` | `/more` |
| `friends` | Open Friends | `/people` | `/more/friends` |
| `shared` | Open Shared | `/shared` | `/more/shared-with-me` |
| `openShared` | Open a link or code | `/share` | `/plan/open-share` |
| `settings` | Open Settings | `/settings` | `/more/settings` |
| `accountDetails` | Open Account details | `/settings/account` | `/more/profile` |
| `profilePrivacy` | Open Profile & privacy | `/settings/privacy` | `/more/profile-social` |
| `planAccess` | Open Plan & Billing / Open Plan & access | `/settings/billing` | `/more/plan` (read-only, no purchase path) |
| `whatsNew` | Open What's New | `/settings/whats-new` | `/more/whats-new` |
| `exportData` | Export your data | `/settings` (Your data) | `/more/export` |
| `deleteAccount` | Delete account | `/settings/delete-account` | `/more/delete-account` |
| `feedback` | Send feedback | `/feedback?category=question` | `/feedback?category=question` |
| `helpTours` | See all tours | `/you/help?section=tours` | `/more/help?section=tours` |

- `workout` is resolved on the client from the in-progress workout it already has (Today's data); nothing new is fetched.
- A test walks `apps/web/src/app` (route groups ignored, `[param]` segments matched) and `apps/mobile/src/app` and fails when any route above does not exist, when an article names an unknown destination, or when a web-only destination has an iPhone route.
- On the public web, every destination is a plain link to its web route; `/log/{id}` is never used there (`workout` resolves to `/`).

### 8.6 Reading time and the updated label (`reading.ts`)

- `readingMinutes(article)`: rendered words ÷ 200, rounded up, at least 1.
- `updatedLabel(article)`: "Updated for Overload 2.0" while `lastReviewed` ≥ `HELP_RELEASE_SINCE` (2026-12-07, the 2.0 authorisation) and before `HELP_RELEASE_UNTIL` (set when 2.0 reaches Production plus 90 days; until then open); afterwards "Updated {Month YYYY}".

### 8.7 Contexts and the recommendation sheet (`contextual.ts`)

`HELP_CONTEXTS` (id → article id, the "?" label, platforms): `workout.call`, `workout.deloadWeek`, `workout.rir`, `workout.gymWeight`, `workout.swap`, `workout.correct`, `history.editWorkout`, `today.missedDay`, `exercise.header`, `exercise.call`, `exercise.trend`, `plan.lockLine` (iPhone), `plan.toFinish` (iPhone), `settings.privacy` (design §12 CX3 table). A typed `HelpContextId` union means code cannot name an unknown context.

```ts
export type RecommendationHelpInput = {
  recommendation: RecommendationDto;   // the call's own kind, action, evidence
  tag: ProgressionTag | null;          // "stalled" marks Hold — trend flat
  rirEffect: RirEffect;
  repTarget: string | null;            // "6–8" as the card shows it, or null
  when: "today" | "next";
  externalLoad: boolean;
};

export type RecommendationHelp = {
  title: string;              // design §12 CX1 table
  tag: "progress" | "deload" | "holdFlat" | "deloadWeek" | null;
  action: string;             // recommendation.action, verbatim
  planLine: string | null;    // "Your plan says 6–8 reps." when repTarget is set
  evidence: string;           // recommendation.evidence, verbatim, with a full stop
  explanation: HelpText;      // per kind, with {{placeholders}}
  steps: HelpText[];          // two at most
  articleId: string;
};
```

- The kind → title, explanation, steps and article table is design §12 CX1. Explanations use placeholders only; for example Progress: "Reaching the top of your planned range on every set for {{progressSessions}} sessions running is the signal to add weight."
- The sheet never computes or adds a value the call did not carry; it never shows anything for a Free account because it is never offered without a call.
- **Personal facts:** `deloadCadence` renders "Every **{ordinal(n)}** week of **{blockName}** lightens every lift." from the active block the client already shows on Today and Plan (web in-app pages read it with the existing scoped plan read); the exercise slot fills a deep-link label from the context's exercise. Absent data, or the public web: the general text.

## 9. The articles

63 articles. Every article named for A5 by an earlier slice is included (marked with its source); A4c's is not (RD-A5-20). Ids are permanent. "Pro" is the informational audience; every article is readable by every account.

**Getting started (6)**

| id | Title | Deep link · tour · notes |
|---|---|---|
| `what-overload-does` | What Overload does | `today` |
| `whats-new-in-overload-2` | What's new in Overload 2.0 | tour: What moved in Overload 2.0 |
| `find-your-way-around` | Find your way around: the five tabs | tour: What moved in Overload 2.0 |
| `where-did-exercises-and-gyms-go` | Where did Exercises and Gyms go? | `exercises`, `gyms` · **A2** |
| `where-did-my-settings-go` | Where did my settings go? | `settings` · **A4** |
| `iphone-and-web` | Use Overload on iPhone and the web | the iPhone app's TestFlight beta status in the shipped wording; plan import and billing are on the website |

**Logging workouts (12)**

| id | Title | Deep link · tour · context |
|---|---|---|
| `log-your-first-workout` | Log your first workout | `workout` · tour: Your first workout |
| `what-is-rir` | What is RIR? | `workout.rir` |
| `step-sizes` | Why the + and − steps change by equipment | OD-13 increments |
| `move-between-exercises` | Move between exercises | swipe, All exercises, Previous and Next |
| `swap-an-exercise` | Swap an exercise before you log | `workout.swap` |
| `correct-an-exercise` | Correct an exercise after logging | `workout` · `workout.correct` |
| `why-cant-i-swap-after-logging` | Why can't I swap after logging? | |
| `didnt-do-an-exercise` | Mark an exercise you didn't do | |
| `add-an-exercise-to-a-workout` | Add an exercise to any workout | `workout` · **A3b** |
| `edit-a-finished-workout` | Edit a finished workout | `history` · tour: Fix a logged workout · `history.editWorkout` |
| `wing-it-workouts` | Train without a plan: Wing-It | `today` |
| `log-cardio` | Log cardio | `today` |

**Progress and deloads (9)**

| id | Title | Deep link · tour · context · audience |
|---|---|---|
| `how-calls-work` | How progress, hold and deload work | `historyExercises` · Pro |
| `why-deload` | Why did Overload say Deload? | `exerciseHistory` (fallback `historyExercises`) · tour: Fix a logged workout · Pro |
| `hold-trend-flat` | What does “Hold — trend flat” mean? | `exerciseHistory` · Pro |
| `planned-deload-weeks` | Planned deload weeks | `plan` · `workout.deloadWeek` · personal fact `deloadCadence` |
| `not-enough-history` | Why a lift has no call yet | |
| `rir-and-calls` | How RIR can change a call | Pro |
| `how-e1rm-is-estimated` | How e1RM is estimated | `exercise.trend` · Pro |
| `gym-specific-weights` | Gym-specific weights | `gyms` · `workout.gymWeight` |
| `progress-spotlight` | The Progress Spotlight on Today | `today` |

**Plans and blocks (11)**

| id | Title | Deep link · tour · context · audience |
|---|---|---|
| `build-a-block-on-the-web` | Build a block on the web | `plan` |
| `build-a-block-on-iphone` | Build a block on iPhone | `plan` · **A4b** |
| `edit-your-active-block` | Edit your active block (what's fixed and why) | `plan` · `plan.lockLine` · **A4b** |
| `fix-the-items-to-finish` | Fix the items to finish | `planLibrary` · `plan.toFinish` · **A4b** |
| `swap-or-skip-a-day` | Swap a day or skip a workout | `today` |
| `change-this-week` | Change this week from Plan | `planChangeWeek` · tour: Plan your week · **A4** |
| `missed-days` | Missed a day: log it late, shift or skip | `today.missedDay` |
| `plan-library` | Plan Library: drafts, earlier blocks and activating | `planLibrary` |
| `import-a-plan` | Import a plan you wrote | `planImport` (web only) · Pro (`plan_import`) |
| `exercise-library` | Find an exercise or add your own | `exercises` |
| `manage-gyms` | Add, rename or archive a gym | `gyms` |

**Goals and records (6)**

| id | Title | Deep link · context |
|---|---|---|
| `set-a-goal` | Set a goal | `newGoal` |
| `goal-progress` | How goal progress is worked out | `goals` (the same e1RM function as the trend) |
| `goal-reached` | When you reach a goal | `goals` |
| `find-a-lifts-records-and-trend` | Find a lift's records and trend | `historyExercises` · `exercise.header` · **A4** |
| `new-best-set` | What counts as a new best set | `historyExercises` |
| `history-week-and-calendar` | Browse History by week or month | `historyCalendar` |

**Friends and sharing (7)**

| id | Title | Deep link · tour |
|---|---|---|
| `add-friends` | Find and add friends | `friends` · tour: Share with a friend |
| `what-friends-can-see` | What friends can see | `profilePrivacy` (display name, username, bio; friendship shares no training) |
| `share-a-workout` | Share a workout or a block | `history` (structure only) |
| `open-a-shared-workout` | Open a shared workout, link or code | `openShared` |
| `make-a-progress-card` | Make a progress card | `history` |
| `progress-card-from-a-new-best-set` | Make a progress card from a new best set | `historyExercises` · **A4** |
| `block-someone` | Remove a friend or block someone | `friends` |

**Account and Pro (8)**

| id | Title | Deep link · notes |
|---|---|---|
| `free-and-pro` | What's free and what's in Pro | `planAccess`; the capability lists, never prices |
| `check-your-plan` | Check your plan and access | `planAccess` |
| `back-to-free` | What happens to my data if I go back to Free? | Plan & Billing Questions |
| `cancel-any-time` | Can I cancel any time? | Plan & Billing Questions; web: `planAccess`; iPhone: no link |
| `subscribe-on-iphone` | Why can't I subscribe in the iPhone app? | Plan & Billing Questions; iPhone: `planAccess` (read-only) |
| `account-details` | Change your name, username, email or time zone | `accountDetails` |
| `reset-your-password` | Reset your password | the reset completes on the web from the email link |
| `send-feedback` | Send feedback or ask a question | `feedback` |

**Privacy and data (4)**

| id | Title | Deep link · context |
|---|---|---|
| `profile-privacy` | Who can find you and send you workouts | `profilePrivacy` · `settings.privacy` |
| `what-overload-keeps` | What Overload keeps, and who can see it | the Privacy Policy (`/privacy`) |
| `export-your-data` | Export your data | `exportData` |
| `delete-your-account` | Delete your account | `deleteAccount` |

The suggested chips: "Why did it say deload?" → `why-deload`; "What is RIR?" → `what-is-rir`; "Change an exercise after logging" → `correct-an-exercise`; "Swap today with another day" → `swap-or-skip-a-day`.

## 10. Web

### 10.1 Routes and files

| Route | Change |
|---|---|
| `/you/help` (new, `(app)`) | Help home (design §6) under the signed-in shell. Server component; `HelpSearch` client island reading `?q=`. `?section=tours` scrolls to Guided tours. At ≥1024 the three panes (design §10). |
| `/you/help/topic/[topicId]` (new) | Topic list; at ≥1024 the topic selected and its first article in the reading pane. Unknown topic: not-found inside the shell. |
| `/you/help/[articleId]` (new) | Article; `?exercise=<uuid>` fills the personal deep-link label through a scoped read (§6.3); unknown id: "This guide has moved." |
| `/help`, `/help/topic/[topicId]`, `/help/[articleId]` (new, `(marketing)`) | Public pages (design §11), static (`generateStaticParams`, `generateMetadata` from title and summary, canonical URLs from `PUBLIC_SITE_ORIGIN`). The contact card is the shipped `SupportCard` in a Suspense boundary at `#contact` on `/help`. No personal facts, no tours. |
| `/support` | Removed as a page; `next.config.ts` `redirects()` sends it to `/help` (308). |
| `/settings` | Help & guides row → `/you/help`; Take a tour row → `/you/help?section=tours` (keeps `data-tour="settings-replay"`). |
| `/settings/billing` | `BillingQuestions` accordion under the plan card (design §12 CX4), in every billing state. |
| `/you` | The "?" → `/you/help`. |
| `/` (Today) | `InvitationCard` between the greeting and the block card when `invitationVisible`. |
| `/feedback` | Reads `?category=` (one of the shared categories) and `?message=` (trimmed to the shipped maximum) to prefill; nothing else changes. |
| Workout, history, exercise, missed-day surfaces | `HelpButton` at each design §12 CX3 entry point. |

- `components/shell/nav-items.ts`: `HELP_LINK.href = "/you/help"`; a pure `isHelpPath(pathname)` makes the sidebar and rail mark Help & guides active (and no destination), while the phone tab bar marks You (it owns `/you`).
- `src/lib/auth-routes.ts`: `MARKETING_PATHS` gains `/help` (prefix-matched, so `/help/*`); `/support` stays public while the redirect is the only thing it serves.
- `src/lib/marketing/site.ts`: `INDEXABLE_PUBLIC_PATHS` swaps `/support` for `/help`; `sitemap.ts` adds every topic and article URL from the catalogue. The marketing footer's "Support" becomes "Help" → `/help`.
- Every in-product `/support` link (login, signup, forgot and reset password, the privacy page, delete account) → `/help`; in-app links → `/you/help`.

### 10.2 Components (`apps/web/src/components/help/`)

`help-search.tsx` (client island: field, results, best match, highlights, `aria-live` count, `/` shortcut), `suggestion-chips.tsx`, `tour-card.tsx`, `topic-grid.tsx`, `article-body.tsx`, `article-actions.tsx` (deep link, tour, share/copy), `help-button.tsx`, `help-sheet.tsx` (Radix Dialog; a bottom sheet under 768 and a centred 560 dialog above; an inner two-page state for the article; focus returns to the trigger), `recommendation-help.tsx` (CX1 from `recommendationHelp`), `help-panes.tsx` (desktop three panes). `components/today/invitation-card.tsx` and `components/settings/billing-questions.tsx`. Each new primitive joins the `/design-system` gallery in both themes.

## 11. iPhone

### 11.1 Routes and screens

| Route / screen | Change |
|---|---|
| `more/help/index.tsx` (was `more/help.tsx`; same URL) | `HelpHomeScreen`: search, chips, tours, topics, Still stuck? (Send feedback, Email support from `app-config`). `?q=` and `?section=tours` supported. `account/HelpScreen.tsx` and `HELP_INTRO` are retired; their actions live in Still stuck?. |
| `more/help/topic/[topicId].tsx` (new) | `HelpTopicScreen`. |
| `more/help/[articleId].tsx` (new) | `HelpArticleScreen`; header Share capsule (`Share.share` with the public URL); `?exercise=` fills the personal label from the client's cached exercise data, else the general label. |
| `more/settings.tsx` | Take a tour → `router.push("/more/help?section=tours")`; Help & guides unchanged (`/more/help`). |
| `today/TodayView.tsx` | `InvitationCard` between the greeting and the block card when `invitationVisible`; marks shown through `useMarkInvitationShown()` once. |
| `workout/*`, `insights/InsightBlock.tsx`, `insights/DeloadWeekBanner.tsx`, `workout/RirPicker.tsx`, `workout/SwapScreen.tsx`, `workout/ChangeExerciseScreen.tsx`, `workout/EditWorkoutScreen.tsx`, the missed-day prompt in `TodayView`, `ExerciseHistoryScreen`, `plan/BlockScreen.tsx`, `plan/SessionScreen.tsx` | `HelpButton` at each design §12 CX3 entry point. |
| `feedback.tsx` | Reads `?message=` to prefill (trimmed), as the web. |

### 11.2 Components (`apps/mobile/src/help/`)

`HelpSearchField`, `SuggestionChips`, `TourCard`, `TopicGrid`, `BestMatchCard`, `ArticleBody`, `HelpButton`, `HelpSheet` (RN `Modal` page sheet like `AllExercisesSheet`; an inner two-page stack; `accessibilityViewIsModal`; Reduce Motion fade), `RecommendationHelp`. `today/InvitationCard.tsx`. `api/account.ts` gains `useMarkInvitationShown()` (`POST /me/tour/invitation`, no retry storm; failures ignored) and reads `me.tour.overload2Invitation`.

### 11.3 Icon map additions (`packages/shared/src/design/icons.ts`)

`helpArticle` file-text / doc.text, `openInApp` arrow-up-right / arrow.up.right, `readGuide` book-open / book, `email` mail / envelope, `topicGettingStarted` circle-play / play.circle, `topicLogging` notebook-pen / square.and.pencil, `topicProgress` trending-up / chart.line.uptrend.xyaxis, `topicPlans` calendar-range / calendar, `topicGoals` target / target, `topicSharing` users / person.2, `topicAccount` circle-check / checkmark.circle, `topicPrivacy` shield / shield, `tourFixWorkout` square-pen / square.and.pencil. Existing concepts are reused for `help`, `search`, `share`, `close`, `tour`, `start` (the play disc), `feedback` (Not what you need?), `whatsNew` (the invitation tile). The A1 map test verifies the Lucide names; the SF names are checked on the simulator by the visual review (unverified until then). JavaScript only (RD-A5-30).

## 12. Tours

### 12.1 Registry (`packages/shared/src/tour/tours.ts`, new)

```ts
export type TourId =
  | "first-workout" | "fix-logged-workout" | "plan-week" | "share-friend" | "whats-moved";

export type TourDefinition = {
  readonly id: TourId;
  readonly title: string;
  readonly seconds: number;                 // the stated length ("60 sec")
  readonly icon: IconConcept;               // the card's disc
  readonly steps: readonly TourStepId[];    // in order
  readonly listed: boolean;                 // shown in Help's Guided tours
  readonly articleId: string;               // the article that links it
};

export const TOURS: readonly TourDefinition[]; // design §13 table
export const FIRST_RUN_TOUR: TourId = "first-workout";
export const INVITATION_TOUR: TourId = "whats-moved";
```

- `content.ts` keeps `TOUR_CONTENT` as the step dictionary (id, title, body), now with the design §23 steps; `goals`, `exercises`, `gyms` and `plan-billing` are removed with their placements (no tour uses them). `TOUR_NATIVE_BODIES` keeps its `navigation` and `plan` entries; its `settings` entry becomes "Your account, appearance and data live behind this gear. Take a tour in Settings opens Guided tours, where any tour replays."
- Web `lib/tour/steps.ts` keeps `PLACEMENT` per step id (new anchors: `today-block`, `today-call`, `today-schedule`, `history-first-row`, `plan-block`, `plan-change-week`, `plan-resources`, `you-title`, `you-friends`, `you-shared`, `you-settings`, `nav-help`, `you-help`) and gains `kind: "note"` (no targets). `tourSteps(tourId)` returns the joined steps.
- Native `tour/steps.ts` keeps its placement map (new anchors: `today-block`, `today-call`, `today-schedule`, `history-first-row`, `plan-block`, `plan-change-week`, `plan-resources`, `more-header`, `more-friends`, `more-shared`, `more-help`; `more-settings` exists).

### 12.2 Mechanism changes

- **Web engine and provider:** `start(tourId)`; the auto-start runs `FIRST_RUN_TOUR`; the popover renders a note step as a centred card with no spotlight. Outcomes are still recorded through `recordTourOutcomeAction` for every run (unchanged semantics: one latest outcome per account).
- **Native provider:** `start(mode, tourId)`; from Help (pushed on You) it first `router.dismissTo("/more")`, then starts, exactly like RD-A4-39; the native tour guard allows that one `dismissTo` from `/more/help*` too. The auto-start still needs `app-config.tourAutoStart` (21k RD-15), unchanged.
- No tour enters the workout screen, writes anything or opens a modal route.

## 13. Backward compatibility, OTA and build impact

- **API:** one optional field and one new endpoint; no field removed or renamed. Installed builds are unaffected.
- **OTA:** the catalogue, screens, sheets, tours and icon entries are JavaScript; the iPhone ships by staging OTA on the current development build. No native module, font, permission, `app.config.ts` or mobile `package.json` script change, so the Expo fingerprint is unchanged.
- **Old routes:** `/more/help` keeps its path (now a folder index). `/support` redirects. Settings' Take a tour still works on old builds (their own bundled tour).
- **Migration ordering:** A5's migration is independent of A4c's 9y (different table). If A4c's migration has not merged when A5's migration PR is written, A5 takes the next free name in order and records it; Production promotion applies them in folder order (CLAUDE.md promotion rule).

## 14. Authorization and privacy

- **Public pages** read the static catalogue and, for the frame's action and the contact card's variant only, the session's presence (as `/support` does today). They never read a profile, plan, exercise or set, and never render URL text except the escaped search words inside the field and the no-results line.
- **In-app pages** use `requireAccount()`; the only new reads are scoped (the invitation state; an exercise name by id, not-found for another account's custom exercise, which then shows the general label).
- **Invitation writes** take the account from the session or the verified token, never an id; the platform is a validated two-value enum. Another account's row is unreachable through the scoped client.
- **The recommendation sheet** renders only the call the server already gated; it adds no value and is absent wherever the gate withheld the call.
- **Search** never leaves the device; queries are not stored, logged or sent. "Not what you need?" only pre-fills the feedback form.
- **Isolation suite:** the new endpoint and the invitation reads join `tests/integration/isolation/` (a second account can neither read nor change the first account's invitation state, and its own mark leaves the first account due).

## 15. Testing

**Shared unit** (`apps/web/tests/unit/`):

- `help-catalog.test.ts`: `validateHelpCatalog()` returns no problems (schema, ids, lengths, related, destinations, tours, placeholders, word count, forbidden words, emoji, review window); the eight topics in order, each non-empty; the 63 ids and titles of §9 pinned; every A2, A3b, A4b and A4 deferral present.
- `help-values.test.ts`: each placeholder equals its config constant; changing a constant in a test double changes the rendered text; no literal rule numbers in article source; `{{e1rmFormula}}` agrees with `estimateOneRepMax` on sample values.
- `help-search.test.ts`: normalization (accents, quotes, punctuation); stopwords and stemming; the board's queries ("change exercise after logging" → `correct-an-exercise` best; "why did it say deload" → `why-deload`; "what is rir" → `what-is-rir`); typos ("delaod", "rir in reserv") still find their article; prefix while typing ("corre" → correct); synonyms ("lighter weight" → `why-deload`, "one rep max" → `how-e1rm-is-estimated`); empty query → none; nonsense → none; stable order on ties; every suggested chip and every article's first question is its own best match; no result over 8.
- `help-contextual.test.ts`: every `HELP_CONTEXTS` article exists; `recommendationHelp` for each kind returns the design §12 title, the verbatim action and evidence, and the right article; a stalled tag maps to `hold-trend-flat`; a scheduled deload to `planned-deload-weeks`; no output for a null recommendation (type-level).
- `help-destinations.test.ts`: the route-existence walk of both apps (§8.5); web-only destinations have no iPhone route; no purchase route on iPhone.
- `help-invitation.test.ts`: `invitationVisible` truth table.
- `tour-registry.test.ts` (extended): every tour's steps exist; every step is used by a tour; every step has a web placement or is a note, and a native placement, a note or `null` with a reason; anchor names are registered; the design §23 words pinned; the tours' lengths and listing.
- `workspace-boundaries` and the shared lint rule stay green with `help/`.

**Integration** (`apps/web/tests/integration/`, against `overload-dev`, after the migration review and apply):

- `invitation.int.test.ts`: an account with no row is due on both platforms; marking web spends web only; iPhone stays due; a repeat answers `spent: false`; creating the row sets `offeredAt` and leaves `getTourAutoStart` false; a new signup is pre-spent on both; outcome and offer fields are untouched for an account with a row.
- `mobile-tour-invitation.int.test.ts`: `GET /me` carries `tour.overload2Invitation`; `POST /me/tour/invitation` 200 shape and idempotency, 401, 403 suspended, 426 below the minimum version.
- **Isolation:** account B's mark never changes account A's columns; B's `GET /me` never reflects A's state; the route is in `tests/support/mobile-endpoints.ts`; `coverage.ts` notes the new write path on `TourProgress`.
- **Export:** the export file's `tourProgress` carries the two fields.

**Web components** (`apps/web/tests/unit/*.test.tsx`): Help home sections and counts; search island results, best match, highlights, live-region count, no-results state; chips run a search; article blocks (steps as `ol`, callout as `note`, headings); personal-fact fallback; the help sheet is a modal dialog that traps focus and returns it to the "?" on Escape and on Back to the set, and inside a workout shows no deep link or tour; `HelpButton` absent when there is no call; the invitation renders only when `invitationVisible` and calls the action once; Take a tour links to `/you/help?section=tours`; `/support` redirect present in `next.config.ts`; nav marks Help & guides active on `/you/help`; the public pages render without a session and contain no personal fact.

**iPhone** (`apps/mobile/tests/`): Help home, topic and article routes; search states; Still stuck? with and without a support address; the sheet opens over the workout without calling the router; the article inside the sheet hides its deep link and tour; the invitation shows only when visible and marks once, and never while a workout is in progress; Settings → Take a tour pushes `/more/help?section=tours`; a tour from Help returns to You's root before starting; the tour flow of each tour with the new anchors.

**Visual** (`overload-visual-review` on every UI ticket): the A1 gallery baselines (`apps/web/e2e/visual/__screenshots__/design-system.spec.ts/gallery-{390,768,1024,1440}-{light,dark}.png`) are regenerated with the new primitives in the same PR. The public `/help` and one public article need no account, so they get committed Playwright baselines at 390, 768, 1024 and 1440 in both themes (`apps/web/e2e/visual/help-public.spec.ts`). App screens are compared against §17 with a dev test account (`npm run dev:test-account`; a new `--overload2-invite` option leaves the invitation due, RD-A5-35) and reviewed, not committed (A3/A4 precedent). iPhone simulator checks the run cannot perform are reported as unverified, with Reduce Motion, Reduce Transparency and larger text on and off.

## 16. Slicing (reviewable PRs into a feature branch, then `staging`)

1. **Shared catalogue and search:** `help/` modules, the 63 articles, values, destinations, contexts, search, the icon entries, and every shared unit test in §15. No UI. (May split into 1a modules and tests, 1b articles, if review size demands.)
2. **Web Help Center:** `/you/help*`, the public `/help*`, the `/support` redirect, sitemap and links, nav and Settings rows, `/feedback` prefill, desktop panes, the Plan & Billing Questions block, gallery primitives and baselines, public baselines.
3. **iPhone Help Center:** `more/help*` screens, Still stuck?, Settings rows, share, feedback prefill.
4. **Contextual help, both clients:** `HelpButton`, `HelpSheet`, the recommendation sheet, every CX3 entry point.
5. **Tours, both clients:** `tours.ts`, step words and anchors, the web note step, `start(tourId)`, Help's tour cards, the dismiss-to-root start on iPhone, first-run tour.
6. **The invitation:** the migration (only after its independent review), `invitation.ts` server code and action, the API field and endpoint, both cards, `dev-test-account --overload2-invite`, integration and isolation tests.
7. **Guidance:** the release note (design §23), and the guidance check that every article still matches the shipped screens.

Each PR runs lint, typecheck, format, unit, the integration suite where it touches the server, the build, and `overload-visual-review`; iPhone changes are published to the staging OTA channel for the owner's device check.

## 17. Visual acceptance references

From `docs/pitches/overload-2-0/o2-00-design-governance/assets/reference/`: `p3h-help-*`, `p3h-helpSearch-*`, `p3h-article-*`, `p3h-invite-*`, `p3t-workoutHelp-*`, `p3w-dHelp-*`, `p3s-me-*` and `p3w-mwYou-*` (the "?" on You), `p3s-settings-*` (Help rows), `p3x-navs-*` (sidebar and rail Help), `p3e-dBilling-*` (the Questions block), plus `preview.tsx` here. `p3h-todayHelpB-*` is non-binding and not built. The deviations in design §20 are the only accepted differences.

## 18. Acceptance criteria

1. The "?" on You (iPhone, phone web), Help & guides in the desktop sidebar and rail, and Settings → Help & guides open Help & guides; Settings → Take a tour opens it at Guided tours.
2. Help home shows search, the four suggested questions, the four guided tours, the eight topics with real counts, and Still stuck? with Send feedback and (when configured) Email support, on both clients.
3. Typing a natural question shows results as you type, with a best match when one clearly leads, matched words highlighted, More results and Not what you need?; no results shows the no-results state; nothing is sent to a server.
4. Articles render the answer first, steps, callouts with shipped tags, the primary deep link for the platform, the tour where there is one, and Related; rule numbers equal the progression config.
5. At ≥1024 Help is three panes with URL state and Help & guides active; at 768–1023 one column; under 768 the phone layout with You selected.
6. `/help`, `/help/topic/*` and `/help/*` render signed out, read no account data, end with the shipped contact card, and are indexable; `/support` redirects to `/help`.
7. In the workout, the "?" on a call opens a sheet with the call's own tag, action and evidence, the kind's explanation and the right article, which opens inside the sheet; nothing navigates away; Back to the set returns focus. A Free account never sees a recommendation "?".
8. Every CX3 entry point opens its article's sheet on the clients listed.
9. The web Plan & Billing shows the Questions block; the iPhone shows no price, purchase link or "upgrade" anywhere in Help.
10. Five tours run on both clients with the design §23 words; the first-run tour is "Your first workout"; any listed tour replays from Help.
11. An existing account sees "Overload 2.0 is here" once on the web and once on the iPhone, above the block card, never while a workout is in progress; Take the tour starts "What moved in Overload 2.0"; a new account never sees it.
12. Every help test in §15 passes, including link integrity, config-sourced numbers, self-retrieval and the review window; the isolation and gating suites stay green.
13. Every screen passes `overload-visual-review` in light and dark at the listed widths, with no glow (OD-15), token-only styling and mapped icons; Reduce Motion and Reduce Transparency behave as design §21.
14. No AI, no chatbot, no paid gate, no stored progression value; the one migration is applied to `overload-dev` only after its review.

## 19. Explicit non-goals

A chatbot or AI answers; generated help text; search analytics or stored queries; per-tour completion marks; articles about unshipped features (A4c units until it ships); Phase C visibility help; landing-page Help links; a help CMS or database; videos or images in articles; a native build.

## Resolved Decisions

| # | Decision | Rationale and authority |
|---|---|---|
| RD-A5-1 | Help content is typed TypeScript in `packages/shared/src/help/`, rendered by the iPhone, the in-app web and the public web; no database, no CMS, no content API; an OTA carries content to the iPhone. | OD-10 "shared, code-based content"; architecture §8 "no database and no search service"; CLAUDE.md shared-package rules. |
| RD-A5-2 | The catalogue launches with the 63 articles in §9 across the architecture's eight topics, including every article A2, A3b, A4b and A4 deferred to A5. | Architecture §8 topics; the earlier slices' recorded deferrals; `overload-help-content`. |
| RD-A5-3 | Rule numbers are placeholders resolved from `progression/config.ts` (and the plan and billing constants); a test forbids literal rule numbers in article text. | Architecture §8 "never retyped"; `overload-help-content` "Numbers come from code". |
| RD-A5-4 | Search is a deterministic client-side scorer over title, questions, synonyms, summary and body with stemming, synonym groups and bounded edit distance; no AI, no network, nothing stored or logged. | OD-10 "search with natural phrasing", no chatbot; architecture §8 "client-side … typo-tolerant … works offline"; CLAUDE.md personal-data and no-tracking rules. |
| RD-A5-5 | A best match is shown only when the top score passes a threshold and leads the second by 25%; at most 8 results; constants pinned by tests, with self-retrieval as the tuning guard. | `p3h-helpSearch-*` draws one best match; a weak best match would mislead; deterministic and testable. |
| RD-A5-6 | A suggested-question chip fills the search with its phrase and shows its results (best match with its action), rather than opening the article directly. | The board's search screen is that state; one path teaches search; architecture §8 "Suggested questions" above search. |
| RD-A5-7 | "Not what you need?" opens the feedback form with Question chosen and the search words pre-filled and editable, never sent automatically; the web feedback page gains `?category=` and `?message=` prefill (validated, trimmed), as the iPhone. | Architecture §8 "goes to feedback, which a person reads"; CLAUDE.md personal data (nothing leaves without the lifter's send); parity. |
| RD-A5-8 | The recommendation sheet repeats the call's tag, action and evidence verbatim and adds a per-kind explanation from the catalogue; it never rewords the evidence (a deviation from the board's "You got…" sentence). | Architecture §6 "the same numbers as the evidence line"; the shared package's one recommendation-wording builder; OD-2 reviewed: the wording is not an approved design detail. |
| RD-A5-9 | Inside a workout, the full article opens inside the same sheet, and its deep links and tour button are hidden there. | Architecture §6 "The sheet never leaves the workout"; `overload-help-content` Never list. |
| RD-A5-10 | In-app web Help lives at `/you/help` in the signed-in shell; the public Help at `/help` in the marketing group, static; no redirect between them. | `p3w-dHelp-*` draws the app shell; CLAUDE.md "a public page reads no account data"; a session-based redirect would trap suspended accounts away from public help. |
| RD-A5-11 | `/support` becomes a permanent redirect to `/help` (`next.config.ts`), every link moves, the sitemap swaps it, and the shipped contact card sits at `/help#contact` with its two variants. | Architecture §8 "replacing `/support`, with the contact card at the bottom"; no feature removed. |
| RD-A5-12 | The invitation's "seen" state is two nullable timestamp columns on `TourProgress` (web, iPhone), added by one additive migration that **needs an independent migration review** before `overload-dev`; fallback if rejected: device storage keyed by account id. | Architecture §8 "once per account per platform" and its two named options (§5.1 shows why `ReleaseSeen` and the existing `TourProgress` columns cannot hold it); the run brief's migration rule; CLAUDE.md migration stop conditions (additive, nothing destroyed). |
| RD-A5-13 | Accounts created after A5 is live are pre-spent at signup; marking an account without a row creates it with `offeredAt` set so the first-run tour never re-arms; "shown" is stamped on first display. | "Existing accounts" (architecture §8); the 21k/Pitch 11 auto-start rule (`offeredAt` NULL = due); the board's "Shown once." |
| RD-A5-14 | The invitation sits between the greeting and the block card for its one showing, as drawn; it is hidden while a workout is in progress or the first-run tour is due or running, and waits unspent. | `p3h-invite-*` (an approved board answers architecture decision 9's placement question); architecture §8 "never over a workout"; OD-2's block-card placement holds on every other view. |
| RD-A5-15 | Five tours: the four listed in Help (Your first workout, Fix a logged workout, Plan your week, Share with a friend) and the invitation's "What moved in Overload 2.0", reached from the invitation and its article; the 11-step tour retires and unused steps are removed. | Architecture §8 (four tours; the 11-step tour replaced); `p3h-invite-*` "See what moved in 60 seconds"; `overload-onboarding` (stale steps removed). |
| RD-A5-16 | On iPhone a tour started from Help first returns to You's root (`dismissTo("/more")`) and then starts; the native tour guard allows that `dismissTo` from `/more/help*`. | RD-A4-39 and 21k RD-5: the native tour runs from tab roots and never pops a stack the lifter left open. |
| RD-A5-17 | The web tour gains the iPhone's note step (a centred card with no spotlight) for things a tour cannot point at, such as the inside of a workout. | `overload-onboarding` (anchor to real controls; never describe a control the lifter cannot see); 21k already has notes. |
| RD-A5-18 | The automatic first-run tour becomes "Your first workout"; the iPhone auto-start stays behind `MOBILE_TOUR_AUTO_START` as shipped. | Architecture §8; 21k RD-15. |
| RD-A5-19 | Settings → Take a tour opens Help at Guided tours on both clients; the `settings` step's words change to say so. | Architecture §4 "Take a tour: Help & guides → Guided tours; Settings (Consolidated)"; `p3s-settings-*` draws a chevron row. |
| RD-A5-20 | A4c's "Use kilograms or pounds" article is not in A5: A4c's guidance ticket adds it once A4c ships. If A4c merges before PR 1, PR 1 adds it. | `overload-help-content` "An article describing an unshipped feature as available" is forbidden; README A4c status (draft, no migration). |
| RD-A5-21 | Two personal facts, signed in only: the active block's name and deload cadence in the deload callout, and the exercise's name in a contextual deep link, from data the client already holds (or a scoped read on the web); the public web never personalises and no URL text is printed. | `p3h-article-*` draws "Strength Block 2" and "Overhead Press"; CLAUDE.md isolation and public-page rules; reflected-text safety. |
| RD-A5-22 | An article's Share shares its public URL (`PUBLIC_SITE_ORIGIN/help/{id}`) through the system share sheet (iPhone) or Web Share with a copy-link fallback (web). | `p3h-article-*` draws the share capsule; public content only. |
| RD-A5-23 | The public help pages are indexable, with titles and summaries as metadata. | Public, static, accurate content; architecture §11 asks for Help links on the landing page. |
| RD-A5-24 | Articles carry `lastReviewed`; the catalogue test fails when one is older than 180 days, forcing a review. | `overload-help-content` "no article past its review window"; architecture §8 "listed for review". |
| RD-A5-25 | A5's What's New entry is not significant; the invitation is the 2.0 announcement, so no modal competes with it. | A3/A4 deferred the announcement to the invitation; `overload-onboarding` "significant means the modal". |
| RD-A5-26 | The only API change is an optional `tour.overload2Invitation` on `GET /me` and an idempotent `POST /me/tour/invitation`; no content endpoint. | The run brief ("prefer none … additive only"); CLAUDE.md mobile API rules. |
| RD-A5-27 | The web Plan & Billing Questions block (A4-deferred) is built as an accordion of three articles, shown in every billing state; billing answers are written to be true in every state; the iPhone gets none. | `p3e-dBilling-*`; RD-A4-21; `p3e-access-*` has no Questions; OD-11. |
| RD-A5-28 | No "?" on Today and none on Today's compact call lines; the recommendation "?" lives in the workout's call panel and the exercise page's Next time. | OD-4; `p3h-todayHelpB-*` is non-binding; `p3t-workoutHelp-*`. |
| RD-A5-29 | The iPhone "Get help" screen is replaced by Help home at the same route; its Send feedback and Email support move into Still stuck?, so nothing is removed. | README RD-6 (keep `more` routes); OD-5 "No feature is removed". |
| RD-A5-30 | The icon additions (§11.3) are JavaScript only. | `overload-design-system` native-build implications; OTA-safe (RD-A4-27). |
| RD-A5-31 | Seven PRs as in §16, shared catalogue first. | Pitch §2 appetite; the catalogue is what every other PR renders. |
| RD-A5-32 | Tours carry no completion marks, badges or progress in Help. | `overload-design-system` no gamification; "replay any time". |
| RD-A5-33 | `audience` is informational: a quiet "Pro" caption, never a lock or a hidden article. | OD-10 no paid gate; `overload-help-content`. |
| RD-A5-34 | The desktop home and search states are designed from `p3w-dHelp-*`: topics, then Suggested or results in the middle pane, and Guided tours or the best match in the reading pane. | The board draws only the article state; A4 RD-A4-25 precedent for default detail. |
| RD-A5-35 | `npm run dev:test-account` gains `--overload2-invite` to leave the invitation due on a fresh staging account. | New accounts are pre-spent (RD-A5-13); the owner's staging check needs one that is not. |
| RD-A5-36 | The public contact card keeps `/support`'s two variants from the session's presence only. | The shipped `/support` behaviour (Public Accounts R9/R10); reads no account data. |
| RD-A5-37 | Search highlights use `accentSoft` with `text`, not a colour alone, and are not announced separately. | `p3h-helpSearch-*`; accessibility (design §21). |

## Open Questions

None. Owner actions are gates, not questions: approving the invitation migration after its independent review (RD-A5-12), and, later, the Production promotion of Overload 2.0.

## Future considerations

- Per-account "Recently viewed" guides, if lifters ask (device-only).
- A public changelog link from `whats-new-in-overload-2` once the public launch entry exists.
- Android destinations when the Android app lands (`HelpPlatform` gains `"android"`).
