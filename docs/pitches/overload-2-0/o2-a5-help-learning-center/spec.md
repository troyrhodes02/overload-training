# Overload 2.0 · A5 — Help & Learning Center (spec)

**Version:** 0.3 (draft, 2026-12-09; amended after independent review, RD-A5-38 to RD-A5-52; amended after the PR 1 review, RD-A5-66 to RD-A5-74; amended after the PR 4 review, RD-A5-108 to RD-A5-113; amended by PR 5 and its review, RD-A5-114 to RD-A5-128; amended by PR 6, RD-A5-129 to RD-A5-134; amended after the PR 6 review, RD-A5-135 to RD-A5-140; amended by PR 7, the guidance check, RD-A5-141 to RD-A5-150; amended after the PR 7 review, RD-A5-151 to RD-A5-155)
**Status:** Built on staging only (A5 PRs 1 to 6 merged into `staging`; PR 7, the guidance check, merges next; no migration). Production promotion is part of Overload 2.0 and needs separate owner approval.
**Linear:** OVE-360 (these documents). Implementation issues are created from §16 when the slice is scheduled.
**Pitch:** [pitch.md](pitch.md). **Design:** [design.md](design.md). **UI preview:** [preview.tsx](preview.tsx) (the visual contract; read it before any UI ticket).
**Program:** [../README.md](../README.md) (OD-2, OD-4, OD-10, OD-11, OD-15), [../phase-3-architecture.md](../phase-3-architecture.md) §3, §4, §6, §8 and §13, the A1 contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md).
**Client scope:** both (web phone, tablet and desktop; the public web; iPhone).
**Capabilities:** none new. Help, tours, the invitation and contextual help are Free. Calls stay behind `progression_insights`; the recommendation sheet exists only where the server already returned a call.
**Migrations:** none. The invitation is computed from columns that already exist (`Profile.createdAt`, `TourProgress.outcomeAt`, the What's New seen point) and a cutover date from the release-note catalogue, and it is spent through the shipped tour-outcome path (§5, RD-A5-12).
**Native build:** none (every iPhone change ships by staging OTA).

## 1. Summary

A5 builds the Help & Learning Center the owner made mandatory (brief §8, OD-10). One typed catalogue of 62 articles in eight topics lives in `packages/shared/src/help/`, rendered by the iPhone, the signed-in web and a public `/help`. Search matches natural phrasing deterministically on the client. "?" buttons open help sheets in place; in a workout the sheet repeats the call's own evidence and never leaves the workout. Articles deep-link into each app. The single 11-step tour becomes five short tours, and existing accounts see a one-time "Overload 2.0 is here" card on Today.

Content needs no API: it ships in the shared package and the app bundle, so an OTA carries it. The server gains no new state: the invitation is computed on read from existing columns and spent by the shipped `recordTourOutcome` path, and `GET /me` gains one optional computed field.

## 2. Problem

See [pitch.md](pitch.md) §1 and the shipped inventory in [design.md](design.md) §3. In short: Help is a contact card; nothing explains a call where it appears; the tour is one long walk that cannot be aimed at a task or explain what moved; existing lifters are never told the app changed; earlier slices deferred their articles here; and signed-out visitors have only `/support`.

## 3. Scope and non-scope

**In scope:** design.md §6 to §15 on both clients and the public web; the shared modules in §7 and §8; the 62 articles in §9; the invitation's eligibility rule, server read and API field in §5 and §6; the tours in §12; the guidance in design §23; the tests and baselines in §15.

**Not in scope** (pitch §4): any AI, chatbot or generated text; any paid gate; A4c's units article (RD-A5-20); A6 (Free/Pro audit and unified lists); B (profile-first You); C (help for opt-in visibility, written with C); D (landing Help links, the public frame's restyle); a search service, search analytics or stored queries; any change to the engine, entitlements, billing, sharing rules or a logged-history write path.

## 4. Core concepts

- **Article.** A typed, version-controlled record in the shared package: id, title, one-sentence summary, topic, question phrasings, synonyms, body blocks, deep links per platform, related ids, audience, the platforms it appears on (default both), tour, last reviewed. Content, never a database row.
- **Topic.** One of eight fixed groups, in the architecture's order.
- **Value placeholder.** A named slot in article text (`{{progressSessions}}`) filled from the progression config and other shared constants at render time, so a number in Help is the number the engine uses.
- **Destination.** A named place (`historyExercises`, `planChangeWeek`, …): either an app route on each platform (or none on a platform), or an external page on the Overload website (`privacyPolicy`), which the iPhone opens in the browser. Articles name destinations, never URLs. A link whose destination needs a value the reader lacks (an exercise) names a fallback destination.
- **Context.** A named contextual entry point (`workout.call`, `workout.rir`, …) mapping a "?" to an article and a sheet. Code references contexts by id; a test pins every id.
- **Personal fact.** One of two article slots filled, signed in only, from the lifter's own data the client already holds: the active block's name and deload cadence, and the exercise the article was opened for. Never on the public web.
- **Tour.** A named, ordered list of tour step ids with a title, an estimated length and an icon. Steps keep their shared words and per-client placement (Pitch 11, 21k). `TourProgress` keeps one outcome per account, which from A5 means **the latest outcome of any tour** (§5.4).
- **The Overload 2.0 invitation.** A Today card for accounts that existed before Overload 2.0 reached their environment, offered once per account (on whichever client the lifter opens first) until it is answered.

## 5. Data model

**No migration and no new stored state** (RD-A5-12). The invitation is a pure function of values that already exist, and it is spent by the shipped tour-outcome write. This settles the architecture's open decision 9 ("store 'seen' in `ReleaseSeen` or `TourProgress`") on the `TourProgress` side, without a column.

### 5.1 The cutover

The cutover (`overload2Cutover()`) is read from the release-note catalogue, not typed: it is 00:00 UTC on the `date` of A5's What's New entry ("Help & guides", design §23), named by `OVERLOAD_2_NOTE_ID` in `help/invitation.ts`. That entry is dated provisionally at staging delivery and **re-dated (with its id) to the Production day** like the other provisional 2.0 entries (`release-notes/entries.ts`), so the cutover moves with it; the same change updates `OVERLOAD_2_NOTE_ID`, and a test fails if the id does not resolve to an entry. On staging the cutover is the staging delivery day.

### 5.2 Eligibility (computed on read)

An account is eligible for the invitation when **all** of these hold:

1. `Profile.createdAt` is before the cutover (it existed before Overload 2.0 reached this environment);
2. no What's New dialog is pending for it (`getWhatsNewDialog(account)` is null: the unseen significant entries, read before the layout's one-dialog-per-load hold);
3. its `TourProgress.outcomeAt` is null, or there is no row, or `outcomeAt` is before the cutover.

```ts
// packages/shared/src/help/invitation.ts (pure)
export function overload2InvitationEligible(s: {
  createdAt: Date;
  whatsNewPending: boolean;
  tourOutcomeAt: Date | null;   // null when there is no row or no outcome
  cutover: Date;
}): boolean {
  return (
    s.createdAt < s.cutover &&
    !s.whatsNewPending &&
    (s.tourOutcomeAt === null || s.tourOutcomeAt < s.cutover)
  );
}
```

Whether the card is drawn is a second, client-side check (`invitationVisible`, §7.6): no workout in progress, no tour due or running, and no What's New dialog pending.

### 5.3 Spending it

- **Take the tour** starts the "What moved in Overload 2.0" tour; that run's outcome (`finished` or `skipped`) is recorded like every run, which spends the invitation. A run that ends without an outcome (interrupted by navigation or by leaving the app, as shipped) leaves it due, so the card returns on the next Today. Accepted.
- **Not now** and **✕** record `skipped` through the shipped write: the web server action `recordTourOutcomeAction("skipped")`, the iPhone `PUT /api/mobile/v1/me/tour/outcome` with `{ outcome: "skipped" }`. The card hides at once; a failed write leaves it due and it shows again next time.
- **Any tour outcome on or after the cutover spends it**, on either client: a replay from Help, the first-run tour, the "What moved" tour, or a replay from Settings in an installed 1.0.0 build (its bundled 11-step tour records an outcome through the same endpoint). Accepted: a lifter who has run a tour since 2.0 has found the tours and Help.
- **Shown is not spent.** The card stays, visit after visit, until it is answered. It is offered once per account: answering on the web spends it on the iPhone too, and the other way round.
- `recordTourOutcome` is unchanged: it upserts the acting account's row (creating it with `offeredAt` set, so a first-run tour can never re-arm) and never reads input other than the validated outcome.

### 5.4 `TourProgress` now holds the latest outcome of any tour

The single `outcome` / `outcomeAt` pair already records "the latest finished-or-skipped outcome, first run or replay" (`lib/tour/progress.ts`). With five tours it means **the latest outcome of any tour**; no column changes. The admin account directory's Tour column (`lib/data/admin/accounts.ts` `tourOutcomes`, shown by `components/admin/account-directory.tsx` and `app/admin/accounts/[id]/page.tsx`) therefore shows the latest outcome of any tour; PR 5 (tours) relabels it "Latest tour" with a one-line description, values unchanged (RD-A5-50). It stays metadata: no tour id, no training content.

### 5.5 Why not the alternatives (RD-A5-12)

