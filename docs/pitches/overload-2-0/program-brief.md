# Overload 2.0 — Program brief (owner, 2026-12-07)

This is the owner's authorization and brief for Overload 2.0, recorded as written. It is the pitch for every Overload 2.0 slice in this folder. The binding decisions taken from it are listed in [README.md](README.md#binding-decisions).

---

# OVERLOAD 2.0 — APPROVED DESIGN GOVERNANCE + FULL STAGING IMPLEMENTATION

The owner has completed the Overload 2.0 UI/UX audit, three rounds of visual exploration, and Phase 3 navigation, social experience, Help Center, and product architecture review.

**I authorize beginning the full Overload 2.0 implementation on staging, including design governance, UI redesign, navigation, Help Center, workout improvements, social profile redesign, landing-page refresh, and the approved product changes described below.**

Do not stop after updating design skills. Continue into implementation, using the approved design and canonical development workflow.

**Production is NOT authorized.** All implementation, testing, and deployment must remain on staging until separate owner approval.

Follow CLAUDE.md, the branching and release workflow, the established pitch pipeline, and all existing safety invariants.

## 1. Source of truth and owner-approved direction

Read and reconcile:
- Phase 1 UI/UX audit.
- Round 1, 2, and 3 preview galleries and owner feedback.
- Phase 3 architecture document and gallery.
- Existing PRD, product brief, architecture, specs, and design skills.
- Current web and mobile implementations.
- All applicable privacy, authorization, billing, logging, progression, and release rules.

The selected visual direction is **Signature Night Refined — Layered (Round 3, Concept C)**.

This is the primary Overload 2.0 design for both light and dark modes.

Preserve the approved design details:
- Premium, restrained typography.
- Layered charcoal surfaces in dark mode.
- An equally polished light mode.
- Selective glass navigation, sheets, and floating chrome.
- Overload electric-blue brand accents.
- Compact Overload logo at the top of Today, inspired by Round 1 Glass Performance.
- Complete combined Strength Block/week calendar/progression/deload component, preserving the Round 1 Soft Glass Minimal structure.
- Signature Night's expanded inline weight/reps logging editor inside the exercise card, not a detached bottom input dock.
- Prominent blue Log Set button.
- Circular workout progress.
- Soft floating exercise actions.
- **Pencil icon for Correct exercise.**
- Refined Up Next navigation.
- Goal percentages displayed on one line, e.g. 86%, including large text.
- A consistent icon system across web and iPhone.
- Smooth, subtle, seamless motion with reduced-motion and reduced-transparency alternatives.

Do not substitute a generic dark fitness dashboard for the approved Layered design.

Do not implement the Balanced or Airy variants as selectable themes in this release.

## 2. First: finalize design documentation and update skills

Before changing actual application UI:

1. Record all owner decisions in the Overload 2.0 pitch, design documentation, spec, runbook and Linear milestones.
2. Establish the approved Layered design system and component contract.
3. Create the new `overload-design-system` skill.
4. Update `overload-ui-design` for web.
5. Update `overload-mobile-ui` for iPhone.
6. Update `overload-cross-platform`.
7. Add or update `overload-visual-review`.
8. Add Help Center content and onboarding guidance.
9. Add social-profile and privacy-design guidance.
10. Update relevant spec, ticket-worker, design-doc, review-audit and CLAUDE.md references.

Preserve all non-design product rules.

Document:
- Shared semantic tokens.
- Typography and workout-number treatment.
- Light/dark surface hierarchy.
- Components, icons and navigation conventions.
- Motion and haptics.
- Accessibility, touch targets and contrast requirements.
- Reduced Motion and Reduce Transparency behavior.
- Platform-specific adaptations.
- Visual regression and screenshot comparison requirements.
- Native-build implications of token changes.

Run relevant checks and independent review of the design-governance foundation.

Then proceed to implementation without another routine owner prompt.

## 3. Design-system implementation

Create shared Layered design foundations for web and iPhone.

Include:
- Semantic colors and text roles.
- Shared spacing, radii, elevation and material tokens.
- Motion presets and accessibility fallbacks.
- Consistent icon mappings using Lucide on web and SF Symbols on iPhone.
- Reusable surfaces, cards, list rows, chips, sheets, buttons, segmented controls, floating actions, and loading states.
- Workout-specific components: inline set editor, progression panel, workout progress ring, weekly calendar/block module, and action controls.
- Unified web primitives rather than mixed generations of components.

Keep the existing blue brand identity.

Avoid unnecessary dependencies or performance-heavy effects.

Add enforcement for design-token use, component consistency, contrast and screenshot comparisons.

Use the approved previews as visual acceptance references, not merely inspiration.

## 4. Navigation and information architecture

Implement the approved five primary destinations everywhere:

**Today · History · Plan · Goals · You**

### iPhone
- Retain native navigation conventions.
- Apply the approved Layered floating tab-bar styling.
- You opens directly to the user's profile.
- Preserve correct back behavior and deep links.

