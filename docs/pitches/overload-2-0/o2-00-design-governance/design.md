# Overload 2.0 — Layered design-system contract

This is the approved visual and interaction contract for Overload 2.0 on the web and the iPhone. It turns the owner-approved Layered boards (Round 3 C and Phase 3) into rules that implementation and review can check. Values here are the source for `packages/shared/src/design`; once A1 lands, the code is canonical and this document records why.

- **Visual acceptance references:** `assets/reference/`. If this document and a reference disagree on a visual detail, the reference wins, unless a later Resolved Decision says otherwise.
- **Program decisions:** `../README.md` (OD-1 to OD-14, RD-1 to RD-10).
- **Client scope:** both. Admin is web-only.

## 1. Principles

1. **A precise instrument, layered.**
   - Calm, exact and legible, with real depth: charcoal layers in dark, crisp white cards on a cool grey canvas in light.
   - One obvious thing per screen, and numbers that line up.
2. **Training first.** The workout, the call, the weight and the reps lead. Decoration never competes with them.
3. **Blue means "act" or "you are here".** Electric blue is for the primary action, the selected state, focus and data emphasis. Never use it as a large decorative surface.
4. **Status colors mean status.** Green is Progress, amber is Deload or attention, red is destructive. Hold has no color.
5. **Glass is selective.**
   - Use it only for floating chrome: the tab bar, the header capsules, sheets and the pinned Log set area.
   - It always has a solid fallback for Reduce Transparency.
   - Content surfaces are never glass.
6. **Motion is quiet.** It is short, purposeful and interruptible. Every animation has a Reduce Motion version.
7. **One system, two platforms.** Same tokens, names, icons and words. Each platform uses its own native mechanics: UIKit tab bar, sheets and haptics on iPhone; a sidebar and keyboard on desktop.

**Not this:**

- a generic dark fitness dashboard;
- neon, loud gradients, or any colored glow or halo (OD-15: buttons and the current position included);
- mascots, confetti, streaks or badges for gamification;
- an AI persona;
- motivational copy.

The Balanced and Airy variants are not themes.

## 2. Color tokens

Semantic names are shared by both clients. Hex values with an alpha suffix (`#RRGGBBAA`) work on both platforms.

### 2.1 Surfaces and text

| Token           | Dark                            | Light                          | Use                                                                            |
| --------------- | ------------------------------- | ------------------------------ | ------------------------------------------------------------------------------ |
| `canvas`        | `#090a0d`                       | `#eef1f6`                      | Screen background                                                              |
| `canvasWash`    | radial blue at 10% from the top | radial blue at 9% from the top | Optional top wash on tab roots                                                 |
| `surface`       | `#14171d`                       | `#ffffff`                      | Cards                                                                          |
| `surfaceTop`    | `#20242d`                       | `#ffffff`                      | Top stop of a card's vertical gradient (dark only; light cards are flat white) |
| `surfaceRaised` | `#1f232b`                       | `#f4f6fa`                      | Rows, inset panels, inputs, segmented track, day cells                         |
| `surfaceInset`  | `#272c35`                       | `#eceff4`                      | Pressed state, skeletons, a raised element on surfaceRaised                    |
| `surfaceStrong` | `#30353f`                       | `#e1e5ec`                      | Strong separators, the selected segment in light                               |
| `edge`          | `#ffffff14`                     | `#0c122014`                    | Hairline borders and dividers                                                  |
| `edgeStrong`    | `#ffffff21`                     | `#0c12201f`                    | Card outline, inset panel outline                                              |
| `highlight`     | `#ffffff0f`                     | `#ffffffff`                    | Top inner highlight of a card                                                  |
| `text`          | `#f2f4f8`                       | `#0c1220`                      | Primary text and numbers                                                       |
| `textSecondary` | `#9aa3b2`                       | `#566074`                      | Secondary text, labels, inactive tab                                           |
| `scrim`         | `#000000a6`                     | `#0c122066`                    | Behind sheets and dialogs                                                      |

### 2.2 Accent and status

