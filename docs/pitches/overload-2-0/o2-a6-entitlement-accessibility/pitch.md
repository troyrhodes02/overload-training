# Overload 2.0 · A6 — Entitlement & Accessibility (pitch)

The owner's brief ([../program-brief.md](../program-brief.md) §9, "Free/Pro entitlement protection", and Phase A6: "Free/Pro UI parity, contrast, motion and keyboard behavior") is the pitch. This page expands it from the brief, the binding decisions in [../README.md](../README.md) (OD-2, OD-6, OD-11, OD-15, RD-8) and the approved [phase-3-architecture.md](../phase-3-architecture.md) (§9 Free and Pro, including its "Proposed fix" and "Copy mismatch" lines, approved with OD-11, the owner's answer to §12 question 13, "Plan-check failure on the web: approve the fail-closed fallback?"; §13 roadmap A6) and the A1 contract [../o2-00-design-governance/design.md](../o2-00-design-governance/design.md) (§2.4 contrast, §4 targets, §8.2 Reduce Motion, Reduce Transparency and Increase Contrast, §9 accessibility). Nothing else.

**Folder:** `docs/pitches/overload-2-0/o2-a6-entitlement-accessibility/`. **Linear:** OVE-368 (docs). **Client scope:** both (web phone, tablet and desktop; the public `/pricing` and `/welcome` lists; iPhone). **Capability:** none new. A6 changes how existing gates are presented and how failures are handled. It changes no server rule, price, plan or capability. **Migrations:** none. **Billing:** no change to Stripe, prices, the free-Pro period, checkout, the portal or billing configuration (OD-11).

## 1. Problem

A1 to A5 rebuilt every screen. Each slice carried its Free and Pro states across one surface at a time, and nobody has looked at them together. Its accessibility work was also done one surface at a time.

- **The same lock looks and reads differently.** The web inline Pro note is an untinted divider with no icon, while the iPhone note and the boards (`p3e-entStates-*`) are tinted with sparkles. The Spotlight's locked line uses sparkles on both clients, while the boards draw a lock. The plan-import lock is a plain line. The exercise page's note promises "smarter progression recommendations" on the web but "progression calls from your history" on iPhone. Note words are typed separately in more than ten files across the two clients.
- **Six feature lists disagree.** Plan & Billing (web), `/pricing` and `/welcome`, the "Pro includes" list behind Plan & access, the iPhone's "Free always includes", the help article and the approved boards each say what Free and Pro include in different words. The web billing page's Pro list says "recommendations" and leaves out plan import, and its Free list differs from `/pricing` (architecture §9 "Copy mismatch").
- **The web fails open into an error page, or fails silently.** When the plan check (`resolveEntitlement`) throws, Today, the workout, the summary, History → Exercises, the exercise page (from History and from the library), Plan and Plan & Billing all fall to the generic "Something went wrong." page. On the workout this blocks Free logging, which needs no plan check at all. On iPhone a failed read of Today's calls shows nothing and says nothing. A cached Pro value or plan label outlives a failed refresh on the Spotlight, History → Exercises, the exercise page, Plan & access and the Settings plan row. Architecture §9 approved the fix: "show the page without Pro parts and 'Couldn't check your plan. Retry.'"
- **Keyboard, motion and contrast gaps on the web.**
  - The signed-in shell has no skip link.
  - On eight primitives focus is a half-opacity box-shadow (`ring-ring/50`). It measures 1.75:1 to 2.27:1, below the contract's 3:1. Button, Input and NativeSelect draw a full ring that passes, but every box-shadow ring vanishes in forced-colors mode.
  - About 70 links have no focus style.
  - Overlay animations and the skeleton pulse ignore `prefers-reduced-motion`.
  - Seven hand-rolled blur bars ignore reduced transparency.
  - Increase Contrast is not implemented.
  - Some controls are below 44 px, some pages have no `h1`, and some plan-import fields have no label.
- **iPhone accessibility gaps.**
  - Four modals still slide under Reduce Motion.
  - Increase Contrast is not read.
  - Banners and field errors are never announced.
  - A logged set is not announced.
  - Segmented controls and chip groups do not read their group.
  - Some layouts truncate or overlap at accessibility text sizes.
  - A few targets are below 44 pt or closer than 8 pt.
- **Not every entitlement state has a test.** Free, Pro subscriber, trial, comp, included-for-everyone, canceling, past-due grace and "unknown" are each rendered somewhere, but no test renders every surface in every state. Nothing tests that "unknown" never reads as Free.

## 2. Appetite

One slice, in seven reviewable pull requests (spec §16):

1. shared words and lists with their guards;
2. web fail-closed states;
3. iPhone fail-closed states;
4. unified notes, lock lines and lists on both clients;
5. web accessibility;
6. iPhone accessibility;
7. tests, baselines and guidance.

If it grows, cut first:

- Dynamic Type polish on the less-used iPhone screens;
- the axe sweep's breadth.

Cut none of these:

- the fail-closed states;
- the Free-never-sees-Pro tests;
- the unified words;
- the web focus and skip-link work.

## 3. In scope

