---
name: overload-ui-design
description: >
  Web UI design guidance for Overload, a strength training tracker, in the
  approved Overload 2.0 Layered design (Signature Night Refined — Layered). Use
  when generating any Overload web UI: Today (brand row, greeting, Strength
  Block card, workout card, Progress Spotlight, goals), the workout and its
  inline set editor, the workout summary, History, Plan and training resources,
  Goals, You (profile, friends, shared), Settings, the Help & Learning Center,
  the desktop sidebar and phone-web tab bar, auth pages, public pages, admin,
  or any empty, loading, locked or error state. Trigger whenever building,
  restyling, or mocking up an Overload web screen, even for a small component.
  Also the mandatory UI design stage of the Overload pitch pipeline for every
  UI-bearing pitch, where it writes `preview.tsx` into the pitch folder.
---

# Overload UI Design (web)

This skill governs how Overload's web screens look and behave. It applies the shared design system in `overload-design-system`: read that first, and design.md and the references it points to. The iPhone app is designed with `overload-mobile-ui` from the same system. Overload is used by individual lifters, often on a phone browser in a gym, and at a desk for planning.

## Design direction: Layered

The approved direction is **Signature Night Refined — Layered** (Overload 2.0, owner-approved 2026-12-07):

- a precise instrument with real depth;
- charcoal layered cards on a near-black canvas in dark, crisp white cards on a cool grey canvas in light;
- electric blue for action and position, status colors for status only;
- Geist type with tabular numbers and small uppercase section labels;
- selective glass on floating chrome only.

It is equally polished in light and dark. One obvious thing per screen, numbers that line up, navigation that never makes the lifter hunt.

Copy is restrained. The only warm touch is the one greeting line on Today (for example "Good evening, Sam. Upper B is up."). No emoji, no motivational language, no chat input, no persona.

**Avoid:**
- a generic dark fitness dashboard;
- grids of small widgets or a wall of stats;
- neon, loud gradients, or any glow or halo, buttons included (OD-15): a primary button is a solid fill with no shadow;
- mascots, illustrations and whimsical empty states;
- streaks, badges for gamification and confetti;
- an AI coach persona;
- hype copy.

Never offer Balanced or Airy as themes.

## Output format

These rules apply when answering in chat. In Pipeline artifact mode (below), the preview is written to a file and the single-code-block and brief-response rules don't apply.

- **Code:** TypeScript React (TSX) with shadcn/ui components and Tailwind utilities, in a single code block. shadcn/ui with Tailwind is the only component and styling system: no Material UI, styled-components, CSS modules, or inline style objects for layout.
- **Components:** use the Layered primitives (`apps/web/src/components/ui`, `components/layered`) once A1 has built them.
- **Styling:** only the semantic token utilities (`bg-canvas`, `bg-surface`, `bg-surface-raised`, `text-text-secondary`, `bg-primary`, `text-accent-text`, `text-progress-text` …). Never a literal color. On the web the Layered `accent` (the blue) is the shadcn `primary` utility; shadcn's own `accent` stays the quiet hover surface (A1 spec).
- **Response:** start with a brief response, then the code, then a brief closing response. Don't mention the implementation format, styling framework or markup language in the response text.
- **Icons:** `lucide-react`, chosen from the icon map (`overload-design-system`), at 1.75 stroke for 20 px and 2 for 16 px. No filled or multicolor icons, and no emoji as icons.
- **Charts:** Recharts only, inside `ResponsiveContainer`, styled from tokens: accent line, soft accent area, a last-point dot.
- **Motion:** use the shared presets (`tap`, `standard`, `emphasis`, `exit`) through Tailwind transitions and `tw-animate-css`. Every motion has a `motion-reduce:` alternative. Glass uses `backdrop-blur` with a solid fallback under `@supports not (backdrop-filter: blur(1px))` and under reduced transparency.
- **Mobile-first:** design the 390 px layout first, then 768 (rail) and 1024+ (sidebar, two panes).

## Pipeline artifact mode

When invoked as the UI design stage of the pitch pipeline (step 3), this skill produces a file, not a chat reply.