### Mobile web
- Replace primary hamburger navigation with the same five bottom tabs.
- Respect safe areas, keyboard behavior and small-screen accessibility.

### Desktop web
- Keep a sidebar, with visible contextual sub-pages.
- Use an icon rail at appropriate tablet widths.
- Widen the content canvas and introduce useful two-pane layouts.
- Preserve responsive layouts and keyboard navigation.

### Feature organization
- Move Exercises and Gyms into Plan → Training resources.
- Consolidate Friends and friend requests.
- Consolidate Shared with me, Shared by me, and relevant links.
- Keep Settings behind the You gear.
- Put Help behind the You question-mark icon, in desktop navigation, and contextually where users need it.
- Keep contextual actions such as sharing in the appropriate workout, goal and history screens.
- Do not remove existing features.

## 5. Today and workout experience

Implement:
- Approved Layered Today layout.
- Combined Strength Block/week calendar/progression/deload card near the top.
- Main workout card and clear Start/Resume action.
- Discoverable Swap Day, Skip Workout, Train Today and Wing-It actions.
- Circular workout progress.
- Progress Spotlight below the workout card.
- Goal and history sections with refined hierarchy.

### Progress Spotlight
Use the approved single featured-lift approach.

Select a relevant lift using the proposed deterministic ranking:
1. Current workout lift needing Hold or Deload attention.
2. A newly detected best set from the recent workout.
3. Current workout lift with Progress.
4. Most recently trained lift.

Use existing computed training results. Implement read-time best-set detection and falling-trend labels without storing derived progression values.

Respect Free/Pro entitlements. Avoid fabricated claims or performance recommendations.

### Workout logging
- Inline expanded active-set editor.
- Directly editable weight and reps.
- Accessible increment/decrement controls, with appropriate increments rather than an assumed universal 5 lb step.
- Fast logging and sensible focus management.
- Pinned or reliably accessible Log Set action.
- Clear Swap, Correct, Didn't do and Add exercise controls.
- Swipe between exercises without conflicting with vertical scrolling, input controls or other gestures.
- All exercises overview with jump navigation.
- Keep visible Previous/Next alternatives and VoiceOver accessibility.
- Finish always reachable with existing confirmation safeguards.
- A web workout summary matching the useful iPhone experience.
- Contextual Help without navigating away from an active workout.

Preserve all logged-set, progression, gym-baseline and history invariants.

Do not add a rest timer or AI coach.

## 6. Adding exercises to planned workouts — owner-approved product change

The owner approves adding extra exercises to an active planned workout, not just Wing-It.

Implement this under its own dedicated pitch/spec and review gates.

Requirements:
- Extra exercises belong to the individual logged session.
- The underlying training plan is not silently modified.
- Make added exercises understandable in History and workout summaries.
- Support web and iPhone.
- Address whether additions can also be made through completed-workout editing.
- Preserve concurrency protection, account isolation, idempotency and logged-set invariants.
- Add comprehensive regression tests.

Assess whether a schema migration is required. If it is, prepare and test the migration on staging only and document the exact Production migration steps for a future owner-authorized release.

Never execute Production SQL or migrations.

## 7. Social Profile and Friends redesign

After the core design and navigation are stable on staging, implement the dedicated social phase.

### Profile-first You tab
Create a social-media-inspired training profile using the approved Layered look.

Include:
- Neutral placeholder-avatar icon.
- Display name, username and bio.
- Workouts, Friends and Goals reached counts.
- Edit profile.
- Friends and friend requests.
- Shared workout/block inbox.
- Highlights, Blocks and Workouts profile sections.
- Personal records and relevant training achievements.

Keep personal training-management actions available from the owner's profile.

### Friend profiles
Provide:
- Name, username and bio.
- Friend/request controls.
- Existing shared workout/block information through authorized sharing paths.
- Privacy-aware empty and restricted states.

Friendship alone must not expose training history, records, gym locations or private account information.

### Additional social privacy features

The owner also approves the product direction of granular visibility controls:

- Workout statistics.
- Personal bests.
- Completed workouts.
- Training blocks and archives.
- Progress highlights.
- Friends-related information where supported.

Explore **Only me / Friends / Public** visibility, with Only me as the default.

Implement as a separate Phase C feature with its own privacy specification, API design, migration plan and independent security review.

Before exposing any new fields, ensure:
- Server-side authorization is explicit for every category.
- Opt-in visibility is off by default.
- Blocked/hidden/missing accounts remain indistinguishable where required.
- Legal names and gym locations are not exposed.
- Old clients remain compatible.
- New migrations are staging-tested and require explicit owner authorization for Production.

Do not implement public sharing of detailed training data merely because a UI preview depicts it.

Profile photos are not approved for implementation in this release. Continue using placeholder avatars.

## 8. Help & Learning Center — mandatory

Build the complete Help Center on both web and iPhone.