| Token                           | Dark                    | Light                   | Use                                                                                     |
| ------------------------------- | ----------------------- | ----------------------- | --------------------------------------------------------------------------------------- |
| `accent`                        | `#1a66ff`               | `#0159fd`               | Primary button fill, today cell, the current-week segment, chart line, ring arc         |
| `onAccent`                      | `#ffffff`               | `#ffffff`               | Text on accent (4.79:1 dark, 5.46:1 light)                                              |
| `accentText`                    | `#6a9bff`               | `#0050e0`               | Links, text buttons, selected labels                                                    |
| `accentSoft`                    | `#1a66ff29`             | `#0159fd14`             | Selected backgrounds, the current set                                                   |
| `accentEdge`                    | `#6a9bff8c`             | `#0159fd80`             | Outline of the current set and of the focused field                                     |
| `progressText` / `progressFill` | `#73d9a6` / `#173226`   | `#1a7349` / `#e3f3ea`   | Progress tag, positive change                                                           |
| `deloadText` / `deloadFill`     | `#f2bf66` / `#3a2c10`   | `#8a5a0b` / `#fcf1da`   | Deload tag, Hold — trend flat, falling trend                                            |
| `deloadSegment`                 | `#d99a2b`               | `#d99a2b`               | The deload-week segment in the block card                                               |
| `recordText` / `recordFill`     | `#6a9bff` / `#1a66ff29` | `#0050e0` / `#0159fd14` | New best set tag (blue, never gold)                                                     |
| `destructive`                   | `#e5484d`               | `#b42318`               | Destructive fills and icons                                                             |
| `onDestructive`                 | `#090a0d`               | `#ffffff`               | Text on a destructive fill (dark 5.06:1; white on dark `destructive` is only 3.9:1)     |
| `destructiveText`               | `#f07478`               | `#b42318`               | Destructive text and text buttons (dark `destructive` is only 4.0:1 on `surfaceRaised`) |
| `attention`                     | `#e0a33a`               | `#a15c00`               | Scheduling problems only (missed day)                                                   |

### 2.3 Materials and elevation

| Token                                       | Dark                                                             | Light                                                             |
| ------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------- |
| `glass`                                     | `#1c1f26b8`, blur 24, saturate 180%                              | `#ffffffb8`, blur 24, saturate 180%                               |
| `glassSolid` (Reduce Transparency)          | `#1c1f26`                                                        | `#ffffff`                                                         |
| `glassEdge`                                 | `#ffffff1a`                                                      | `#0c122017`                                                       |
| `elevation.card`                            | inner highlight, 1 px `edgeStrong` ring, `0 22 44 -24 #000000f2` | 1 px ring `#0c12201a`, `0 1 2 #0c12200d`, `0 16 32 -22 #0c122057` |
| `elevation.float` (tab bar, sheet, Log set) | 1 px glass edge, `0 16 36 -18 #00000099`                         | 1 px glass edge, `0 12 30 -18 #0c12204d`                          |
| `topLight`                                  | 1 px gradient line at the top of hero cards (`#a0c3ffcc` centre) | `#0159fd4d` centre                                                |

- **On iPhone,** shadows map to `shadowColor`/`shadowOpacity`/`shadowRadius`/`shadowOffset`.
- **No glow (OD-15, 2026-12-08, OVE-347).** The `glow.primary` and `glow.current` levels are withdrawn. A primary button is a solid accent fill with no shadow. The current set is marked by `accentSoft` with the `accentEdge`, and today's cell by its solid accent fill. Elevation is neutral (`card`, `float`) and belongs to surfaces, never to buttons. iOS has no shadow spread, so a glow that a negative spread tucks under a web button is a full halo on the iPhone.
- **Card gradients** are drawn with `react-native-svg` (RD-4).
- **The tab bar, sheets and header buttons** use the system's own material, which is glass on current iOS.

### 2.4 Contrast rules

- Text pairs pass WCAG AA: 4.5:1 for normal text, 3:1 at 18.66 px semibold or larger. The lowest approved text pair is `onAccent` on dark `accent`, at 4.79:1. Destructive text uses `destructiveText`, and text on a destructive fill uses `onDestructive`.
- Non-text UI parts that carry meaning on their own (focus rings, the ring arc, the today cell, input outlines) are 3:1 against their background.
- Parts whose meaning is also given in text are exempt from the 3:1 rule, and the text carries it:
  - the selected segment, which is also carried by `bodyStrong` weight and `elevation.card`;
  - the block card's week segments: "Week 4 of 6" and the Deload tag with its date say the same;
  - past-week segments.
