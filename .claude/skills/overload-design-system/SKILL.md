---
name: overload-design-system
description: >
  Overload 2.0's approved Layered design system (Signature Night Refined —
  Layered), shared by the web app and the iPhone app: semantic color, type,
  space, radius, elevation, material and motion tokens; the component
  inventory (cards, rows, sheets, buttons, segmented controls, rings, the block
  card, the inline set editor, the Spotlight, profile header); the Lucide ↔ SF
  Symbols icon map; navigation conventions; Reduce Motion and Reduce
  Transparency rules; accessibility and contrast; social-surface privacy design
  rules; and the native-build implications of token changes. Use whenever you
  build, restyle, review or specify any Overload screen or component on either
  client, add or change a design token, add an icon, add motion, or design a
  profile, friend, sharing or help surface. Also use when the user says "design
  system", "tokens", "Layered", "component inventory", "icon map", "glass",
  "Reduce Transparency" or "visual consistency".
---

# Overload design system (Layered)

The owner approved **Signature Night Refined — Layered** (Round 3, Concept C) on 2026-12-07 as the design for Overload 2.0 on the web and the iPhone, in light and dark. This skill is the working guide to it. Everything a screen needs comes from here. `overload-ui-design` (web) and `overload-mobile-ui` (iPhone) apply it to each platform.

## The sources, in order of authority

1. **The code, once A1 lands:**
   - shared tokens in `packages/shared/src/design/` (`tokens.ts`, `motion.ts`, `icons.ts`, `status-colors.ts`);
   - web `apps/web/src/app/globals.css` and `apps/web/src/components/ui` / `components/layered`;
   - native `apps/mobile/src/ui/theme.ts` and `apps/mobile/src/ui/*`.

   Parity tests keep them equal. When the code and this skill disagree on a value, the code wins; fix the skill.
2. **The contract:** `docs/pitches/overload-2-0/o2-00-design-governance/design.md`. It has the full token tables, component contracts, icon map, motion presets and accessibility rules. Read the section you need before you design.
3. **The visual acceptance references:** `docs/pitches/overload-2-0/o2-00-design-governance/assets/reference/`.
   - `r3c-*`: Today, workout, keyboard open.
   - `r3x-*`: block card and logging close-ups.
   - `p3*-*`: every Phase 3 board.

   All are in light and dark. They are contracts, not inspiration: a screen that has a reference must match its structure, order, hierarchy, tokens, icons and words. **Non-binding:** `p3s-youB-*` and `p3h-todayHelpB-*` (alternatives not chosen) and `p3s-friendOptIn-*` (a Phase C proposal). Never implement a data exposure because a board depicts it.
4. **The binding decisions:** `docs/pitches/overload-2-0/README.md` (OD-1 to OD-14, RD-1 to RD-10), plus each slice spec's Resolved Decisions.

## Non-negotiables

- **Layered only.** Never offer the Balanced or Airy variants as themes, and never substitute a generic dark fitness dashboard.
- **Approved details:**
  - the compact Overload mark and date row at the top of Today;
  - the **complete** Strength Block card (block name, Week N of M, seven labelled days with today solid blue, segments with the amber deload week, the Deload tag and date) as **one card directly under the greeting**;
  - the **inline set editor inside the exercise card**, with no bottom input dock;
  - a prominent blue Log set;
  - the circular progress ring (sets on workouts, % on goals);
  - soft floating exercise actions, with the **pencil for Correct**;
  - the Up next row;
  - goal "86%" on **one line** at every text size.
- **Blue is for action and position.** Green, amber and red are status only. Hold has no color and no tag. "New best set" is blue, never gold.
- **Glass is only for floating chrome:** tab bar, header capsules, sheets, the pinned Log set. It always has the solid `glassSolid` fallback. Content cards are never glass.
- **Typography:**
  - Geist only, weights 400/500/600;
  - every number tabular;
  - section labels are 12 px uppercase with +0.06em tracking.
- **One icon system:** the concept → Lucide → SF Symbol map in design.md §6 (and `icons.ts`). Never introduce an icon outside the map; add it to the map first.
- **No gamification, persona or hype:** no streaks, confetti, badges for gamification, mascots, AI persona or motivational copy.

## Tokens

Use semantic tokens, never literal colors. The full tables are in design.md §2 to §4.

- **Surfaces:**
  - `canvas` is the background;
  - `surface` is a card (a dark top gradient from `surfaceTop`; flat white in light);
  - `surfaceRaised` is rows, inset panels and inputs;
  - `surfaceInset` is pressed states and skeletons;
  - `surfaceStrong` is strong separators.
  - Lines are `edge` and `edgeStrong`.
- **Text:** `text` and `textSecondary`. Never use opacity for secondary or disabled text.
- **Accent:**
  - `accent` for fills, with `onAccent` text;
  - `accentText` for links and selected labels;
  - `accentSoft` and `accentEdge` for the current set and selection.
  - **Naming on the web:** the Layered `accent` is the shadcn `primary` (`bg-primary`, `text-primary-foreground` for `onAccent`). shadcn's own `accent` is the quiet hover surface, not the blue.
- **Status pairs:** `progressText`/`progressFill`, `deloadText`/`deloadFill`, `recordText`/`recordFill`, `deloadSegment`, `destructive`, and `attention` (scheduling only).
- **Materials and elevation:**
  - `glass`, `glassSolid`, `glassEdge`;
  - `elevation.card` and `elevation.float`;
  - no glow: there is no colored shadow anywhere. A primary button is a solid accent fill with no shadow, the current set is `accentSoft` with `accentEdge`, and today's cell is a solid accent fill (OD-15). iOS has no shadow spread, so any glow becomes a halo on the iPhone;
  - `topLight` (hero cards).