Include:
- Searchable, shared article catalog.
- Natural-question search phrasing and relevant synonyms.
- Feature categories and short how-to guides.
- Contextual Help for logging, progression, deloads, plans, gyms, goals, sharing and editing.
- Deep links into the appropriate product surfaces.
- Short, replayable guided tours.
- A one-time, dismissible Overload 2.0 tour invitation for existing users.
- Accessible sheet presentation inside active workouts.
- Light/dark parity and offline availability where feasible.
- Tests protecting help links, content accuracy and feature coverage.

Use shared code-based content where appropriate.

No AI chatbot, AI coach, or new paid gate for Help.

## 9. Free/Pro entitlement protection

Audit and preserve the actual server-authoritative entitlement rules throughout the redesign.

Ensure each affected UI handles:
- Free users.
- Pro subscribers.
- Trial users.
- Included-for-everyone promotional access.
- Temporarily unavailable features.
- Entitlement loading and failure states.

Use accurate, shared feature descriptions.

Fail closed when entitlement status cannot be confirmed.

Do not introduce iPhone pricing, checkout or purchase links.

Do not change Stripe, subscription prices, promotional Free-Pro access, or billing configuration.

Add entitlement-state tests and account-isolation checks.

## 10. Landing-page refresh and legacy-copy cleanup

Redesign the public landing page in the approved Layered visual language.

Update:
- Marketing copy.
- Current feature descriptions.
- Actual iPhone TestFlight beta wording.
- Responsive layout.
- Screenshots using the approved new UI.
- Open Graph imagery.
- Help Center links.
- Free/Pro feature presentation.

Remove obsolete CODE BLIZZY public-facing promotional language.

Rename outdated admin labels to neutral historical terminology where safe.

Preserve historical campaign data, existing valid discounts and database enum values.

Ensure marketing never advertises unshipped functionality as available.

## 11. Implementation phases and review gates

Carry out the implementation as coordinated, reviewable phases:

**Phase 0 — Governance and skills**
Finalize approved specs and update skills before UI work.

**Phase A1 — Shared Layered design system**
Tokens, components, accessibility and visual baselines.

**Phase A2 — Navigation**
Web/mobile navigation shell, feature grouping, responsive layouts.

**Phase A3 — Today and workout**
Workout logging, calendar, Spotlight, exercise overview, swipe, summaries, planned-workout Add exercise.

**Phase A4 — Supporting screens**
History, Plan, Goals, Settings, Progress Cards and sharing.

**Phase A5 — Help & Learning Center**
Search, articles, contextual Help, tours and invitation.

**Phase A6 — Entitlement and accessibility verification**
Free/Pro UI parity, contrast, motion and keyboard behavior.

**Phase B — Profile and Friends**
Existing social capabilities plus owner-only training profile data.

**Phase C — Granular social privacy**
Separately specified, reviewed, and staging-tested privacy controls and authorized training highlights.

**Phase D — Landing page and full integration**
Marketing refresh, screenshots, regression checks and cross-platform acceptance preparation.

Use the canonical pitch → design → preview → spec → tickets → implementation → independent review workflow for each implementation slice.

Do not combine everything into one enormous unreviewed PR.

Each phase should have:
- Documented scope and acceptance criteria.
- Reviewable changes.
- Relevant automated tests.
- Visual comparisons against approved designs.
- Independent review.
- A passing staging integration checkpoint.

Continue between routine phases without requesting redundant approval.

Stop for unresolved security/privacy decisions, unexpected migrations, or a material deviation from the approved design.

## 12. Release restrictions

**Staging implementation is authorized. Production promotion is NOT authorized.**

You may:
- Create and merge appropriate staging PRs after required review gates.
- Deploy staging web.
- Publish staging Expo OTA updates compatible with the native runtime.
- Create new staging development builds when native or token changes require them.

You may NOT:
- Merge into main.
- Deploy Production.
- Publish Production OTA updates.
- Create, upload or distribute Production TestFlight binaries.
- Modify Production data or run Production migrations.
- Change Production billing or entitlements.
- Begin unrelated features.

Keep old mobile versions backward compatible.

Preserve the root .env and historical stash.

Follow the canonical single-checkout, staging-branch workflow.

## 13. Final deliverables

When the staging implementation is complete, report:

1. Updated design skills and CLAUDE.md guidance.
2. Approved Layered design tokens and component inventory.
3. Completed navigation and screen redesigns.
4. Workout improvements and planned-workout Add exercise behavior.
5. Profile/Friends and granular privacy implementation status.
6. Help Center and onboarding coverage.
7. Free/Pro verification results.
8. Landing-page updates.
9. Migration requirements, if any.
10. Staging web deployment and iPhone build/OTA details.
11. Test results, independent review and accessibility checks.
12. Remaining device-only acceptance steps.
13. Unresolved risks and future follow-ups.

Stop before Production promotion.

**The goal is to deliver a cohesive, owner-approved Overload 2.0 experience across web and iPhone, with its core usability, training integrity, privacy and entitlement rules preserved.**