- The A1 contrast test checks every text pair in §2.1 and §2.2 and every 3:1 part listed above, in both themes.
- Disabled controls use `textSecondary`, never opacity.
- A test checks every token pair listed as a text pair (A1).

## 3. Typography

- **Family:** Geist (RD-2).
  - Web: `next/font/google`, variable weight.
  - iPhone: `@expo-google-fonts/geist`, static weights 400, 500 and 600.
- **Numbers:** every number is tabular (`tabular-nums` / `fontVariant: ['tabular-nums']`).
- **Weights:** 400, 500 and 600 only. Titles use 600 on both platforms; the boards' 550 is matched by 600 on iPhone, where 550 does not exist, and the web uses 600 too for parity.

| Role         | Size / line | Weight | Tracking           | Use                                                                 |
| ------------ | ----------- | ------ | ------------------ | ------------------------------------------------------------------- |
| `display`    | 48/56       | 500    | −0.04em            | Set-entry numerals (weight, reps), the Spotlight value              |
| `title1`     | 28/34       | 600    | −0.02em            | Session name on Today, screen titles on tab roots                   |
| `title2`     | 22/28       | 600    | −0.02em            | Exercise name on the logging card, profile name                     |
| `greeting`   | 22/30       | 400    | −0.02em            | Today greeting: first clause `text`, second clause `textSecondary`  |
| `headline`   | 17/22       | 600    | −0.01em            | Primary button, sheet titles                                        |
| `body`       | 15/21       | 400    | −0.005em           | Default text                                                        |
| `bodyStrong` | 15/21       | 500    | −0.01em            | Exercise names in lists, row titles                                 |
| `callout`    | 14/20       | 400    | 0                  | Evidence lines, notes                                               |
| `caption`    | 13/18       | 400    | 0                  | Secondary rows, meta lines                                          |
| `label`      | 12/16       | 600    | +0.06em, uppercase | Section labels ("STRENGTH BLOCK 2", "UP NEXT", "GOALS", "PROGRESS") |
| `tab`        | 12/14       | 500    | 0                  | Tab and rail labels (iPhone uses the system tab label)              |

- **Workout numbers:**
  - Weights and reps in the editor use `display` with a `caption` unit ("lb", "reps").
  - In set rows, numbers use `bodyStrong`; units are `caption` in `textSecondary`.
  - Weights render as entered, with up to two decimals and no trailing zeros.
- **Dynamic Type:**
  - iPhone scales every role with the system text size, up to the accessibility sizes.
  - Section labels stay one line and may truncate.
  - Numbers never truncate; their container grows.
- **Goal percent:** "86%" is one string on one line. The ring grows with the text size (56 → 66 → 80 → 104 px). At accessibility sizes the goal card stacks the ring above its text.

## 4. Space, size and shape

- **Spacing scale (4-point):** 2, 4, 8, 12, 16, 20, 24, 32, 48.
  - Screen padding 16 (iPhone, phone web), 24 (tablet), 32 (desktop).
  - Card padding 14 to 16; gap between cards 10 to 12.
- **Radii:**

  | Element                                 | Radius                                  |
  | --------------------------------------- | --------------------------------------- |
  | `card`                                  | 20                                      |
  | `panel` (inset panels, the current set) | 16                                      |
  | `control` (inputs, steppers, day cells) | 12                                      |
  | `button` (pill buttons)                 | full                                    |
  | `sheet`                                 | 28 (iPhone sheets use the system shape) |
  | `chip` and tag                          | full                                    |

- **Heights:**

  | Element                   | Height               |
  | ------------------------- | -------------------- |
  | Primary button            | 52 (desktop 48)      |
  | Secondary or quiet button | 44                   |
  | Text buttons              | at least 44 tap area |
  | Inputs                    | 48                   |
  | Rows                      | at least 52          |
  | Tab bar                   | 64 (iPhone: system)  |