1. **One source of entitlement words.**
   - `packages/shared/src/entitlements/copy.ts` holds every Pro note, lock line and plan-check failure line.
   - `packages/shared/src/billing/features.ts` holds the Free and Pro feature lists, in the boards' wording.
   - Plan & Billing, Plan & access, `/pricing`, `/welcome` and the note surfaces all read them. A parity test checks the help articles against them.
2. **One Pro note and one lock line.**
   - The Pro note is tinted `accentSoft` with a 1 px `accentEdge`, uses the sparkles icon, and can be dismissed. "Explore Pro" appears on the web only.
   - The lock line is quiet, with a lock icon and nothing to dismiss. It is used for a withheld value: the Spotlight's locked line (keeping its raised, ringed box), the plan-import entry, locked record tiles and trend segments.
   - Both clients, every Free surface in the architecture §9 matrix.
3. **A precise fail-closed state.** When the plan cannot be confirmed:
   - the page renders without its Pro parts and shows one neutral line, "Couldn't check your plan." with Retry;
   - it never says Free, Pro, locked or "part of Pro", and never shows a cached Pro value;
   - logging, history and every Free part keep working;
   - this applies on the web (Today, keeping its goals; the workout; the summary; History → Exercises; the exercise page from History and from the library; Plan; plan import; Plan & Billing) and on iPhone (Today's calls and Spotlight, History → Exercises, the exercise page, Plan & access, Settings' plan row).
4. **Entitlement-state coverage.** Every affected surface renders correctly in each state: Free, Pro subscriber (monthly, annual), trial, comp, included-for-everyone, canceling, past-due grace, and unknown. This is proved by render tests on both clients. `dev-test-account` gains `--access trial`.
5. **Web accessibility to the A1 contract.**
   - a skip link and a focusable `main`;
   - one `:focus-visible` outline: 2 px `ring`, 2 px offset, kept in forced-colors mode;
   - Reduce Motion on overlays and skeletons;
   - the seven blur bars on the shared `glass` utility;
   - Increase Contrast through `prefers-contrast: more`;
   - 44 px hit areas, one `h1` per page, labelled fields and consistent `aria-current`;
   - a Layered error page.
6. **iPhone accessibility to the A1 contract.**
   - Reduce Motion on every modal and the swipe snap-back;
   - Increase Contrast through the system setting;
   - announcements for banners, field errors and a logged set;
   - group semantics for segmented controls and chips;
   - Dynamic Type reflow at accessibility sizes;
   - target fixes.
7. **Contrast tests.** The pairs the A1 test does not yet check (text on `accentSoft`, `attention` on canvas, the focus ring, state outlines), with the exemptions recorded. No token value changes.
8. **User guidance.**
   - a release-note entry;
   - the affected help articles checked against the shared lists (`overload-help-content`);
   - the gallery baselines.

## 4. Out of scope, and who owns it

| Not here | Owner |
|---|---|
| Any change to `computeEntitlement`, `PLAN_CAPABILITIES`, the gates, `requireCapability`, the free-Pro period, Stripe, prices, checkout, the portal, the webhook or billing configuration | **Never in Overload 2.0** (OD-11) |
| A new capability, or moving a feature between Free and Pro | **Never here.** A new pitch decides it |
| A price, purchase link, "checkout", "subscribe", "upgrade" or "buy" anywhere on iPhone | **The App Store billing pitch** (CLAUDE.md mobile rules) |
| The native trial notice on iPhone | Deferred by 21j (spec §19). Not here |
| Restyling `/pricing`, `/welcome` or the landing page (A6 only changes the lists they read) | **D** |
| Profile-first You, Friends | **B** |
| Opt-in visibility | **C** |
| A migration, a stored plan state, a cache of entitlements | **Never.** Entitlements are resolved on read |
| Changing a design token's value | Not here. A1 approved them, and a token change can change the Expo fingerprint. A6 adds tests and derived Increase Contrast values only |
| Rewriting help articles beyond what the parity test needs | A5 content stays. Only the words that contradict the shared lists change |

## 5. Capability gating

| Feature | Gate |
|---|---|
| Notes, lock lines, feature lists, fail-closed lines | Free. They are presentation of existing gates |
| Calls, evidence, the weight to try, the stall check | `progression_insights` (unchanged) |
| e1RM and weight trends, best e1RM | `e1rm_trends` (unchanged) |
| Per-session calls, rep records | `exercise_history_intelligence` (unchanged) |
| Plan import | `plan_import`, behind its kill switch (unchanged) |
| Every accessibility change | Free |

## 6. No-gos

- No Pro value reaches a Free account by any path. A6 adds no new read of a Pro value.
- "Unknown" never reads as Free: no "You're on Free", no "Free" label, no lock, no "part of Pro" and no "Explore Pro" while the plan cannot be confirmed.
- No cached Pro value is shown after its refresh failed.
- No change to a server rule, capability, price, plan, Stripe object or environment variable.
- No iPhone price, purchase link, checkout, "subscribe", "upgrade" or "buy". Plan-state nouns ("subscription") stay only where the approved board draws them.
- No migration and no new stored state.
- No new runtime dependency. One dev-only test dependency (`@axe-core/playwright`) is flagged in the spec for the owner. Without approval it is not added, and the hand-written accessibility tests stand.
- No glow (OD-15), no literal colours and no unmapped icon.
- No Production, no `main`, no Production OTA, no TestFlight.
