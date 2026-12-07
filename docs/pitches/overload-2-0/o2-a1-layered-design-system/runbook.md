# Overload 2.0 · A1 — Runbook (owner)

Nothing here touches Production.

## 1. Staging web

After the A1 PR merges, the staging URL shows the Layered palette and Geist on every screen.

- The gallery is at `/design-system` on staging. It is not-found on Production.
- Check a few screens in light and dark: login, Today, a workout, History, Settings. Layouts are unchanged by design; A2 to A4 redesign them.

## 2. New staging development build (OVE-332)

A1 adds `react-native-svg` and changes the splash colours, so the iPhone needs a new development build. Older builds keep their last OTA.

1. Install the new staging development build from the EAS link in the PR or the final report.
2. Open it and confirm the API origin under More → Settings → Diagnostics.
3. Check:
   - Geist type;
   - Layered cards: radius 20, and a subtle top gradient in dark;
   - pill buttons, with a glow on the primary;
   - tags in green, amber and blue fills;
   - light and dark;
   - Larger Text;
   - Reduce Transparency, where the system tab bar turns solid.
4. Scroll long lists (History, an exercise's history, the library) in dark mode and watch for stutter. Shadows and the card gradient are the risk; a run can't measure this.
5. Report anything that looks broken.

## 3. No owner action needed for

- Linear, docs or skills;
- Production, which is not part of this program run.