- **Touch targets:** at least 44×44 pt on iPhone and 44×44 CSS px on touch web, including steppers, day cells and the "?" buttons.
- **Desktop canvas:**
  - content up to 1200 px wide, with a 248 px sidebar;
  - two-pane layouts at 1024 px and up (list 360 to 400 px, detail flexible);
  - tablet rail 96 px at 768–1023 px.

## 5. Components

Every screen is built from these. Each is listed with its web primitive (`apps/web/src/components/ui` or `components/layered`) and its native primitive (`apps/mobile/src/ui`). A1 builds the shared ones; later slices build the feature ones on top.

### 5.1 Foundations

| Component                     | Contract                                                                                                                                                                                                                                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Card`                        | `surface` with the dark top gradient, radius 20, `elevation.card`. An optional `topLight` line marks the hero card on Today and the Spotlight.                                                                                                                                                          |
| `Panel`                       | Inset `surfaceRaised`, radius 16, 1 px inner `edgeStrong`, inner highlight. Used for the recommendation panel, the current set and the next-time panel.                                                                                                                                                 |
| `Row` / `GroupedList`         | Rows ≥ 52 px: leading icon tile (36 px, radius 10, `surfaceRaised`), title (`bodyStrong`), subtitle (`caption`), trailing value, badge or chevron. Hairline `edge` dividers inset to the text.                                                                                                          |
| `SectionLabel`                | `label` role, `textSecondary`, optional trailing text link in `accentText` (sentence case, 13.5 px).                                                                                                                                                                                                    |
| `Button`                      | Variants: `primary` (solid accent fill, `onAccent`, pill, no shadow; hover and press deepen the fill, disabled is `surfaceInset` with `textSecondary`, OD-15), `secondary` (`surfaceRaised` with 1 px `edgeStrong`), `quiet` (no fill, `text`, icon + label; for Swap day, Skip workout, Wing-It), `text` (`accentText`), `destructive`. Sizes: lg 52, md 44, sm 36 (sm only with a 44 hit area). |
| `IconButton` / header capsule | 40 px circle; glass on floating chrome, `surfaceRaised` elsewhere; 44 hit area.                                                                                                                                                                                                                         |
| `Chip` / `Tag`                | Height 24 to 26, radius full, 13 px semibold. Progress, Deload, Hold — trend flat, New best set, Proposed, Pro, and neutral. Hold with no qualifier shows no tag.                                                                                                                                       |
| `SegmentedControl`            | Track `surfaceRaised`, selected segment `surface` (light) or `surfaceStrong` (dark) with `elevation.card`; 36 px; text `bodyStrong` 14.                                                                                                                                                                 |
| `Sheet`                       | iPhone: native form sheet with grabber and detents. Web: bottom sheet under 768 px, centred dialog above. Title `headline`, close "×" capsule, content on `canvas`.                                                                                                                                     |
| `Skeleton`                    | `surfaceInset` blocks in the final content's shape. A gentle shimmer is allowed; with Reduce Motion it is static.                                                                                                                                                                                       |
| `Banner` / `Note`             | `surfaceRaised` with 1 px `edge`, leading icon, `callout` text. The Pro note uses the same with a lock or sparkles icon.                                                                                                                                                                                |
| `EmptyState` / `ErrorState`   | One sentence, one action, inside the screen's normal layout. Errors use plain words and Retry. A failed load is never shown as empty.                                                                                                                                                                   |
| `Avatar`                      | Neutral placeholder: a person glyph in a `surfaceRaised` circle with a 1 px `edgeStrong` ring. Sizes 36, 40, 88 (profile) and 112 (desktop profile). No photos (OD-9).                                                                                                                                  |
| `Badge`                       | 18 px accent circle, `onAccent` 11 px semibold, on tabs and rows.                                                                                                                                                                                                                                       |
| `Ring`                        | SVG circle: track `edgeStrong` 4 px, arc `accent` with round caps, start at 12 o'clock. The centre shows "0 of 12" (workout) or "86%" (goal, one line). Size per §3.                                                                                                                                    |
| `Sparkline` / `TrendChart`    | Accent line 2 px, area gradient from accent at 20% to 0, a last-point dot with a halo. Status-tinted variants: amber for flat or falling. Axes `caption` in `textSecondary`, grid `edge`. Recharts on the web, SVG on iPhone.                                                                           |

### 5.2 Training components

| Component                                     | Contract (see references)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BlockCard` (`r3x-calendar-*`, `r3c-today-*`) | **One card** directly under the greeting, in the Round 1 Soft Glass structure. It contains: the block name (label role) with "Week 4 of 6" in `accentText`; seven day cells (weekday, date, planned label), today a solid `accent` cell (no glow, OD-15); a dashed divider; week segments (past `accent` at 55%, current `accent`, future `surfaceInset`, the deload week `deloadSegment`); and the Deload tag with the deload week's date. It is the only place the block appears on Today. On desktop the day cells are raised tiles.                                                                                                                       |
| `WorkoutCard` (hero)                          | Gym line (map-pin + gym), `title1` session name, meta line, `Ring` with sets "0 of 12", the exercise list (name `bodyStrong`, target `caption`, call or gym-weight line), primary Start or Resume, then the quiet schedule actions row (Swap day · Skip workout · Wing-It) directly under the Start button, as in `r3c-today-*` and `p3t-today-*` (this supersedes architecture §3.2's "above the tab bar"); they change this week only. Rest-day and in-progress variants.                                                                                                                                                                                      |
| `CallLine`                                    | Status tag + action text ("Try 185 lb today (+5 lb)") + evidence line in `callout`. The words come from the engine's shipped wording only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `ExerciseCard` (`r3c-workout-*`)              | Title `title2`, target line, `Ring` "1 of 3", recommendation `Panel` with "?" (contextual help), "Last time" line, set rows, and **the inline editor for the current set**. The current set is a `Panel` in `accentSoft` with an `accentEdge` outline (no glow, OD-15), a "SET 2 · NOW" label, a "Pre-filled from set 1" hint, and weight and reps in `display`, each with − / step chip / + below. There is no bottom dock.                                                                                                                                                                                                                                                      |
| `StepChip`                                    | Shows the step ("± 5 lb") and opens a picker of equipment-appropriate steps (OD-13). Steppers are 44 px. Typing always works.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `ExerciseActions`                             | Four soft floating actions under the card: Swap (arrow-left-right), **Correct (pencil)**, Didn't do (circle-minus), Add exercise (circle-plus). Icon over `caption` label, 52 px tall, no fill until pressed.                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `UpNext`                                      | A `Card` row under the actions: "UP NEXT" label, the next exercise name, its target and gym weight, and a chevron. Tapping goes to that exercise.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `LogSetBar`                                   | Pinned at the bottom (iPhone above the home indicator, and above the keyboard while typing; web sticky on phone, inline in the card's column on desktop): primary button "✓ Log set 2 \| 185 × 8".                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `WorkoutPager`                                | Header with Back, the session name and the time, and Finish. A row of exercise dots ("EXERCISE 1 OF 4") and "All exercises". Horizontal swipe on the card body only (§8.3).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `AllExercisesSheet`                           | A numbered list with set counts and status, tap to jump, Add exercise, Finish workout.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `Spotlight`                                   | `Card` with `topLight`: a "PROGRESS SPOTLIGHT" label and the source ("In today's workout"), the lift name, the value in `display` (e1RM for Pro, best set for Free), a change pill, a sparkline, the call line, and "Exercise history ›". The whole card is one link. States: progress, hold or flat, falling, new best set, not enough history, Free. **Free (`p3e-freeToday-*`):** the server chooses the lift by OD-6 rules 2 and 4 only (rules 1 and 3 depend on the Pro call, so using them would reveal a Pro result), and the card shows the lift, its best set and one quiet locked line. It has no change pill, no sparkline, no e1RM and no call line. |
| `GoalCard`                                    | `Ring` with the one-line % and its label, value and current e1RM. A reached goal is a calm full-width card.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `ProfileHeader` (`p3s-me-*`)                  | Avatar 88, three counts (Workouts, Friends, Goals reached), display name, `@username` with a lock when private, bio, then Edit profile and Find friends.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### 5.3 Page templates