1. Read `pitch.md` and `design.md` in the pitch folder, and the references the design doc names from `docs/pitches/overload-2-0/o2-00-design-governance/assets/reference/`.
2. Treat the design doc as the authority on product behaviour and interaction. Do not invent features, flows or states it does not contain.
3. Produce an implementation-grade, interactive preview of the representative screens and states the pitch needs, at phone and desktop widths. Scale it to the pitch.
4. Write it to `preview.tsx` in the pitch folder. It default-exports one React component.
5. **The preview is a downstream contract** that `overload-spec`, `overload-ticket-worker` and `overload-visual-review` consume. It must establish:
   - visual hierarchy and layout;
   - the Layered components and variants used;
   - interaction controls, including one-handed logging controls;
   - empty, loading, error and locked states where the pitch has them;
   - phone, tablet and desktop behaviour;
   - light and dark, through tokens.
6. **Keep it self-contained:**
   - realistic mock data inline, in lbs (vocabulary below);
   - import only shadcn/ui, `lucide-react`, Recharts and React;
   - define the Layered token CSS variables inside the preview if the app's don't exist yet;
   - never import Prisma, Supabase, a server action or app data modules, and never make a network request.
7. **Preview chrome** (a switch for screen, state, width or light/dark) is allowed outside the product frame.
8. **Never change product scope** to make the preview more interesting.
   - If the design doc leaves a visual choice open, resolve it with the design system.
   - If they conflict on behaviour, the design doc wins.
   - On visual styling, the design system and its references win.
9. Preview files are excluded from type-checking, linting and the build (see `CLAUDE.md`).

## Navigation (web)

| Width | Navigation |
|---|---|
| Under 768 px | A five-tab glass bar at the bottom (Today, History, Plan, Goals, You), safe-area aware. There is **no menu button**. It hides while the keyboard is open and inside the workout. |
| 768–1023 px | An icon rail with labels: mark, five destinations, Help, account avatar. |
| 1024 px and up | A 248 px sidebar. The five destinations, with the active one's sub-pages visible: Plan → Plan library · Exercises · Gyms; You → Profile · Friends · Shared, with badges. Then Help & guides, What's New, and the account row with the Settings gear. Admin shows there for the allowlisted owner only. |

- Content runs up to about 1200 px wide, in one, two or three columns or list and detail.
- Page titles use `title1` with actions on the right.

## Screen guidance

Each item names its reference.

- **Today** (`r3c-today-*`, `p3t-today-*`, `p3w-dToday-*`):
  - **Order:**
    1. the brand row (mark and date);
    2. the greeting (first clause in `text`, second in `textSecondary`);
    3. the Strength Block card (complete, one card);
    4. the workout card (gym, session, meta, ring "0 of 12", exercises with calls or gym weights, Start or Resume, then Swap day · Skip workout · Wing-It);
    5. Progress (the Spotlight);
    6. Goals (one-line % rings);
    7. Recent.
  - **Variants:** rest day (Train today from another day, Wing-It, Log cardio), in progress, finished, missed day.
  - **Desktop** uses three columns.
