# Shareable Progress Cards — Design Document

**Version:** 2.0 (Refinement R1, 2026-12-05: §16 supersedes the parts of §4, §6, and §15 it names)
**Pitch Source:** Overload — Pitch 28: Shareable Progress Cards (`pitch.md`)
**Focus:** Turning one reached goal or one logged set into a portrait image the lifter previews exactly, then shares from the iPhone or downloads on the web.

Read with `pitch.md`. **Refinement R1 (§16)** adds templates, video, camera capture, mandatory branding, and icon-led entry points, and wins wherever it disagrees with an earlier section. The web contract is `preview.tsx`. The card image itself (§4) is one specification drawn identically by both clients, and §15 is the native contract.

---

## 1. Vision

A lifter hit 315 × 1 or ground out a set they are proud of. This feature answers one question: **"Can I show this without screenshotting my whole log?"** They pick the result, see the exact image, choose what's on it, and hand it to the phone's share sheet. Nothing else about their training goes with it.

**North star: *a quiet card of one true number.*** The card is a calm, branded statement of a fact Overload already holds. It is never a poster, a brag, or a dashboard.

## 2. Design principles

### 1. One fact per card
A card shows one result: a reached goal, or one set. No workout totals, no other exercises, no e1RM, percentages, streaks, or "PR". If Overload does not already hold the fact, the card cannot say it.

### 2. What you see is the file
The preview is the rendered image itself, drawn by the same renderer that makes the export, at the same size. Nothing appears in the export that isn't in the preview, and nothing in the preview is left out of the export.

### 3. Private by default, visible by choice
Identity (display name, username) starts off. Every optional line has a labeled switch beside the preview, and switching it changes the preview at once. Turning a switch on never changes a profile or privacy setting.

### 4. Leave quietly, change nothing
Opening, customizing, cancelling, and sharing never write training data. Cancelling the share sheet is not an error. Closing the composer returns to the goal or workout exactly as it was.

### 5. Numbers lead, even on a photo
The result numeral is the largest element on every style. A photo background always sits under a fixed scrim, so the numbers stay legible on any photo.

## 3. Words

All copy lives in the shared package (one source for both clients).

| Key | Text |
| --- | --- |
| Goal entry action | Share achievement |
| Set entry action | Share a set |
| Composer title | Progress card |
| Set picker title | Choose a set |
| Set picker intro | Pick the set for your card. Only that set is shown. |
| Goal eyebrow (on card) | GOAL REACHED |
| Set eyebrow (on card) | LOGGED SET |
| Goal "achieved" line (on card) | Reached with {weight} lb × {reps} |
| Bodyweight line (on card) | Bodyweight |
| Goal date (meta line) | Reached {Mon D, YYYY} |
| Set date (meta line) | {Mon D, YYYY} |
| Style label | Style |
| Styles | Dark · Light · Photo |
| Section label | Show on card |
| Switches | Date · The set that reached it (goal only) · Display name · Username · Overload branding |
| Identity missing | Add a display name or username in your profile to put it on a card. |
| Export note | Only what's on the card is in the image. Once shared, it can't be taken back. |
| Share (iPhone) | Share |
| Download (web) | Download image |
| Share (web, where supported) | Share… |
| Choose photo | Choose photo |
| Change photo | Change photo |
| Preparing | Preparing the image… |
| Photo failed | Couldn't use that photo. Try another, or pick Dark or Light. |
| Photo permission | Overload can't open your photos. You can allow it in Settings, or use Dark or Light. |
| Render failed | Couldn't make the image. Try again. |
| Changed since opened | This set changed since you opened it. The card now shows the saved values. Check it, then share again. |
| Goal changed | This goal changed since you opened it. The card now shows the saved values. Check it, then share again. |
| Gone | This result isn't available anymore. |
| Not reached (direct visit) | This goal isn't reached yet. A card is available once it is. |
| Workout not finished (direct visit) | Finish this workout to make a card from its sets. |
| No sets | This workout has no saved sets. |
| Downloaded (web toast) | Image downloaded |

## 4. The card (one visual specification for both clients)

> All styling of the surrounding screens inherits from Overload's Tailwind and shadcn/ui theme and design system. This design doc only defines feature-specific usage, variants, and states. The card itself is an image drawn from the shipped tokens below. It is not a UI surface, so it uses the token values directly.

**Format.** One portrait image, **1080 × 1920 px (9:16)**, the story format. PNG for Dark and Light, and JPEG (high quality) for Photo, because a photo PNG is several times larger with no visible gain. There are no other sizes.

**Safe area.** Destination apps overlay their own chrome on the top and bottom of a story, so all content sits inside **y 240 to 1640** and **x 96 to 984** (96 px side margins). Nothing is drawn outside it except the background.

**Layout (px on the 1080 × 1920 canvas).**

```text
┌──────────────────────────────── 1080 ┐
│                                      │
│  ▣ Overload                 y≈260    │  ← branding (switch, default on)
│                                      │
│                                      │
│          (photo shows here)          │
│                                      │
│                                      │
│  GOAL REACHED               eyebrow  │  36px semibold, +0.12em, accent
│  Barbell Bench Press        name     │  72px semibold, ≤3 lines, shrinks to 56
│                                      │
│  315 lb × 1                 result   │  168px semibold tabular, tight;
│                                      │  shrinks to fit one line
│  Reached with 320 lb × 1    second   │  44px medium, muted (optional)
│  ──────────────────────────          │  2px divider (only if a meta line)
│  Reached Nov 30, 2026 · @troy  meta  │  36px regular, muted, 1 line, ellipsis
│                             y≈1640   │
└──────────────────────────────── 1920 ┘
```

- The content block is **bottom-anchored** at the safe-area floor, so a photo keeps its top two-thirds visible and Dark and Light read as a calm, branded card.
- **Branding** is the shipped lockup: the existing mark image (unchanged) at 64 px, with "Overload" in Inter semibold at 44 px, top-left at the safe-area top. Off removes it entirely. Branding is never a watermark and never the only thing on the card.
- **Exercise name** wraps on word boundaries up to 3 lines at 72 px. If it still doesn't fit, the size steps down by 4 px to 56 px. At 56 px a longer name ellipsizes the last line. The name is never clipped mid-glyph or drawn outside the safe area.
- **Result** stays on one line: it shrinks from 168 px, in steps, until it fits 888 px wide. The minimum, 96 px, fits "9,999.99 lb × 99".
- **Meta line** joins the selected parts with " · " in this order: date, display name, @username. It ellipsizes at 888 px. With no parts selected, the divider and meta line are not drawn.
- **Typeface:** Inter (regular, medium, semibold) on both clients. Numbers use tabular figures.

**Content by card type.**