- **Tab root (iPhone):** an in-screen large title (or the Today brand row), at most two header capsules on the right, then content on `canvas`.
- **Pushed screen (iPhone):** the native stack header with a back capsule, a centred title and one optional action.
- **Phone web:** the same as iPhone, with the five-tab bar fixed above the browser's bottom bar and `env(safe-area-inset-bottom)` padding.
- **Desktop:** sidebar, a page title row (`title1`, actions on the right) and a column grid (1, 2 or 3 columns, or list and detail).

## 6. Icons

- **Web:** Lucide, 1.75 stroke at 20 px and 2 at 16 px. Never filled or multicolour.
- **iPhone:** SF Symbols at regular weight, with filled variants for the selected tab only.
- **Shared:** the same concept uses the same icon on both. `packages/shared/src/design/icons.ts` holds the map, and a test keeps every usage on the map.
- **Canonical Lucide names only.** An alias (`history`, `circle-help`, `building-2`) is not in lucide-react's `icons` record. A1 found this, so the map uses the canonical names, and the A1 test refuses an alias.

| Concept                                       | Lucide (web)           | SF Symbol (iPhone)                |
| --------------------------------------------- | ---------------------- | --------------------------------- |
| Today                                         | `sun`                  | `sun.max` / `sun.max.fill`        |
| History                                       | `rotate-ccw-clock`     | `clock.arrow.circlepath`          |
| Plan                                          | `calendar-range`       | `list.bullet.rectangle` / `.fill` |
| Goals                                         | `target`               | `target`                          |
| You                                           | `circle-user-round`    | `person.crop.circle` / `.fill`    |
| Settings                                      | `settings`             | `gearshape`                       |
| Help                                          | `circle-question-mark` | `questionmark.circle`             |
| Gym                                           | `map-pin`              | `mappin`                          |
| Start / Resume                                | `play`                 | `play.fill`                       |
| Swap day                                      | `calendar-sync`        | `calendar.badge.clock`            |
| Skip workout                                  | `skip-forward`         | `forward.end`                     |
| Wing-It                                       | `zap`                  | `bolt`                            |
| Swap exercise                                 | `arrow-left-right`     | `arrow.left.arrow.right`          |
| **Correct**                                   | `pencil`               | `pencil`                          |
| Didn't do                                     | `circle-minus`         | `minus.circle`                    |
| Add exercise                                  | `circle-plus`          | `plus.circle`                     |
| All exercises                                 | `list-ordered`         | `list.number`                     |
| Log set / done                                | `check`                | `checkmark`                       |
| Progress tag                                  | `trending-up`          | `chart.line.uptrend.xyaxis`       |
| Deload tag / falling                          | `trending-down`        | `chart.line.downtrend.xyaxis`     |
| Hold — trend flat                             | `minus`                | `minus`                           |
| New best set                                  | `trophy`               | `trophy`                          |
| Friends                                       | `users`                | `person.2`                        |
| Add friend                                    | `user-plus`            | `person.badge.plus`               |
| Shared inbox                                  | `inbox`                | `tray`                            |
| Send (to a friend)                            | `send`                 | `paperplane`                      |
| Share (a block or workout, outward; RD-A3-25) | `share-2`              | `square.and.arrow.up`             |
| Privacy / private                             | `lock`                 | `lock`                            |
| Pro note                                      | `sparkles`             | `sparkles`                        |
| Exercises                                     | `dumbbell`             | `dumbbell`                        |
| Gyms                                          | `building-complex`     | `building.2`                      |
| Plan library                                  | `library`              | `books.vertical`                  |
| Blocks                                        | `layers`               | `square.stack.3d.up`              |
| What's New                                    | `sparkles`             | `sparkles`                        |
| Feedback                                      | `message-square`       | `bubble.left`                     |
| Search                                        | `search`               | `magnifyingglass`                 |
| Progress card                                 | `image`                | `photo`                           |
| Edit                                          | `square-pen`           | `square.and.pencil`               |
| Close                                         | `x`                    | `xmark`                           |
| More actions (row and header menu; A4b)       | `ellipsis`             | `ellipsis.circle`                 |
| Move up (reorder; A4b)                        | `chevron-up`           | `chevron.up`                      |
| Move down (reorder; A4b)                      | `chevron-down`         | `chevron.down`                    |
| Add (a block or a session; A4b)               | `plus`                 | `plus`                            |