- **Shape:**
  - radius: `card` 20, `panel` 16, `control` 12, `button` and `chip` full;
  - spacing on a 4-point scale;
  - 44 minimum targets.
- **Motion:** the presets `tap`, `standard`, `emphasis`, `exit` and `ring` (design.md §8).

### Adding or changing a token

1. Change `packages/shared/src/design/tokens.ts` first, then the web CSS and the native theme. The parity tests fail until all three agree.
2. Check every text pair you add with the contrast test: AA 4.5:1, or 3:1 for large text and UI parts.
3. Native build:
   - `tokens.ts` is imported by `app.config.ts`, so until A1 moves the splash colours out, any edit to it changes the Expo fingerprint: update the hash in `apps/mobile/tests/fingerprint-inputs.test.ts` and make a new development build. After A1, a token value in `tokens.ts` is plain JavaScript and travels by OTA; the splash-colour module stays a fingerprint input.
   - A new font, a new native module, an `app.config.ts` change or a mobile `package.json` script change alters the Expo fingerprint and needs a new staging development build.
   - Say which applies in the spec.
4. Update design.md if the contract itself changed, and record why as a Resolved Decision.

## Components

Build screens from the inventory in design.md §5. Don't make one-off versions.

- **Foundations:** Card, Panel, Row and GroupedList, SectionLabel, Button (primary, secondary, quiet, text, destructive), IconButton and header capsule, Chip and Tag, SegmentedControl, Sheet, Skeleton, Banner and Note (including the Pro note), Empty and Error states, Avatar (placeholder only), Badge, Ring, Sparkline and TrendChart.
- **Training:** BlockCard, WorkoutCard, CallLine, ExerciseCard with the inline editor, StepChip, ExerciseActions, UpNext, LogSetBar, WorkoutPager, AllExercisesSheet, Spotlight, GoalCard, ProfileHeader.
- **Templates:** tab root, pushed screen, phone web with the bottom tab bar, desktop with the sidebar and column grids (design.md §5.3).

A new component is added to the inventory (design.md §5, and the A1 gallery page) in the same change that introduces it, with both themes and every state.

## Navigation

- **The same five destinations, in this order, everywhere:** Today · History · Plan · Goals · You.
  - iPhone: system `NativeTabs`; the You tab keeps the `more` route.
  - Phone web under 768 px: a five-tab bar, no menu button.
  - 768–1023 px: an icon rail.
  - 1024 px and up: a 248 px sidebar with visible sub-pages.
- **Where features live:**
  - Exercises and Gyms are under Plan → Training resources.
  - Friends, requests and everything shared are under You.
  - Settings is behind the You gear (and the desktop account row).
  - Help is behind the You "?", in the desktop sidebar, and in context.
  - The feature-location map in `docs/pitches/overload-2-0/phase-3-architecture.md` §4 is the source of truth.

## Accessibility and motion

- Contrast to AA; 44 targets; labels on every control.
- Rings and the Spotlight have spoken descriptions (design.md §9).
- Keyboard and focus on the web; Dynamic Type on iPhone.
- **Reduce Motion:** crossfades, no shimmer, rings at their final value.
- **Reduce Transparency:** `glassSolid`, no blur.
- **Swipe** between exercises only on the card body, after 24 px of horizontal travel more than 20° off vertical; vertical scroll always wins. Previous and Next stay as accessible alternatives.
- **Haptics:**

  | Event | Haptic |
  |---|---|
  | Set logged | light |
  | Workout finished | success |
  | Paging | selection |
  | Destructive confirm | warning |

  Nothing else.

## Social surfaces and privacy design

Profiles, friends and sharing are designed privacy-first. These rules bind design docs, previews and implementation:

1. **Friendship never reveals training.**
   - A friend's profile shows display name, `@username`, bio, the friend controls, and what the two accounts already shared with each other through the sharing paths.
   - It never shows workouts, records, plans, gyms, goals, counts or dates.
   - Until Phase C's privacy spec and security review amend this rule, nothing more is shown. Even then (architecture §7.4), anything shown to friends is opt-in per item and off by default, is never shown to non-friends, and never includes per-set weights, gyms, goals or plans.
2. **Your own profile data is yours.** Counts, Highlights, Blocks and Workouts on your own profile come from owner-only reads. Say so on the screen ("Only you see …").
3. **Opt-in, off by default, per category** (Phase C):
   - Only me / Friends / Public; the default is Only me.
   - The UI shows exactly what the server returned and never infers hidden data.
4. **Indistinguishable hidden states.** Missing, hidden, suspended and blocking accounts all read "We couldn't find that person." No screen reveals a block, a decline or an account's existence.
5. **No legal names or gym locations** on social surfaces. Use display name and username only.
6. **No avatars from photos** (not approved). Use the neutral placeholder.
7. **No feed, likes, comments, followers, leaderboards or messaging.**
8. **The tier test for any new profile field** (architecture §7.3). Before a design shows a new field, classify it:
   - Tier 1: UI only, from existing fields;
   - Tier 2: your own data, through new owner-only reads, with Pro rules applying;
   - Tier 3: a new social capability, which needs its own pitch, a migration and a security review.

   A design never moves a field up a tier on its own.

## Help surfaces

Help uses the shared catalogue (`overload-help-content`). It opens as a sheet over the workout, never navigating away. It has no chatbot and no AI.

## Verifying

Use `overload-visual-review` for every UI change. It checks:

- the reference comparison;
- both themes, at 390, 768, 1024 and 1440 px on the web;
- Reduce Motion and Reduce Transparency;
- contrast;
- token-only styling (no literal colors outside the token files; a guard test enforces this);
- the icon map.

iPhone visuals the run cannot capture are reported as unverified, with the manual steps.
