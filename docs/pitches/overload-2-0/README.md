# Overload 2.0

Overload 2.0 is the owner-approved redesign of Overload on the web and the iPhone, in the **Signature Night Refined — Layered** direction (Round 3, Concept C). It also adds a Help & Learning Center, a profile-first You tab, adding exercises to a planned workout, a Progress Spotlight on Today, granular social privacy, and a refreshed landing page. The owner authorized it on 2026-12-07 for **staging only**. Production promotion needs separate owner approval.

- **Pitch (owner brief):** [program-brief.md](program-brief.md).
- **Approved architecture:** [phase-3-architecture.md](phase-3-architecture.md): navigation, the feature-location map, privacy tiers, Help IA, the Free/Pro matrix, the Spotlight, the landing brief and the roadmap. Where it lists an owner decision, [Binding decisions](#binding-decisions) below records the outcome.
- **Visual acceptance references:** [`o2-00-design-governance/assets/reference/`](o2-00-design-governance/assets/reference/). These are the Round 3 C boards (`r3c-*`, `r3x-*`) and every Phase 3 board (`p3*-*`), in light and dark, at 1×. They are contracts, not inspiration, **except** these non-binding boards: `p3s-youB-*` and `p3h-todayHelpB-*` (alternatives that were not chosen), and `p3s-friendOptIn-*` (a Phase C proposal: it shows data to friends that only Phase C's privacy spec and security review can approve). Their privacy-relevant content is never implemented because a board shows it. Where a board conflicts with a later decision, the decision wins (OD-6 Free Spotlight rules, design.md §6 icon map).
- **Design-system contract:** [o2-00-design-governance/design.md](o2-00-design-governance/design.md). The `overload-design-system` skill carries it as working guidance.
- **Source galleries (owner-reviewed, private artifacts):**
  - Phase 1 audit: https://claude.ai/artifact/8mDyt2LSbv38ntYK3mXkbU
  - Round 1: https://claude.ai/artifact/J8MfMBCzMMqG99CXHQMHZ2
  - Round 2: https://claude.ai/artifact/1XZFab5cfXE7hGcJvQPTJu
  - Round 3: https://claude.ai/artifact/RtWjYm41kZdJdVFMjK16wt
  - Phase 3: https://claude.ai/artifact/VsKr1uPDfTsHR7FyPMgVgK

## Slices

Each slice is its own pitch folder with design, preview (if it has UI), spec, runbook, Linear milestone, feature branch and PR into `staging`. Every slice passes:

- its automated checks;
- a visual comparison against the references;
- an independent review;
- a staging checkpoint.

| Phase | Folder | Scope | Client scope |
|---|---|---|---|
| 0 | `o2-00-design-governance` | Decisions, design-system contract, skills, CLAUDE.md | Docs and skills |
| A1 | `o2-a1-layered-design-system` | Shared Layered tokens, Geist, web primitives, native primitives, icon map, motion, enforcement, visual baselines | Both |
| A2 | `o2-a2-navigation` | Five destinations everywhere, phone-web tab bar, desktop sidebar and rail, Training resources, Shared and Friends consolidation, You header | Both |
| A3 | `o2-a3-today-workout` | Layered Today, block card, workout card, schedule actions, Spotlight, inline set editor, increments, All exercises, swipe, web summary, contextual-help hooks | Both |
| A3b | `o2-a3b-planned-add-exercise` | Add an exercise to a planned workout (domain change) | Both, plus API |
| A4b | `o2-a4b-native-plan-builder` | Create and edit plans on iPhone (owner requirement, 2026-12-07; required before Production) | Both, plus API |
| A4c | `o2-a4c-weight-units` | App-wide lb/kg preference, canonical pounds plus the typed kg (owner requirement, 2026-12-07) | Both, plus API and migration |
| A4 | `o2-a4-supporting-screens` | History (with Exercises), Plan, Goals, Settings, progress cards and sharing, in Layered | Both |
| A5 | `o2-a5-help-learning-center` | Shared help catalogue, search, articles, contextual help, short tours, the 2.0 invitation | Both |
| A6 | `o2-a6-entitlement-accessibility` | Free/Pro parity, fail-closed states, contrast, motion, keyboard | Both |
| B | `o2-b-profile-friends` | Profile-first You, owner-only profile data, Friends, friend profiles | Both, plus API |
| C | `o2-c-granular-privacy` | Opt-in visibility per category, with its own privacy spec and security review | Both, plus API and migration |
| D | `o2-d-landing-integration` | Landing page, screenshots, OG image, BLIZZY clean-up, full regression, acceptance preparation | Web |

### Status

| Phase | Status |
|---|---|
| 0 | Done: reviewed independently, merged to `staging` |
| A1 | Done: merged to `staging` (#463); staging development build 0.1.0 (4) |
| A2 | Done: merged to `staging` (#464); staging OTA 68ea6b4a |
| A3 | Done on `staging`: A3a Today (#465), workout (#466), device fixes (#467 to #469), Progress Spotlight (design and spec #480, implementation #483, staging OTA 01264651) |
| A3b | Done on `staging`: plan and reads (#470), migration 9x with writes and API (#472; 9x applied to overload-dev only), UI on web and iPhone (#473); staging OTA 55bb9f51. Owner device checks pending (runbook §2) |
| A4b | On staging 2026-12-08: preview and spec (#478), server and mobile API E1–E15 (#479, OVE-350), iPhone screens (#481, OVE-351), guidance (#484, OVE-353); latest staging OTA 0555505a (runtime 0b2196ff). Owner device check pending. No migration; Production not approved |
| A4c | Draft spec under review (OVE-346); no migration applied |
| A4 | Done on `staging`: History and Exercises (#486), Plan and training resources (#487), Goals (#488), Settings and Plan & access/Billing (#490), progress cards and sharing (#491), guidance (#492), gallery baselines (#493); latest staging OTA 5adbf8ad. Owner device checks pending. |
| A5 | Done on staging (#495–#501), OTAs up to 95913804; owner device checks pending; Production not approved |
| A6 | Done on staging (#502–#509, iPhone via staging OTAs); owner device and browser checks pending; Production not approved |
| B | Docs in review (#510) |
| C to D | Not started |

## Binding decisions

### Owner decisions (OD)

These come from the program brief and the owner's approval of Phase 3. They are binding on every slice.

| # | Decision |
|---|---|
| OD-1 | The visual direction is Layered (Round 3 C), in light and dark. Balanced and Airy are not selectable themes. |
| OD-2 | **Approved design details.** Each is a requirement, not a suggestion: the compact mark at the top of Today; the complete combined Strength Block/week/progression/deload card in the Round 1 Soft Glass structure; the inline set editor inside the exercise card, with no bottom dock; a prominent blue Log set; the circular workout progress; soft floating exercise actions; the **pencil for Correct**; the refined Up next; goal % on one line at every text size; one icon system; subtle motion with Reduce Motion and Reduce Transparency alternatives. |
| OD-3 | The five destinations are Today · History · Plan · Goals · You on every client. Phone web gets the five bottom tabs (no menu button); desktop gets a sidebar with visible sub-pages; tablet widths get an icon rail. |
| OD-4 | You opens on the lifter's own profile. Settings is behind the gear; Help is behind the "?", in desktop navigation, and in context. |
| OD-5 | Exercises and Gyms move to Plan → Training resources. Friends and requests are consolidated; Shared with me, Shared by me and links are consolidated. No feature is removed. |
| OD-6 | **Progress Spotlight:** one featured lift chosen by the fixed ranking (1. a lift in today's workout with Hold — trend flat or Deload; 2. a newly detected best set from the recent workout; 3. a lift in today's workout with Progress; 4. the most recently trained lift). Best-set detection and the falling-trend label are computed on read; nothing derived is stored. Free/Pro rules apply. |
| OD-7 | Adding exercises to an active planned workout is approved, as its own pitch (A3b). The plan is never modified by it. |
| OD-8 | **Your profile:** a placeholder avatar, display name, username, bio, and Workouts · Friends · Goals reached counts, with Highlights, Blocks and Workouts sections, records and achievements. Friend profiles show name, username, bio, friend controls and what was shared between you. Friendship alone exposes no training data. |
| OD-9 | **Granular visibility** (Only me / Friends / Public, default Only me) is approved as a direction. It is built in Phase C with its own privacy spec, API design, migration plan and independent security review. Profile photos are not approved; avatars stay placeholders. |
| OD-10 | **Help & Learning Center:** shared, code-based content, search with natural phrasing, contextual help, deep links, short replayable tours and a one-time 2.0 invitation. No chatbot, no AI coach, no paid gate. |
| OD-11 | **Entitlements:** the server-authoritative rules are unchanged. The UI fails closed when entitlement status can't be confirmed. No iPhone pricing, checkout or purchase links. No change to Stripe, prices, the free-Pro period or billing configuration. |
| OD-12 | **Landing page:** Layered design, the actual iPhone TestFlight beta wording, new screenshots and OG image, Help links, accurate Free/Pro. Public "CODE BLIZZY" language is removed; admin labels become neutral historical terms; campaign data, valid discounts and enum values are kept. Nothing unshipped is advertised. |
| OD-13 | **Increments:** steppers use increments suited to the equipment rather than one universal 5 lb step. Typing any valid value always works. The engine's recommendation step is unchanged. |
| OD-14 | No rest timer, no AI coach. Production, `main`, Production OTA and TestFlight are not authorized. Staging web, staging OTA and new staging development builds are. |
| OD-15 | **No glow (2026-12-08, OVE-347).** Buttons are solid Overload blue with no halo, glow or blurred shadow, on both clients and in both themes. The `glow.primary` and `glow.current` tokens are withdrawn. Elevation is neutral and only for surfaces (cards, the tab bar, sheets, dialogs). A pressed `Button` moves its fill away from its label. A disabled or loading filled `Button` (primary, secondary, destructive) is `surfaceInset` with `textSecondary` (A1-16) on both clients. Small controls that are not `Button` (icon buttons, steppers, chips) keep their quieter disabled fade. The blue itself is unchanged. |

### Run decisions (RD)

These are made under the Autonomous Pipeline Policy and are binding unless the owner overrides them. Each slice spec adds its own.

| # | Decision | Rationale and authority |
|---|---|---|
| RD-1 | The slices live in `docs/pitches/overload-2-0/` with `o2-` folder names. The pitch-roadmap table needs a matching row (an upstream amendment the owner makes, because runs don't edit `docs/planning/`). | CLAUDE.md docs layout and run rules |
| RD-2 | **Geist replaces Inter** on both clients: `next/font/google` on the web, and `@expo-google-fonts/geist` bundled on iPhone, which needs a new development build. | The approved boards are drawn in Geist; OD-2 asks for that typography |
| RD-3 | The Layered tokens live in `packages/shared/src/design` as the single source. The web's `globals.css` and the native theme are tested against them, and the shadcn names stay mapped so nothing breaks mid-migration. | Pitch 21b token parity pattern |
| RD-4 | **New dependencies:** `react-native-svg` (rings, sparklines, card gradients) and `@expo-google-fonts/geist` on iPhone; none on the web. Glass comes from the system (native tabs, native sheets, native header buttons), so `expo-blur` is not added. | "Avoid unnecessary dependencies"; flagged under CLAUDE.md's library rule |
| RD-5 | Token, font and native-module changes change the Expo fingerprint. A1 ships with a new staging development build. Older runtimes keep the last compatible OTA. | CLAUDE.md mobile rules; 21d fingerprint facts |
| RD-6 | The iPhone You tab keeps its `more` route segment, so deep links and old builds keep working. Its root becomes the profile. | Backward compatibility |
| RD-7 | Today's icon is the sun on every client (web changes from the house). The icon map is defined in design.md §6. | OD-2 one icon system |
| RD-8 | **Visual regression:** Playwright `toHaveScreenshot` baselines of a non-production component gallery and seeded screens at 390, 768, 1024 and 1440 px, in light and dark. Reviewed against the references by the `overload-visual-review` skill. iPhone screenshots come from the simulator where possible and are otherwise reported as unverified. | OD-2; CLAUDE.md verification honesty |
| RD-9 | Phase C needs an explicit amendment of CLAUDE.md's social boundary ("no view of anyone's training"). The amendment is written into Phase C's privacy spec and applied only with that phase, after its security review. "Public" visibility is limited to what that spec allows. | OD-9; CLAUDE.md stop conditions |
| RD-10 | Each slice merges into `staging` through its own PR after lint, typecheck, format, unit and integration tests, build, a visual comparison and an independent review by a separate reviewer agent. | Program brief §11; CLAUDE.md workflow |

## Linear

Project **Overload V1**, one milestone per slice, named "Overload 2.0 — <Phase> <Name>". Issue identifiers are recorded in each slice's spec once Linear assigns them.