## 7. Navigation conventions

- **Five destinations,** in the same order everywhere: Today, History, Plan, Goals, You.
- **iPhone:** `NativeTabs` (UIKit, system glass); a badge on You for friend requests plus pending shares; a stack per tab with the system back gesture. The You tab keeps the `more` route segment (RD-6).
- **Phone web (< 768 px):** a fixed bottom tab bar in Layered glass (radius full, 64 px, `elevation.float`), with the selected tab as an `accentSoft` pill with an `accentText` icon and label. It hides while the software keyboard is open and while a workout is open (the workout has its own header and Log set). There is no menu button.
- **Tablet (768–1023 px):** an icon rail: the mark, the five destinations with labels, Help, and the account avatar.
- **Desktop (≥ 1024 px):** a 248 px sidebar. The five destinations each have a sub-list that expands under the active destination (Plan → Plan library, Exercises, Gyms; You → Profile, Friends, Shared, with badges). Help & guides and What's New sit at the bottom, then the account row with the Settings gear. Admin appears there for the allowlisted owner only.
- **Back behaviour:**
  - Web pages keep real URLs, and the browser back button works.
  - Sheets and dialogs close on Escape and with the browser back gesture where the dialog owns a history entry.
  - iPhone deep links resolve to the right tab and stack.