| Line | Goal card | Set card |
| --- | --- | --- |
| Eyebrow | GOAL REACHED | LOGGED SET |
| Name | Exercise name as recorded (archived exercises keep their name) | Exercise performed, as recorded (a swap shows what was done) |
| Result | Goal target: `315 lb × 1` | `225 lb × 5`; a bodyweight set: `12 reps` |
| Second line | `Reached with 320 lb × 1` (switch, default on; absent when no qualifying set reaches the target anymore) | `Bodyweight` for a bodyweight set; otherwise none |
| Date | `Reached Nov 30, 2026` (the completion date) | `Nov 30, 2026` (the workout's date) |

Units are pounds, written "lb", formatted exactly as the app formats weights (up to two decimals, no trailing zeros). A weighted bodyweight set (for example a weighted pull-up) shows its recorded load like any other set. Nothing on either card says "PR", "record", "best", "%", or "e1RM".

**Styles.**

| Style | Background | Text | Muted | Eyebrow | Divider |
| --- | --- | --- | --- | --- | --- |
| Dark | `#0b0b0c` with a faint `#141416` panel glow behind the content block (a soft vertical gradient, not a shape) | `#f2f2f3` | `#a1a1a8` | `#2f7bff` | `#26262a` |
| Light | `#f7f7f8` with a `#ffffff` gradient behind the content block | `#0e0e10` | `#5f5f68` | `#0159fd` | `#e4e4e8` |
| Photo | The photo cover-fit and centered, then a full scrim of black at 30 %, deepening to 78 % over the bottom 55 % | `#ffffff` | white at 78 % | white at 88 % | white at 24 % |

These are the shipped `globals.css` and native-token values. The Photo style keeps the brand mark in its own blue and the wordmark white. There are no other colors and no status colors (progress and deload) on cards.

**Photo handling.** The photo fills the card (cover, centered). There is no pan, zoom, crop, filter, or second photo: the composer is not an editor. The photo is decoded on the device, drawn, and forgotten. It is never uploaded, never saved to the account, and gone when the composer closes. Re-encoding the image drops its location and camera metadata.

**Accessible text.** Each rendered card also produces a plain-text summary of exactly what it shows, in drawing order, used as the preview's accessible label. For example: "Progress card. Goal reached. Barbell Bench Press. 315 pounds, 1 rep. Reached with 320 pounds, 1 rep. Reached November 30, 2026. Overload." Hidden lines are not spoken.

## 5. Information architecture

```text
Goals ─ goal (reached) ──[Share achievement]──▶ Composer (goal)
History ─ finished workout ──[Share a set]──▶ Choose a set ─▶ Composer (set)

Composer: preview · Style (Dark | Light | Photo) · Show on card switches
          · [Share] (iPhone) / [Download image] (+ [Share…]) (web)
          · Close returns to where it was opened
```

There is no Cards tab, no gallery, no history of cards, and no entry from Friends or People. Wing-It workouts are finished workouts in History like any other, so they get the same "Share a set".

## 6. Screen specifications (web)

### Screen W1: Goal detail, reached (`/goals/{goalId}`), changed

**Purpose:** Offer the card exactly where a reached goal is shown.

- A goal whose outcome is "Reached" (the existing completed state) shows a **Share achievement** button: `Button variant="outline"` with the lucide `Share2` icon, under the target line and above "Exercise history ›".
- If the "Set a new goal" thumb action is present, it stays the primary action.
- Active goals and manually archived goals show nothing new. Not even a disabled control appears, so an unreached goal is never framed as achieved.
- The existing "Goal reached" card (shown until dismissed) is unchanged. It does not open the composer, and nothing opens the composer by itself.

### Screen W2: Logged workout (`/history/{loggedSessionId}`), changed

**Purpose:** Offer a set card from a finished workout.

- A **finished** workout with at least one saved set shows **Share a set** (`Button variant="outline"`, `ImageIcon`), next to the existing Pitch 27 "Share workout" action. Both are outline and the same size. Neither is primary.
- An in-progress workout, and a finished one with no saved sets, show nothing.

### Screen W3: Choose a set (`/cards/workout/{loggedSessionId}`)

**Purpose:** Pick the one set the card will show.

```text
┌────────────────────────────────────┐
│ ‹ Push Day 1                       │
│ Choose a set                       │
│ Pick the set for your card. Only   │
│ that set is shown.                 │
│                                    │
│ Barbell Bench Press                │
│ ┌────────────────────────────────┐ │
│ │ Set 1        225 lb × 5      › │ │
│ │ Set 2        225 lb × 5      › │ │
│ │ Set 3        225 lb × 4      › │ │
│ └────────────────────────────────┘ │
│ Pullup                             │
│ ┌────────────────────────────────┐ │
│ │ Set 1        12 reps         › │ │
│ └────────────────────────────────┘ │
└────────────────────────────────────┘
```

- Groups by exercise in workout order, with set rows in set order. A row is a full-width link (min-height 44 px) to W4.
- The value uses tabular numerals.
- An exercise with no saved sets is not listed. RIR, gym, plan, and tags are not shown here, because the card can't contain them.
- **Back** goes to `/history/{id}` ("‹ {session name}", or "‹ Workout" for Wing-It).
- **Empty:** the "No sets" sentence and a back link.
- **Not finished:** the "Workout not finished" sentence and a link back.
- **Missing or another account's id:** the app's not-found page.

### Screen W4: Composer (`/cards/goal/{goalId}` and `/cards/set/{loggedSetId}`)

**Purpose:** Choose what the card shows, see the exact image, and download it.

```text
base (<768px)                         md+ (≥768px)
┌──────────────────────────┐          ┌───────────────────────────────────────────┐
│ ‹ Goal  /  ‹ Choose a set│          │ ‹ Goal                                    │
│ Progress card            │          │ Progress card                             │
│ ┌──────────┐             │          │ ┌──────────┐   Style                      │
│ │          │  preview,   │          │ │          │   [ Dark | Light | Photo ]   │
│ │  CARD    │  9:16,      │          │ │  CARD    │                              │
│ │ (canvas) │  max-h 60vh │          │ │ (canvas) │   Show on card               │
│ │          │             │          │ │          │   Date              (●)      │
│ └──────────┘             │          │ │          │   Set that reached it (●)    │
│ Style                    │          │ │          │   Display name      ( )      │
│ [ Dark | Light | Photo ] │          │ │          │   Username          ( )      │
│ Show on card             │          │ └──────────┘   Overload branding (●)      │
│  Date               (●)  │          │   sticky         Only what's on the card… │
│  Display name       ( )  │          │                  [Download image] [Share…]│
│  Username           ( )  │          └───────────────────────────────────────────┘
│  Overload branding  (●)  │
│ Only what's on the card… │
├──────────────────────────┤
│ [ Download image ][Share…]│  ← fixed thumb bar
└──────────────────────────┘
```

| Element | Component / styling | Behavior |
| --- | --- | --- |
| Back link | existing `BackLink` | Goal: → `/goals/{id}`. Set: → `/cards/workout/{loggedSessionId}` ("‹ Choose a set"). |
| Title | `h1 text-lg font-semibold` "Progress card" | — |
| Preview | the card canvas, CSS-scaled; `rounded-xl border border-border` wrapper; `role="img"` with the §4 accessible summary as `aria-label` | Redraws on every control change. While fonts or the photo load: a `Skeleton` of the same 9:16 box. |
| Style | shadcn `ToggleGroup type="single"` with three items (Dark, Light, Photo) | Photo opens the file chooser (`accept="image/*"`). If the chooser is cancelled, the selection reverts to the previous style. |
| Choose / Change photo | `Button variant="link"` under Style, only while Photo is selected | Re-opens the chooser. |
| Show on card | `Switch` rows with `Label`, min-height 44 px | Defaults: Date on; "The set that reached it" on (goal only, shown only when an achieved set exists); Display name off; Username off; Overload branding on. A field the profile doesn't have is not listed. If neither exists, the "Identity missing" sentence replaces those two rows. |
| Export note | `text-xs text-muted-foreground` | Always visible above the actions. |
| Download image | `Button` (primary, `Download` icon), full width on base | Refreshes the source, then downloads `overload-{goal\|set}-{yyyy-mm-dd}.png` (or `.jpg` for Photo). The filename carries only the date, never a name or id. Disabled with "Preparing the image…" while working. |
| Share… | `Button variant="outline"`, shown only when the browser can share image files | Same refresh, then opens the browser's share sheet with the image. Cancelling is silent. Download stays available. |

**Validation and freshness.** Before every download or share, the composer re-reads the source:
- **Unchanged:** export proceeds.
- **Changed** (edited set, renamed custom exercise, changed profile name): the preview redraws with the new values, nothing exports, and an `Alert` shows the "Changed since opened" text. The next press exports.
- **Gone:** the composer is replaced by the "Gone" sentence with the back link.

**Loading.** The server renders the page with the source. The canvas draws once the font is ready. Until then, the 9:16 `Skeleton` holds the preview, and the actions are disabled.

**Errors.**
- **Render or download failure:** an inline `Alert` with the "Render failed" text and a **Try again** button. The selections are kept.
- **Unreadable photo:** an inline "Photo failed" message, and the style returns to the previous one.

None of these write anything.

**Behavior.**
- A successful download shows the toast "Image downloaded" (success, 4 s).
- A successful share shows nothing extra.
- Focus stays on the pressed button.
- Escape does nothing special (this is a page, not a dialog).

## 7. Navigation flows

```text
Goals ▸ goal (reached) ─[Share achievement]→ Composer(goal) ─[Download]→ file
                                              └─ ‹ Goal → back, unchanged
History ▸ workout (finished) ─[Share a set]→ Choose a set ─(row)→ Composer(set)
                                              └─ ‹ Choose a set → pick another
```

Web uses full pages with real URLs. Refresh keeps the source, and the selections reset to their defaults, because they are not stored anywhere. The iPhone opens the composer as a modal sheet over the current tab (§15). Closing it returns to the same goal or workout.

## 8. Interaction specifications

**Keyboard (web).**
- Tab order: back link → style toggle (arrow keys move within it) → photo link → switches (Space toggles) → Download → Share….
- Every control has a visible focus ring.

**Loading.** The preview keeps its 9:16 box from the first paint, so nothing jumps. Controls render immediately, and the export actions stay disabled until the first draw.

**Errors.** Plain, inline, with a retry. A failure never discards the selections or the photo, and never writes data.

**Notifications.** Web: "Image downloaded" (success, 4 s). iPhone: a success haptic after the share sheet reports a completed share. Nothing happens on a cancel.

**Destructive actions.** None. The composer has nothing to confirm.

## 9. Responsive behavior

| Breakpoint | Behavior |
| --- | --- |
| base | Single column. The preview is centered at up to 60vh tall (so a 9:16 card stays fully visible above the controls), then the controls. The actions sit in the fixed bottom bar (`ThumbAction` pattern from Goal detail). |
| `sm` | Same, with a wider column. |
| `md`+ | Two columns: the preview on the left (sticky, max-height `calc(100vh - 8rem)`) and the controls with inline actions on the right. |
| `lg` | Centered within the app's max width. The preview grows no larger than 480 px wide. |

Every action is available at every width.

## 10. Component inventory

| Component | Location | New / reused | Notes |
| --- | --- | --- | --- |
| Card renderer | shared package | new | Draws §4 onto a 2D canvas. Both clients run the same code. |
| Card content model | shared package | new | The selected lines, the accessible summary, defaults, and words. |
| `ProgressCardComposer` | web `components/cards` | new | Client island: canvas, controls, export. |
| `CardSetPicker` | web page + native screen | new | Grouped set list. |
| Share achievement / Share a set buttons | web goal + history pages; native GoalScreen + LoggedWorkoutScreen | new | Conditional on reached / finished. |
| `ToggleGroup`, `Switch`, `Alert`, `Skeleton`, `Button` | shadcn | reused | — |
| Native `ProgressCardScreen` | `apps/mobile/src/cards` | new | Modal; hosts the renderer and the share sheet. |
| `GroupedList`, `ListRow`, `SegmentedControl`, `Button`, `Banner`, `SkeletonCard`, `LoadErrorState`, `StateView`; RN `Switch` rows as in My profile | native ui | reused | — |

## 11. Accessibility, privacy, and data sensitivity

**Accessibility.**
- Every control has a name.
- The preview exposes the full text of what the card shows (§4) as one image label. On the iPhone, the preview is a single VoiceOver element.
- Switch rows are 44 px or taller, and their labels say exactly what appears.
- Contrast:
  - Dark, Light, and the scrimmed Photo text meet WCAG AA at their sizes. The muted meta line on Photo is at least 4.5:1 over the 78 % scrim.
  - The eyebrow accent passes for large text in both themes.
- Dynamic Type and browser zoom scale the controls. The card image itself has a fixed design, like any image.
- Reduce Motion: no animation anywhere in the feature.

**Privacy.**
- **The defaults are the minimum.** The result, its essential labels, the date, and the Overload mark appear by default. Display name and username are off. These switches never touch the profile, discoverability, or incoming-share settings.
- **The card never contains:** email, first or last name (the display name is the separate public field the lifter typed in 27B), account or record ids, gym names or locations, RIR, plan, block, or session names, other sets or exercises, tags, goals other than this one, or anyone else's data.
- **File names** carry only the card type and date.
- **Photos never leave the device.** They are not uploaded, stored, or cached after the composer closes, and their metadata is dropped by re-encoding.
- **No link or code** is created: the card is a static picture. The export note says plainly that it can't be taken back.
- Nothing is shared automatically. No friend is notified. No feed exists.

## 12. Out of scope

**Deferred:**
- more formats or sizes;
- photo positioning or zoom;
- remembered card choices;
- re-enabling "Save Image" in the iPhone share sheet (needs a photo-library-add permission in a new native build; see §15);
- cards for cardio, records, or streaks.

**Permanent non-goals:**
- social feeds, following, comments, likes, or leaderboards;
- posting through any social network's API;
- AI captions or images;
- program generation or coaching;
- ads.

Also out: any card claiming a PR, e1RM, percentage, or improvement, and any stored card, photo, or card setting.

## 13. User guidance

- **Tour.** No step. Both entry points are contextual buttons on screens the lifter is already reading (a reached goal, a finished workout). A step would anchor to a control that most accounts don't have yet, because few goals are reached. The tour's existing steps are unchanged.
- **Release note:** title "Progress cards". Body: "Turn a reached goal or a set you're proud of into an image for your story. Open a reached goal or a finished workout and choose Share achievement or Share a set. You pick what's on it; your name stays off unless you add it." It is significant (it shows in the What's New modal), because it is a new capability on both clients.

## 14. Plan placement and client scope

**Plan placement: Free.** There is no capability, no locked state, and no upgrade note. A Free account and a Pro account see the same thing.

**Client scope: both.**

| Surface | Shared logic | API | Web UI | Mobile UI | Reason |
| --- | --- | --- | --- | --- | --- |
| Card source (goal, set, workout's sets) | DTO types and words | read-only, account-scoped GETs | server-rendered pages | API client | One server answer for what a card may show |
| Card drawing | renderer, layout, styles, accessible summary | none (drawn on device) | canvas in the page | the same renderer in an on-device web view | Identical output, no upload |
| Export | file name and format rule | none | download, plus browser share | iOS share sheet | Platform-native export |
| Entry actions | eligibility comes from the source | existing reads | goal and history pages | goal and logged-workout screens | Contextual entry only |

## 15. Mobile design

The native composer follows `overload-mobile-ui`, the shared `ui` components, and the dark-mode chore's rules (`primaryText` for text actions, `headerActions` for header items, no per-screen colors).

### M1. Entry buttons

**Goal (`GoalScreen`, reached goals only).**
- A secondary `Button` labeled **Share achievement**, with the hint "Makes an image of this goal to share", under the target.
- If "Set a new goal" is present, it stays primary.
- Active and manually archived goals show nothing new.

**Logged workout (`LoggedWorkoutScreen`, finished with at least one saved set).**
- A secondary `Button` labeled **Share a set** (hint "Makes an image of one set to share"), directly under the existing "Share workout" button.
- The set rows still open Edit set. The card isn't a per-row swipe, so the existing correction path is untouched.

### M2. Choose a set (modal, first step of the set flow)

The modal stack is presented over the current tab, with a native header: **Cancel** on the left (closes the modal) and the title "Choose a set".

```text
┌────────────────────────────┐
│ Cancel     Choose a set    │
├────────────────────────────┤
│ Pick the set for your card.│
│ Only that set is shown.    │
│ BARBELL BENCH PRESS        │
│ ┌────────────────────────┐ │
│ │ Set 1   225 lb × 5   › │ │
│ │ Set 2   225 lb × 5   › │ │
│ └────────────────────────┘ │
│ PULLUP                     │
│ ┌────────────────────────┐ │
│ │ Set 1   12 reps      › │ │
│ └────────────────────────┘ │
└────────────────────────────┘
```

- `GroupedList` per exercise, with `ListRow` (title "Set N", value as on the card, chevron). Tapping a row pushes M3 within the modal.
- **Loading:** `SkeletonCard`.
- **Error:** `LoadErrorState` with retry.
- **Empty:** `StateView` with the "No sets" text and a Close action.
- **Not finished:** the "Workout not finished" text with Close.

### M3. Composer (modal)

The header shows **Cancel** on the left (the goal flow), or the system back (the set flow, returning to M2), with the title "Progress card".

```text
┌────────────────────────────┐
│ Cancel    Progress card    │
├────────────────────────────┤
│        ┌──────────┐        │
│        │          │        │  preview: the rendered card,
│        │   CARD   │        │  width = min(62% screen, 280pt),
│        │          │        │  9:16, radius.xl, hairline border
│        └──────────┘        │
│ STYLE                      │
│ [ Dark | Light | Photo ]   │  SegmentedControl (shared ui)
│ Change photo               │  text button, Photo only
│ SHOW ON CARD               │
│ ┌────────────────────────┐ │
│ │ Date               (●) │ │  ListRow + Switch
│ │ Set that reached it(●) │ │  (goal, if available)
│ │ Display name       ( ) │ │
│ │ Username           ( ) │ │
│ │ Overload branding  (●) │ │
│ └────────────────────────┘ │
│ Only what's on the card is │
│ in the image. Once shared, │
│ it can't be taken back.    │
├────────────────────────────┤
│ [          Share         ] │  primary, pinned above the
└────────────────────────────┘  home indicator (safe area)
```

**Patterns.**
- **Style choice** uses the app's own `SegmentedControl` (`apps/mobile/src/ui`, built in JS like iOS's control; no new native module), matching the web toggle group.
- **Switches** are RN `Switch` in `ListRow`s.
- **Share** is the shared primary `Button`, pinned at the bottom for one-handed reach.
- **Haptics:** light on a style change, and success after a completed share.

**Photo.**
- Choosing Photo opens the system photo picker. It shows only the photos the lifter picks, so no library-wide permission prompt is expected.
- Cancelling the picker returns the chip to the previous style.
- A denied permission (older iOS settings) shows the "Photo permission" banner, and Dark and Light keep working.
- A picker that isn't available in the installed build hides the Photo chip and adds nothing else.

**Preview.**
- The preview is the card drawn by the shared renderer on the device, so it is pixel-identical to what Share sends.
- It is one VoiceOver element whose label is the accessible summary (§4). The drawing surface itself is hidden from VoiceOver and takes no touches.
- While drawing, the preview box shows a `Skeleton` of the same 9:16 shape.

**Share.**
- Pressing Share re-reads the source (§6 freshness rules, same words), turns the current drawing into an image file in the app's temporary folder, and opens the iOS share sheet.
- Destinations are whatever iOS offers for an image: Messages, AirDrop, Instagram, Save to Files, and others. Overload makes no promise about how an app crops or places it.
- **Cancel** (dismissing the sheet) is silent and changes nothing.
- **Complete:** a success haptic. The composer stays open, so the lifter can share again or close.
- The temporary file is deleted when the composer closes, and any leftovers are swept on the next open.
- **"Save Image" is not offered in this build.** iOS requires a photo-library-add permission string for it, and adding one needs a new native build. "Save to Files" remains, and Instagram receives the image directly. The next native build adds the permission and re-enables Save Image (runbook, owner note).

**States.**

| State | Treatment |
| --- | --- |
| Loading the source | `SkeletonCard` in place of the preview and controls |
| Load failed | `LoadErrorState` ("This goal" or "This set") with retry and Close |
| Goal not reached (direct link) | `StateView`: the "Not reached" text, with Close |
| Gone | `StateView`: the "Gone" text, with Close |
| Preparing | the Share button shows its loading state and "Preparing the image…"; the controls are disabled |
| Render failed | a `Banner` with the "Render failed" text and a retry; the selections are kept |
| Changed since opened | a `Banner` with the "Changed" text; the preview redraws; Share stays enabled |
| Unreachable | the shared unreachable treatment (online-only); the selections are kept |

**How it differs from the web.**
- It is a modal stack, not pages, because the composer is a short task that returns to where it started.
- The export is the iOS share sheet, not a download.
- Both clients use the same renderer, card, words, and defaults.

---

## 16. Refinement R1: templates, video, camera, and icon-led entry points (2026-12-05)

The owner approved this refinement after the first version worked on a real iPhone, including photo backgrounds and Instagram Stories. Everything in §1–§15 still holds unless this section says otherwise. Data accuracy, privacy, and "nothing stored, nothing uploaded" are unchanged.

**North star, refined:** *the card is the screen.* The composer is a visual tool, not a settings form. The lifter swipes between designs, picks a background, taps a few details, and shares.

### 16.1 What changes, at a glance

| Area | Before | After |
| --- | --- | --- |
| History entry | Two large text buttons ("Share workout structure", "Share a set") | One **share icon** in the header opens a short menu with both actions. A single set can also be shared from that set (§16.2). |
| Goal entry | A large "Share achievement" button | A **share icon** in the header (iPhone) or beside the title (web). |
| Layouts | One | **Three templates**: Classic, Spotlight, Panel (§16.4) |
| Background | Style: Dark, Light, Photo | **Background**: Dark, Light, Photo, **Video** (§16.5) |
| Branding | A switch, on by default | **Always on**, part of every template, no switch (§16.6) |
| Media (iPhone) | Pick a photo | **Take a photo or video**, or **choose a photo or video** (§16.5) |
| Output | PNG, or JPEG for a photo | Also a **playable MP4** for a video background (§16.7) |
| Details | A list of switches | Compact **toggle chips** |
| Save Image (iPhone) | Excluded from the share sheet | **Offered** (Save Image or Save Video), with the new native build |

### 16.2 Entry points

**iPhone, logged workout (finished, with at least one saved set).** The two buttons are removed. A share icon (`square.and.arrow.up`, accessibility label "Share") sits at the right of the navigation bar. Tapping it opens the native action sheet:

```text
┌──────────────────────────────┐
│  Share workout structure     │  → Pitch 27 share (unchanged)
│  Share a set as a card       │  → Choose a set (M2)
├──────────────────────────────┤
│  Cancel                      │
└──────────────────────────────┘
```

**iPhone, the selected set.** Tapping a set row still opens Edit set, which is unchanged for corrections. For a set of a **finished** workout opened from History, Edit set gains one quiet row below the fields: **Share as card**, with the share icon and a chevron. It opens the composer straight on that set, with no picker step. An in-progress workout shows no such row.

**iPhone, reached goal.** The large button is removed. A share icon in the navigation bar ("Share achievement") opens the composer.

**Web, logged workout.** The two outline buttons become one icon button (lucide `Share`, `aria-label="Share"`, ghost, 36 px) at the right of the header line. It opens a shadcn `DropdownMenu` with **Share workout structure** and **Share a set as a card**. Each set row of a finished workout gains a small ghost icon button (lucide `Image`, `aria-label="Make a card of set 2"`) beside Edit, which opens the composer on that set.

**Web, reached goal.** "Share achievement" becomes a compact outline button with the share icon beside the goal title (`size="sm"`), with the same words.

Nothing else on these screens changes, and nothing else in the app gains a share control.

### 16.3 The composer

**iPhone (modal, title "Progress card").**

```text
┌──────────────────────────────┐
│ Cancel     Progress card     │
├──────────────────────────────┤
│   ‹ ┌──────────────────┐ ›   │  the card, as large as fits
│     │                  │     │  (≈ 70 % of the screen height
│     │   LIVE PREVIEW   │     │  on a 6.1" phone); swipe left
│     │  (video plays)   │     │  or right to change template
│     └──────────────────┘     │
│        ●  ○  ○   Classic     │  page dots + template name
│                              │
│ [Dark] [Light] [▣ Photo/Vid] │  background chips (one row)
│ [✓ Date] [✓ Reached with]    │  detail chips (wrap)
│ [ Display name ] [ Username ]│
├──────────────────────────────┤
│ [ ⬆  Share                 ] │  primary, pinned
└──────────────────────────────┘
```

- **Template carousel.** The preview is a horizontal pager with one page per template. Neighbouring templates slide in as snapshots, and the page that settles redraws live, video included. Page dots and the template name sit under it. VoiceOver reads the preview as an adjustable element: "Template, Classic, 1 of 3. Swipe up or down to change", followed by the card summary. Haptic: selection tick on each settled change.
- **Background chips**: Dark, Light, and a media chip. With no media yet, the media chip reads "Photo or video" with a `photo.on.rectangle` icon. Once media is chosen, it shows a small thumbnail (a photo) or a `video` glyph with the clip length ("0:24"). Tapping the media chip opens the media menu when no media is chosen or when it is already the background; otherwise it makes the chosen media the background.
- **Media menu** (native action sheet): **Take Photo or Video**, **Choose from Library**, **Remove Photo or Video** (only when media is set), and **Cancel**.
- **Detail chips** are toggle pills with a checkmark when on: Date; Reached with (goal cards, when available); Display name; Username (each only when the profile has it). The identity chips start **off**. When neither identity is on the profile, the hint from §3 appears below the chips.
- **Share** is the primary button. With a video background it reads "Share video".
- **Dynamic Type**: chips wrap to more lines, and the preview shrinks to keep Share on screen. Every chip is at least 44 pt tall.

**Web (`/cards/goal/…`, `/cards/set/…`).**

```text
┌────────────────────────────────────────────────────────────┐
│ ‹ Back                                Progress card         │
│ ┌──────────────┐   TEMPLATE                                 │
│ │              │   [▯ Classic] [▯ Spotlight] [▯ Panel]      │  live mini cards
│ │   PREVIEW    │   BACKGROUND                                │
│ │ (video plays)│   [Dark] [Light] [Photo or video…]         │
│ │              │   DETAILS                                   │
│ │              │   [✓ Date] [✓ Reached with] [Name] [@user]  │
│ └──────────────┘   [ ⬆ Share… ]  [ ⤓ Download ]             │
└────────────────────────────────────────────────────────────┘
```

- Below `md`, the preview sits on top and the template tiles scroll horizontally with scroll snap.
- The template tiles are a `radiogroup`: arrow keys move between them, and each tile is a live mini render with its name under it.
- Background is a `ToggleGroup` (Dark, Light) plus a "Photo or video…" button that opens the file picker (`accept="image/*,video/*"`). On a phone browser, the browser itself offers its camera.
- Details are toggle buttons (`aria-pressed`).
- Download reads "Download image" or "Download video".

### 16.4 Templates

Three layouts, each on the 1080 × 1920 canvas within the same safe area (x 96–984, y 240–1640), using the same lines and the same type family. They differ in composition, hierarchy, and treatment, not just color.

```text
 CLASSIC                    SPOTLIGHT (broadcast)      PANEL
┌──────────────┐           ┌──────────────┐           ┌──────────────┐
│▣ Overload    │           │▣ Overload [TRAINING HL]│ │              │
│              │           │━━━──────────────│        │  (photo or   │
│              │           │   (photo or  //│         │   video is   │
│              │           │   video seen  //         │   the hero)  │
│ GOAL REACHED │           │█LOGGED SET   ◣│           │┌────────────┐│
│ Barbell Bench│           │█LEG PRESS   ◣ │           ││GOAL REACHED││
│ 315 lb × 1   │           │┃WEIGHT  │REPS │          ││Barbell Ben…││
│ Reached with…│           │┃310 lb  │ 11  │          ││315 lb × 1  ││
│ ──────────── │           │┃────────┴──── │          ││Reached with││
│ Reached Nov… │           │Dec 3, 2026 ///│           ││──────▣ Over││
└──────────────┘           └──────────────┘           └┴────────────┴┘
```

1. **Classic**, the shipped layout: left-aligned, bottom-anchored text block, and the lockup at the top left. Calm and editorial.
2. **Spotlight** (revised 2026-12-05, OVE-305, RD-51): a modern sports-broadcast scoreboard, detailed in §16.4.1. A header with the lockup and a **TRAINING HIGHLIGHT** tag, the middle of the card left open for the photo or video, and at the bottom a blue title slab with the exercise in capitals on a scoreboard that sets **WEIGHT** and **REPS** side by side with a divider. The footer holds the date and a small accent graphic. It replaces the earlier centered big-number layout.
3. **Panel**: a rounded panel (radius 48) across the safe width at the bottom holds all the text. The lockup is inside the panel's footer, right-aligned beside the meta, so the top of the card is left clear for the lifter's photo or video. Panel fill: Dark `#141416`, Light `#ffffff` with a `#e4e4e8` hairline, media black at 62 %.

Every template draws every line `cardLines` gives and nothing else. Name wrapping, result shrinking, and ellipsis rules are as in §4, applied to each template's text width.

#### 16.4.1 Spotlight, the broadcast scoreboard (OVE-305)

A fixed layout on the shared canvas, the same on every background, with no image analysis. Positions are canvas pixels (1080 × 1920); everything sits in the safe area.

| Part | Treatment |
| --- | --- |
| **Header** (y 240) | The lockup at 0.66 × at the top left. A **TRAINING HIGHLIGHT** tag right-aligned to x 984: white Inter semibold 22 px, tracked 0.12 em, on a solid `#0159fd` box (36 px tall). Under both, 26 px below the lockup: an **accent rule**, a 96 × 5 px accent segment, then a 2 px hairline to the right edge. |
| **Middle** | Left open. On Photo and Video the frame shows through. On Dark and Light, three faint diagonal bands in the accent (7 % on Dark, 6 % on Light) sit in the empty space. |
| **Title slab** | A solid `#0159fd` box, its right end cut at an angle (32 px), sitting on the scoreboard's top edge. It holds the eyebrow ("LOGGED SET", "GOAL REACHED"; white 90 %, 22 px, tracked) and then the **exercise name in capitals** (white, Inter semibold 44 px, stepping to 32 px; up to 3 lines; wrapping as in §4). At least 360 px wide, growing to the name, never past the safe width. |
| **Scoreboard** | A 640 px lower-third at the left of the safe area, 32 px padding, a 5 px accent spine on its left edge. Fill: Dark `#141416`, Light `#ffffff` with a `#e4e4e8` hairline edge, Photo and Video `rgba(10, 12, 16, 0.74)` (translucent). Two areas side by side, WEIGHT (58 %) and REPS, split by a 2 px divider. Each has a small tracked label (22 px, muted) over its figure. The figures share one size, 128 px stepping down by 4 to 64 px until both fit, on one baseline, tabular. The unit sits beside the weight on the **same baseline** at 0.34 × (never under 22 px): "310 lb". |
| **Second line** | Under a hairline inside the board, 28 px medium, muted: "Reached with 320 lb × 1" on a goal. |
| **Footer** (bottom 1640) | The meta line at the left (the optional date, display name, and username; 28 px, muted; ellipsized). At the right, three slanted accent bars (100 %, 60 %, 30 %), 12 × 28 px. |

**Values.** The board shows exactly what the result line says, split: weight in pounds and reps for a weighted set; the target weight and reps for a goal (how it was reached is the second line). A **bodyweight** set shows **LOAD · Bodyweight** in the first area (the word set smaller, fitted to the area) and **REPS** in the second, so "Bodyweight" appears once. Overload records pounds only, so the unit is always "lb" (RD-54).

**Color and contrast.** White on `#0159fd` is 5.5 : 1 (the tag and the name); the eyebrow at 90 % white is 4.7 : 1. Dark text on Light's white board and light text on the Dark board follow the shipped palette. On media, the scoreboard (74 % dark) and the slab carry the text, and the top and bottom fades keep the header and footer readable on any frame.

#### 16.4.2 Compact overlays (owner review on iPhone, 2026-12-05, OVE-306, RD-55)

The owner approved all three designs on a real iPhone with a photo, but the overlays covered too much of it. Each template keeps its composition and shrinks inside the unchanged 1080 × 1920 canvas, so the photo or video is the focus.

| Template | R1 | Compact |
| --- | --- | --- |
| **Classic** | Lockup 1 ×; eyebrow 36; name 72 → 56; result 168 → 96; second 44; meta 36 | Lockup 0.8 ×; eyebrow 26; name 52 → 40; result 120 → 64; second 32; meta 28 (about 28 % smaller; the block is about 28 % shorter) |
| **Spotlight** | Slab name 64 → 44; board the full safe width, figures 192 → 88; labels 28 | Slab name 44 → 32; board a 640 px lower-third, figures 128 → 64; labels 22 (heading and board about a third smaller) |
| **Panel** | Padding 56, radius 48; eyebrow 32; name 60 → 48; result 136 → 80; second 40; meta 32; lockup 0.7 × | Padding 40, radius 36; eyebrow 24; name 42 → 34; result 96 → 56; second 28; meta 24; lockup 0.55 × (the panel about 30 % shorter, same bottom placement and width) |

**Less darkening.** On Photo and Video the full-card scrim is now a whisper (8 % for Classic and Spotlight, 6 % for Panel). Classic darkens only from 200 px above its text block to the bottom (58 % at the block, 70 % at the floor). Spotlight fades from 160 px above its slab to 66 % by the footer, because its slab and board carry their own text. Panel's panel carries everything, so nothing else is darkened. Classic and Spotlight keep a short top fade behind the lockup: 55 % held through the lockup band (to y 330), then clear by y 460, so the white wordmark stays above 3 : 1 on a white frame.

**Legibility.** No text is smaller than 22 px on the canvas (about 8 pt on a full-screen story). Long names still wrap to three lines and ellipsize; 9999.99 lb still fits in every template by stepping down; the date, identity, and lockup are unchanged in behavior.

**How it differs.** Classic is an editorial left-aligned text block with the lockup alone at the top. Panel is one rounded card holding everything with the lockup inside. Spotlight is the only one with a header bar, a title slab, labeled stat areas, and a footer graphic. It does not reuse the earlier centered big number, and it is not a bottom-aligned poster.

### 16.5 Backgrounds and media

| Background | Treatment |
| --- | --- |
| Dark, Light | As in §4 |
| Photo | Cover, centered, with the template's scrim (below) |
| Video | The same cover and scrim, every frame, plus the live overlay. On the iPhone the preview plays the clip (muted, looping its first 30 s) behind the overlay; the web preview does the same on its canvas. |

**Scrims for media** keep every line and the brand readable on any frame:
Compact (§16.4.2, RD-55):
- **Classic:** 8 % black over the whole card; a **top fade** behind the lockup, 55 % black held to y 330, then clear by y 460; and a bottom fade from clear 200 px above the text block to 58 % at the block and 70 % at the floor.
- **Spotlight:** 8 % over the whole card; the same top fade behind the header; and a fade from clear 160 px above the title slab, to 30 % at the slab and 66 % by the footer line. The title slab and the translucent scoreboard carry the result (§16.4.1).
- **Panel:** 6 % over the whole card. The panel itself (62 % black) carries all text and the lockup.

On media, all text is drawn with a soft shadow (black 40 %, 12 px blur).

**iPhone capture.**
- **Take Photo or Video** opens the system camera, where the lifter switches between Photo and Video. Recording stops at 30 s.
- **Choose from Library** opens the system photo picker for photos and videos, which needs no library permission.
- The first camera use asks for camera access. If it is denied, a banner says so and offers **Open Settings**, and Dark, Light, and the library keep working.
- With no camera (a simulator, or a restricted device), the banner says "There's no camera available here. Choose from your library instead."
- Cancelling the camera or picker changes nothing.
- A video picked from the library that is longer than 30 s is accepted, and the card uses its first 30 s. The media chip and the export say "First 30 s of 1:12".
- Limits: a video must be at least 1 s long and at most 1 GB.

**Web media.** One file input takes an image or a video. The same limits apply, plus "the browser must be able to play it". For example, some browsers can't decode HEVC (iPhone "High Efficiency"); that file gets "Couldn't use that video".

### 16.6 Branding is part of every card

The **Overload branding** switch is removed. Every exported image and every video frame carries the lockup: the mark plus "Overload" in Inter semibold.
- **Classic:** top left.
- **Spotlight:** top left in the header, beside the TRAINING HIGHLIGHT tag.
- **Panel:** inside the panel.

On Dark the wordmark is `#f2f2f3`, on Light `#0e0e10`, and on media white with the shadow and scrim above. It is never translucent, tiled, or placed across the result. There is no paid removal.

### 16.7 Video export

**Export flow.**
1. Share or Download re-reads the source first (unchanged rule).
2. A progress state replaces the action buttons:

   ```text
   [■■■■■■■□□□  Making your video… 68%]   [ Cancel ]
   ```

3. On the iPhone, the finished MP4 opens the share sheet (Instagram, Messages, AirDrop, Save Video, Save to Files, and others). On the web it downloads, or opens the browser share sheet where files can be shared.

**Cancel and failure.**
- **Cancel** stops the export at once and deletes the partial file.
- **Failure** shows "Couldn't make the video. Try again, or use a photo." with **Try again**. The choices and media are kept.

**What the video is.**
- MP4 (H.264), 1080 × 1920, 30 fps, at most 30 s, and silent.
- The web makes an MP4 where the browser can (Safari, current Chrome), and otherwise WebM. The file name says which.
- The card's text and lockup are in every frame.

**Timing.** The iPhone encodes faster than real time. The web records in real time, so a 30 s clip takes about 30 s and the tab must stay open; the progress text says "Keep this tab open."

**Clean-up.** Temporary files (the overlay, the video, and the picked or recorded media copy) are deleted after the share sheet closes, when an export is cancelled, and when the composer closes. Anything left over is swept on the next open.

### 16.8 New words (both clients; `CARD_COPY`)

| Key | Text |
| --- | --- |
| Share icon label | Share |
| Menu: structure | Share workout structure |
| Menu: set card | Share a set as a card |
| Edit set row | Share as card |
| Set row (web) | Make a card of set {n} |
| Template label | Template |
| Template names | Classic · Spotlight · Panel |
| Background label | Background |
| Media chip (empty) | Photo or video |
| Media menu | Take Photo or Video · Choose from Library · Remove Photo or Video |
| Details label | Details |
| Share video | Share video |
| Download video | Download video |
| Making | Making your video… {n}% |
| Web keep-open | Keep this tab open. |
| Video failed | Couldn't make the video. Try again, or use a photo. |
| Video unusable | Couldn't use that video. Try another, or use a photo. |
| Too short | That video is too short. Choose one at least 1 second long. |
| Too large | That video is too large. Choose one under 1 GB. |
| First 30 s | First 30 s of {duration} |
| Camera denied | Overload can't use the camera. You can allow it in Settings, or choose from your library. |
| No camera | There's no camera available here. Choose from your library instead. |
| Open Settings | Open Settings |
| Needs update | Update Overload to use the camera and video. (Only an older build sees this; it gets Photo from the library as before.) |

### 16.9 Accessibility

- The share icons have accessible labels ("Share", "Share achievement") and hints.
- The template pager is one adjustable element with the template name and position.
- Chips report on or off, as switches do.
- The progress state is announced at 25 % steps, and completion is announced.
- The video preview is muted, so nothing plays sound. With Reduce Motion on, the video preview holds its first frame.

### 16.10 Still out of scope

- Trimming, timelines, music, filters, effects, stickers, and text editing.
- Audio in exports: card videos are silent.
- Square or landscape outputs.
- Uploads, cloud rendering, and posting on the lifter's behalf.
- A gallery of past cards.
- Paid branding removal.
- Any change to how sets or goals are recorded.

## 17. Refinement R3: framing the photo or video (2026-12-05)

The owner approved basic framing for a card's photo or video. It changes two things on both clients: how the media sits behind the card, and a compact Adjust mode in the composer. The templates, the compact overlays (§16.4.2), the broadcast Spotlight (§16.4.1), mandatory branding, and identity off by default are unchanged. The preview's R3 screens are the visual contract. This supersedes "no pan or zoom" in RD-10 and RD-30 for these controls only: there is still no crop tool, filter, trim, or text editing (§16.10).

### 17.1 What framing is

- **Fill** (the default) covers the whole 9:16 card and crops the rest. **Fit** shows the whole photo or frame, undistorted, on the card's near-black backdrop (`#0b0b0c`, the same near-black as the card's Dark background).
- **Zoom** goes from 1× (Fill's or Fit's own size) to 4×. Pinching inward stops at 1×.
- **Position.** Drag moves the media within its overhang, so Fill never shows an empty edge and Fit never leaves the card.
- **Flip** mirrors the photo or video horizontally. It never mirrors the text, the numbers, or the Overload lockup.
- **Reset** returns to Fill, centered, 1×, unflipped.
- Switching between Fill and Fit starts the new mode centered at its own size and keeps the flip.
- **Scope of the framing.** It is the same for every template, so swiping between Classic, Spotlight, and Panel keeps it. Choosing new media resets it. Removing the media clears it.
- **Where it lives.** Framing is client state only: never sent and never stored.
- **Exports match the preview.** A shared placement rule (`placeCardMedia`) frames the photo export, each web video frame, and each frame of the iPhone's video export. Fixtures pin the iPhone's compositor to the same numbers.

### 17.2 iPhone

```text
┌──────────────────────────────┐        ┌──────────────────────────────┐
│ Cancel     Progress card     │        │ Cancel     Progress card     │
│   ┌──────────────────┐       │        │   ┏━━━━━━━━━━━━━━━━━━┓       │  ring = Adjust mode
│   │  card (swipe ‹ ›)│       │  Adjust│   ┃ media moves under ┃       │  drag moves, pinch zooms
│   └──────────────────┘       │ ─────▶ │   ┃ fixed graphics    ┃       │  templates paused
│    ○ ● ○  Spotlight          │        │   ┗━━━━━━━━━━━━━━━━━━┛       │
│ [Dark][Light][▶ Video 0:24]  │        │ Pinch to zoom. Drag to move. │
│ [⌗ Adjust]                   │        │ Fill, 160 %                  │
├──────────────────────────────┤        ├──────────────────────────────┤
│ [ ⬆ Share video            ] │        │ [   Fill   |    Fit   ]      │
└──────────────────────────────┘        │ [⇋ Flip] [↺ Reset] [ Done ]  │
                                        └──────────────────────────────┘
```

- An **Adjust** chip (`crop` symbol) appears beside the media chip whenever the photo or video is the background.
- **Adjust mode.**
  - The card gets a primary ring.
  - Swiping between templates and scrolling the screen pause, so one finger drags the media and two fingers pinch it about the point between them.
  - The card's graphics stay where the template puts them.
  - A line under the card reads "Pinch to zoom. Drag to move." and then the state, for example "Fill, 160 %".
- **The toolbar replaces Share at the bottom:** a Fill | Fit segmented control, **Flip** (a switch), **Reset**, and **Done**. Done returns to the normal composer and brings back the Share button.
- **Video** plays with the framing as you adjust it. The preview places the video with the size the export uses (the native module reports the clip's displayed size).
- **VoiceOver.**
  - In Adjust mode the card is one adjustable element ("Photo or video, Fill, 160 %"). Swipe up or down to zoom. The actions are Move left, Move right, Move up, and Move down.
  - Fill/Fit is a radio group, Flip is a switch, and every control is at least 44 pt.
- **Haptics:** a selection tick on Fill/Fit, Flip, and Reset; a light tick when a pinch reaches 1× or 4×.

### 17.3 Web

- An **Adjust** button appears beside "Photo or video…" when media is the background. It opens an inline panel beside the preview, under it on a phone:
  - the hint "Drag the preview to move it. Pinch, or scroll with Ctrl or ⌘, to zoom.";
  - a **Zoom** slider (100–400 %);
  - Fill | Fit (`ToggleGroup`), **Flip** (`aria-pressed`), **Reset**, and **Done**.
- **While the panel is open:**
  - the preview takes pointer drags (mouse and touch) and two-finger pinches;
  - the arrow keys move the media, and + and − zoom it, when the preview has focus;
  - template tiles still work.
- **Exports keep the framing.** Downloaded images, the video recording, and the template tiles all draw with it.

### 17.4 Identifiable development builds (OVE-307)

- **What the owner saw.** Diagnostics read build runtime `2e4a65d9cd` with the photo picker available and camera and video missing. That is a pre-R1 binary running R1 JavaScript from Metro.
- **Why it went unnoticed.** Every Overload Dev build was "0.1.0 (1)".
- **The fix.** Each development build now gets its own build number, and Diagnostics → Native capabilities shows **Installed build** (for example "0.1.0 (2)"). The R3 build replaces `f3cdf8d0` (runbook §9.8).

## 18. Refinement R4: fluid gestures, seamless templates, and position (2026-12-05)

The owner tested R3 on a physical iPhone and approved three refinements: one continuous pinch-and-pan gesture, template swiping without a flash, and a placement control shared by all three templates. The templates keep their looks (Classic, the broadcast Spotlight, Panel), the compact overlays (§16.4.2), mandatory branding, identity off by default, and the framing rules (§17.1). The preview's R4 screens are the visual contract.

### 18.1 One continuous gesture (iPhone)

- **In Adjust mode the card owns every touch.**
  - One finger drags the media.
  - Two fingers pinch and pan together, without lifting: the zoom follows the spread of the fingers, and the point between them carries the media, so the spot under the fingers stays under them.
  - Lifting or adding a finger never jumps the media. The gesture carries on from where it is.
- **Bounds are the R3 bounds.** The zoom is 100–400 % of Fill's or Fit's own size. Fill never shows an empty edge, and Fit never leaves the card. Flip and Reset are unchanged.
- **Nothing else moves.**
  - The composer is a full-screen modal, so there is no sheet to drag, bounce, or pull closed. Cancel or Back closes it, as before.
  - While adjusting, the screen doesn't scroll and the template carousel doesn't page.
- **Only the media moves.** The text, the numbers, and the Overload lockup stay where the template and position put them. The card's graphics aren't redrawn during a gesture: the photo or video is a layer under them.
- **The state line** under the card ("Fill, 160 %") and the toolbar update when the fingers lift.

### 18.2 Swiping templates (iPhone)

- Each template page is the real card: the media (photo or playing video), with that template's graphics drawn over it.
- A swipe slides real cards past one another. No placeholder, blank frame, or loading state is shown, and nothing is redrawn when the swipe settles.
- The media and its framing, the position, and the details switches are the same on every page. The video keeps playing as it slides; it doesn't restart.
- The dots, the template name, and VoiceOver's "Template, Spotlight, 2 of 3" are unchanged.

### 18.3 Position

- **One control, nine places.** A compact **Position** grid of three rows and three columns. Choosing a cell places the card's information block in that part of the card:
  - Top left, Top center, Top right;
  - Middle left, Middle center, Middle right;
  - Bottom left, Bottom center, Bottom right.
- **The block moves as one group,** with its own layout kept:
  - **Classic.** The eyebrow, name, result, second line, and date move together. Text aligns with the column (left, centered, or right). The Overload lockup stays top left.
  - **Spotlight.** The blue title slab and the scoreboard move together, left edges aligned as now. The header (lockup, TRAINING HIGHLIGHT, rule) and the footer (date, accent bars) are the template's frame and stay put.
  - **Panel.** The panel, with the lockup in its footer, moves as one. In the center column it keeps its full width. On the left or right it narrows to its content (never below a comfortable minimum), so it can sit on that side.
- **Defaults are today's cards:** Classic bottom left, Spotlight bottom left, Panel bottom center. Until the lifter picks a cell, each template shows its own default. Once they pick one, that position holds as they swipe between templates.
- **Safe areas.** The block stays inside the card's safe area (the band clear of story-app chrome), never under the lockup or Spotlight's header and footer, and never clipped. Long names wrap and shrink exactly as they do now.
- **Readability on photos and video.** The shading that sits behind the text follows the block: at the top it darkens from the top, in the middle it is a band behind the block, and at the bottom it is R3's own. The text keeps the R3 contrast.
- **Exports match.** The image, and every frame of the video, places the block where the preview does.

### 18.4 The Position control

```text
iPhone (composer, under Background)          Web (beside Background)
POSITION              Bottom left            Position   Bottom left
┌────┬────┬────┐                              ┌───┬───┬───┐
│ ·  │ ·  │ ·  │   each cell 44 × 44 pt       │ · │ · │ · │  44 px cells, radiogroup,
├────┼────┼────┤   selected = primary fill    ├───┼───┼───┤  arrow keys move the
│ ·  │ ·  │ ·  │   with a white bar where     │ · │ · │ · │  selection in two
├────┼────┼────┤   the block sits             ├───┼───┼───┤  dimensions
│ ▬  │ ·  │ ·  │                              │ ▬ │ · │ · │
└────┴────┴────┘                              └───┴───┴───┘
```

- **iPhone.** A labelled 3 × 3 grid of 44 pt cells. Each cell is a radio button ("Bottom left", selected). A selection tick (haptic) plays on change. The name of the current position sits beside the label. It is hidden in Adjust mode, like the other chips.
- **Web.** A `radiogroup` named "Position" with nine `radio` buttons, a roving tab stop, and the arrow keys moving within and across rows. The selected cell shows the primary fill. The name of the current position sits beside the label.
- **Words.** "Position", the nine names above, and the VoiceOver hint "Places the card's text and numbers."

### 18.5 Still out of scope

There is no free dragging of individual lines, no typography sliders, no further templates, and no design editor. Position is client state: it is never sent and never stored.

## 19. Refinement R5: longer videos, trimming, and Change media (2026-12-06)

**What the owner reported.** On the Production iPhone build 1.0.0 (4), a 47-second clip made a card whose footage stopped early, though the composer said "Video · 0:47". The cause was R1's 30-second limit (RD-29). The export kept the clip's first 30 s exactly. The composer showed the source's length, and the only notice was a small line, "First 30 s of 0:47". R5 removes that mismatch. The approved order is two steps on both clients:

- **Step 1** works on the installed iPhone builds:
  - a 60-second limit;
  - an export line that always says what will export;
  - a visible Change control for the photo or video.
- **Step 2** adds trimming: the lifter chooses up to 60 s from anywhere in the clip. On the iPhone this needs a new build. Older iPhone builds keep Step 1.

Templates, framing (§17), position (§18), branding, and silence (RD-29) don't change.

### 19.1 What a card video uses (both clients)

- **Up to 60 seconds.** A clip of 60 s or less is used whole. A longer clip uses 60 s: the first 60 s until the lifter trims it, or wherever they choose (§19.3).
- **Limits:** at least 1 s, and at most 1 GB, as before.
- **The iPhone camera** records up to 60 s.
- **One export line** sits under the media controls whenever the background is a video. It always matches the file:

  | Case | Export line |
  |---|---|
  | The whole clip | "Exports the whole clip · 0:47" |
  | A longer clip, untrimmed | "Exports 0:00.0–1:00.0 of 1:12 · Up to 60 s" |
  | A trimmed clip | "Exports 0:12.4–0:52.4 of 1:12" |

- **The media chip shows the exported length**, not the source's: "Video · 0:40".
- **The preview loops exactly the exported range.** With Reduce Motion it holds the range's first frame.
- **Saved and shared files are the same video,** made from that range.

### 19.2 Change media (both clients)

- **iPhone.**
  - With no media, the media chip opens the menu (Take Photo or Video, Choose from Library), as now.
  - Once media is chosen, a **Media** row appears under Background. It holds **Change**, **Adjust** (§17), and, for a video on a build that can trim, **Trim**.
  - The media chip itself only selects the media as the background.
  - Change opens one action sheet: **Take Photo or Video**, **Choose from Library**, **Remove Photo or Video** (destructive), and **Cancel**. It is the only place Remove lives.
- **Web.**
  - "Photo or video…" adds media.
  - Once media is chosen, the button reads **Change…** (it opens the file chooser), and a **Remove** button sits beside it. The web had no Remove before.
- **What a change keeps and resets.**
  - It keeps the template, the details switches, and the position.
  - It resets the framing to Fill, centered, and resets a new video's range to its default.
  - It closes Adjust or Trim if open, and makes the new media the background.
  - A cancelled or failed pick keeps the current media unchanged.
  - Remove returns the background to Dark.
- **The composer never closes or restarts** for any of this.

### 19.3 Trim (iPhone, Step 2)

```text
 ┌──────────── card preview (loops the range) ────────────┐
 │                                                        │
 └────────────────────────────────────────────────────────┘
 Start 0:12.4         Length 0:40.0            End 0:52.4
 ┌────────────────────────────────────────────────────────┐
 │▒▒▒▒▒▒┃██████████████ selected ███████████████┃▒▒▒▒▒▒▒▒▒│  8 frames,
 └────────────────────────────────────────────────────────┘  dimmed outside
 0:00                     Up to 60 s                  1:12
 [ Cancel ]            [ Reset ]               [ Done ]
```

- **Entry.** A **Trim** chip (scissors) in the Media row, shown for a video background on a build that can trim. It is hidden on older builds.
- **Trim mode** replaces the chips under the card, like Adjust:
  - the card keeps playing the range;
  - the template carousel and the scroll are paused.
- **The timeline:**
  - It spans the whole source, with eight evenly spaced frames. Outside the range it is dimmed.
  - The range has a 2-point primary outline, with a handle at each end; each handle has a 44-point touch area.
  - The source's start and end times sit under the ends, with "Up to 60 s" between them.
- **Readout.** **Start**, **Length**, and **End** sit above the timeline, in tenths of a second, with tabular numerals.
- **Gestures:**
  - Drag a handle to move that end.
  - Drag inside the range to slide the whole range.
  - While dragging, the preview pauses on the frame at the moving edge (the start, or just before the end). On release it loops the range from its start.
- **Limits:**
  - **Up to 60 s:** dragging past it carries the other handle along.
  - **At least 1 s:** the handle stops.
  - **The range stays inside the clip.**
  - A selection tick (haptic) plays when a limit is reached.
- **Bar.**
  - **Cancel** restores the range from when Trim opened.
  - **Reset** returns to the default range.
  - **Done** keeps the range.
- **VoiceOver:**
  - Each handle is an adjustable element: "Start of clip, 0:12.4" and "End of clip, 0:52.4".
  - Swiping up or down moves it by 0.5 s, within the limits.
  - The readout is one label.
- **Frames:**
  - While the frames load, the strip is a plain bar.
  - If they can't be made, trimming still works on the plain bar.
  - Frames are made on the iPhone, kept only in its cache, and deleted when the media changes or the composer closes.

### 19.4 Trim (web, Step 2)

- **Entry.** A **Trim** button (scissors) beside Adjust opens a **Trim panel** under the controls, like the Adjust panel. It holds the same readout, timeline, frames, limits, and Cancel, Reset, and Done.
- **The handles are sliders:**
  - "Start of clip" and "End of clip", each reading its time aloud;
  - ← and → move 0.5 s, Page Up and Page Down move 5 s, and Home and End go to the limit;
  - dragging with a pointer works as on the iPhone, including sliding the range.
- **The preview** loops the range.
- **Making the video** starts at the range's start and stops at its end. It still takes as long as the range ("Keep this tab open").

### 19.5 Older iPhone builds

A build without trimming (1.0.0 (4) and the current Overload Dev build) shows no Trim chip. It uses the first 60 s of a longer clip, and the export line says so. Nothing on such a build offers a range it can't make.

### 19.6 New words (both clients; `CARD_COPY`)

- **Export line:**
  - "Exports the whole clip · {length}"
  - "Exports {start}–{end} of {source}"
  - " · Up to 60 s" when the source is longer than 60 s and untrimmed
- **Media row:** the label "Photo or video", the actions "Change" and "Remove", and the hint "Changes the photo or video".
- **Trim:**
  - "Trim", with the hint "Chooses the part of the video the card uses";
  - "Start", "End", "Length", "Up to 60 s";
  - "Start of clip", "End of clip";
  - "Cancel", "Reset", "Done".
- **Formats:**
  - Times read as `m:ss.s` (0:12.4) in the export line and the trim readout.
  - The chip keeps `m:ss` (0:40).

### 19.7 Still out of scope

The following are not part of R5:

- sound (card videos stay silent);
- more than one segment;
- speed changes;
- trimming a photo;
- saving a trim between composer sessions;
- uploading anything.

The range is composer state: it is never sent and never stored.
