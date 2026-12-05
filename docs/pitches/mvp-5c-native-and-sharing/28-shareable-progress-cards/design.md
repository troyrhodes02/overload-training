# Shareable Progress Cards — Design Document

**Version:** 1.0
**Pitch Source:** Overload — Pitch 28: Shareable Progress Cards (`pitch.md`)
**Focus:** Turning one reached goal or one logged set into a portrait image the lifter previews exactly, then shares from the iPhone or downloads on the web.

Read with `pitch.md`. The web contract is `preview.tsx`. The card image itself (§4) is one specification drawn identically by both clients, and §15 is the native contract.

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