- **New columns on `TourProgress`** (the draft's per-platform "shown" timestamps): a migration while 9x and A4c's 9y await review and Production is unapproved. Reversible later: if the owner wants a per-platform offer, that is a migration and owner approval.
- **Device storage** (iPhone storage, the browser's `localStorage`): per device and per browser, so the card re-shows in every new browser and after a reinstall.
- **A reserved `ReleaseSeen` id**: the seen point is shared with What's New, and installed 1.0.0 apps advance it when their What's New dialog shows, which would spend the invitation without the lifter ever seeing the card.

| Field | Stored? | Source | Notes |
|---|---|---|---|
| Invitation eligible | no | §5.2, computed per request | the server's `GET /me` field and Today's web read |
| Invitation spent | no new value | `TourProgress.outcomeAt` ≥ cutover | written only by the shipped `recordTourOutcome` |
| Cutover | no | the A5 release-note entry's date | re-dated at Production with the entry |
| Help content, search index, reading time | no | the shared catalogue at render time | no database, no search service |

## 6. Server and API

### 6.1 Web server (`apps/web/src/lib/tour/invitation.ts`, server-only)

```ts
/**
 * True when the acting account is eligible for the Overload 2.0 invitation
 * (spec §5.2). Reads only the acting account's profile creation time, its
 * TourProgress outcome time and its What's New state, on account.db.
 */
export async function getOverload2Invitation(account: Account): Promise<boolean>;
```

- Runs on `account.db` (scoped): the acting account only, no id input, no write. Memoised per request with React `cache` like `getTourAutoStart`; `getWhatsNewDialog` is already cached per request. *Amended by RD-A5-138: it takes an optional second argument, the caller's own What's New read, which `GET /me` passes (a route handler has no React cache), so What's New is read once per request.*
- **No new server action and no new write.** Not now and ✕ call the shipped `recordTourOutcomeAction("skipped")`, then `router.refresh()`.
- **Today** (`src/app/(app)/page.tsx`) reads `getOverload2Invitation(account)` with the data Today already has, and renders the card only when `invitationVisible(...)` (§7.6) is true. *Amended by RD-A5-138: for an invited account it reads only `getTourAutoStart`; `whatsNewPending` is `false` there, because eligibility already read the same memoised What's New and found none pending.*

### 6.2 Mobile API (additive within v1)

| Change | Contract (`packages/shared/src/contracts/account.ts`) | Behaviour |
|---|---|---|
| `GET /api/mobile/v1/me`: `tour` gains an optional computed field | `TourStateDto = { autoStart: boolean; overload2Invitation?: boolean }` | `getOverload2Invitation(account)` for the acting account; always present from an A5 server |

- **The only API change.** No new endpoint and no new stored state: the iPhone spends the invitation through the shipped `PUT /me/tour/outcome` (`recordTourOutcome` in `apps/mobile/src/api/account.ts`). The draft's `POST /me/tour/invitation` is removed.
- `GET /me` keeps the standard pipeline: the bearer token verified with `supabase.auth.getUser`, the account from the verified user, 401 `unauthorized`, 403 `account_suspended`, 426 `upgrade_required` below the minimum version, the error envelope.
- **No content endpoint.** Articles, topics, tours and search ship in the bundle (RD-A5-26). The support address keeps coming from `app-config` (21j).
- **Backward compatibility:** installed builds (1.0.0 (4), (5), the staging development build) ignore the new field. A new app on an older server reads a missing field as "not eligible" and shows no invitation. An installed build's tour replay after the cutover spends the invitation (§5.3), accepted.

### 6.3 Unchanged reads used in new places

- The workout's and exercise page's call (`OccurrenceProgressionDto.recommendation`, `tag`, `rirEffect`, `suggestion`; the exercise page's `HistoryNextDto`) feed the recommendation sheet. No new field, no new gate: the sheet appears only when `recommendation` is non-null, which a Free account never receives.
- Today's block card data (active block name and `deloadEveryWeeks`) and the exercise name already on screen feed the personal facts (§8.7). On the web's in-app article page (`/you/help/[articleId]?exercise=<uuid>`), the exercise name is read with a scoped `account.db.exercise.findFirst` (library or the account's own custom exercise); any other id resolves to nothing and the general label shows.
- `supportEmail()` (web) and `app-config.supportEmail` (iPhone) feed Email support.

## 7. Shared package: `packages/shared/src/help/`

Source-only and platform-independent like the rest of the package: no React, no React Native, no `next`, no DOM, no `process.env` beyond `NODE_ENV` (rule B3e, enforced by lint and `scripts/workspace-boundaries.mjs`). Imports allowed: `../progression/config`, `../progression/e1rm` (the formula agreement test only), `../logging/increments` (`weightSteps`, `formatStep`, `REPS_STEP_LABEL`), `../plan/validation` (`DEFAULT_DELOAD_EVERY_WEEKS`), `../billing/plans` (`TRIAL_DURATION_DAYS`), `../release-notes/catalog` (the cutover entry, §5.1), `../legal/privacy` and `../site/origin` (§8.5, RD-A5-22), `../design/icons` (concept names), `../tour/tours` (tour ids).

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
  /**
   * Used when `destination` needs a value the reader does not have (no
   * exercise in context, the public web): a destination that needs none.
   * Required by validation whenever `destination` takes a parameter.
   */
  fallbackDestination?: HelpDestinationId;
  /** The label for the fallback (defaults to its destination's label). */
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
  /**
   * Where the article appears: omitted = both. An article absent on a
   * platform is out of that platform's catalogue, search, topic counts,
   * Related lists and contexts (RD-A5-43). The public web is "web".
   */
  readonly platforms?: readonly HelpPlatform[];
  readonly lastReviewed: string;         // YYYY-MM-DD
};
```

### 7.2 Modules

| Module | Contents |
|---|---|
| `topics.ts` | `HELP_TOPICS`: id, title, icon concept, one-line blurb, in the architecture's order |
| `articles/<topic>.ts` (8 files) | the articles of one topic, in display order |
| `catalog.ts` | `HELP_ARTICLES` (all, topic order then file order), `articlesFor(platform)`, `helpArticle(id, platform)` (null when absent on that platform), `articlesInTopic(topic, platform)`, `HELP_SUGGESTED` (four chip phrases with their target ids), `validateHelpCatalog()` returning every problem (like `ReleaseNotesError`) |
| `values.ts` | `HELP_VALUES` (§8.2), `sessionsInARow(n)` ("one session", "two sessions in a row", "three sessions in a row"…; RD-A5-66) and `renderHelpText(text, values)` → segments (`{ text, bold }[]`) |
| `destinations.ts` | `HELP_DESTINATIONS` (§8.5), `resolveDestination(id, platform, params?)` and `resolveDeepLink(link, platform, context)` (applies `fallbackDestination`) |
| `synonyms.ts` | `HELP_SYNONYMS` (term groups) and `HELP_STOPWORDS` |
| `search.ts` | `normalizeHelpText`, `buildHelpIndex(articles)` (called with `articlesFor(platform)`), `searchHelp(query, index)` (§8.4) |
| `contextual.ts` | `HELP_CONTEXTS` (§8.7) and `recommendationHelp(input)` → the sheet model. Refers to articles by id only and never imports `catalog.ts` or `articles/*`, so the workout bundle does not carry the catalogue (RD-A5-52) |
| `reading.ts` | `readingMinutes(article)`, `updatedLabel(article)` (§8.6) |
| `invitation.ts` | `OVERLOAD_2_INVITATION` words and tour id; `OVERLOAD_2_NOTE_ID` and `overload2Cutover()` (§5.1); `overload2InvitationEligible(state)` (§5.2); `invitationVisible(state)` (§7.6) |
| `copy.ts` | `HELP_COPY`: every UI word on the Help screens (§7.5) |

### 7.3 Rendering

Both clients render `HelpBlock[]` with their own components (`ArticleBody`), from `renderHelpText` segments. Bold is the only inline mark. Blocks with `platforms` render only on those platforms; the public web is `"web"`. A callout `tone` draws the shipped tag (Progress, Deload, Hold — trend flat, Deload week) before its text.

### 7.4 Tours (`packages/shared/src/tour/`)

See §12. `tours.ts` is new; `content.ts` keeps the step words.

### 7.5 Shared words (`help/copy.ts`)

"Help & guides", "Search help or ask a question", "Search help", "Guided tours", "Topics", "Suggested", "Best match", "More results", "Read the guide", "Read the full guide", "Related", "Help article", "{n} min read", "{n} min", "Updated for Overload 2.0", "replay any time", "{n} sec", "{n} articles", "No guides match “{q}”.", "Try fewer words, or one of these:", "Not what you need?", "Ask us; a person reads every question", "Still stuck?", "Still stuck? Ask us", "Still stuck? Contact us", "Send feedback", "Email support", "This guide has moved.", "Go to Help & guides", "Share this guide", "Link copied", "Back to the set", "Take the {length} tour", "on the Overload website", "{n} guides found", "No guides found", "Questions". Invitation: "Overload 2.0 is here", "See what moved in 60 seconds. We'll only ask once." (RD-A5-40), "Take the tour", "Not now". The recommendation sheet titles and explanations are in `contextual.ts` (§8.7).

### 7.6 Invitation visibility (`help/invitation.ts`)

```ts
export function invitationVisible(s: {
  eligible: boolean;            // server: §5.2 (web: getOverload2Invitation; iPhone: me.tour.overload2Invitation === true)
  workoutInProgress: boolean;   // Today already knows
  tourDueOrActive: boolean;     // see below
  whatsNewPending: boolean;     // a What's New dialog is waiting (RD-A5-41)
}): boolean {
  return s.eligible && !s.workoutInProgress && !s.tourDueOrActive && !s.whatsNewPending;
}
```

- **`tourDueOrActive`** is true while any tour is running, or while the first-run tour is due **and will actually start** on this client:
  - web: `getTourAutoStart(account)` (the web always auto-starts a due tour);
  - iPhone: `me.tour.autoStart === true && appConfig.tourAutoStart === true` (RD-A5-42). With `MOBILE_TOUR_AUTO_START` off, an existing account whose row is still due would otherwise never see the invitation on iPhone, because the auto-start never runs there.
- **`whatsNewPending`**: web, the layout's `getWhatsNewDialog(account)` is non-null; iPhone, `me.whatsNew !== null`. The native first-run tour already waits the same way (`apps/mobile/src/tour/TourProvider.tsx`, the `due` check beside the auto-start). The server's eligibility already excludes a pending dialog; the client check covers the visit in which the dialog is dismissed before `me` refetches.
- **Shown is not spent** (§5.3). The card renders whenever `invitationVisible` is true. Not now and ✕ record `skipped` (web `recordTourOutcomeAction`, iPhone `recordTourOutcome` → `PUT /me/tour/outcome`) and hide the card at once; Take the tour starts the `whats-moved` tour and hides the card while it runs (a running tour makes `tourDueOrActive` true). A failed write is not retried in a loop and never hides Today; the card returns next time. *Amended by RD-A5-135 and RD-A5-136: on both clients the answer is also held by the tour provider for the app session, so a Today drawn again before the server has it never shows the card; on iPhone, Take the tour counts as an answer only once the run begins (Start tour), so Not now on the tour's intro brings the card straight back.*

## 8. Catalogue rules

### 8.1 Article content rules (`overload-help-content`)

- **Voice:** explain, never coach. Second person, present tense, no advice on how to train, no motivation, no medical advice, no promises, no emoji.
- **Structure:** the one-sentence answer first; then steps or explanation; then the deep link, the tour and Related. About 250 words at most.
- **Product words:** session, block, deload, Hold — trend flat, gym-specific weight, Wing-It, Correct, Swap.
- **Free and Pro:** a Pro feature is described accurately and named as part of Pro. No price anywhere in an article; on iPhone no purchase link and never "upgrade now". The free-Pro period is never described except through the shipped plan copy, which articles do not reproduce: "Check your plan and access" points at Settings, where `billingCopy` already says it.
- **Billing answers are true in every state** (RD-A5-27): "If you subscribe on the Overload website…", never "subscriptions are available". They live only in web-only articles.
- **Billing on iPhone** (RD-A5-43; 21j RD-15, OD-11): `subscribe-on-iphone` and `cancel-any-time` are web-only (`platforms: ["web"]`), so they are absent from the iPhone catalogue, search, topic counts and Related. The only billing words an iPhone-visible article may carry are the 21j sentence "Plans and billing are managed on the Overload website.", unlinked (the shipped `BILLING_FOOTNOTE` wording, `apps/mobile/src/account/plan-model.ts`), which `check-your-plan` carries as an iPhone-only paragraph and `iphone-and-web` repeats. No price, `$`, "checkout", "subscribe" (any form) or purchase link in any text an iPhone reader can see.
- **Privacy topics** say exactly what the shipped rules allow (`overload-design-system`, Social surfaces) and change in the same change as any Phase C rule.
- **Unshipped features are never described as available.** A4c's units preference is not mentioned until A4c ships (RD-A5-20).
- **Units (A4c).** Every weight in A5's words is in pounds today: the `…Lb` placeholders (`{{progressIncrementLb}}`, `{{loadStepLb}}`, the step placeholders) and the CX1 title "Why +{{progressIncrementLb}} lb today?". A4c is required before Overload 2.0's Production promotion, and when it ships these follow the lifter's unit: A4c's guidance ticket switches them to unit-aware placeholders (formatted through A4c's `units/format.ts`) and adds the "Use kilograms or pounds" article (RD-A5-20). A5 adds no kilogram text.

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
| `{{progressSessionsInARow}}` | `sessionsInARow(PROGRESS_CONSECUTIVE_SESSIONS)` | two sessions in a row |
| `{{deloadSessionsInARow}}` | `sessionsInARow(DELOAD_CONSECUTIVE_SESSIONS)` | two sessions in a row |
| `{{barStepLb}}` | `formatStep(weightSteps("barbell").suggested)` (`logging/increments.ts`) | 5 |
| `{{barStepOptionsLb}}` | `weightSteps("barbell").options`, each through `formatStep`, joined "a, b or c" | 2.5, 5 or 10 |
| `{{dumbbellStepLb}}` | `formatStep(weightSteps("dumbbell").suggested)` | 5 |
| `{{machineStepLb}}` | `formatStep(weightSteps("machine").suggested)` | 10 |
| `{{machineStepOptionsLb}}` | `weightSteps("machine").options`, joined | 5, 10, 15 or 20 |
| `{{plateLoadedStepLb}}` | `formatStep(weightSteps("plate_loaded").suggested)` | 10 |
| `{{smallLoadStepOptionsLb}}` | `weightSteps("band").options`, joined | 1, 2.5, 5 or 10 |
| `{{repsStep}}` | `REPS_STEP_LABEL` | ± 1 |
| `{{e1rmFormula}}` | the words "weight × (1 + reps ÷ 30)", kept beside `estimateOneRepMax`. The article adds "A single rep counts as the weight itself.", because `estimateOneRepMax` returns the weight for one rep (RD-A5-49) | Epley |

- `sessionsInARow(n)`: 1 → "one session", 2 to 10 → the number in words + " sessions in a row", above 10 → digits + " sessions in a row". A rule sentence says the count in words without a typed number, and with its unit, so it never reads as a count of sets (RD-A5-47, RD-A5-66).
- The step placeholders read `increments.ts` through its exported `weightSteps(equipment)`, `formatStep(step)` and `REPS_STEP_LABEL`; its `BY_EQUIPMENT` table stays private and unchanged. `step-sizes` uses only these placeholders for every step it names (RD-A5-46).
- **The literal-number guard** (`help-values.test.ts`) renders every article, fails on an unknown placeholder, and fails if article source text (title, summary, questions, body, labels), outside a placeholder, contains:
  - a rule number in a rule phrase: a digit within two words before a rule noun (`/\b\d+\s+(\S+\s+)?(rule noun)\b/i`, catching "after 2 complete sessions", "every 5 weeks", "2 workouts in a row"), `/\bweek\s+\d/i`, `/\bRIR\s+(of\s+)?\d/i`, a hyphenated length `/\b\d+-(days?|lbs?|weeks?)\b/i`, `/\+\s?\d+(\.\d+)?\s?lb\b/`, `/\b\d+\s?(%|percent\b)/i`, `/\bevery\s+\d+(st|nd|rd|th)\b/` (RD-A5-67);
  - any weight, whole or decimal: `/\b\d+(\.\d+)?\s?(lb|lbs|pounds?|kg)\b/i` (catches "2.5 lb", "10 lb");
  - any decimal number: `/\b\d+\.\d+\b/`;
  - a count word: "twice" or "thrice" anywhere; "once" followed by "in a row", "running", "a week", "per" or "every"; a number word (one to twenty, the tens to ninety, and hundred) within two words before a rule noun (session, week, day, workout, set, rep, time, lb, pound, percent, "in a row", "running"); an ordinal word (second to twelfth) after "every".
  The test carries pinned positive and negative strings: "twice in a row", "two sessions", "every sixth week", "2.5 lb", "three sets", "after 2 complete sessions", "every 5 weeks", "week 5", "RIR 0", "RIR of 2", "a 14-day trial", "fourteen days", "90 percent", "ninety percent", "2 workouts in a row" and "a 5-lb jump" fail; "Once a set is logged", "one lift", "one tap", "a single rep counts as the weight itself", "Overload 2.0" and the placeholder forms ("week {{defaultDeloadEvery}}", "RIR {{rirAtLimit}}", "a {{trialDays}}-day Pro trial") pass.

### 8.3 Validation (`validateHelpCatalog`, run by a unit test)

- ids kebab-case, ≤ 64, unique, not `topic`; titles ≤ 72, unique; summary one sentence ≤ 180;
- topic valid; every topic has at least one article; questions 3–6, each unique across the catalogue; synonyms lower-case;
- related ids exist, are not self, 1–4, and are present on every platform the article is on (an iPhone-visible article never relates to a web-only one); tours exist; deep-link destinations exist; a deep link whose destination takes a parameter has a `fallbackDestination` that takes none and exists on the same platforms;
- `platforms`, when present, is a non-empty subset of `web`, `ios` with no duplicates; every topic keeps at least one article on each platform; every `HELP_SUGGESTED` target and every `HELP_CONTEXTS` article is present on each platform its chip or context appears on;
- every placeholder resolves; rendered body ≤ 300 words; no emoji (`\p{Extended_Pictographic}`); no "$", "/mo", "/yr", "upgrade now", "AI", "chatbot" or "coach" in any text;
- **iPhone billing guard** (RD-A5-43): for every article in `articlesFor("ios")`, the text an iPhone reader can see (title, summary, questions, synonyms, the body blocks that render on `ios`, and the resolved deep-link labels) contains no price (`/\$|\b\d+(\.\d{2})?\s?(\/|per\s)(mo|month|yr|year)\b/i`), no "checkout", no "subscribe" in any form (`/subscrib(e|es|ed|ing)\b/i`), no word starting `upgrad`, `purchas`, `pric` or `buy` (RD-A5-70; "no card needed" describes the trial and stays), and no destination that resolves to a purchase route; the only billing sentence is the 21j one, unlinked; `subscribe-on-iphone` and `cancel-any-time` are absent from `articlesFor("ios")`, its search index and its topic counts;
- `lastReviewed` is a real date, not in the future, and no older than `HELP_REVIEW_WINDOW_DAYS` (180) before the test's clock (RD-A5-24);
- every `HELP_SUGGESTED` phrase's best search match is its target article, and **every article's first question returns that article as the best match** (self-retrieval).

### 8.4 Search (`search.ts`)

Deterministic, synchronous, pure. No AI, no network, no storage, no logging (RD-A5-4).

1. **Normalize:** Unicode NFKD, strip marks, lower-case, curly quotes to straight, "&" to "and", every character outside `[a-z0-9+]` to a space except a point between two digits (so "2.0" is one token, RD-A5-72), collapse spaces.
2. **Tokenize:** split on spaces; drop `HELP_STOPWORDS` (a fixed list: a, an, the, to, of, in, on, for, is, are, was, it, my, i, me, do, does, did, can, how, what, why, when, where, which, this, that, with, after, before, and, or, about, again); stem with a fixed suffix rule (strip "ing", "ed", "es", "s" when the token is longer than 4 characters).
3. **Expand:** each token, and each multi-word phrase in the query that appears in `HELP_SYNONYMS`, adds its group's terms (for example `deload` ↔ `lighter`, `back off`, `lower the weight`; `rir` ↔ `reps in reserve`, `in reserve`; `swap` ↔ `replace`, `switch`; `correct` ↔ `wrong exercise`, `pencil` (not `fix` alone, RD-A5-72); `e1rm` ↔ `1rm`, `one rep max`, `estimated max`; `block` ↔ `mesocycle`, `program`; `pro` ↔ `premium`, `subscription`, `paid`; `iphone` ↔ `app`, `phone`, `mobile`).
4. **Index** (`buildHelpIndex(articlesFor(platform))`, built once per process and platform and memoised): per article, each term with its best field weight: title 6, question phrasings 5, synonyms 4, summary 2, body 1 (only the body blocks that render on that platform). The iPhone index never holds a web-only article.
5. **Score** each article: for each query token, the best matching term weight × the match quality: exact 1.0; prefix 0.8 (only the last query token, at least 3 characters, so results follow typing); typo 0.6 (Damerau–Levenshtein ≤ 1 for 4–7 characters, ≤ 2 for 8 or more; never for shorter tokens). Sum, then multiply by `0.5 + 0.5 × coverage` (the share of query tokens that matched). Add a phrase bonus of 8 when the whole normalized query appears as whole words in the normalized title or one question; its last word may be the start of a word once it has 3 letters, as the prefix match allows (RD-A5-72).
6. **Results:** score ≥ `HELP_MIN_SCORE` (3), sorted by score, then catalogue order (stable); at most 8.
7. **Best match:** the first result when its score ≥ `HELP_BEST_MIN` (8) and it is at least 1.25 × the second's (or there is no second). Otherwise every result is a plain row.
8. **Highlights:** for the best match, the character ranges in its summary whose normalized words matched a query token (after expansion).
9. **Empty query:** no results (the home screen shows instead).

The constants are exported and pinned by tests. Tuning them is a reviewed change with the self-retrieval test green.

### 8.5 Destinations (`destinations.ts`)

| id | Label | Web | iPhone |
|---|---|---|---|
| `today` | Open Today | `/` | `/today` |
| `workout` | Open your workout | the workout in progress (`/log/{id}`), else `/` (labelled "Open Today", RD-A5-73) | `/workout/{id}`, else `/today` |
| `history` | Open History | `/history` | `/history` |
| `historyCalendar` | Open the calendar | `/history?view=calendar` | `/history?view=calendar` |
| `historyExercises` | Open History → Exercises | `/history/exercises` | `/history?view=exercises` |
| `exerciseHistory` | See {exercise} history | `/history/exercises/{exerciseId}` | `/history/exercise-history/{exerciseId}` |
| `plan` | Open Plan | `/plan` | `/plan` |
| `planChangeWeek` | Change this week | `/plan` | `/plan-this-week` |
| `planLibrary` | Open Plan Library | `/plan` | `/plan/library` |
| `exercises` | Open Exercises | `/exercises` | `/plan/exercises` |
| `gyms` | Open Gyms | `/gyms` | `/plan/gyms` |
| `goals` | Open Goals | `/goals` | `/goals` |
| `newGoal` | Set a goal | `/goals/new` | `/goal-new` |
| `you` | Open You | `/you` | `/more` |
| `friends` | Open Friends | `/people` | `/more/friends` |
| `shared` | Open Shared | `/shared` | `/more/shared-with-me` |
| `openShared` | Open a shared workout (RD-A5-74) | `/share` | `/plan/open-share` |
| `settings` | Open Settings | `/settings` | `/more/settings` |
| `accountDetails` | Open Account details | `/settings/account` | `/more/profile` |
| `profilePrivacy` | Open Profile & privacy | `/settings/privacy` | `/more/profile-social` |
| `planAccess` | Open Plan & Billing / Open Plan & access | `/settings/billing` | `/more/plan` (read-only, no purchase path) |
| `whatsNew` | Open What's New | `/settings/whats-new` | `/more/whats-new` |
| `exportData` | Export your data | `/settings` (Your data) | `/more/export` |
| `deleteAccount` | Delete account | `/settings/delete-account` | `/more/delete-account` |
| `feedback` | Send feedback | `/feedback?category=question` | `/feedback?category=question` |
| `helpTours` | See all tours | `/you/help?section=tours` | `/more/help?section=tours` |
| `privacyPolicy` (external) | Read the Privacy Policy | `PRIVACY_POLICY_PATH` (`/privacy`), a normal link | `PRIVACY_POLICY_URL` (`https://www.overloadtraining.app/privacy`), opened in the browser with `Linking.openURL`, as Settings and sign-up already do |

```ts
export type HelpDestination =
  | { kind: "route"; label: string; web: string | null; ios: string | null; params?: readonly ("exerciseId" | "workoutId")[] }
  | { kind: "external"; label: string; web: string; ios: string }; // web: a site path; ios: an absolute https URL on the public site
```

- **Two kinds** (RD-A5-44). `route` opens an app screen (the table's rows above `privacyPolicy`). `external` is a page on the Overload website: a plain same-site link on the web, and on iPhone the browser (the shipped `PRIVACY_POLICY_URL`, Production in every build, OVE-265). An external destination is never a purchase page, and it is hidden in a workout's sheet like every deep link.
- **Fallbacks** (RD-A5-45). `resolveDeepLink(link, platform, context)` uses `link.destination` when its parameters are known (an `exerciseId` from the context the article was opened in) and otherwise `link.fallbackDestination` with `fallbackLabel`. `why-deload` and `hold-trend-flat` both link to `exerciseHistory` with the fallback `historyExercises` ("Open History → Exercises"), so they resolve on the public web and in Help with no exercise in context.
- `workout` is resolved on the client from the in-progress workout it already has (Today's data); with none it resolves to Today. Nothing new is fetched.
- **The destination test** (`help-destinations.test.ts`) walks `apps/web/src/app` (route groups ignored, `[param]` segments matched) and `apps/mobile/src/app`, and fails when:
  - any `route` destination's web or iPhone route does not exist, or a web-only destination has an iPhone route, or an iPhone route is a purchase path;
  - an `external` destination's web path is not a web route (`/privacy` must exist), its iPhone URL is not `https` on `PUBLIC_SITE_ORIGIN`, or `privacyPolicy` differs from `PRIVACY_POLICY_PATH` / `PRIVACY_POLICY_URL`;
  - an article names an unknown destination, or a parameterised link has no fallback;
  - resolving every article's deep links on `web`, `ios` and the public web **with no context** yields an unfilled `{param}` or nothing where the article promises a link (`why-deload`, `hold-trend-flat` → `historyExercises`; `what-overload-keeps` → `privacyPolicy` on both).
- On the public web, every destination is a plain link to its web route; `/log/{id}` is never used there (`workout` resolves to `/`), and no parameterised destination is used (the fallback applies).

### 8.6 Reading time and the updated label (`reading.ts`)

- `readingMinutes(article)`: rendered words ÷ 200, rounded up, at least 1.
- `updatedLabel(article)`: "Updated for Overload 2.0" while `lastReviewed` ≥ `HELP_RELEASE_SINCE` (2026-12-07, the 2.0 authorisation) and before `HELP_RELEASE_UNTIL` (set when 2.0 reaches Production plus 90 days; until then open); afterwards "Updated {Month YYYY}".

### 8.7 Contexts and the recommendation sheet (`contextual.ts`)

`HELP_CONTEXTS` (id → article id, the "?" label, platforms): `workout.call`, `workout.deloadWeek`, `workout.rir`, `workout.gymWeight`, `workout.swap`, `workout.correct`, `history.editWorkout`, `today.missedDay`, `exercise.header`, `exercise.call`, `exercise.trend`, `plan.lockLine` (iPhone), `plan.toFinish` (iPhone), `settings.privacy` (design §12 CX3 table). A typed `HelpContextId` union means code cannot name an unknown context.

```ts
export type RecommendationHelpInput = {
  recommendation: RecommendationDto;   // the call's own kind, action, evidence
  tag: ProgressionTag | null;          // "stalled" marks Hold — trend flat
  rirEffect: RirEffect | "unknown";    // "unknown": the screen's payload lacks it (RD-A5-109)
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

- The kind → title, explanation, steps and article table is design §12 CX1. Explanations use placeholders only and never repeat the count the evidence line already states; for example Progress: "Reaching the top of your planned range on every set in {{progressSessionsInARow}} is the signal to add weight." (renders "…in two sessions in a row…"; the board's "twice in a row" lost its unit and read as two sets; RD-A5-47, RD-A5-66).
- The sheet never computes or adds a value the call did not carry; it never shows anything for a Free account because it is never offered without a call.
- **Bundle** (RD-A5-52): the workout route never imports the article catalogue. `recommendationHelp`, the CX1 table and `HELP_CONTEXTS` (which carry article ids only) are small and load with the workout, so CX1's title, tag, action, evidence, explanation and steps render at once. Anything that shows article text (CX1's article row with its title and reading time, the CX2 article, a CX3 sheet's summary and steps) comes from `catalog.ts`, loaded on demand: web `import("@overload/shared/help/catalog")` from `help-sheet.tsx`, a separate chunk requested when the sheet opens (and prefetched when the browser is idle after the workout has rendered), with a one-line skeleton until it resolves; iPhone the same module behind `React.lazy` in `HelpSheet`, so it is not evaluated on the workout's path (Metro ships one bundle, so this defers work, not bytes). A test pins that `contextual.ts` imports neither `catalog.ts` nor `articles/*`, and the web build's workout route chunk is checked not to contain article text during PR 4's review.
- **Personal facts:** `deloadCadence` renders "Every **{ordinal(n)}** week of **{blockName}** lightens every lift." from the active block the client already shows on Today and Plan (web in-app pages read it with the existing scoped plan read); the exercise slot fills a deep-link label from the context's exercise. Absent data, or the public web: the general text.

## 9. The articles

62 articles (60 on iPhone: two billing articles are web-only, RD-A5-43; `import-a-plan` left the catalogue, RD-A5-69). Every article named for A5 by an earlier slice is included (marked with its source); A4c's is not (RD-A5-20). Ids are permanent. "Pro" is the informational audience; every article is readable by every account.

**Getting started (6)**

| id | Title | Deep link · tour · notes |
|---|---|---|
| `what-overload-does` | What Overload does | `today` |
| `whats-new-in-overload-2` | What's new in Overload 2.0 | tour: What moved in Overload 2.0 |
| `find-your-way-around` | Find your way around: the five tabs | tour: What moved in Overload 2.0 |
| `where-did-exercises-and-gyms-go` | Where did Exercises and Gyms go? | `exercises`, `gyms` · **A2** |
| `where-did-my-settings-go` | Where did my settings go? | `settings` · **A4** |
| `iphone-and-web` | Use Overload on iPhone and the web | the iPhone app's TestFlight beta status in the shipped wording; billing only in the 21j sentence, unlinked (RD-A5-43); no plan import (RD-A5-69) |

**Logging workouts (12)**

| id | Title | Deep link · tour · context |
|---|---|---|
| `log-your-first-workout` | Log your first workout | `workout` · tour: Your first workout |
| `what-is-rir` | What is RIR? | `workout.rir` |
| `step-sizes` | Why the + and − steps change by equipment | OD-13 increments; every step value through the step placeholders (§8.2), never typed (RD-A5-46) |
| `move-between-exercises` | Move between exercises | swipe, All exercises; Previous and Next on the web, VoiceOver actions on iPhone (RD-A5-74) |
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
| `hold-trend-flat` | What does “Hold — trend flat” mean? | `exerciseHistory` (fallback `historyExercises`) · Pro |
| `planned-deload-weeks` | Planned deload weeks | `plan` · `workout.deloadWeek` · personal fact `deloadCadence` |
| `not-enough-history` | Why a lift has no call yet | |
| `rir-and-calls` | How RIR can change a call | Pro |
| `how-e1rm-is-estimated` | How e1RM is estimated | `exercise.trend` · Pro; `{{e1rmFormula}}` and "A single rep counts as the weight itself." (RD-A5-49) |
| `gym-specific-weights` | Gym-specific weights | `gyms` · `workout.gymWeight` |
| `progress-spotlight` | The Progress Spotlight on Today | `today` |

**Plans and blocks (10)**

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
| `exercise-library` | Find an exercise or add your own | `exercises` |
| `manage-gyms` | Add or archive a gym | `gyms` · no rename path exists (RD-A5-68) |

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
| `share-a-workout` | Share a workout or a block | `history`; says exactly what each kind sends: a finished workout, its exercises, their order and set counts; a planned workout (template), its exercises with their planned sets and reps; a block, its sessions on their days with planned sets and reps and its length and deload cadence; never weights lifted, reps done, RIR, dates, gyms or records (RD-A5-48) |
| `open-a-shared-workout` | Open a shared workout, link or code | `openShared` |
| `make-a-progress-card` | Make a progress card | `history` |
| `progress-card-from-a-new-best-set` | Make a progress card from a new best set | `historyExercises` · **A4** |
| `block-someone` | Remove a friend or block someone | `friends` |

**Account and Pro (8 on the web, 6 on iPhone)**

| id | Title | Deep link · notes |
|---|---|---|
| `free-and-pro` | What's free and what's in Pro | `planAccess`; the capability lists, never prices |
| `check-your-plan` | Check your plan and access | `planAccess`; an iPhone-only paragraph: "Plans and billing are managed on the Overload website.", unlinked (RD-A5-43) |
| `back-to-free` | What happens to my data if I go back to Free? | Plan & Billing Questions |
| `cancel-any-time` | Can I cancel any time? | **web only** (`platforms: ["web"]`); Plan & Billing Questions; `planAccess` |
| `subscribe-on-iphone` | Why can't I subscribe in the iPhone app? | **web only** (`platforms: ["web"]`); Plan & Billing Questions; `planAccess` |
| `account-details` | Change your name, username, email or time zone | `accountDetails` |
| `reset-your-password` | Reset your password | the reset completes on the web from the email link |
| `send-feedback` | Send feedback or ask a question | `feedback` |

**Privacy and data (4)**

| id | Title | Deep link · context |
|---|---|---|
| `profile-privacy` | Who can find you and send you workouts | `profilePrivacy` · `settings.privacy` |
| `what-overload-keeps` | What Overload keeps, and who can see it | `privacyPolicy` (external: `/privacy` on the web, the site in the browser on iPhone; RD-A5-44) |
| `export-your-data` | Export your data | `exportData` |
| `delete-your-account` | Delete your account | `deleteAccount` |

The suggested chips: "Why did it say deload?" → `why-deload`; "What is RIR?" → `what-is-rir`; "Change an exercise after logging" → `correct-an-exercise`; "Swap today with another day" → `swap-or-skip-a-day`.

## 10. Web

### 10.1 Routes and files

| Route | Change |
|---|---|
| `/you/help` (new, `(app)`) | Help home (design §6) under the signed-in shell. Server component; `HelpSearch` client island reading `?q=` on the client only (RD-A5-51). `?section=tours` scrolls to Guided tours. At ≥1024 the three panes (design §10). |
| `/you/help/topic/[topicId]` (new) | Topic list; at ≥1024 the topic selected and its first article in the reading pane. Unknown topic: not-found inside the shell. |
| `/you/help/[articleId]` (new) | Article; `?exercise=<uuid>` fills the personal deep-link label through a scoped read (§6.3); unknown id: "This guide has moved." |
| `/help`, `/help/topic/[topicId]`, `/help/[articleId]` (new, `(marketing)`) | Public pages (design §11), static (`generateStaticParams`, `generateMetadata` from title and summary, canonical URLs from `PUBLIC_SITE_ORIGIN`). **`?q=` is read only by the client island** (`useSearchParams` inside a Suspense boundary): the server-rendered, indexable HTML is the same for every `q`, never contains the query, and `generateMetadata` ignores it (RD-A5-51). The contact card is the shipped `SupportCard` in a Suspense boundary at `#contact` on `/help`. No personal facts, no tours. |
| `/support` | Removed as a page; `next.config.ts` `redirects()` sends it to `/help` (308). |
| `/settings` | Help & guides row → `/you/help`; Take a tour row → `/you/help?section=tours`. *(Amended by RD-A5-114: the row carries no tour anchor; `settings-replay` is removed and the Settings step points at You's gear.)* |
| `/settings/billing` | `BillingQuestions` accordion under the plan card (design §12 CX4), in every billing state. |
| `/you` | The "?" → `/you/help`. |
| `/` (Today) | `InvitationCard` between the greeting and the block card when `invitationVisible` (§7.6), with `getOverload2Invitation(account)`. Not now and ✕ call the shipped `recordTourOutcomeAction("skipped")`; Take the tour starts `whats-moved`. No new action. |
| `/feedback` | Reads `?category=` (one of the shared categories) on the server, and the search words from `#message=` (trimmed to the shipped maximum) in the browser after mount (RD-A5-85), to prefill; nothing else changes. |
| Workout, history, exercise, missed-day surfaces | `HelpButton` at each design §12 CX3 entry point. |

- `components/shell/nav-items.ts`: `HELP_LINK.href = "/you/help"`; a pure `isHelpPath(pathname)` makes the sidebar and rail mark Help & guides active (and no destination), while the phone tab bar marks You (it owns `/you`).
- `src/lib/auth-routes.ts`: `MARKETING_PATHS` gains `/help` (prefix-matched, so `/help/*`); `/support` stays public while the redirect is the only thing it serves.
- `src/lib/marketing/site.ts`: `INDEXABLE_PUBLIC_PATHS` swaps `/support` for `/help`; `sitemap.ts` adds every topic and article URL from the catalogue (the web catalogue, so the two web-only billing articles are included). `PUBLIC_SITE_ORIGIN` moves to `packages/shared/src/site/origin.ts` and `site.ts` re-exports it (RD-A5-22).
- Every `/support` link moves (RD-A5-11). Public → `/help`: `app/login/page.tsx`, `app/signup/page.tsx`, `app/forgot-password/forgot-form.tsx`, `app/reset-password/page.tsx`, `app/(marketing)/privacy/page.tsx`, `components/settings/delete-account-form.tsx`, `components/marketing/marketing-frame.tsx` (footer "Support" → "Help"), `components/marketing/mode-cta.tsx` ("Contact support" → `/help#contact`). In-app → `/you/help`: `app/(app)/you/page.tsx`, `components/settings/settings-list.tsx` (`help`), `components/shell/nav-items.ts` (`HELP_LINK`). `lib/accounts/support-email.ts`'s comment names `/help#contact`. A unit test greps `apps/web/src` for `"/support"` and allows only the redirect in `next.config.ts` and `auth-routes.ts`.

### 10.2 Components (`apps/web/src/components/help/`)

`help-search.tsx` (client island: field, results, best match, highlights, `aria-live` count, `/` shortcut), `suggestion-chips.tsx`, `tour-card.tsx`, `topic-grid.tsx`, `article-body.tsx`, `article-actions.tsx` (deep link through `resolveDeepLink`, tour, share/copy of `PUBLIC_SITE_ORIGIN/help/{id}`), `help-button.tsx`, `help-sheet.tsx` (Radix Dialog; a bottom sheet under 768 and a centred 560 dialog above; an inner two-page state for the article; focus returns to the trigger; imports the catalogue on demand, §8.7), `recommendation-help.tsx` (CX1 from `recommendationHelp`), `help-panes.tsx` (desktop three panes). `components/today/invitation-card.tsx` and `components/settings/billing-questions.tsx`. Each new primitive joins the `/design-system` gallery in both themes.

## 11. iPhone

### 11.1 Routes and screens

| Route / screen | Change |
|---|---|
| `more/help/index.tsx` (was `more/help.tsx`; same URL) | `HelpHomeScreen`: search, chips, tours, topics, Still stuck? (Send feedback, Email support from `app-config`). `?q=`, `?section=contact` (RD-A5-94) and `?section=tours` supported. `account/HelpScreen.tsx` and `HELP_INTRO` are retired; their actions live in Still stuck?. |
| `more/help/topic/[topicId].tsx` (new) | `HelpTopicScreen`. |
| `more/help/[articleId].tsx` (new) | `HelpArticleScreen`; header Share capsule (`Share.share` with `PUBLIC_SITE_ORIGIN/help/{id}` from the shared package, RD-A5-22); the `privacyPolicy` link opens `PRIVACY_POLICY_URL` with `Linking.openURL`; a web-only article id resolves to "This guide has moved."; `?exercise=` fills the personal label from the client's cached exercise data, else the general label. |
| `more/settings.tsx` | Take a tour → `router.push("/more/help?section=tours")`; Help & guides unchanged (`/more/help`). |
| `today/TodayView.tsx` | `InvitationCard` between the greeting and the block card when `invitationVisible` (§7.6: `me.tour.overload2Invitation`, no workout in progress, `tourDueOrActive` with `app-config.tourAutoStart`, `me.whatsNew` null). Not now and ✕ call the shipped `recordTourOutcome(api, "skipped")` and invalidate `me`; Take the tour starts `whats-moved`. |
| `workout/*`, `insights/InsightBlock.tsx`, `insights/DeloadWeekBanner.tsx`, `workout/RirPicker.tsx`, `workout/SwapScreen.tsx`, `workout/ChangeExerciseScreen.tsx`, `workout/EditWorkoutScreen.tsx`, the missed-day prompt in `TodayView`, `ExerciseHistoryScreen`, `plan/BlockScreen.tsx`, `plan/SessionScreen.tsx` | `HelpButton` at each design §12 CX3 entry point. |
| `feedback.tsx` | Prefills the message from Help's in-memory handoff, taken once on open (trimmed); a `?message=` param is ignored (RD-A5-92, superseding this row's earlier `?message=`). |

### 11.2 Components (`apps/mobile/src/help/`)

`HelpSearchField`, `SuggestionChips`, `TourCard`, `TopicGrid`, `BestMatchCard`, `ArticleBody`, `HelpButton`, `HelpSheet` (RN `Modal` page sheet like `AllExercisesSheet`; an inner two-page stack; `accessibilityViewIsModal`; Reduce Motion fade), `RecommendationHelp`. `today/InvitationCard.tsx`. `api/account.ts` is unchanged apart from reading `me.tour.overload2Invitation`: the card spends the invitation through the shipped `recordTourOutcome` (`PUT /me/tour/outcome`), with no retry storm; a failure leaves the card due.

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

- **Web engine and provider:** `start(tourId)`; the auto-start runs `FIRST_RUN_TOUR`; the popover renders a note step as a centred card with no spotlight. Outcomes are still recorded through `recordTourOutcomeAction` for every run. The stored outcome is now **the latest outcome of any tour** (§5.4): one row per account, no tour id, no per-tour marks (RD-A5-32). A run's outcome on or after the cutover also spends the Overload 2.0 invitation (§5.3).
- **Native provider:** `start(mode, tourId)`; from Help (pushed on You) it `router.dismissTo("/more")` before the first step, exactly like RD-A4-39 (*amended by RD-A5-127: the intro shows over Help and the dismissal runs at Start tour, so Not now leaves the lifter on Help*); the native tour guard allows that one `dismissTo` from `/more/help*` too. *Amended by RD-A5-129: the invitation starts its tour from Today's root with `start("manual", tourId, { from: "today" })`, and that run returns to Today.* The auto-start still needs `app-config.tourAutoStart` (21k RD-15), unchanged.
- No tour enters the workout screen, writes anything other than its outcome, or opens a modal route.
- **Admin (PR 5):** the account directory's and account page's Tour column becomes "Latest tour" with the description "The latest finished or skipped tour, of any tour" (`components/admin/account-directory.tsx`, `app/admin/accounts/[id]/page.tsx`); `tourOutcomes` in `lib/data/admin/accounts.ts` is unchanged and still reads only `userId` and `outcome` (RD-A5-50).

## 13. Backward compatibility, OTA and build impact

- **API:** one optional computed field on `GET /me`; no endpoint added, no field removed or renamed. Installed builds are unaffected, except that a tour replay from one after the cutover spends the invitation (§5.3, accepted).
- **OTA:** the catalogue, screens, sheets, tours and icon entries are JavaScript; the iPhone ships by staging OTA on the current development build. No native module, font, permission, `app.config.ts` or mobile `package.json` script change, so the Expo fingerprint is unchanged.
- **Old routes:** `/more/help` keeps its path (now a folder index). `/support` redirects. Settings' Take a tour still works on old builds (their own bundled tour).
- **No migration** (RD-A5-12): A5 adds nothing to the migration order, so it neither waits on nor blocks 9x or A4c's 9y.
- **Cutover at Production:** the A5 release-note entry is re-dated (with its id, and `OVERLOAD_2_NOTE_ID` with it) to the Production day in the promotion PR, like every provisional 2.0 entry; that sets the Production cutover (§5.1).

## 14. Authorization and privacy

- **Public pages** read the static catalogue and, for the frame's action and the contact card's variant only, the session's presence (as `/support` does today). They never read a profile, plan, exercise or set. URL text (`?q=`) is never in the server-rendered HTML: only the client island shows it, escaped by React, inside the field and the no-results line (RD-A5-51).
- **In-app pages** use `requireAccount()`; the only new reads are scoped (the invitation's eligibility from the acting account's own profile creation time, tour outcome time and What's New state; an exercise name by id, not-found for another account's custom exercise, which then shows the general label).
- **No new write.** The invitation is spent by the shipped `recordTourOutcome` (session or verified token, a validated outcome, no id input). Another account's row is unreachable through the scoped client.
- **The recommendation sheet** renders only the call the server already gated; it adds no value and is absent wherever the gate withheld the call.
- **Search** never leaves the device; queries are not stored, logged or sent. "Not what you need?" only pre-fills the feedback form.
- **Isolation suite:** the computed field joins `tests/integration/isolation/`: account B's tour outcome never spends account A's invitation, B's What's New state never changes A's eligibility, and B's `GET /me` never reflects A's state.

## 15. Testing

**Shared unit** (`apps/web/tests/unit/`):

- `help-catalog.test.ts`: `validateHelpCatalog()` returns no problems (schema, ids, lengths, related, destinations, tours, placeholders, word count, forbidden words, emoji, review window, platforms); the eight topics in order, each non-empty on each platform; the 62 ids and titles of §9 pinned; every A2, A3b, A4b and A4 deferral present; `articlesFor("ios")` is the 60 without `subscribe-on-iphone` and `cancel-any-time`, and Account and Pro counts 8 on the web and 6 on iPhone; **the iPhone billing guard** (§8.3): no iPhone-visible text has a price, `$`, "checkout", "subscribe" in any form, a word starting `upgrad`, `purchas`, `pric` or `buy` (RD-A5-70), or a purchase link, and `check-your-plan` carries the 21j sentence only on `ios`, unlinked.
- `help-values.test.ts`: each placeholder equals its source (config constants, `weightSteps(...)` through `formatStep`, `REPS_STEP_LABEL`); `timesInARow` for 1, 2, 3, 10 and 11; changing a constant in a test double changes the rendered text; the literal-number guard (§8.2) with its pinned positive and negative strings; `{{e1rmFormula}}` agrees with `estimateOneRepMax` for reps 2 to 12 on sample weights, and `estimateOneRepMax(w, 1) === w` matches the article's single-rep sentence (RD-A5-49).
- `help-search.test.ts`: normalization (accents, quotes, punctuation); stopwords and stemming; the board's queries ("change exercise after logging" → `correct-an-exercise` best; "why did it say deload" → `why-deload`; "what is rir" → `what-is-rir`); typos ("delaod", "rir in reserv") still find their article; prefix while typing ("corre" → correct); synonyms ("lighter weight" → `why-deload`, "one rep max" → `how-e1rm-is-estimated`); empty query → none; nonsense → none; stable order on ties; every suggested chip and every article's first question is its own best match; no result over 8.
- `help-contextual.test.ts`: every `HELP_CONTEXTS` article exists on each of its platforms; `recommendationHelp` for each kind returns the design §12 title, the verbatim action and evidence, and the right article; a stalled tag maps to `hold-trend-flat`; a scheduled deload to `planned-deload-weeks`; no output for a null recommendation (type-level); the Progress and Deload explanations render "in two sessions in a row" from the words placeholders and never contain "twice" or the evidence's "sessions running" (RD-A5-66); Hold — trend flat says "hasn't gone up" and promises no RIR release (RD-A5-71); `contextual.ts` imports neither `catalog.ts` nor `articles/*` (RD-A5-52).
- `help-destinations.test.ts`: everything in §8.5's destination test: the route walk of both apps; web-only destinations have no iPhone route; no purchase route on iPhone; the `external` kind (`privacyPolicy` = `PRIVACY_POLICY_PATH` / `PRIVACY_POLICY_URL`, `/privacy` exists, https on `PUBLIC_SITE_ORIGIN`); every parameterised link has a fallback; every article's links resolve with no context on `web`, `ios` and the public web (`why-deload`, `hold-trend-flat` → `historyExercises`; `what-overload-keeps` → `privacyPolicy`).
- `help-invitation.test.ts`: `overload2InvitationEligible` truth table (created before / on / after the cutover; What's New pending or not; no outcome, an outcome before the cutover, one at it and one after); `invitationVisible` truth table (eligible, workout in progress, tour due or active, What's New pending); `overload2Cutover()` is 00:00 UTC on the date of the entry `OVERLOAD_2_NOTE_ID` names, and that id exists in `RELEASE_NOTES`; the iPhone `tourDueOrActive` input is false when `app-config.tourAutoStart` is off even if `me.tour.autoStart` is true.
- `tour-registry.test.ts` (extended): every tour's steps exist; every step is used by a tour; every step has a web placement or is a note, and a native placement, a note or `null` with a reason; anchor names are registered; the design §23 words pinned; the tours' lengths and listing.
- `workspace-boundaries` and the shared lint rule stay green with `help/`.

**Integration** (`apps/web/tests/integration/`, against `overload-dev`; no migration is needed):

- `invitation.int.test.ts`: an account created before the cutover (a test fixture with `Profile.createdAt` set before it) with no tour row is eligible; one with a significant What's New entry unseen is not, and becomes eligible once it is seen; `recordTourOutcome("skipped")` spends it and `recordTourOutcome("finished")` does too; an outcome dated before the cutover does not; an account created at or after the cutover is never eligible; spending on an account with no row creates it through the shipped upsert (`offeredAt` set), so `getTourAutoStart` stays false.
- `mobile-tour-invitation.int.test.ts`: `GET /me` carries `tour.overload2Invitation` (true, then false after `PUT /me/tour/outcome`); 401, 403 suspended and 426 below the minimum version keep the standard envelope.
- **Isolation:** account B's tour outcome never spends account A's invitation; B's What's New seen point never changes A's eligibility; B's `GET /me` never reflects A's state. No new route, so `tests/support/mobile-endpoints.ts` is unchanged; no new write path.
- **Export and deletion:** unchanged (no new field).

**Web components** (`apps/web/tests/unit/*.test.tsx`): Help home sections and counts; search island results, best match, highlights, live-region count, no-results state; chips run a search; article blocks (steps as `ol`, callout as `note`, headings); personal-fact fallback; the help sheet is a modal dialog that traps focus and returns it to the "?" on Escape and on Back to the set, and inside a workout shows no deep link or tour; `HelpButton` absent when there is no call; the invitation renders only when `invitationVisible` (including hidden while What's New is pending), calls nothing on render, and calls `recordTourOutcomeAction("skipped")` once on Not now and once on ✕; its caption reads "We'll only ask once."; Take a tour links to `/you/help?section=tours`; `/support` redirect present in `next.config.ts`; nav marks Help & guides active on `/you/help`; the public pages render without a session and contain no personal fact.

**iPhone** (`apps/mobile/tests/`): Help home, topic and article routes; search states; Still stuck? with and without a support address; the sheet opens over the workout without calling the router; the article inside the sheet hides its deep link and tour; the invitation shows only when visible (never while a workout is in progress, while `me.whatsNew` is set, or while the first-run tour is due with `tourAutoStart` on; shown when it is due with `tourAutoStart` off), writes nothing on render, and sends `PUT /me/tour/outcome` `skipped` on Not now and ✕; the Help catalogue, search and Account and Pro count exclude the two web-only billing articles; `privacyPolicy` opens `PRIVACY_POLICY_URL`; Settings → Take a tour pushes `/more/help?section=tours`; a tour from Help returns to You's root before starting; the tour flow of each tour with the new anchors.

**Visual** (`overload-visual-review` on every UI ticket): the A1 gallery baselines (`apps/web/e2e/visual/__screenshots__/design-system.spec.ts/gallery-{390,768,1024,1440}-{light,dark}.png`) are regenerated with the new primitives in the same PR. The public `/help` and one public article need no account, so they get committed Playwright baselines at 390, 768, 1024 and 1440 in both themes (`apps/web/e2e/visual/help-public.spec.ts`). App screens are compared against §17 with a dev test account (`npm run dev:test-account`; a new `--overload2-invite` option makes the account eligible, RD-A5-35) and reviewed, not committed (A3/A4 precedent). iPhone simulator checks the run cannot perform are reported as unverified, with Reduce Motion, Reduce Transparency and larger text on and off.

## 16. Slicing (reviewable PRs into a feature branch, then `staging`)

1. **Shared catalogue and search:** `help/` modules, the 62 articles, values, destinations, contexts, search, the icon entries, and every shared unit test in §15. No UI. (May split into 1a modules and tests, 1b articles, if review size demands.)
2. **Web Help Center:** `/you/help*`, the public `/help*`, the `/support` redirect, sitemap and links, nav and Settings rows, `/feedback` prefill, desktop panes, the Plan & Billing Questions block, gallery primitives and baselines, public baselines.
3. **iPhone Help Center:** `more/help*` screens, Still stuck?, Settings rows, share, feedback prefill.
4. **Contextual help, both clients:** `HelpButton`, `HelpSheet`, the recommendation sheet, every CX3 entry point.
5. **Tours, both clients:** `tours.ts`, step words and anchors, the web note step, `start(tourId)`, Help's tour cards, the dismiss-to-root start on iPhone, first-run tour.
6. **The invitation:** A5's release-note entry (design §23; provisional date, because the cutover reads it), the cutover and eligibility in `help/invitation.ts`, `lib/tour/invitation.ts`, the `GET /me` field, both cards on the shipped outcome write, `dev-test-account --overload2-invite`, integration and isolation tests. No migration.
7. **Guidance:** the guidance check that every article, tour step and the release note still match the shipped screens.

Each PR runs lint, typecheck, format, unit, the integration suite where it touches the server, the build, and `overload-visual-review`; iPhone changes are published to the staging OTA channel for the owner's device check.

## 17. Visual acceptance references

From `docs/pitches/overload-2-0/o2-00-design-governance/assets/reference/`: `p3h-help-*`, `p3h-helpSearch-*`, `p3h-article-*`, `p3h-invite-*`, `p3t-workoutHelp-*`, `p3w-dHelp-*`, `p3s-me-*` and `p3w-mwYou-*` (the "?" on You), `p3s-settings-*` (Help rows), `p3x-navs-*` (sidebar and rail Help), `p3e-dBilling-*` (the Questions block), plus `preview.tsx` here. `p3h-todayHelpB-*` is non-binding and not built. The deviations in design §20 are the only accepted differences.

## 18. Acceptance criteria

1. The "?" on You (iPhone, phone web), Help & guides in the desktop sidebar and rail, and Settings → Help & guides open Help & guides; Settings → Take a tour opens it at Guided tours.
2. Help home shows search, the four suggested questions, the four guided tours, the eight topics with real counts, and Still stuck? with Send feedback and (when configured) Email support, on both clients.
3. Typing a natural question shows results as you type, with a best match when one clearly leads, matched words highlighted, More results and Not what you need?; no results shows the no-results state; nothing is sent to a server.
4. Articles render the answer first, steps, callouts with shipped tags, the primary deep link for the platform (or its fallback when no exercise is in context; the Privacy Policy opens the website on iPhone), the tour where there is one, and Related; rule numbers and step sizes equal their source constants.
5. At ≥1024 Help is three panes with URL state and Help & guides active; at 768–1023 one column; under 768 the phone layout with You selected.
6. `/help`, `/help/topic/*` and `/help/*` render signed out, read no account data, end with the shipped contact card, and are indexable; `/support` redirects to `/help`.
7. In the workout, the "?" on a call opens a sheet with the call's own tag, action and evidence, the kind's explanation and the right article, which opens inside the sheet; nothing navigates away; Back to the set returns focus. A Free account never sees a recommendation "?".
8. Every CX3 entry point opens its article's sheet on the clients listed.
9. The web Plan & Billing shows the Questions block; the iPhone shows no price, purchase link, "checkout", "subscribe" or "upgrade" anywhere in Help, its catalogue has no `subscribe-on-iphone` or `cancel-any-time`, and its only billing words are "Plans and billing are managed on the Overload website.", unlinked.
10. Five tours run on both clients with the design §23 words; the first-run tour is "Your first workout"; any listed tour replays from Help.
11. An account created before the cutover sees "Overload 2.0 is here" on Today, above the block card, on whichever client it opens, until it is answered; never while a workout is in progress, a tour is due or running, or a What's New dialog is pending. Take the tour starts "What moved in Overload 2.0"; Not now and ✕ record `skipped`; once any tour outcome is recorded on or after the cutover, it shows on neither client. An account created after the cutover never sees it.
12. Every help test in §15 passes, including link integrity, config-sourced numbers, self-retrieval and the review window; the isolation and gating suites stay green.
13. Every screen passes `overload-visual-review` in light and dark at the listed widths, with no glow (OD-15), token-only styling and mapped icons; Reduce Motion and Reduce Transparency behave as design §21.
14. No AI, no chatbot, no paid gate, no stored progression value, no migration and no new stored state.

## 19. Explicit non-goals

A chatbot or AI answers; generated help text; search analytics or stored queries; per-tour completion marks; a per-platform invitation (it needs a migration and owner approval; RD-A5-12); articles about unshipped features (A4c units until it ships); Phase C visibility help; landing-page Help links; a help CMS or database; videos or images in articles; a native build.

## Resolved Decisions

| # | Decision | Rationale and authority |
|---|---|---|
| RD-A5-1 | Help content is typed TypeScript in `packages/shared/src/help/`, rendered by the iPhone, the in-app web and the public web; no database, no CMS, no content API; an OTA carries content to the iPhone. | OD-10 "shared, code-based content"; architecture §8 "no database and no search service"; CLAUDE.md shared-package rules. |
| RD-A5-2 | The catalogue launches with the 62 articles in §9 (63 until RD-A5-69 removed `import-a-plan`) across the architecture's eight topics, including every article A2, A3b, A4b and A4 deferred to A5. | Architecture §8 topics; the earlier slices' recorded deferrals; `overload-help-content`. |
| RD-A5-3 | Rule numbers are placeholders resolved from `progression/config.ts` (and the plan and billing constants); a test forbids literal rule numbers in article text. | Architecture §8 "never retyped"; `overload-help-content` "Numbers come from code". |
| RD-A5-4 | Search is a deterministic client-side scorer over title, questions, synonyms, summary and body with stemming, synonym groups and bounded edit distance; no AI, no network, nothing stored or logged. | OD-10 "search with natural phrasing", no chatbot; architecture §8 "client-side … typo-tolerant … works offline"; CLAUDE.md personal-data and no-tracking rules. |
| RD-A5-5 | A best match is shown only when the top score passes a threshold and leads the second by 25%; at most 8 results; constants pinned by tests, with self-retrieval as the tuning guard. | `p3h-helpSearch-*` draws one best match; a weak best match would mislead; deterministic and testable. |
| RD-A5-6 | A suggested-question chip fills the search with its phrase and shows its results (best match with its action), rather than opening the article directly. | The board's search screen is that state; one path teaches search; architecture §8 "Suggested questions" above search. |
| RD-A5-7 | "Not what you need?" opens the feedback form with Question chosen and the search words pre-filled and editable, never sent automatically; the web feedback page gains `?category=` and `?message=` prefill (validated, trimmed), as the iPhone. | Architecture §8 "goes to feedback, which a person reads"; CLAUDE.md personal data (nothing leaves without the lifter's send); parity. |
| RD-A5-8 | The recommendation sheet repeats the call's tag, action and evidence verbatim and adds a per-kind explanation from the catalogue; it never rewords the evidence (a deviation from the board's "You got…" sentence). | Architecture §6 "the same numbers as the evidence line"; the shared package's one recommendation-wording builder; OD-2 reviewed: the wording is not an approved design detail. |
| RD-A5-9 | Inside a workout, the full article opens inside the same sheet, and its deep links and tour button are hidden there. | Architecture §6 "The sheet never leaves the workout"; `overload-help-content` Never list. |
| RD-A5-10 | In-app web Help lives at `/you/help` in the signed-in shell; the public Help at `/help` in the marketing group, static; no redirect between them. | `p3w-dHelp-*` draws the app shell; CLAUDE.md "a public page reads no account data"; a session-based redirect would trap suspended accounts away from public help. |
| RD-A5-11 | `/support` becomes a permanent redirect to `/help` (`next.config.ts`), every link moves (the full file list in §10.1, including `components/marketing/mode-cta.tsx`, pinned by a grep test), the sitemap swaps it, and the shipped contact card sits at `/help#contact` with its two variants. *(Amended after review: the link list was missing `mode-cta.tsx`.)* | Architecture §8 "replacing `/support`, with the contact card at the bottom"; no feature removed; a missed link would 308 rather than break, but the list should be complete. |
| RD-A5-12 | **Replaced after review.** The invitation is **once per account, with no migration and no new stored state**: eligibility is computed on read (§5.2: `Profile.createdAt` before the cutover, no What's New dialog pending, `TourProgress.outcomeAt` null or before the cutover) and it is spent by the shipped tour-outcome write. This settles architecture open decision 9 on the `TourProgress` side and is reversible: a per-platform offer would need a migration and owner approval. Rejected: new `TourProgress` columns (the draft; a migration while 9x and A4c's 9y await review and Production is unapproved); device storage (re-shows in every new browser and after a reinstall); a reserved `ReleaseSeen` id (installed 1.0.0 apps would spend it when their What's New dialog shows). | The owner's run lead decided it (review item B1); CLAUDE.md migrations need owner approval for Production; architecture §8 and open decision 9 (`ReleaseSeen` or `TourProgress`); `overload-onboarding` "never more than once per account per platform" is still met. |
| RD-A5-13 | *(Amended.)* Accounts created on or after the cutover are never eligible, so a new account gets the first-run tour and never the invitation; nothing is stamped at signup. Spending on an account without a `TourProgress` row creates it through the shipped `recordTourOutcome` upsert (with `offeredAt` set), so the first-run tour never re-arms. | "Existing accounts" (architecture §8); the 21k/Pitch 11 auto-start rule (`offeredAt` NULL = due); no new state (RD-A5-12). |
| RD-A5-14 | *(Amended.)* The invitation sits between the greeting and the block card while it is offered, as drawn; it is hidden while a workout is in progress, a tour is due or running, or a What's New dialog is pending, and waits unspent. Shown is not spent: the card stays until it is answered. | `p3h-invite-*` (an approved board answers architecture decision 9's placement question); architecture §8 "never over a workout"; OD-2's block-card placement holds on every other view; B1 ("not spent when shown"). |
| RD-A5-15 | Five tours: the four listed in Help (Your first workout, Fix a logged workout, Plan your week, Share with a friend) and the invitation's "What moved in Overload 2.0", reached from the invitation and its article; the 11-step tour retires and unused steps are removed. | Architecture §8 (four tours; the 11-step tour replaced); `p3h-invite-*` "See what moved in 60 seconds"; `overload-onboarding` (stale steps removed). |
| RD-A5-16 | On iPhone a tour started from Help first returns to You's root (`dismissTo("/more")`) and then starts; the native tour guard allows that `dismissTo` from `/more/help*`. | RD-A4-39 and 21k RD-5: the native tour runs from tab roots and never pops a stack the lifter left open. |
| RD-A5-17 | The web tour gains the iPhone's note step (a centred card with no spotlight) for things a tour cannot point at, such as the inside of a workout. | `overload-onboarding` (anchor to real controls; never describe a control the lifter cannot see); 21k already has notes. |
| RD-A5-18 | The automatic first-run tour becomes "Your first workout"; the iPhone auto-start stays behind `MOBILE_TOUR_AUTO_START` as shipped. | Architecture §8; 21k RD-15. |
| RD-A5-19 | Settings → Take a tour opens Help at Guided tours on both clients; the `settings` step's words change to say so. | Architecture §4 "Take a tour: Help & guides → Guided tours; Settings (Consolidated)"; `p3s-settings-*` draws a chevron row. |
| RD-A5-20 | *(Amended.)* A4c's "Use kilograms or pounds" article, and its contextual help from the Units screen, are **owned by A4c's guidance ticket**, not A5. A4c's spec §8.3 and its S6 ticket row ("help article recorded for A5") need an upstream amendment saying A4c writes the article in A5's catalogue; this PR does not edit A4c's docs (listed in the owner notes). Until A4c ships, A5's weights are pounds; when it ships, the `…Lb` placeholders and the CX1 title "Why +{{progressIncrementLb}} lb today?" follow the lifter's unit (§8.1). A4c is required before Overload 2.0's Production promotion. If A4c merges before PR 1, PR 1 builds unit-aware placeholders from the start and A4c's ticket still adds the article. | `overload-help-content` "An article describing an unshipped feature as available" is forbidden; README (A4c required before Production); review item 5. |
| RD-A5-21 | Two personal facts, signed in only: the active block's name and deload cadence in the deload callout, and the exercise's name in a contextual deep link, from data the client already holds (or a scoped read on the web); the public web never personalises and no URL text is printed. | `p3h-article-*` draws "Strength Block 2" and "Overhead Press"; CLAUDE.md isolation and public-page rules; reflected-text safety. |
| RD-A5-22 | *(Amended.)* An article's Share shares `PUBLIC_SITE_ORIGIN/help/{id}` through the system share sheet (iPhone) or Web Share with a copy-link fallback (web). `PUBLIC_SITE_ORIGIN` moves from `apps/web/src/lib/marketing/site.ts` to `packages/shared/src/site/origin.ts` (the web re-exports it; `PRIVACY_POLICY_URL` is built from it, value unchanged), because the iPhone needs it. Every environment shares the Production URL: on staging a shared help link points at Production and 404s until Overload 2.0 is promoted. Accepted rather than using the environment's origin, because a staging URL sits behind Vercel deployment protection and opens for nobody else either. | `p3h-article-*` draws the share capsule; public content only; the `PRIVACY_POLICY_URL` precedent (OVE-265: Production in every build, because staging is protected); CLAUDE.md shared-package rule B3e (a constant, no environment read). |
| RD-A5-23 | The public help pages are indexable, with titles and summaries as metadata. | Public, static, accurate content; architecture §11 asks for Help links on the landing page. |
| RD-A5-24 | Articles carry `lastReviewed`; the catalogue test fails when one is older than 180 days, forcing a review. | `overload-help-content` "no article past its review window"; architecture §8 "listed for review". |
| RD-A5-25 | A5's What's New entry is not significant; the invitation is the 2.0 announcement, so no modal competes with it. | A3/A4 deferred the announcement to the invitation; `overload-onboarding` "significant means the modal". |
| RD-A5-26 | *(Amended.)* The only API change is an optional computed `tour.overload2Invitation: boolean` on `GET /me`; no new endpoint (the draft's `POST /me/tour/invitation` is removed), no content endpoint, no new stored state. | The run brief ("prefer none … additive only"); CLAUDE.md mobile API rules; RD-A5-12. |
| RD-A5-27 | The web Plan & Billing Questions block (A4-deferred) is built as an accordion of three articles, shown in every billing state; billing answers are written to be true in every state; the iPhone gets none. | `p3e-dBilling-*`; RD-A4-21; `p3e-access-*` has no Questions; OD-11. |
| RD-A5-28 | *(Reworded.)* No header "?" on Today and none on Today's compact call lines; Today keeps the CX3 "?" on the scheduled deload week banner and the missed-day prompt. The recommendation "?" lives in the workout's call panel and the exercise page's Next time. | OD-4; `p3h-todayHelpB-*` (a Today header "?") is non-binding; `p3t-workoutHelp-*`; design §12 CX3. |
| RD-A5-29 | The iPhone "Get help" screen is replaced by Help home at the same route; its Send feedback and Email support move into Still stuck?, so nothing is removed. | README RD-6 (keep `more` routes); OD-5 "No feature is removed". |
| RD-A5-30 | The icon additions (§11.3) are JavaScript only. | `overload-design-system` native-build implications; OTA-safe (RD-A4-27). |
| RD-A5-31 | Seven PRs as in §16, shared catalogue first. | Pitch §2 appetite; the catalogue is what every other PR renders. |
| RD-A5-32 | Tours carry no completion marks, badges or progress in Help. | `overload-design-system` no gamification; "replay any time". |
| RD-A5-33 | `audience` is informational: a quiet "Pro" caption, never a lock or a hidden article. | OD-10 no paid gate; `overload-help-content`. |
| RD-A5-34 | The desktop home and search states are designed from `p3w-dHelp-*`: topics, then Suggested or results in the middle pane, and Guided tours or the best match in the reading pane. | The board draws only the article state; A4 RD-A4-25 precedent for default detail. |
| RD-A5-35 | *(Amended.)* `npm run dev:test-account` gains `--overload2-invite`: the disposable `overload-dev` account is created with `Profile.createdAt` set one day before the cutover and no tour outcome, so it is eligible. Only that tool's own account on `overload-dev` (the tool refuses any other project), never a real account. | New accounts are never eligible (RD-A5-13); the owner's staging check needs one that is; the dev-test-account guards (CLAUDE.md, OVE-173 precedent). |
| RD-A5-36 | The public contact card keeps `/support`'s two variants from the session's presence only. | The shipped `/support` behaviour (Public Accounts R9/R10); reads no account data. |
| RD-A5-37 | Search highlights use `accentSoft` with `text`, not a colour alone, and are not announced separately. | `p3h-helpSearch-*`; accessibility (design §21). |
| RD-A5-38 | The invitation's cutover is 00:00 UTC on the date of A5's What's New entry, read from the release-note catalogue through `OVERLOAD_2_NOTE_ID`, never typed. The entry is provisional and is re-dated (with its id and the constant) to the Production day in the promotion PR, which moves the cutover. Accepted edge: an account created on that day before the deploy is not invited, and a tour run earlier that day counts as spending it. | B1 ("a cutover taken from the catalogue … re-dated at Production like the other provisional entries"); `release-notes/entries.ts` provisional-date practice; start of day is the side that never invites an account created after the release. |
| RD-A5-39 | Spending: Take the tour spends the invitation through the "What moved" run's own outcome; Not now and ✕ record `skipped` through the shipped `recordTourOutcome` (web action, `PUT /me/tour/outcome`); any tour outcome on or after the cutover spends it on both clients, including a replay from an installed 1.0.0 build; a run interrupted without an outcome leaves it due. | B1; no new write path (RD-A5-12); a lifter who has run a tour since 2.0 has already found the tours and Help. |
| RD-A5-40 | The invitation's caption is "See what moved in 60 seconds. We'll only ask once." instead of the board's "Shown once.", because the card now stays until it is answered. Recorded as a deviation in design §20. | B1 ("adjust the 'Shown once.' caption"); OD-2 reviewed: the board's words would be false under the approved behaviour. |
| RD-A5-41 | `invitationVisible` also requires that no significant What's New entry is pending (web `getWhatsNewDialog`, iPhone `me.whatsNew`), as the native first-run tour already waits. | Review should-fix 1; `apps/mobile/src/tour/TourProvider.tsx` (`due` requires `me.whatsNew === null`); one prompt at a time (21j RD-7). |
| RD-A5-42 | On iPhone, "the first-run tour is due" counts only when `app-config.tourAutoStart` is on (`me.tour.autoStart && tourAutoStart`); a running tour always counts. | Review should-fix 2; 21k RD-15 (auto-start off until the server enables it): otherwise an existing account whose row is still due would never see the invitation on iPhone. |
| RD-A5-43 | Articles carry an optional `platforms` field (default both). `subscribe-on-iphone` and `cancel-any-time` are web-only, absent from the iPhone catalogue, search, topic counts and Related. iPhone Help's only billing words are the 21j sentence "Plans and billing are managed on the Overload website.", unlinked, as an iPhone-only paragraph of `check-your-plan` (and in `iphone-and-web`). A test fails on a price, `$`, "checkout", "subscribe" or a purchase link in any iPhone-visible text. | Review should-fix 3; 21j RD-15 and OD-11 (no purchase path or billing promotion on iPhone); CLAUDE.md "no purchase flow in the app"; `overload-help-content` Free and Pro. |
| RD-A5-44 | Destinations have two kinds: an app `route`, or an `external` page on the Overload website. `what-overload-keeps` links to `privacyPolicy`: `/privacy` on the web, `PRIVACY_POLICY_URL` in the browser on iPhone. | Review should-fix 4; the shipped Settings and sign-up Privacy Policy links (OVE-265); articles name destinations, never URLs (RD-A5-1). |
| RD-A5-45 | `HelpDeepLink` gains `fallbackDestination`, required whenever the destination needs a parameter. `why-deload` and `hold-trend-flat` link to `exerciseHistory` with the fallback `historyExercises`, so they resolve on the public web and in Help with no exercise in context; the destination test resolves every article with no context on every platform. | Review should-fix 4; design §9 personal facts ("otherwise Open History → Exercises"); no dead link anywhere. |
| RD-A5-46 | `step-sizes` names every step through placeholders read from `logging/increments.ts`'s exported `weightSteps`, `formatStep` and `REPS_STEP_LABEL` (its private table is unchanged). The literal-number guard also fails on any weight or decimal ("2.5 lb"), "twice"/"thrice", "once" as a count, number words before rule nouns and ordinal words after "every". | Review should-fix 6; `overload-help-content` "Numbers come from code"; OD-13 increments are code, so Help cannot drift from the stepper. |
| RD-A5-47 | A words placeholder (`timesInARow`: `{{progressSessionsInARow}}`, `{{deloadSessionsInARow}}`) renders the config value in words ("twice in a row"). CX1's explanation uses it, so the sheet matches `p3t-workoutHelp-*` without a typed number and no longer repeats the evidence's "2 sessions running". **Amended by RD-A5-66:** the function is `sessionsInARow` and renders "two sessions in a row". | Review nit; RD-A5-3 (config-sourced numbers); OD-2 (the board's words restored). |
| RD-A5-48 | Tour and article words say exactly what is shared and shown: `share-structure` and `share-a-workout` say a finished workout shares its exercises, their order and set counts, and a planned workout (or block) shares its exercises with planned sets and reps, never what was lifted, dates or gyms; `today-block` names "the deload week" instead of a colour. | Review should-fix 7 and nit; CLAUDE.md product boundaries (Pitch 27 sharing); A4 design §11 (template "3 × 8–10", structure "3 sets"); design §21 (never colour alone). |
| RD-A5-49 | `how-e1rm-is-estimated` says "A single rep counts as the weight itself.", and the formula test checks `{{e1rmFormula}}` against `estimateOneRepMax` for reps 2 to 12 and the one-rep case separately. | Review nit; `progression/e1rm.ts` returns the weight for one rep; Help must not disagree with the engine. |
| RD-A5-50 | `TourProgress`'s single outcome now means the latest outcome of any tour. No schema change; PR 5 relabels the admin Tour column "Latest tour" with a one-line description; the admin read is unchanged (metadata only). | Review should-fix 9; consistent with RD-A5-12 (no new state); CLAUDE.md admin boundary (metadata only). |
| RD-A5-51 | `?q=` on `/help` (and `/you/help`) is read only by the client island; the server-rendered, indexable HTML never contains the query and the metadata ignores it. | Review nit; reflected-text and indexing safety (RD-A5-21, RD-A5-23); search is client-side anyway (RD-A5-4). |
| RD-A5-52 | The workout never bundles the article catalogue: `contextual.ts` holds ids only, and the help sheet loads `catalog.ts` on demand (a separate web chunk; `React.lazy` on iPhone), pinned by an import test. | Review nit; design §17 "Nothing on the set-entry path changes"; 62 articles do not belong in the workout's first load. |
| RD-A5-53 | PR 1 adds `tour/tours.ts` with the five tour ids only (`TOUR_IDS`, `isTourId`), so an article's `tour` field is validated now; the tour definitions, their steps and the `tour-registry` test extension join in PR 5. | §16 slicing (PR 1 is the catalogue; tours are PR 5); §8.3 "tours exist" needs the ids. |
| RD-A5-54 | The CX1 sheet model is named `callHelp` / `CallHelpInput` / `CallHelp` / `CallHelpKind` / `CALL_HELP` instead of `recommendationHelp` / `RecommendationHelp*`. PR 4's components use these names (a file may still be called `recommendation-help.tsx`). Behaviour is exactly §8.7's. | The deliberate-absences guard refuses "recommend" outside the `recommendation(s)(Dto\|Input\|Kind\|State)` vocabulary; renaming keeps that guard as strict as it is (CLAUDE.md: never weaken a check). |
| RD-A5-55 | `account-details` is titled "Change your name, username or time zone" (id unchanged), and its body says the email is shown but can't be changed in the app. | Email is read-only in Account details on both clients (`EMAIL_FOOTNOTE`); a title offering to change it would be false. Corrects §9's title. |
| RD-A5-56 | `help-destinations.test.ts` keeps an explicit `PLANNED_WEB_ROUTES` list (`/you/help`, used by `helpTours`) that the route walk skips, and asserts each planned route does **not** exist yet, so the PR that adds it (PR 2) must remove it from the list. | §16 slicing (the web Help routes are PR 2); the destination test must pass in PR 1 without weakening it for any other route. |
| RD-A5-57 | The literal-number guard treats the product name "Overload 2.0" (any case) as a name, not a decimal. | `whats-new-in-overload-2`'s title and questions name the release; §8.2's decimal rule targets rule numbers. |
| RD-A5-58 | `why-deload` says "below the bottom of your planned rep range in **{{deloadSessionsInARow}}**" (renders "in two sessions in a row", RD-A5-66) where the board printed "**2 sessions running**", and `hold-trend-flat` says "hasn't gone up". **Amended after the PR 1 review:** the original rationale overstated the R4 guard. That guard (`invariant-guards`, "every recommendation sentence lives only in the builder") scans the shared package too but is case-sensitive and matches only its exact strings, such as lower-case "sessions running" and "hasn't risen", so it forbids those two phrases and nothing broader. What drove the wording: the literal-number guard (§8.2) forbids a typed "2 sessions"; the exact R4 strings are avoided; and the explanation should not repeat the evidence line it sits under. | Independent review of PR 1 (should-fix 5); §8.2; `invariant-guards` R4 as written. |
| RD-A5-59 | Search refinements within §8.4: normalization drops apostrophes ("didn't" → "didnt") and turns "&" into "and"; stemming strips "ing"/"ed" (words over 4 letters, then a doubled final consonant), a plural "s" (not "ss") and a final "e"; synonym groups match as whole token runs on both the index and the query, as a group key. | §8.4 names normalization, stemming and synonym expansion without fixing the exact rules; these make the board queries, typos and self-retrieval pass deterministically. |
| RD-A5-60 | Two question lists are tuned for self-retrieval: `make-a-progress-card`'s first question is "share my lift as an image" ("make a progress card" stays as a later question), and `why-deload` gains "why a lighter weight for this lift". The query "make a progress card" ties with `progress-card-from-a-new-best-set` (whose title contains it), so it shows both with no best match, as §8.4 step 7 prescribes. | §8.3 self-retrieval; §15 "lighter weight" → `why-deload`; the §8.4 algorithm is kept unchanged rather than adding a bonus. |
| RD-A5-61 | CX1 bodyweight titles: Hold "Why hold steady?" and Reassess "Why reassess the difficulty?" (the loaded titles name a weight); Progress released by RIR keeps the Progress titles and opens `rir-and-calls`, as does Hold at the limit. | Design §12 CX1 has loaded titles only; a bodyweight call has no weight to name (A3 bodyweight wording). |
| RD-A5-62 | `HelpDeepLink.label` is optional and defaults to the destination's label; a route destination may carry an `iosLabel` (`planAccess`: "Open Plan & access" on iPhone, "Open Plan & Billing" on the web). | Keeps one label per destination; the screen is named differently on each client (21j). |
| RD-A5-63 | Titles, summaries and questions carry no placeholder and no bold (validated); rule numbers live in the body. The deload callouts hold the general cadence sentence (with `fact: "deloadCadence"`), and "the calls pause" is a separate paragraph after it. | Search and the indexable `<title>`/description use these fields as plain text; the personal fact (§8.7) replaces only the callout's sentence. |
| RD-A5-64 | `validateHelpCatalog(articles = HELP_ARTICLES, today = new Date())` takes the clock, allows a day's slack for a future `lastReviewed`, builds its emoji test with `new RegExp(…, "u")` at call time (Hermes), and on the real catalogue also checks the chips and every first question as best matches. Every article's `lastReviewed` is 2026-12-09. | §8.3; RD-A5-24 review window; Hermes parses no module-level `\p{}` literal. |
| RD-A5-65 | `PUBLIC_SITE_ORIGIN` moves to `@overload/shared/site/origin` in PR 1 (the web's `lib/marketing/site.ts` re-exports it, `PRIVACY_POLICY_URL` is built from it, value unchanged); the `INDEXABLE_PUBLIC_PATHS` `/support` → `/help` change stays in PR 2. | `privacyPolicy`'s external check needs it in shared (RD-A5-22, RD-A5-44); §16 slicing. |
| RD-A5-66 | Rule counts carry their unit: `sessionsInARow(n)` replaces `timesInARow(n)`, so `{{progressSessionsInARow}}` and `{{deloadSessionsInARow}}` render "two sessions in a row" (1 → "one session") and article text reads "in {{…InARow}}". The Deload text says a below-range set in each of the last complete sessions, outside planned deload weeks, and the reassess text covers a finished workout with a below-range set that was complete or cut short (`engine.ts` `evaluateBase`, `shortFailureSinceLastCounted`). Applies to `how-calls-work`, `why-deload`, `hold-trend-flat` and the CX1 explanations. | Independent review of PR 1 (should-fix 5): "twice in a row" read as two sets; the engine counts qualifying sessions. Amends RD-A5-47 and RD-A5-58. |
| RD-A5-67 | The literal-number guard also refuses a digit within two words before a rule noun, "week" or "RIR" (optionally "of") followed by a digit, a hyphenated length (`14-day`, `5-lb`), a digit before "percent", and number words up to twenty plus the tens and "hundred"; "day(s)" and "workout(s)" join the rule nouns. Every reviewed example is a pinned failing string; "Overload 2.0" and the placeholder forms stay pinned passes. `swap-or-skip-a-day` says "swap a day with another" instead of "swap two days". | Independent review of PR 1 (should-fix 6); §8.2 (no typed rule number); CLAUDE.md (never weaken a check, so the guard widens and the copy moves). |
| RD-A5-68 | Factual corrections from the review's blocking findings: `manage-gyms` is "Add or archive a gym" (no rename path exists on either client; `lib/gyms/gyms.ts` has create, archive and restore, the mobile API archive only; both clients add a gym, and restore is the Undo right after archiving); `log-cardio` says cardio is planned on a weekday of the active block and logged from Today only for a planned entry (`logCardioInTx`); `log-your-first-workout`'s summary sentence names the gym, date and sets (`summaryHeader`), not a time; `set-a-goal` and `goal-progress` say a machine or cable goal needs a gym and is measured only there, finished workouts outside deload weeks count, and a bodyweight-only lift can't have a goal (`lib/goals/goals.ts`, `getQualifyingSessionE1rms`). | Independent review of PR 1 (blocking 1 to 4); §8.1 (describe exactly what ships). |
| RD-A5-69 | Help never presents plan import as available: it is off unless `PLAN_IMPORT_ENABLED` is set (`lib/import/config.ts`), off in Production, and static Help cannot read the switch, as the shipped Pro list (`pro-highlights.ts`) already hides it while off. The `import-a-plan` article and the `planImport` destination are removed (62 articles, 60 on iPhone; Plans and blocks 10), and the Pro lists in `what-overload-does`, `free-and-pro`, `back-to-free`, `iphone-and-web` and `build-a-block-on-iphone` drop it. The id `import-a-plan` stays reserved for the guidance ticket that turns plan import on, as its release note is held in `release-notes/entries.ts`. The same lists now say Free keeps each lift's best set and Pro adds the best-e1RM and rep records (`entitlements/gate.ts`). | Independent review of PR 1 (should-fix 7 and 10); CLAUDE.md plan import (Production activation is an owner step); amends RD-A5-2 and §9. |
| RD-A5-70 | The iPhone billing guard also refuses any word starting `upgrad`, `purchas`, `pric` or `buy`, with pinned failing forms ("Upgrade to Pro", "upgrading", "an in-app purchase", "pricing", "Buy Pro", "buying") and a pinned pass for the trial's "no card needed", which describes the trial and is not a purchase prompt. | Independent review of PR 1 (should-fix 9); RD-A5-43; CLAUDE.md (no purchase flow or prompt in the app). |
| RD-A5-71 | Hold — trend flat says the e1RM "hasn't gone up" (the stall covers a flat and a falling trend), and no text promises that logging RIR releases it: the release applies only to an exactly flat trend with every planned set at the to-spare RIR, and a falling trend is never released (R33, `evaluateReactiveDecision`). CX1's holdFlat step now says to log what you do, with RIR if known. | Independent review of PR 1 (should-fix 8); `engine.ts` R33. |
| RD-A5-72 | Search refinements: the phrase bonus needs whole words, except that the last word may be the start of a word once it has 3 letters (the prefix rule), via `helpPhraseContains`; a point between two digits stays in a token, so "Overload 2.0" is "2.0" and "2 sessions" no longer reaches `whats-new-in-overload-2`; "fix" alone leaves the `correct` synonym group (it also means a typo, a draft's items and what's fixed), so "fix wrong exercise" leads to `correct-an-exercise`. Each is pinned by a test, and self-retrieval stays green. | Independent review of PR 1 (nits); §8.4; the constants are unchanged. |
| RD-A5-73 | `WORKOUT_LINK` falls back to Today labelled with Today's own label ("Open Today"), never "Open your workout" when there is no workout. | Independent review of PR 1 (nit); §8.5 labels name what they open. |
| RD-A5-74 | UI names and facts checked against the code: New best is tagged in History, History → Exercises, the finished workout and the summary, and the card shortcut is on the summary and the finished workout (`progress-card-from-a-new-best-set` links `history`); the shared rows are "Shared with me" on You and "Open a shared workout" in Plan on both clients (`openShared`'s label follows `PLAN_ROOT_COPY`); items to finish are split by platform ("To finish" with the start date chosen at activation on iPhone, "Before you can activate" and "Ready to activate" on the web); Previous and Next are web buttons and VoiceOver actions on iPhone; Edit workout adds an exercise to any finished workout (A3b); a bodyweight lift's new best is by reps, and deload-week sets and unfinished workouts never count; Swap and Correct sit side by side with Swap greyed out after a set (and always in Wing-It); Wing-It's Didn't do is "Remove"; changing a known password means signing out first; Time zone opens Account details; a hidden profile opens for friends, either side of a pending request, anyone you've sent a workout to, and anyone who blocked you (`resolvePerson`); planned cardio belongs to a weekday; the deload-week load rounds down to the nearest step; exercises added to a planned workout don't count toward a lift's calls (`gatherRows`). | Independent review of PR 1 (should-fix 10 and nits); §8.1. |
| RD-A5-75 | PR 2 leaves the Guided tours section, its cards, "Take the N tour", `?section=tours` and Settings → Take a tour's new link to PR 5. Settings → Take a tour keeps starting the shipped tour until then. | The tour definitions don't exist until PR 5 (RD-A5-53, §16 item 5). No replay is lost in the meantime. |
| RD-A5-76 | The search island reads `?q=` from `window.location` after mount and writes it back with a debounced `history.replaceState`. It does not use `useSearchParams`, which would put the query in the in-app server HTML and suspend the static public page. | RD-A5-51. Next.js supports `replaceState` in the router (Linking and Navigating docs). |
| RD-A5-77 | The server renders each Help page's own content (the topics pane, the list, and the reading pane), and the client search island hides it while a search is shown. In the app, from 1024, the reading pane shows the best match (or the first result). The public page keeps its contact card visible under the results. | Design §7, §10 and §11. The page stays server-first, and the catalogue is sent to the browser only for search. |
| RD-A5-78 | In the app, Still stuck? also offers Email support with the configured address, beside Send feedback. The web preview shows Send feedback only. | AC 2 ("Email support when configured"). `supportEmail()` always has an address on the web. |
| RD-A5-79 | "Not what you need?" in the app opens `/feedback?category=question&message=<words>`, trimmed to `FEEDBACK_MESSAGE_MAX`. On the public page it goes to `/help#contact`. `/feedback` validates the category against the shared list, pre-fills only the first form, and sends nothing by itself. | RD-A5-7. The public page reads no account data, and the feedback form needs an auth session. |
| RD-A5-80 | Share (Web Share, or copying the public `/help/<id>` link with a "Link copied" toast) appears on the signed-in article page only, because the public pages have no toaster. | Design §9. The public URL is the shared `PUBLIC_SITE_ORIGIN`. |
| RD-A5-81 | Plan & Billing's Questions block imports only the Account and Pro articles, not the whole catalogue. It is hidden in the purchase-free app shell (`screen.inAppShell`) and shown in every other billing state. | RD-A5-27 and RD-A5-43. Keeps the billing bundle small. OVE-112 bars purchase words in the app shell. |
| RD-A5-82 | The contact card becomes a Layered card with an h2 under the page's h1 and loses its "Back to sign in" link (`/help` has the site frame). It keeps both variants. | The preview's ContactCard and RD-A5-36. |
| RD-A5-83 | The sidebar and rail mark Help & guides as active, with accent-soft like the destinations, on `/you/help*`, and no destination is marked. The phone tab bar keeps You selected. Middle-pane rows keep their reading-time subtitle, where the preview's rows are title-only. | `p3w-dHelp-*` and `p3x-navs-*`. The reading time is in the spec (§8.6). |
| RD-A5-84 | An unknown topic under `/you/help/topic/*` or `/help/topic/*` is not-found. An unknown or web-absent article shows "This guide has moved.", and the public version is marked noindex. | AC 7 covers articles. A topic id is not a shared link. |
| RD-A5-85 | Supersedes RD-A5-79's carrier. "Not what you need?" opens `/feedback?category=question#message=<words>`: the search words ride in the URL hash, which no prefetch, click or server render ever sends, and Send feedback's first form reads them in the browser after mount (`feedbackHashMessage`, with the same trim, 2,000 limit and repeated-value refusal). Only the fixed `category` stays in the query; the page ignores `?message=`. The row also sets `prefetch={false}` (a new optional `Row` prop; the default is unchanged). | Independent review of PR 2 (should-fix 1): `Row` is a `next/link`, whose prefetch requests path + query, so the words reached the server without a click. RD-A5-4 (nothing sent). |
| RD-A5-86 | In the purchase-free app shell, signed-in Help leaves out the two web-only billing articles (`cancel-any-time`, `subscribe-on-iphone`) from search, topic lists and counts, Related, and the article page, which shows "This guide has moved." (`lib/help/web-catalog.ts`). Every other surface shows the web catalogue unchanged. | Independent review of PR 2 (nit); RD-A5-81 hides the same articles from Plan & Billing in the shell; OVE-112. |
| RD-A5-87 | A topic or article page has no search field below 1024, so it searches from 1024 only: below 1024 a `?q=` leaves the page as it is (no results that can't be cleared, and no count announced), and from 1024 the panes show the results. Help home keeps searching at every width. | Independent review of PR 2 (nit); design §6 puts the phone's field on Help home only. |
| RD-A5-88 | While results hide a page's own h1 from 1024 (a topic's list, or an article when a result fills the reading pane), "Help & guides" becomes the h1, so a page always has one h1. On Help home it is the h1 already. | Independent review of PR 2 (nit); design §17 (one h1 per page). |
| RD-A5-89 | Refines RD-A5-83. The accent-soft fill marks Help & guides only; What's New and Admin keep their earlier quiet current state. A footer item is `aria-current="page"` on its own page and `"true"` on the pages below it, as the destinations' sub-pages are; the topics pane marks the topic `"page"` on its own page and `"true"` while one of its articles is open. | Independent review of PR 2 (should-fix 2 and nits); the shipped sub-page pattern in `app-nav.tsx`. |
| RD-A5-90 | The phone back link keeps Lucide's `ChevronLeft`: the shared icon map has no back concept, and the A4 sub-page header (`settings-subpage.tsx`) sets the precedent. The public `/support` redirect is checked once, in one visual project, at the request level (308, `location: /help`) and in the browser. | Independent review of PR 2 (nits); design.md §4 icon map. |
| RD-A5-91 | On iPhone, an unknown topic (`/more/help/topic/<unknown>`) shows "This guide has moved." rather than a not-found page, and its Go to Help & guides `dismissTo`s Help home: back to the Help home beneath, or Help home in its place after a deep link, so two never stack. | Refines RD-A5-84 for iPhone: the You stack has no not-found screen, and a dead end with no way on is worse than the moved notice. Independent review of PR 3 (should-fix 1 and nit). |
| RD-A5-92 | The iPhone counterpart of RD-A5-85, superseding PR 3's navigation params. "Not what you need?" hands the search words to Send feedback through a module-level, in-memory, one-shot handoff (`handOffFeedbackMessage` in `feedback-model.ts`), set just before opening `/feedback?category=question`. The form takes it once on open (so a later open starts clean; a reset or sign-out drops an untaken one) and fills an empty message box only. The form ignores any `message` param, so an `overload://feedback?message=` link can't put words in the box, and the words never sit in router URLs or state. Only `category` stays a param. | Parity with RD-A5-85 (the web keeps the words out of anything a request carries); RD-A5-4 (nothing sent). Independent review of PR 3 (nit). |
| RD-A5-93 | A topic card speaks the words it shows ("Progress and deloads, 9 articles"), not "9 guides", so Voice Control finds it by them. The Best match card's title no longer repeats "Best match" (the section label says it once), "Suggested questions" is dropped (a label on a plain View is never read; each chip's hint says what it does), and Best match's website link carries "Opens the Overload website". | Deviation from design §21's "N guides" wording, for Voice Control (spoken label matches the visible one). Independent review of PR 3 (nits). |
| RD-A5-94 | `?section=contact` on Help home (iPhone) scrolls to Still stuck? and moves VoiceOver focus to its header, once, mirroring the web's `/help#contact`; Delete account's Contact support opens it. `?section=tours` stays PR 5's. Back from a deep-linked article or topic goes to You (the You stack's A4 `initialRouteName: "index"`), not Help home: putting Help home beneath would need a nested Help stack, whose first screen loses the native back button to You and changes the header and transition behaviour, which only a device can check. | Independent review of PR 3 (should-fix 4 and nit); RD-A5-75; A4 review (deep links keep You beneath). |
| RD-A5-95 | `workout.gymWeight`'s "?" sits on the current card's context line ("Target … · Downtown Gym") for a gym-variable lift that takes a weight, on both clients. The "130 lb here" words are on the Up next card, which is itself a button, so a "?" cannot sit inside it. | Design §12 CX3 (the entry point exists); one interactive element per target (WCAG 4.1.2). PR 4. |
| RD-A5-96 | The exercise page's call "?" (`exercise.call`, `when: "next"`) passes `rirEffect: null`: the page's gated `HistoryNextDto` carries no RIR qualifier, and the sheet never works one out. The plan line uses the recurring workout's planned range (each line of several, or the only one when exactly one), and is left out otherwise. **Amended by RD-A5-109:** it passes `rirEffect: "unknown"`, so a Hold or Progress there gets the general words instead of the plain ones. | Spec §8.7 (the sheet's words come from the payload already delivered); RD-A5-61. PR 4. |
| RD-A5-97 | Outside a workout (Today, the exercise page, Plan, Settings, Edit workout) the sheet's closing action is "Done"; "Back to the set" is kept for the sheets opened from the workout and its Swap and Correct pickers. | Design §12 names "Back to the set" for the workout only; a set is not there to go back to elsewhere. PR 4. |
| RD-A5-98 | On the web the two billing articles never appear in a help sheet, not even as Related: a sheet has no purchase context. iPhone's catalogue already leaves them out (RD-A5-43). Pinned on both clients after the PR 4 review: the web test walks every sheet's Related rows from every entry point, and the iPhone test checks every article's Related. | RD-A5-86, RD-A5-43. PR 4. |
| RD-A5-99 | Every surface's sheet keeps the article inside the sheet (CX2) with no deep link, tour start or contact action, and its Related rows open inside the same sheet with Back returning; the Help Center keeps those actions. | RD-A5-9 ("nothing navigates away"), applied to every CX3 sheet as well as the workout's. PR 4. |
| RD-A5-100 | The sheet's header row holds the page's title (the kind's CX1 title, or the article's), with a Back capsule on an inner page and a Close capsule (36-point capsules with 44-point targets). On the web the dialog's focus moves to the title on open and on each page change, and Escape or Back to the set returns it to the "?". A CX3 sheet's first page has one action, the tinted "Read the full guide"; its Close is the capsule. | Design §12, §21; WAI-ARIA dialog pattern. PR 4. |
| RD-A5-101 | An article inside a sheet shows its general words: the deload callout does not name the lifter's block there, on either client. | Spec §8.7 (the sheet uses only the payload already delivered); parity between clients. PR 4. |
| RD-A5-102 | The iPhone sheet is an RN `Modal` page sheet over the current screen, the All exercises pattern, so the router never moves and the workout stays mounted beneath. It has no medium detent: a detent needs a native sheet dependency, which this change may not add. Reduce Motion fades it instead of sliding; it is the solid background with no blur (the Reduce Transparency look in both settings); `accessibilityViewIsModal` holds VoiceOver; iOS's `onDismiss` sends VoiceOver focus back to the "?". | Design §12, §25; the PR's no-native-dependency rule. PR 4. |
| RD-A5-103 | The workout summary's deload line has no "?" (the summary has no CX3 entry point); the workout's and Today's deload-week banners have it. | Design §12 CX3 table. PR 4. |
| RD-A5-104 | `exercise.trend`'s "?" ("How e1RM is estimated") shows only for a loaded lift's trend; a bodyweight lift's Reps trend has no estimate to explain, so it has no "?". | The article's subject; an existing iPhone test pins that a bodyweight trend shows nothing about e1RM. PR 4. |
| RD-A5-105 | The article text loads on demand (RD-A5-52). The web imports the catalogue chunk dynamically on the first open, prefetched when the browser is idle after a "?" mounts, and a failed load shows "Couldn't load this guide." with Try again. iPhone requires its catalogue module inside a cached loader behind `React.lazy` on the first open (the OVE-252 inline-require pattern): Metro ships one bundle, so this defers evaluation rather than bytes, and the test runner has no `import()`. The explanation (CX1) and the "?" never import the catalogue. | RD-A5-52; tests pin the static imports and that the catalogue is evaluated only on the first open. PR 4. |
| RD-A5-106 | Placements beyond the design's table: Swap's and Correct's "?" are the iPhone header's right item (Cancel is the left); Edit workout's "?" sits on the "Editing …" note (the header's right item is Save); the exercise page's `exercise.header` "?" sits beside the page title on iPhone (the navigation title truncates) and before Favorite on the web; every iPhone lock line of the active block (Block, Details, Choose day) carries `plan.lockLine`; `plan.toFinish` sits beside the Block screen's To finish label. | Design §12 CX3 table names the surfaces, not the exact spot. PR 4. |
| RD-A5-107 | The Layered gallery primitives and the Playwright screenshot baselines for the sheet are not regenerated in PR 4 (the run starts no servers); the iPhone sheet is unverified on a device. Both are owner checks before promotion. | The PR's environment rules; CLAUDE.md verification honesty. PR 4. |
| RD-A5-108 | The workout card's RIR "?" sits beside the "RIR" label on a line of its own above the five chips, on both clients; the chip row holds only the chips. Inline, the "?" widened the row past the card's inner width at 375 px on the web (about 317 px against 287) and by about 22 pt on iPhone, wrapping "4+" onto a line of its own. Without `help` (the correction dialog, the edit sheet) the picker is unchanged. | Design §12 CX3 ("beside the RIR control's label"); `RirSheet` in the preview opens from the label; PR 4 independent review (should-fix 4). |
| RD-A5-109 | `CallHelpInput.rirEffect` is `RirEffect \| "unknown"`: `null` is the payload saying RIR changed nothing; `"unknown"` is a screen whose payload doesn't carry the qualifier (the exercise page). An unknown qualifier maps a Hold to `holdGeneral` ("Overload keeps the weight while this lift's sets don't yet show it's time to add. The line above says why.") and a Progress to `progressGeneral` ("Your recent sessions show this lift is ready for more weight. The line above says why."), words true whether the call was plain, held at the limit or released by RIR, both opening `how-calls-work`. A stalled Hold stays `holdFlat` (the tag says it). The workout card, which carries the qualifier, keeps the precise kinds. No API change. Amends RD-A5-96. | `describeScope` can return `held_at_limit` and `released_stall` calls the page can't tell apart; the plain words ("Until then, the weight stays", "once you reach the top") would contradict the evidence line. PR 4 independent review (should-fix 2). |
| RD-A5-110 | Every CX1 kind whose loaded explanation or steps speak of a weight has bodyweight variants (`bodyweightExplanation`, `bodyweightSteps`), beside RD-A5-61's titles: Hold ("…Until then, hold steady."), held at the limit, Reassess ("…look at how hard the lift is…"), the general kinds, and, though the engine never stalls or releases a bodyweight lift (no external load, no e1RM, no stall gate), Hold — trend flat and Progress released by RIR, so no bodyweight sheet can name a weight. A test pins that no bodyweight sheet's title, explanation or steps contains "weight" or "lb". | `engine.ts` bodyweight branch and `recommendation.ts` ("Hold steady", "Reassess the difficulty"); RD-A5-61. PR 4 independent review (should-fix 3). |
| RD-A5-111 | On the web the "?" always renders its `HelpSheet` inside the dialog root, as the Layered dialog does: Radix mounts the scrim and the sheet only while open and keeps them through the exit animation. The sheet's pages (their stack and the catalogue load) live inside the content, so they start fresh on every open and the catalogue is still requested only when a sheet opens. Focus return is Radix's, unchanged. The article row's chevron is the icon map's `disclosure`; Back keeps Lucide's `ChevronLeft` (the map has no back concept; precedent `BackLink` in `help-panes.tsx`), and iPhone's Back keeps `chevron.left` (precedent `PlanScreen`). | `components/ui/dialog.tsx`; RD-A5-52, RD-A5-105; design-system icon map. PR 4 independent review (nits). |
| RD-A5-112 | With two or more recurring workouts, each line's call "?" adds the line to its accessible name: "Why this call? Push, 6–8 reps". A single call keeps "Why this call?". | WCAG 2.4.6 and 4.1.2 (alike controls are told apart); PR 4 independent review (nit). |
| RD-A5-113 | No gesture inside a help sheet pages the workout. iPhone: React Native's responder system follows the React tree, so the workout screen wraps its content in a `HelpSheetHost` that renders every "?"'s sheet beside the screen, outside the card's swipe view (the call, RIR and gym-weight "?" sit inside it); elsewhere a "?" keeps its own sheet. Web: React events bubble out of a portal, so the sheet's scrim carries `data-help-overlay`, which the runner's no-swipe list includes. Tests simulate the responder negotiation on iPhone and a scrim drag on the web. | Design-system §8.3 (the swipe is the card body's only); RD-A5-102. PR 4 independent review (should-fix 1, nit). |
| RD-A5-114 | The web `settings-replay` anchor is removed. Settings' Take a tour is a row to `/you/help?section=tours` with no tour anchor; the `settings` step points at the gear on You (`you-settings`). Focus return after a replay re-finds the tour card or article button by `data-tour-start`. Amends §10.1. | Design §23 moves the web Settings step to the gear on You; `overload-onboarding` ("remove or update stale steps", their anchors with them). PR 5. |
| RD-A5-115 | On the web, the `settings` and `privacy` steps both point at `you-settings`. The `help` step points at the rail's and sidebar's Help & guides (`nav-help`) from md, and at You's "?" (`you-help`) on a phone. | Design §23 targets ("gear", "Help & guides item / You \"?\""). PR 5. |
| RD-A5-116 | Note steps carry a route: `in-workout` is on `/`, `edit-workout` and `correct` on `/history`, `share-structure` on `/you`. No tour enters a workout or opens Edit workout. | Spec §12.2 ("No tour enters the workout screen … or opens a modal route"); design §13. PR 5. |
| RD-A5-117 | The coach-mark counter names the running tour ("Plan your week · 2 of 5"); screen readers still hear "step n of N". | The preview's `CoachMark`; design §13 ("N of M"). PR 5. |
| RD-A5-118 | iPhone: a tour may start from Help only when every screen above You's root is a Help screen or Settings, with Help on top. Anywhere else a manual start is refused with an alert (words amended by RD-A5-126). The one `router.dismissTo(TOUR_TAB_PATHS.more)` stays the only navigation move the tour guard allows besides the tab roots. | RD-A5-16; 21k RD-6 (never under a workout or a form); `tour-guards` test. PR 5. |
| RD-A5-119 | Before PR 6, "What moved in Overload 2.0" can be started by `start("whats-moved")` and from "Take the 60-second tour" on its article (`whats-new-in-overload-2`). It is not listed in Guided tours, and the invitation card is not built. | Design §13 ("Starts from: the invitation, 'What's new in Overload 2.0'"); §16 slicing (the invitation is PR 6). PR 5. |
| RD-A5-120 | The iPhone intro card ("Take a quick tour… one-minute walk") is the same for every tour. The intro is not reshaped per tour in this slice. | 21k's shipped intro (`TOUR_NATIVE_INTRO`); scope kept to the registry and replay (§16 item 5). PR 5. |
| RD-A5-121 | iPhone tour cards use `colors.primary` / `colors.primaryForeground` for the start disc, because the theme has no `onAccent` token; the web uses `bg-primary text-primary-foreground`. | `overload-design-system` (tokens only, no literal colours); the shipped theme. PR 5. |
| RD-A5-122 | An article's tour button is primary when the article has no links, otherwise secondary (iPhone); on the web it is secondary beside the article's links. | Design §9 (the deep link is primary and the tour secondary "when the article has a tour"; with no deep link the tour is the article's one action); `p3h-article-*`. PR 5. |
| RD-A5-123 | Web: after Done, focus returns to the first *visible* copy of the control that started the replay (`isAvailable`), never the hidden phone-row card that Help renders at 1024 px and wider. While a finished replay is handing focus back, the tour context's `returningFocus()` is true and Help's `?section=tours` effect does not focus the Guided tours heading. The refind compares the attribute value directly (no `CSS.escape`). A unit test renders Help with both copies, presses Done, and checks that focus lands on the visible card and never on the heading or the hidden row. | WCAG 2.4.3 focus order (focus returns to the control that opened the dialog); design §13 ("replay any time"); PR 5 independent review (should-fix 1). |
| RD-A5-124 | iPhone: a step can be `optional` in the native placement map, and an optional step whose control is absent is skipped, as on the web, instead of explained in words. The machine gains an `ABSENT` event; a skipped step is passed over by Next and Back and leaves the counter for the rest of the run (as the web's `counter`). Only `today-call` is optional: design §13 limits Calls to "Pro accounts with a call". Every other step keeps 21k's fallback to words, including `history-open` (design §23: "the first finished row (else words)"), the block card, Change this week and Change today, which design §13 and §23 do not tie to data. Design §13's general sentence ("explained in words on iPhone") gives way to its own Pro-with-a-call limit for this one step. | Design §13 and §23; the web's skip rule (`waitForTarget`, `nextIndex`); "keep it inside the registry" (no second mechanism). PR 5 independent review (should-fix 2). |
| RD-A5-125 | iPhone History's "Open a workout" target is the newest finished workout among every loaded week, as on the web (`history-weeks.tsx`): each week reports whether it has one, and the anchor goes to the first week that does once every week above it is known to have none. | Web parity (`latestFinished` over all loaded weeks); design §23. PR 5 independent review (nit). |
| RD-A5-126 | The iPhone refusal alert reads "Finish what you're doing first" / "Then close the screens above You, and start the tour from Help & guides in You.", which holds wherever the lifter is, Help & guides included (Help opened over a form). Amends RD-A5-118's words. | Plain, accurate guidance (`overload-onboarding` copy rules); PR 5 independent review (nit). |
| RD-A5-127 | iPhone: a tour started from Help shows its intro over Help; Start tour then goes back to You's root (the one `dismissTo`) and the first step is looked for once You's root is on screen. Not now leaves the lifter where they were (Help home, a topic, or an article). Amends §12.2. | Not now records nothing and moves nothing (21k RD-9); the move happens only when the tour actually runs. PR 5 independent review (nit). Not verified on a device. |
| RD-A5-128 | The `today-schedule` step (Change today) reads "Change what you train today, for this week only. Your plan and next week stay as they are." It holds whichever schedule actions are shown (Swap day and Skip workout appear only while today's workout can still change this week; Wing-It only where it can start), and matches the `change-this-week` article's words. Design §23's table is updated with it. | Design §23 (amended); `packages/shared/src/help/articles/plans.ts`; `TodayScheduleActions` and `QuietActions` conditions. PR 5 independent review (nit). |
| RD-A5-129 | iPhone: the invitation's Take the tour starts "What moved" from Today's root: `start("manual", tourId, { from: "today" })`. A manual run may start on Today only this way; the shipped intro shows first (Not now on it records nothing, so the invitation stays due), and Done or Skip returns to Today, where the run started, as the web returns to its origin. Runs started from You or Help are unchanged. Amends §12.2. | Design §14 ("Take the tour starts 'What moved in Overload 2.0' from Today"); 21k RD-9 (the intro, Not now records nothing); web parity (Done returns to the origin). PR 6. Not verified on a device. |
| RD-A5-130 | "A workout is in progress" (`todayWorkoutInProgress`, `help/invitation.ts`) is: today's workout shows Resume (also under a missed day), an earlier day's workout is still unfinished, or a Wing-It workout is open. Both clients pass the Today view they already hold. | §7.6 ("Today already knows"); design §14 ("Today shows Resume"); Pitch 21g OVE-228 and Pitch 25 (unfinished and Wing-It workouts are in progress too). PR 6. |
| RD-A5-131 | *(Amended by RD-A5-135 and RD-A5-136.)* Every answer closes the card for the rest of the visit: Take the tour (once the tour starts; on iPhone, once the run begins, RD-A5-136), Not now and ✕ (whether or not the write succeeds). The server decides the next visit. On iPhone a refused start (something over Today) leaves the card. | Design §14 ("if recording the answer fails, the card closes for this visit and returns next time"). PR 6. *Corrected after the PR 6 review:* the original rationale ("a finished run's outcome reaches the server before the next render") was wrong. The web's Done records the outcome without waiting and navigates at once, so Today can be rendered before the write commits and still find the account eligible; RD-A5-135 closes that gap. |
| RD-A5-132 | `dev-test-account --overload2-invite` (RD-A5-35) also creates the account's tour row as offered at that date with no outcome (not due) and its What's New caught up through the newest note, so the account is eligible at once: a due row would auto-start the first-run tour on the web and spend the invitation, and no seen point would hold it behind What's New. Only for a new account: refused with `--access` and for an existing profile (it never backdates one). | RD-A5-35 ("so it is eligible"); §5.2; the tool's create-only rule (CLAUDE.md). PR 6. |
| RD-A5-133 | The card's ✕ is the board's plain 18-pt glyph in `textSecondary` on a 44-pt target, labelled "Dismiss" (the preview's label), not a filled capsule; Not now is the preview's quiet button in `textSecondary`; Take the tour is tinted (`accentSoft`, `accentText`, `accentEdge`) with the play glyph. The caption's length comes from the "What moved" tour's own `seconds`. | `p3h-invite-*` and `preview.tsx` (OD-2: the board decides); design §25 says "the close capsule", read as the board draws it. PR 6. |
| RD-A5-134 | The eligibility read fails closed: an unreadable cutover (the note id names no entry, or the catalog is invalid) or a failed read means "not eligible", logged by error name only, and never takes Today or `GET /me` down. | §6.1 ("never hides Today"); the What's New precedent (`getWhatsNewDialog`, R23); CLAUDE.md personal-data rule. PR 6. |
| RD-A5-135 | Web: the invitation's answer is held for the app session by the tour provider (`TourApi.invitationAnswered` and `answerInvitation()`, in the `(app)` shell, so a full load or signing out clears it). Take the tour, Not now and ✕ each mark it. A card that did not give the answer itself renders nothing while it is set, whatever the server said; a card closing on its own answer keeps its exit motion. Also, a tour finish whose Done navigates back to the run's origin calls `router.refresh()` once the outcome is saved, so the landing screen is rendered again from the server. Done does not wait for the write before navigating. | PR 6 independent review: `finish()` records the outcome without waiting and Next starts Done's navigation at once, so Today's new server render could read `TourProgress` before the write commits and draw the card again. A client-held answer closes the gap whatever the timing. The refresh brings the server's view into line, and waiting for the write would hold the lifter on a closed tour. |
| RD-A5-136 | iPhone: Take the tour counts as an answer only once the run begins. The native tour context gains `begun` (a step is being found or shown, past the intro) and the same app-session `invitationAnswered` and `answerInvitation()` as the web. The card waits in a "starting" state while the intro shows. If the run begins, the card is gone and the answer is held. If Not now ends the run at its intro, which records nothing, the card is back on Today at once. Not now and ✕ on the card mark the answer too. | PR 6 independent review: the card was hidden from the moment `start()` returned, at the intro, so Not now there hid it until restart. RD-A5-129: Not now on the intro records nothing, so the invitation is still due. A Today screen drawn again during the run, which the end-to-end test showed, must not bring the card back before `me` refetches. |
| RD-A5-137 | iPhone, no behaviour change: `markTourOffered` (the automatic run's "offered" effect) does not refetch `me`, so `me.tour.autoStart` stays true in the cache until `me` next loads, and `nativeTourDueOrActive` keeps the invitation hidden meanwhile. This is harmless while `MOBILE_TOUR_AUTO_START` is off. **21l**, when it turns the automatic tour on, must invalidate `QUERY_KEYS.me` once that write resolves; otherwise an automatic run that ends with no outcome (the app backgrounded) holds the invitation back until the next refetch. Recorded in a code comment at the effect and in the card. | PR 6 independent review (nit); 21k RD-15 (the auto-start gate); RD-A5-42. |
| RD-A5-138 | `getOverload2Invitation(account, whatsNew?)`: `GET /me` hands its own `getWhatsNewDialog` read (the promise) to the invitation, so What's New is read once per request; a route handler has no React cache. Today calls it without the second argument and keeps the memoised read. Today's page no longer reads What's New for the card: `whatsNewPending` is `false` there, because an invited account has none pending (the same memoised read in the same request). It reads `getTourAutoStart` only for an invited account, as before. Behaviour is unchanged. | PR 6 independent review (nits); §6.1; §5.2 (eligibility already excludes a pending dialog). |
| RD-A5-139 | Web: Not now and ✕ move keyboard focus, when it was on the card, to Today's heading (the `h1`, `tabIndex={-1}`, `data-today-heading`, no outline) instead of letting it fall to the page body as the card leaves. | PR 6 independent review (nit); WCAG 2.4.3 focus order; the Help sheet and Guided tours heading precedent (RD-A5-123). |
| RD-A5-140 | The invitation's integration and isolation tests set every creation time relative to the cutover (a day before for eligible, an hour after for new), and pin `Date` alone (`tests/integration/support/clock.ts`, timers and the database untouched) to two days after the cutover wherever a tour outcome is stamped "now". So they pass on any date, including before a re-dated Production cutover. | PR 6 independent review (nit); §5.1 (the cutover moves with the re-dated note). |
| RD-A5-141 | Plan Library is its own section below Training resources on both clients (web `/plan`, iPhone `PlanScreen`), and Training resources holds only Exercises and Gyms. `whats-new-in-overload-2`, `find-your-way-around` and `where-did-exercises-and-gyms-go` now say Exercises and Gyms are under Training resources "with Plan Library below them". The `plan-resources` tour step keeps design §23's words ("with your Plan Library"), which stay true. | PR 7 guidance check (spec §16 item 7); `components/plan/training-resources.tsx`, `plan/PlanScreen.tsx`; §8.1 (describe exactly what ships). |
| RD-A5-142 | The web workout has no "Previous" and "Next" buttons: the arrow keys move between cards, and icon buttons named "Previous exercise" and "Next exercise" sit beside the exercise count from 768 px. `move-between-exercises` says so (correcting RD-A5-74's "Previous and Next are web buttons"); All exercises shows each exercise's progress, not its sets. | `components/logging/workout-runner.tsx` (`max-md:hidden`, the ← → handler); `workout/all-exercises-sheet.tsx`; PR 7. |
| RD-A5-143 | An exercise added to a planned workout is open-ended like a Wing-It one: Swap stays greyed out and Didn't do reads Remove, which takes it out of the workout (`workoutActions`, `openEnded`). `swap-an-exercise` and `didnt-do-an-exercise` name both cases. | `packages/shared/src/logging/workout-nav.ts`; PR 7. |
| RD-A5-144 | A bodyweight exercise shows a reps box only, and an empty weight on a weighted exercise is refused (`checkWeightLbs`), so `log-your-first-workout` says "A bodyweight exercise asks for reps only" instead of "Leave the weight empty". | Both exercise cards; `logging/weight.ts`; PR 7. |
| RD-A5-145 | Goals has no "reached goals" list: a reached goal shows a Goal reached card with Set a new goal, then lives in Goal history (`GOALS_COPY`). A goal's card is made from the reached goal's page with Share achievement, and only a workout card asks for a set (Share a set as a card). `goal-reached`, `make-a-progress-card` and `find-your-way-around` use those words. | `components/goals/*`, `goals/*`, `cards/copy.ts`; PR 7. |
| RD-A5-146 | Today's words as shipped: on a day with a planned workout the Wing-It button reads "Wing-It" ("Start Wing-It workout" elsewhere, and as its spoken name), and the gym is asked for when needed; a planned cardio entry's button is "Log" ("Log cardio" on a cardio-only day) with Activity and Minutes; a later workout is pulled in with Train today from this week's schedule on a free day; the missed-day choices are Log it late, Shift the week and Skip it. Updated in `wing-it-workouts`, `log-cardio`, `swap-or-skip-a-day` and `missed-days`. | `this-week-strip.tsx`, `WeekSchedule.tsx`, `cardio-today.tsx`, `missed-day-prompt.tsx`, `TodayView.tsx`; PR 7. |
| RD-A5-147 | Friends and sharing as shipped: the You row is "Friends and requests" (iPhone searches with +), requests wait under Requests, blocked people are under Blocked with Unblock, the finished-workout share is Share → Share workout structure, and a block sent to you becomes a draft only once you add it (it arrives in Shared with me). Updated in `add-friends`, `block-someone`, `share-a-workout` and `open-a-shared-workout`. | `social/you.ts`, `social/copy.ts`, `cards/copy.ts`, `sharing/copy.ts`; PR 7. |
| RD-A5-148 | Smaller label corrections, no change of meaning: "Start workout", RIR under the weight and reps, the step chip between − and +, Edit workout (Edit on iPhone), Resume workout, Earlier blocks, a logged workout opens from the calendar, New goal and Set goal, New mesocycle (and no "3 × 8–10" example, which plan rows don't print and whose "3 sets" form the literal-number guard refuses), Add custom exercise or + for a custom exercise, Forgot password?, and Export on iPhone's export screen. The Progress Spotlight's last rule says what `chooseSpotlight` does: the first lift of the last finished workout. `where-did-my-settings-go` adds that Take a tour opens Guided tours (RD-A5-19). | PR 7, checked against both clients' code. |
| RD-A5-149 | The iPhone tour intro keeps 21k's "A one-minute walk through the app" for every tour (RD-A5-120): no tour's stated length is over 60 seconds, so the minute is an accurate upper bound, and rewording it would depart from 21k's approved K1 words. The tour step words match design §23 and the screens they point at; the `logging` step's "Start opens the workout" spotlights the Start workout button itself and stays as shipped. The A5 release note ("Help & guides") stays as design §23 wrote it: it is accurate on both clients and has no promise or purchase word. | 21k design K1; design §13, §23; `overload-onboarding`; PR 7. |
| RD-A5-150 | `design.md` (§12 CX1, §15, §20, the §13 and §23 rows for `plan-import`) and `preview.tsx` still show "twice in a row" and plan import. They are not edited: no RD asks for it, and RD-A5-66 (rule counts carry their unit, "two sessions in a row"), RD-A5-69 (plan import is out of Help) and this spec supersede them. The `plan-import` tour step stays, as design §13 draws it (web, Pro, only when import is on; skipped where the control is absent). PR 7 adds `help-screen-names.test.ts`: every "Screen → Row" in Help names a row that screen shows on that platform (Settings from `SETTINGS_ROWS`, Plan, History and You from their shared copy), controls named from shared copy use its exact words, labels typed in each client are found in that client's source, and the five tabs are named in the navigation's order on both clients. | §16 item 7; RD-A5-66 and RD-A5-69 amend the spec only, so the design and its preview stay as approved, with the RDs taking precedence. |
| RD-A5-151 | `share-a-workout` lists everything a block share carries, as `blockSnapshot` builds it: the block's name, its split (the Structure chosen, `splitType`), length and deload cadence, every session on its day with its exercises and planned sets and reps, and its planned cardio (day, type and minutes). "Never shared" names what no snapshot reads: the weights lifted, the reps done, RIR, records, calls (Help's word for the progress, hold and deload recommendations), goals, gyms and gym-specific weights, workout dates and a block's start date. Supersedes the block line of RD-A5-147's sharing wording. | `apps/web/src/lib/sharing/snapshots.ts` (`blockSnapshot`, the builders' header), `sharing-guards.test.ts`, CLAUDE.md Product boundaries; PR 7 review. |
| RD-A5-152 | Today's words, made exact (supersedes RD-A5-146's Wing-It and cardio wording): Wing-It is the small **Wing-It** action under the workout card while today's planned workout is waiting, and a Wing-It section with **Start Wing-It workout** otherwise (no plan, a rest day, a finished day, a missed day waiting for an answer, or a Wing-It workout already today). A cardio-only day's button is **Log cardio**, or **Log** followed by the entry's activity when more than one entry is waiting. | `page.tsx` (`wingItQuiet`), `TodayView.tsx` (`wingItQuiet`), `cardio-today.tsx`, `TodayView.tsx` cardio buttons; PR 7 review. |
| RD-A5-153 | Friends and sharing labels: adding a friend is search a username, open the person, then **Add friend** (the person's page holds it on both clients). The finished workout's icon-only share button is called the **Share** icon in both articles, its accessibility label on both clients (`CARD_COPY.shareIcon`). | `relationship-actions.tsx`, `PersonScreen.tsx`, `workout-share-menu.tsx`, `LoggedWorkoutScreen.tsx`; PR 7 review. |
| RD-A5-154 | Plan Library is named "below them once you have a block": the web's Plan shows it only when the account has a block (active, draft or earlier), while the iPhone's Plan always shows it. The phrase is true on both clients, so one wording serves both. `chooseSpotlight`'s comment now names its fourth rule as the first lift of the last finished workout; behaviour is unchanged. | web `plan/page.tsx` (the empty state), iPhone `PlanScreen.tsx` (`LibraryRow`), `progression/spotlight.ts`; PR 7 review. |
| RD-A5-155 | `help-screen-names.test.ts` checks rendered labels only: client sources have their comments removed, and a label counts only as JSX text, a `label`, `title`, `text`, `accessibilityLabel` or `aria-label` value, a ternary branch, or an expression child (a string or template literal). Each typed label is checked against the article text and the source of every client it names (the mobile source too, where the article targets iPhone), Wing-It and Log cardio are added, a regression test proves the four labels a comment also names fail once the rendered label is renamed, and the "Screen → Row" walk also reads a bold parent (`**Settings** → …`). | §16 item 7; PR 7 review. |

## Open Questions

None. The owner's gate is the Production promotion of Overload 2.0.

**Owner notes:**

- Invitation is once per account with no migration (RD-A5-12). A per-platform column would need a migration and owner approval.
- A4c's spec §8.3 and S6 ticket row need an upstream amendment: A4c's guidance ticket owns the "Use kilograms or pounds" article in A5's catalogue (RD-A5-20). Not edited here.
- At Production, re-date A5's release-note entry (and its id and `OVERLOAD_2_NOTE_ID`) to the Production day; that sets the invitation's cutover (RD-A5-38).
- After that Production re-dating and the `main` → `staging` sync, staging's cutover moves to the Production day too, so staging accounts that already answered the invitation (or were created between the staging delivery and the Production day) can become eligible again. This is expected on `overload-dev` and needs no action.
- 21l: when `MOBILE_TOUR_AUTO_START` is turned on, refetch `me` after the automatic run spends its offer (RD-A5-137).
- Staging share and help URLs point at Production and 404 until Overload 2.0 is promoted (RD-A5-22).

## Future considerations

- Per-account "Recently viewed" guides, if lifters ask (device-only).
- A public changelog link from `whats-new-in-overload-2` once the public launch entry exists.
- Android destinations when the Android app lands (`HelpPlatform` gains `"android"`).
