---
name: overload-mobile-ui
description: >
  Design guidance for Overload's native iPhone app (React Native with Expo) in
  the approved Overload 2.0 Layered design. Use when writing the Mobile design
  section of a design doc, when building or reviewing any mobile screen or
  component, and when the user says "mobile UI", "native screen", "React
  Native", "Expo", "tab bar", "bottom sheet", "iPhone layout", or "map this to
  mobile". Maps a web design to native navigation, sheets, pickers, keyboards,
  haptics, SF Symbols, gestures, visual hierarchy and states, with Reduce
  Motion and Reduce Transparency alternatives. Reads the mobile slice specs for
  the chosen libraries and does not guess them.
---

# Overload Mobile UI

Overload's iPhone app is a native interface on the same backend as the web product. It uses the shared **Layered** design system (`overload-design-system`): the same tokens, type, icons (as SF Symbols) and words as the web, through native mechanics.

**Design identity:** premium, layered, athletic, focused, native. A polished strength-training instrument with real depth, not a set of functional placeholders.

## Before you start

1. **Read `overload-design-system`**, the contract it points to (`docs/pitches/overload-2-0/o2-00-design-governance/design.md`) and the references for your screen (`…/assets/reference/`).
2. **Read the library decisions:** `docs/planning/mobile-roadmap.md`, the Mobile App slice specs (`docs/pitches/mvp-5b-mobile-app/21b`–`21d`, `21i` for the chart), and the Overload 2.0 A1 spec for the Layered primitives (`react-native-svg`, Geist). Follow them exactly; don't choose libraries here.
3. **Read the feature's `design.md`** for behaviour and the web screen it maps from. Parity means equivalent capability, not identical screens.
4. **Read `CLAUDE.md`,** especially the mobile app rules and the plan rules.
5. **Reuse the shared composition** in `apps/mobile/src/ui` before inventing a pattern.

## Visual direction

- **Layered surfaces:**
  - `canvas`, then `surface` cards with the dark top gradient and `elevation.card`, then `surfaceRaised` rows and inset panels;
  - in light, white cards on a cool grey canvas;
  - never uninterrupted black, never a competing palette.
- **Typography first:**
  - Geist: 400 body, 500 emphasis, 600 titles;
  - tabular numbers; uppercase 12-point section labels;
  - the set editor's weight and reps at the `display` role.
  - Workout names, prescriptions, weights and actions lead.
- **Selective glass:**
  - The tab bar, sheets and header buttons use the system's own materials (`NativeTabs`, native form sheets, native header items).
  - Custom floating elements (the pinned Log set) use `glassSolid` plus edge. Don't add `expo-blur` (RD-4).
- **Training over decoration:** real workout context, progress and next actions. No fake stats, athlete photos or decorative gradients.
- **Strong hierarchy:**
  - Every tab root has an intentional header: Today's brand row and greeting, or a large in-screen title, with at most two glass capsules on the right.
  - Pushed screens use the native stack header.
- **Realistic density:** judge with a full workout, long names and a five-row week, and also the thinnest real state. Neither may look broken.
- **Intentional unfinished and blocked states:** a polished, honest explanation and a handoff. The `attention` token marks only scheduling problems.

## Navigation

- **Tabs:**
  - `NativeTabs` with five tabs: Today (`sun.max`), History (`clock.arrow.circlepath`), Plan (`list.bullet.rectangle`), Goals (`target`), You (`person.crop.circle`).
  - Filled variants show when selected.
  - The You tab keeps its `more` route segment; its root is the lifter's profile.
  - A badge on You counts friend requests plus pending shares.
- **The You header:** "?" opens Help & guides; the gear opens Settings.
- **Stacks:** one per tab, with the system back gesture. Training resources (Exercises, Gyms, Plan library) live in the Plan stack.
- **Deep links** resolve into the right tab and stack. Old links into `more/...` keep working.

## Mapping a web design to native

