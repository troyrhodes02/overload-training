# Chore — iPhone dark-mode button contrast and accessibility audit

**Client scope:** iPhone only (no web change, no API change, no migration). **Plan placement:** not a feature; applies to everyone. **Linear:** no issue. The workspace is at the free-plan issue limit, and creating one was refused on 2026-11-28, so this folder and the PR are the record. **Independent of** Pitch 27B and of the combined Pitch 25 + 26 native release.

## 1. Status

| Step | State |
| --- | --- |
| Audit, fix, tests | Done (see §3–§5) |
| Independent review | Done: 1 blocking finding (bar style) fixed, others fixed or recorded (§6) |
| Staging (merge, OTA) | Done 2026-11-28 (§7) |
| Owner device check | Pending (§8) |
| Production | Not started. It needs a separate, owner-authorized native release. |

## 2. Root cause

There were three causes, all in shared layers.

1. **The native navigation bar was always in light style.** The app never gave expo-router a navigation theme, so its light `DefaultTheme` applied. The native stack therefore sent `userInterfaceStyle: light` for every header, and react-native-screens set `navigationBar.overrideUserInterfaceStyle = Light`. In dark mode, every iOS 26 Liquid Glass element in the bar (the back button's circle and the bar items' capsules) rendered light gray over a dark screen. The independent review found this; the first pass had missed it.
2. **The iOS 26 shared glass background on header buttons.** Every screen-specific header action (Cancel, Save, Finish, Share, Done, "+") was a custom view passed through `headerLeft` / `headerRight`. On iOS 26 UIKit puts custom bar-button views on the navigation bar's shared Liquid Glass background. In dark mode that is a light-gray capsule behind our accent-blue label: the "blue text on a light-gray button" the owner saw. The app never drew that gray; the platform default did.
3. **The dark accent used as text.** The dark `primary` token (`#1a66ff`) is right as a fill under white text (4.79:1). As a text color, though, it measures 4.11:1 on the background, 3.84:1 on a card, and 3.55:1 on gray fills, all below 4.5:1. It is used as text by every text button, Banner action, the tab bar's selected item, the back chevron, and the primary status chip. Dark `destructive` measures 4.34:1 on gray fills.

Contributing causes:
- Pressed states faded the whole button to 75% opacity, so a primary button's label dropped to 4.02:1 (dark) and 3.59:1 (light) while pressed.
- Dark mode's segmented control painted the selected segment with `card`, which is *darker* than its track, so the selection read as a hole.

## 3. What changed

**Tokens (native theme only, `apps/mobile/src/ui/theme.ts`).**
- New derived colors, each a blend of existing tokens through a new `mix()`:
  - `primaryText`: dark = primary 25% toward foreground, `#5089fc`;
  - `destructiveText`: dark = destructive 15% toward foreground, `#e76266`;
  - `primaryPressed`;
  - `secondaryPressed`;
  - `segmentSelected`.
- In light mode, `primaryText` and `destructiveText` *are* the shipped tokens, so light mode looks the same.
- `packages/shared/src/design/tokens.ts` is not edited (it is a runtime-fingerprint input), and the web is untouched.

**Shared components.**
- `Text`: the `primary` and `destructive` tones use the derived text colors.
- `Button`:
  - colors come from one pure `buttonAppearance(theme, variant, state)` function;
  - pressing deepens the fill (filled buttons), or lays an 8% accent wash behind a slightly stronger label (text buttons), instead of fading;
  - disabled stays a 50% fade (an inactive control; WCAG exempts it);
  - padding, heights, hit slop, labels, roles, and states are unchanged.
- `stackOptions.ts`:
  - `headerUserInterfaceStyle: theme.scheme`, so the bar takes the app's appearance (fixes cause 1 for every stack, since all of them use these options);
  - the header tint (back chevron) is `primaryText`;
  - new `headerActions({ left, right })` places each action as a custom header item with `hidesSharedBackground: true`, which removes the glass capsule.
- Tab bar: the selected tint is `primaryText`.
- `SegmentedControl`: the selected fill is `segmentSelected`, raised off the track in dark mode; light mode keeps `card`.
- `ChipGroup`: the pressed fill deepens instead of fading.
- `Banner`: its action uses the shared text-button appearance.
- `Chip`: the primary tone's text uses `primaryText`; its wash is unchanged.

**Screens.** No color was overridden on any screen. The only screen edits are mechanical moves from `headerLeft` / `headerRight` to `headerActions` in 13 files: NewGoal, Cardio, NewExercise, Library (+ LibraryRoute), Feedback, NewGym, Gyms, Swap, AddExercise, EditSet, Workout (Finish), ShareWorkout, and Session (Share). Two `cancel` prop types were narrowed from `ReactNode` to `ReactElement`. A guard test now refuses `headerLeft` / `headerRight` anywhere except `headerLeft: () => null`, which hides the back button on the sent-feedback screen.

## 4. Audit