- **Workout** (`r3c-workout-*`, `r3c-workoutKb-*`, `r3x-logging-*`, `p3t-overview-*`, `p3t-workoutHelp-*`):
  - the header (back, session and time, Finish);
  - exercise dots and All exercises;
  - the exercise card with the call panel and its "?";
  - Last time, set rows, and **the inline editor for the current set** (display-size weight and reps, steppers with the equipment step chip);
  - actions (Swap, **Correct pencil**, Didn't do, Add exercise);
  - Up next;
  - the pinned Log set.
  - Swiping on the card pages between exercises.
  - Contextual help opens a sheet.
  - Desktop shows the exercise list beside the card.
- **Workout summary** (`p3t-summary-*`): sets and time, next-time calls per lift (Pro), new best set, Make a progress card, Edit workout, Share workout.
- **History** (`p3p-history-*`, `p3p-historyEx-*`, `p3w-dHistory-*`):
  - Workouts · Calendar · Exercises segments;
  - Exercises lists every logged lift with its tag;
  - an exercise page shows the gym scope, Next time, record tiles and the trend;
  - desktop is list and detail.
- **Plan** (`p3p-plan-*`): the same block card, sessions, Change this week, Training resources (Plan library, Exercises, Gyms). The plan builder and import stay web-only.
- **Goals:** GoalCards with one-line % rings, then reached goals.
- **You** (`p3s-me-*`, `p3w-dProfile-*`):
  - the profile header (placeholder avatar, three counts, name, `@username`, bio, Edit profile, Find friends);
  - the requests and shared rows;
  - the Highlights · Blocks · Workouts tabs;
  - the owner-only note;
  - the gear opens Settings, and the "?" opens Help.
- **Friends and friend profile** (`p3s-friends-*`, `p3s-friend-*`, `p3s-states-*`, `p3w-dFriends-*`): follow the social privacy rules in `overload-design-system`, exactly.
- **Settings** (`p3s-settings-*`): grouped list (Account, Plan, App, Help, Your data), then Sign out. Appearance lives only here.
- **Help** (`p3h-*`, `p3w-dHelp-*`): search, suggested questions, guided tours, eight topics, article pages with steps and a deep link, and Still stuck.
- **Free and Pro** (`p3e-*`): the quiet Pro note (web adds "Explore Pro"), locked tiles, the plan labels, kill-switch states, the fail-closed plan-check state. No countdowns, banners or dark patterns.
- **Login, signup and reset:** the wordmark, the form, nothing else. Plain messages per failure; abuse refusals stay neutral, and a reset request always confirms in the same words.
- **Public pages** (landing, pricing, changelog, privacy):
  - the same system;
  - real screenshots from a seeded demo account;
  - accurate Free and Pro lists from the shared plan copy;
  - the iPhone app described with its actual TestFlight beta status;
  - no countdowns, fake scarcity or testimonials.
- **Admin (web-only):** the same system, utilitarian. It never shows training content.

## Unchanged product surfaces

The redesign changes how these look, never what they do:

- **Logo:** use the shipped lockup (`apps/web/src/components/brand/overload-lockup.tsx`) and app icon exactly as they are. The "compact mark" on Today (OD-2) is that same mark at a small size. Never redraw, recolor or approximate it.
- **Imagery:** the exercise library's images are the only imagery, shown small and consistent and never as hero banners. Custom exercises show a quiet monogram tile.
- **Missed-day prompt:** three equal-weight choices ("Log it late", "Shift the week", "Skip it"), one tap each, with a one-line description under each.
- **Cardio log:** type and duration only.
- **Plan import (web-only):**
  - a paste area, then a review screen with each proposed session and exercise;
  - ambiguous matches are a quiet choice, and unmatched exercises an offer to add a custom exercise;
  - everything is editable, with one confirm action;
  - nothing implies it is saved until confirmed.
- **Signup** has no invite code (first name, last name, username, email, password, the bot challenge).
- **Delete account** is the one destructive action in Settings and uses a confirmation. Admin actions confirm by naming the account.
- **Upgrade note and trial status:**
  - one short, plain, **dismissible** sentence where a Pro feature would be;
  - during the trial, a small line in Settings and nothing that interrupts.

## States

| State | Treatment |
|---|---|
| Empty | One sentence and one action, inside the normal layout |
| Error | Inline, plain words, Retry. A failed load is never shown as empty |
| Loading | Skeletons in the final shape. Nothing jumps |
| Locked (Pro) | The quiet note. The server decides, and the UI never shows a Pro result to a Free account |
| Plan-check failed | The page without Pro parts, and "Couldn't check your plan. Retry." (fail closed) |
| Goal reached | A calm full-width card. No confetti |

## Mock data vocabulary

Units are always **lbs**.

- **Account:** Sam Rivera, `@sam_lifts`.
- **Exercises:** Barbell Bench Press, Barbell Back Squat, Romanian Deadlift, Overhead Press, Leverage Chest Press, Seated Cable Rows, Side Lateral Raise, Lat Pulldown, Incline Dumbbell Press, Hack Squat.
- **Sessions:** Upper A, Upper B, Lower A, Lower B (or Push Day 1, Pull Day 1, Leg Day).
- **Blocks:** Strength Block 2 (6 weeks, a deload every 6th week), Hypertrophy Base, Peaking Block.
- **Gyms:** Northside Strength, Riverside Fitness, Home Garage. Plain names, never real brands.
- **Sets:** 185 × 8, 185 × 8, 180 × 8, 225 × 5.
- **Tags:** Progress, Deload, Hold — trend flat, New best set. A plain hold shows nothing.
- **Friends:** Jordan Lee (`@jordan_lee`), Priya, Marcus B., Tess Ng (request).
- **Goals:** Barbell Bench Press 225 × 5 at 86%, Leverage Chest Press 180 × 10 at 75%.

## Respecting provided input

If the user provides design, code or markup, respect it and extend rather than override. Layered tokens and the approved details still win over older styling.