| Web | Native |
|---|---|
| Sidebar, or the phone-web tab bar | `NativeTabs`, a stack per tab |
| Dialog | A native form sheet with detents for choices and forms; a system alert only for a short confirmation |
| Select or dropdown | A native menu, or an action sheet for a short list |
| Table | A grouped list with clear row hierarchy |
| Hover and tooltips | Press states. Nothing depends on hover |
| Toast | An inline banner or a haptic |
| Popover tour | Native coach marks anchored to real controls |
| Chart | SVG chart (`react-native-svg`) with large touch targets |
| Settings page | A grouped settings list |
| CSS gradient and shadow | SVG gradient behind the card; native shadow props |
| Lucide icon | The mapped SF Symbol (design.md §6) |

## Interaction rules

- **One-handed set entry:**
  - Weight and reps are the largest elements.
  - The decimal pad is for weight and the number pad for reps, with an accessory bar to move between them.
  - The current set stays visible above the keyboard, and Log set rides above it.
  - Steppers are 44-point with the equipment step chip (OD-13); typing always works.
- **Swipe between exercises:**
  - a horizontal pan on the card body only, using `react-native-gesture-handler`;
  - it engages after 24 points horizontal and more than 20° off vertical, and vertical scroll wins;
  - it never starts on a stepper, field, chip or action;
  - Previous and Next stay as VoiceOver actions and in All exercises.
- **Haptics:** the shipped categories, kept (design.md §8.4):

  | Event | Haptic |
  |---|---|
  | Set logged | light |
  | Workout finished, a completed save | success |
  | A choice changes (paging, chips, segments, chart scrub) | selection |
  | Destructive confirm, a failed save | warning |

  Nothing decorative.
- **Targets:** at least 44 points. Every action is reachable without a hidden gesture.
- **Layout:** respect safe areas and Dynamic Type. Pull to refresh on lists that can be stale. Light and dark follow the system unless the in-app setting overrides.
- **Quiet by default:** no streaks, confetti or countdowns. The greeting is one line, and the Pro note is one dismissible sentence with no link or price.

## Motion and accessibility settings

- **Animation:** Reanimated (already a dependency since 21d) with the shared motion presets. Anything on the set-entry path is 150 ms or less.
- **Reduce Motion** (`AccessibilityInfo.isReduceMotionEnabled` / `useReducedMotion`): crossfades, rings at their final value, no shimmer.
- **Reduce Transparency** (`isReduceTransparencyEnabled`): custom floating elements use `glassSolid`. The system handles its own materials.
- **VoiceOver:** labels on every control. Rings read "1 of 3 sets logged" and "86 percent of goal". The Spotlight is one button with a full sentence. Reading order follows the layout.
- **Dynamic Type** to accessibility sizes without clipping. Goal rings grow, and the goal card stacks at accessibility sizes.

## States every screen needs

- **Loading:** a skeleton in the content's shape.
- **Empty:** one sentence and one action.
- **Error:** plain words and Retry, from `describeLoadError` / `LoadErrorState`.
- **Unreachable:** the app needs a connection, and what the lifter typed is kept.
- **Locked (Pro):** the quiet note.
- **Plan check failed:** fail closed, with Retry.
- **The version gate.**

A failed load is never empty. A failed save never discards numbers the lifter typed.

## What to produce

The **Mobile design** section of the design doc lists, for each screen:
- its place in navigation;
- an ASCII layout;
- the native components and the reference it must match;
- hierarchy, primary action and states;
- how it differs from the web and why.

UI-bearing Overload 2.0 slices also include iPhone frames in the slice's `preview.tsx` (drawn at 390 × 844), so the owner reviews both clients.

## Verifying honestly

A run can type-check, lint and unit test mobile code, build a simulator build, launch it and capture screenshots. On this Mac it can't tap or type in the simulator. Use `overload-visual-review`. Report interaction and device checks as unverified, with the exact owner steps:
- the build;
- a fresh disposable account per state;
- light and dark;
- Reduce Motion and Reduce Transparency on and off;
- larger text.

Before judging any state, confirm the API origin (You → Settings → Diagnostics). Hide the development tools button before capturing. Use a fresh, disposable seeded account for each state (`npm run dev:test-account`). Never reuse a modified QA account, or the owner's own account.

## In an unattended run

Decide, don't ask. Record native-pattern choices as Resolved Decisions. If the slice specs have not chosen a library a screen needs, record that as an open question for the controlling slice rather than adding one. Preserve owner design approvals: a material deviation from an approved detail is a stop, not a judgement call.