## 8. Motion and haptics

### 8.1 Presets (shared, `packages/shared/src/design/motion.ts`)

| Preset     | Duration | Easing         | Use                                                                                                                                               |
| ---------- | -------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tap`      | 120 ms   | ease-out       | Press states, scale 0.98 at most. The only preset allowed on an input path (set entry, steppers, Log set): anything there stays at 150 ms or less |
| `standard` | 200 ms   | (0.2, 0, 0, 1) | Panel expand, tab change, segment                                                                                                                 |
| `emphasis` | 280 ms   | (0.2, 0, 0, 1) | Sheet in, page swipe settle                                                                                                                       |
| `exit`     | 160 ms   | (0.4, 0, 1, 1) | Dismiss                                                                                                                                           |
| `ring`     | 400 ms   | (0.2, 0, 0, 1) | Ring arc growth after a logged set                                                                                                                |

- No animation blocks input. Motion on input paths is 150 ms or less (architecture §14.1).
- Number changes in the editor are instant.
- Nothing loops except the skeleton shimmer.

### 8.2 Reduce Motion and Reduce Transparency

| Setting                                                             | Behaviour                                                                                                                                                       |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reduce Motion                                                       | Transitions become 0 to 100 ms crossfades. Swipe paging still follows the finger but settles with a fade. Rings appear at their final value. The shimmer stops. |
| Reduce Transparency (iPhone) / `prefers-reduced-transparency` (web) | `glass` becomes `glassSolid`, and blur is off. Elevation stays.                                                                                                 |
| Increase Contrast                                                   | Edges use `edgeStrong` at double opacity, and `textSecondary` moves 10% toward `text`.                                                                          |

### 8.3 Gestures

- **Exercise swipe:** horizontal pan on the card body only, never on steppers, the step chip, input fields or the actions row.
  - It engages after more than 24 px of horizontal travel at more than 20° off vertical. Vertical scroll always wins.
  - Release past 35% of the width, or with velocity, to page.
  - Previous and Next stay available as VoiceOver actions, buttons on desktop and the All exercises sheet.

### 8.4 Haptics (iPhone)

| Event                                                                                                    | Haptic               |
| -------------------------------------------------------------------------------------------------------- | -------------------- |
| Set logged                                                                                               | light impact         |
| Workout finished, and a save that completes (the shipped `success` uses)                                 | success notification |
| A choice changes: paging snap, chips, segmented controls, chart scrubbing (the shipped `selection` uses) | selection            |
| Destructive confirm, and a failed save (the shipped `warning` uses)                                      | warning              |

These are the shipped categories (21e–21j), kept as they are. Decorative haptics are not added.

## 9. Accessibility

- **Contrast:** §2.4, checked in code and on every rendered board.
- **Touch targets:** at least 44, with no hit areas closer than 8 px.
- **VoiceOver and screen readers:**
  - labels on every control;
  - rings read "1 of 3 sets logged" and "86 percent of goal";
  - the Spotlight reads as one link, e.g. "Progress spotlight: Barbell Bench Press, estimated 1RM 228 pounds, up 18 since October 19. Progress: try 185 pounds today";
  - day cells read the weekday, date, planned session and "today".
- **Keyboard (web):**
  - every control is reachable;
  - the focus ring is 2 px `accent` with 2 px offset;
  - sidebar navigation works with the keyboard;
  - sheets trap focus and return it;
  - the workout supports ← → for Previous and Next while focus is not in a field.
- **Dynamic Type:** §3. Layouts reflow, not truncate.
- **Reduced motion and transparency:** §8.2.
- **Light and dark:** every screen is designed and reviewed in both, following the account's Appearance setting (system by default).

## 10. Platform adaptations

| Area           | Web                                                                    | iPhone                                                                |
| -------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Tab bar        | Custom glass bar under 768 px                                          | System `NativeTabs`                                                   |
| Header buttons | Custom capsules                                                        | Native stack header items                                             |
| Sheets         | Radix dialog as a bottom sheet / centred dialog                        | Native form sheet with detents                                        |
| Pickers        | Radix select / popover                                                 | Native menu or action sheet                                           |
| Number entry   | `inputmode="decimal"` / `numeric`                                      | Decimal / number pad with an accessory bar                            |
| Haptics        | None                                                                   | §8.4                                                                  |
| Charts         | Recharts                                                               | SVG (`react-native-svg`)                                              |
| Card gradient  | CSS linear-gradient                                                    | SVG gradient behind the card                                          |
| Glass          | `backdrop-filter`, with `@supports` and reduced-transparency fallbacks | System materials; custom floating elements use `glassSolid` plus edge |

## 11. Visual regression and screenshot comparison

- **References:** `assets/reference/`. Every UI slice lists the references its screens must match.
- **Web baselines:**
  - Playwright `toHaveScreenshot` over (a) the component gallery page, which runs only outside Production (A1), and (b) seeded screens from a disposable `overload-dev` account.
  - Widths 390, 768, 1024 and 1440, in light and dark.
  - Baselines are committed under `apps/web/e2e/visual/`.
  - A change that moves a baseline needs the new image reviewed against the reference, with the update in the same PR.
- **iPhone:**
  - simulator screenshots (`xcrun simctl io booted screenshot`) of the same states where the run can reach them;
  - otherwise the check is listed as unverified, with the exact manual steps for the owner.
- **Review:**
  - `overload-visual-review` compares each screen with its reference: structure, order, hierarchy, tokens, icons, words, states, and both themes.
  - Differences are fixed or recorded as Resolved Decisions; they are never silently accepted.

## 12. Native-build implications

The Expo fingerprint changes, so the app needs a new development build (no over-the-air update), when any of these change:

- the bundled fonts (Geist);
- native modules (`react-native-svg`);
- `app.config.ts`;
- the mobile `package.json` scripts.

**`tokens.ts` is a fingerprint input.** `app.config.ts` imports `packages/shared/src/design/tokens.ts` for the splash background, so any byte change to that file moves the runtime fingerprint (`apps/mobile/tests/fingerprint-inputs.test.ts` pins its hash; Pitch 21e RD-25). Until A1 changes that, every `tokens.ts` edit needs a new development build and a hash update. **A1 moves the colours `app.config.ts` reads into a small separate module** (the splash colours only), so later token changes in `tokens.ts` are plain JavaScript and travel by OTA. Colours added outside `tokens.ts` before then go in `status-colors.ts`, as before.

- **A1 ships a new staging development build.**
- Builds on older runtimes keep their last compatible OTA, so old installs keep working.
- The mobile API stays backward compatible.

## 13. Content and voice

- Plain, second person, present tense.
- The engine's wording is reused exactly: Progress, Deload, "Hold — trend flat", "Try X lb today (+5 lb)".
- No exclamation marks, no emoji, no motivational slogans.
- Numbers use "×" between weight and reps, and "lb".
- Dates are short ("Dec 3", "Mon, Dec 7").
- One greeting line on Today.
