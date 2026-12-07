# Overload 2.0 · A1 — Spec: Layered Design System

**Inputs:**
- [pitch.md](pitch.md);
- [design.md](design.md);
- [preview.tsx](preview.tsx);
- the program [contract](../o2-00-design-governance/design.md);
- the [README](../README.md) decisions.

**Linear:** OVE-331 (implementation) and OVE-332 (staging development build and OTA), milestone "Overload 2.0 — A1 Layered Design System".

**Client scope:** both. **Capability:** Free (a foundation; no feature).

## 1. Shared package (`packages/shared/src/design`)

| File | Contract |
|---|---|
| `tokens.ts` | `ColorTokens` = the 21 shadcn names, mapped onto the Layered values, plus 30 Layered tokens (51 keys per appearance, including `cardRing`, `inputEdge`, `topLight` and `canvasWash`). Also: `radius` (sm 8, md 10, lg 12, xl 16, control 12, panel 16, card 20, sheet 28, full); `space`; `font` (Geist, the legacy sizes); `typeScale` (the 11 roles of contract §3); `controlHeight` (sm 36, md 44, lg 48, xl 52, touchMin 44); `elevation` (card, float, glowPrimary, glowCurrent, as shadow lists per appearance); `chart` (token names). |
| `splash.ts` (new) | The two splash colours `app.config.ts` reads. **The only design file in the native fingerprint.** |
| `status-colors.ts` | Unchanged (`attention`). |
| `motion.ts` (new) | The presets `tap`, `standard`, `emphasis`, `exit` and `ring`; `INPUT_PATH_MAX_MS` = 150; `reducedMotion.crossfadeMs` = 100; the swipe constants; `cssEasing()`. |
| `icons.ts` (new) | The icon map: concept → canonical Lucide name and SF Symbol (plus the selected variant for tabs). `destinationIcons` gives the five destinations in order. |
| `contrast.ts` (new) | WCAG ratio with alpha compositing; `TEXT_PAIRS` and `UI_PAIRS`, the pairs the tests check. |

### Shadcn mapping (RD-3)

| shadcn token | Layered value |
|---|---|
| `background` | `canvas` |
| `foreground` | `text` |
| `card` | `surface` |
| `popover` | `surfaceRaised` (dark) or `surface` (light) |
| `primary` | `accent` |
| `primaryForeground` | `onAccent` (white) |
| `secondary` and `muted` | `surfaceRaised` |
| `mutedForeground` | `textSecondary` |
| `accent` (the shadcn hover surface) | `surfaceInset` |
| `destructiveForeground` | `onDestructive` |
| `border` | `edgeStrong` |
| `input` | `inputEdge` (3:1 on every surface) |
| `ring` | `accent` |
| `progress` and `deload` | the status text colours |

## 2. Web

- **`globals.css`:**
  - every colour token, plus `--elevation-*`, in `:root`, `.dark` and the System-dark media block;
  - an `@theme` mapping for every token;
  - Geist (`--font-geist`);
  - the radii, shadows and easings;
  - the utilities `layered-card`, `layered-panel`, `layered-float` and `glass` (with `@supports not` and `prefers-reduced-transparency` fallbacks to `glassSolid`).
- **`layout.tsx`:** Geist through `next/font/google`. The progress-card composer reads `--font-geist`.
- **Primitives:**
  - `components/ui/button.tsx`: pill; sizes sm 36, default 44, lg 48, xl 52 and icon 44; variants default (with the glow), secondary, outline, quiet, ghost, link (`accent-text`) and destructive; press scale 0.98 in 120 ms, none under reduced motion.
  - `components/ui/input.tsx`: 48 px, control radius, raised surface.
  - `components/layered/`: `LayeredCard` (hero top light), `Panel` (current), `SectionLabel`, `Tag` (status tones), `Ring`, `PlaceholderAvatar`, `CountBadge`, `GlassSurface`.