| Category | Count | Finding | Action |
| --- | --- | --- | --- |
| Shared `Button` uses | 114 (≈35 primary, 21 secondary, 53 text, 5 destructive-text) | Text and destructive-text labels failed AA in dark mode; pressed fades failed AA | Fixed centrally in `Button` and `Text` |
| Header actions | 20 actions on 16 header configurations | iOS 26 glass capsule behind blue text | `headerActions`; guard test |
| Navigation bar appearance | All 7 stacks | Pinned to light: light-gray glass in dark mode | `headerUserInterfaceStyle` |
| Back chevron, native bar tint | Every pushed screen | Blue at 4.1:1 on the background | `headerTintColor: primaryText` |
| Tab bar selected tint | 1 | Same blue as text | `primaryText` |
| Raw `Pressable` controls | 42 in 27 files | Rows, day cells, set rows, steppers, the favorite star: labels use `foreground`/`muted`, or white on a primary fill (4.79:1); icons on fills ≥3:1 | No change needed |
| `Banner` action | 1 component | Blue text on a gray fill (3.6:1) | Shared text-button appearance |
| `SegmentedControl` | 2 uses | Dark selection darker than the track | `segmentSelected` |
| `ChipGroup` | 7 uses | Pressed fade dropped the label | Pressed fill |
| `StateView` / load-error actions | 63 uses | Use the shared `Button` | Fixed via `Button` |
| `Alert.alert` / `ActionSheetIOS` | 21 / 2 | Apple's own controls; follow the app's appearance override | Left native (Apple styling, honors Increase Contrast) |
| Text-field caret / selection | 1 | Non-text, primary | No change |
| Platform `Button` from react-native | 0 | — | — |

Sheets and modals (`pageSheet` What's New and week schedule, the tour overlay's card, form screens) use `background` or `card`, which the tests cover as surfaces.

## 5. Measured contrast (label against its effective background)

Pressed washes are composited over the surface before measuring.

| Pair | Light | Dark (before → after) |
| --- | --- | --- |
| Text button on background | 5.10 | 4.11 → **5.93** |
| Text button on card | 5.46 | 3.84 → **5.54** |
| Text button on gray (secondary/muted/popover) | 4.62 | 3.55 → **5.12** |
| Text button pressed (worst surface) | ≥4.5 | ≥4.5 |
| Destructive text on gray | 5.57 | 4.34 → **5.13** |
| White on primary (filled) | 5.46 | 4.79 |
| White on primary, pressed | ≥4.5 (was 3.59) | ≥4.5 (was 4.02) |
| Primary fill vs background / card (boundary) | ≥3 | ≥3 |
| Foreground on selected segment | ≥4.5 | ≥4.5 |

`apps/mobile/tests/button-contrast.test.tsx` computes all of these with WCAG relative luminance, for every variant, at rest and pressed, on background, card, secondary, muted, and popover, in both schemes.

## 6. Decisions and follow-ups

- **Changing the app's appearance from More** applies to navigation bars as their screens update; a bar already on screen may keep the old style until you navigate. Device appearance changes follow the same path.
- **The back button keeps iOS 26's glass circle**, now dark in dark mode (system-drawn; it can't be measured off-device).
- **Header actions stay text buttons without the glass capsule** (plain text on the header, as on iOS 18), rather than adopting iOS 26's glass capsules with white labels. This keeps Overload's established header style and avoids gray blocks on dark screens. `hidesSharedBackground` is ignored before iOS 26. The option is react-native-screens' `unstable_headerLeftItems` / `unstable_headerRightItems` (custom items); a test pins its shape, so a library upgrade that changes it fails loudly.
- **Native alerts and action sheets stay Apple's.**
- **The segmented control follows iOS's own pattern**: a raised selected segment plus a stronger label, not a 3:1 bright block. The selected/unselected label pair (foreground vs muted) and `accessibilityState.selected` carry the state.
- **Light-mode press looks changed slightly.** Primary, secondary, and chip presses now deepen the fill instead of fading, and text buttons get an 8% wash, because the old fade dropped labels below AA while pressed.
- **Follow-up, other pressables:** some raw `Pressable` rows and links (delete-account links, the Pro note, insight blocks, History and Plan rows, the RIR picker) still fade on press. Their resting contrast passes; aligning the press style is a later consistency pass.
- **Follow-up, not buttons:** status chips in light mode (the primary wash measures about 4.4:1 for 12-point text; progress and deload greens and ambers are lower). This is pre-existing and out of this chore's scope.
- **Follow-up, web:** the web's dark `text-primary` has the same 4.1:1 value. The web isn't in scope.

## 7. Staging delivery

| Item | Value |
| --- | --- |
| PR | #395 (squash-merged into `staging`) |
| Staging commit | `fbfb795` |
| Staging web deployment | Ready (no web code changed) |
| Expo channel | `staging` only |
| Update group | `245924e4-6ed5-465d-b20b-7ba014d6497d` |
| iOS update ID | `01a22561-7a42-709f-89a8-8112da49a34f` |
| Runtime | `2e4a65d9cda7675d9e8a7f1725dcc6b64468ac6c` (unchanged), received by Overload Dev build `c22ac9a0` |

Nothing went to Production: no Production web or API deploy, no `production`-channel update, no iOS build or TestFlight change, and no change to testers, the minimum version, billing, or free Pro.

## 8. Owner check (one, on the iPhone)

**Dark-mode button readability**

1. Open Overload Dev and load the latest staging update.
2. Turn on Dark Mode (Settings → Display & Brightness, or More → Appearance → Dark).
3. Visit Today, Plan → a session (note **Share** at the top right), and either a workout (**Finish**) or More → Shared workouts.
4. Confirm the header actions are plain blue text with no gray capsule, and that every button label is easy to read and looks consistent.
5. Tap one primary button (for example Resume workout or Start) and one secondary or text button (Share, Cancel), and confirm they behave as before.
6. Switch briefly to Light Mode and confirm the buttons look as they did.

**Pass:** buttons are comfortable to read and consistent in both themes, with no change in behavior.

Not verifiable without a device: VoiceOver reading, Dynamic Type at the largest sizes, and the actual iOS 26 header rendering. The tests cover the logic; the device check covers the look.
