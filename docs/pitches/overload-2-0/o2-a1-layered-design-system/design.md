# Overload 2.0 · A1 — Design

The visual contract is the program's [design-system contract](../o2-00-design-governance/design.md) §2 to §12. This slice implements its foundations and changes no screen layout. This document records only what A1 itself decides about appearance.

## Screens

| Surface | What changes | Reference |
|---|---|---|
| Every existing web screen | Picks up the Layered palette, Geist, the pill button, the 48 px input and the 12 px control radius automatically, through the shadcn names mapped onto Layered values (RD-3). Layouts are unchanged. | `r3c-*` (palette and type) |
| Every existing iPhone screen | Picks up the Layered palette and Geist. `Surface` becomes the Layered card (radius 20, the dark gradient, elevation), `Button` a pill with the primary glow, and `Chip` uses the status pairs. Layouts are unchanged. | `r3c-*` |
| `/design-system` (web, non-production) | A gallery of every foundation: surfaces, type roles, buttons, tags, avatars and badges, the card and panel (current set), rings, glass and the icon map | `r3x-logging-*`, `p3x-rings-*`, `p3x-navs-*` |

## States

The gallery is static. A Production build renders not-found.

## Accessibility

- Contrast is tested for every text pair and every meaning-carrying part (contract §2.4).
- Rings have word labels.
- Section labels are headings.
- The glass falls back to a solid material under reduced transparency and where blur is unsupported.
- The press scale is removed under reduced motion.

## Mobile design

There is no new native screen. The primitives change in place, which is why the native build is needed:

- react-native-svg for the card gradient and rings;
- Geist bundled through `useFonts`.

## User guidance

None. There is no new feature. A What's New entry for Overload 2.0 is written when the redesigned screens ship (A3/A4), not for foundations.