- **Gallery:** `/design-system`. It is static and public (`auth-routes.ts`), and `noindex`. A Production build prerenders not-found (`isProductionDeployment()` at build; Vercel sets `VERCEL_ENV` at build time). It has no data imports.
- **Visual regression:** `playwright.visual.config.ts` and `e2e/visual/design-system.spec.ts`.
  - 8 projects: 390, 768, 1024 and 1440 px, each in light and dark.
  - Reduced motion; `maxDiffPixelRatio` 0.002.
  - Baselines live in `e2e/visual/__screenshots__`.
  - Scripts: `npm run test:visual` and `npm run test:visual:update` (in `apps/web`).

## 3. iPhone

- **Dependencies:** `react-native-svg` 15.16.0 (the SDK-bundled version) and `@expo-google-fonts/geist` ^0.4.2. `@expo-google-fonts/inter` is removed.
- **`app.config.ts`** imports `splash.ts`, not `tokens.ts`. The fingerprint test pins `splash.ts` and the new evaluated-config hash.
- **`theme.ts`:**
  - Geist families;
  - the derived colours come from the Layered tokens (`accentText`, `destructiveText`, `surfaceInset`, and `surfaceStrong` as the dark selected segment);
  - the dark pressed primary is 10% toward `canvas` (white 5.6:1, 3.2:1 off the card);
  - `primaryButtonHeight` 52 and `overlay` = `scrim`;
  - `elevationStyle()` and `roleStyle()`.
- **Primitives:**
  - `Surface`: the Layered card (radius 20, `edgeStrong`, card elevation, and in dark an SVG gradient from `surfaceTop`);
  - `Button`: a pill; the primary has the glow and a semibold label; the secondary has an edge;
  - `Chip`: the status pairs;
  - `Text`: a `variant` prop with the type roles (not RN's `role`);
  - new `Ring` and `SectionLabel`.
- **Cards:** the progress-card web view uses the bundled Geist faces (`OverloadGeist`).

## 4. Native build and OTA (OVE-332)

The runtime fingerprint changes (`react-native-svg`, the splash colours, the evaluated config). After merge into `staging`:

1. Build a new **staging development build** with EAS from `apps/mobile`.
2. Publish a staging OTA with `npm run mobile:update:staging`.

Installed builds on the old runtime keep their last compatible OTA. **No Production channel, no TestFlight.** The owner installs the new build and checks it (runbook).

## 5. Tests

| Test | Proves |
|---|---|
| `apps/web/tests/unit/design-tokens.test.ts` | `globals.css` equals the tokens (colours and elevation, all three blocks); 51 keys; the shadcn mapping; splash = canvas; control heights match Button and Input |
| `apps/web/tests/unit/layered-design-system.test.ts` | Every text pair is 4.5:1 or more and every meaning part 3:1 or more, in both appearances; the input-path motion limit; the easings in CSS; the glass fallbacks; every icon is a canonical Lucide name; the destination order |
| `apps/web/tests/unit/design-system-gallery.test.tsx` | Not-found on Production and on a Vercel build without `VERCEL_ENV`; renders on Preview and locally; no data imports; noindex |
| `apps/web/tests/unit/public-accounts-routes.test.ts` | `/design-system` is the only new public path |
| `apps/mobile/tests/layered-primitives.test.tsx` | Card (gradient only in dark, skipped under a caller's fill; an unpadded card's shadow outside its clip), Ring words, type roles, section-label heading, tag pairs, elevation mapping |
| `apps/mobile/tests/theme.test.ts`, `button-contrast.test.tsx` | The theme uses the tokens exactly; derived colours; button contrast in every state |
| `apps/mobile/tests/fingerprint-inputs.test.ts` | Only `splash.ts` and `environment.ts` feed the config; their bytes are pinned |
| `e2e/visual/design-system.spec.ts` | The gallery baselines; the appearance follows the device |

## Resolved Decisions

| # | Decision | Rationale and authority |
|---|---|---|
| A1-1 | Keep the shadcn token names and map them onto the Layered values, alongside the new Layered names. | RD-3: nothing breaks mid-migration, and existing screens take on Layered at once |
| A1-2 | The Layered `accent` is `primary` on both clients, and shadcn's `accent` stays the hover surface. | It avoids renaming 36 web usages of a different meaning; recorded in the design-system skill |
| A1-3 | Splash colours move to `splash.ts`, so `tokens.ts` leaves the fingerprint. | Phase 0 review finding 1; future token changes travel by OTA |
| A1-4 | Lucide canonical names: `rotate-ccw-clock` (History), `circle-question-mark` (Help), `building-complex` (Gyms). | The aliases are missing from lucide-react's `icons` record, so the gallery rendered blanks (found in the baseline review). History matches architecture §3.1. |
| A1-5 | Progress cards switch to Geist on both clients. | RD-2 (Geist replaces Inter); keeps web and iPhone cards identical |
| A1-6 | The gallery is decided at build time (static), not per request. | `cacheComponents` forbids `dynamic`, and `connection()` needs a Suspense boundary that would stream a 200. A Production build has `VERCEL_ENV=production` at build. |
| A1-7 | The native `Text` type-role prop is `variant`, not `role`. | `role` is React Native's accessibility prop |
| A1-8 | Inputs are 48 px, and the default button is 44 (the `controlHeight.md` meaning changes from 40 to 44). | Contract §4 |
| A1-9 | iPhone elevation uses the largest shadow of each token's list, with the negative spread folded into the radius. | A native view casts one shadow |
| A1-10 | Glass on iPhone stays the system's own material. No `expo-blur`. | RD-4 |
| A1-11 | Inputs and controls get an `inputEdge` outline: `#808999` (light) and `#707989` (dark), at least 3:1 against `surface`, `surfaceRaised`, `canvas` and `surfaceInset`. The shadcn `input` token maps to it. | Contract §2.4: input outlines are a 3:1 part (independent review finding 2) |
| A1-12 | `cardRing`, `topLight` and `canvasWash` become tokens with the contract's values. The light card ring is `#0c12201a`. | Contract §2.1 and §2.3 (independent review) |
| A1-13 | `glass` writes only the standard `backdrop-filter`. | Lightning CSS dropped the standard property when both were written, so Chrome and Firefox drew no blur (independent review finding 1) |
| A1-14 | An unpadded iPhone card is two views: an outer view that casts the shadow and an inner view that clips. A caller's own fill replaces the dark gradient. | iOS clips a layer's shadow with its content (review findings 3 and 4) |
| A1-15 | The gallery fails closed: it renders only on a Preview build or off Vercel. | Independent review nit |
| A1-16 | Disabled buttons use `textSecondary` on `surfaceInset` with no glow, and never opacity. Modal overlays use `scrim`, and the legacy `overlay` constant is removed. | Contract §2.4 and the iPhone theme (review nits) |
| A1-17 | The card renderer's fallback family is Geist. The figure-height constant stays 0.73, not Geist's 0.71, so the approved Pitch 28 card geometry and its golden hashes are unchanged. | RD-2; review nit; Pitch 28 approved cards |

## Independent review

A reviewer agent that did not write the code reviewed commit `78f69a5`. It found no blocking issue. Every should-fix finding and the nits were fixed (A1-11 to A1-17), except one, recorded here:

- **Shadow cost in long iPhone lists:** shadows and a dark-mode SVG per card. This needs a device check, so it is **unverified** and listed in the runbook.

## Visual acceptance

- **References:**
  - `r3c-today-*` and `r3c-workout-*` (palette, type, card, buttons);
  - `r3x-logging-*` (current-set panel);
  - `p3x-rings-*`;
  - `p3x-navs-*` (glass).
- **Baselines:** `gallery-{390,768,1024,1440}-{light,dark}.png`.
- **iPhone:** simulator screenshots on the new development build, or unverified, with owner steps in the runbook.

## Open Questions

None.
