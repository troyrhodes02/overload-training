# Pitch 28 — Shareable Progress Cards

> Source: the owner's expanded pitch, Linear document "Overload — Pitch 28: Shareable Progress Cards" (Overload V1, created 2026-12-04), copied below unchanged (§1–§20). The owner's run prompt of 2026-12-04 approved it as the scope for this run and settled several of its open questions. Those decisions come first, in "Approved decisions for this run". Where they are more specific than the Linear text, they govern. The design doc, spec, and tickets preserve them, and `spec.md` → Resolved Decisions records how each was applied.

**Project:** Overload V1
**Milestone:** MVP 5C — Features on Both Clients (Linear: "Pitch 28 — Shareable Progress Cards")
**Type:** Feature
**Status:** Approved for the pipeline (owner run prompt, 2026-12-04)
**Appetite:** Medium (M)
**Client scope:** Both, web and native iPhone, in one run. The iPhone is the primary sharing experience, and the web download is the fallback.
**Plan placement:** Free (no capability; nothing here is gated)
**UI-bearing:** Yes
**Depends on:** Pitch 6 (Goals), Pitch 21 (the native iPhone app and mobile API), Pitch 4 and Guided Workout Logging (completed-set history), and Pitch 25 (Wing-It workouts, whose finished sets are eligible)
**Roadmap entry:** `docs/planning/pitch-roadmap.md` → Pitch 28. **PRD:** "Shareable Progress Cards". The PRD acceptance criterion is: "The card contains only what the lifter selected, and nothing posts automatically."

---

## Approved decisions for this run (owner run prompt, 2026-12-04)

These set the feature's boundaries. The pipeline preserves them through every artifact.

1. **Two card categories.**
   - A **Goal Achievement Card** comes from a goal that Overload's existing goal logic has established as reached.
   - A **Logged Set Card** comes from one saved set of a **completed** workout, planned or Wing-It.
   - **Sets from in-progress workouts are excluded** (this resolves §18 Q6).
2. **Free, on web and iPhone, as one vertical feature.** No Pro gating, paid templates, billing flows, or watermark purchases.
3. **What a goal card may show:** the exercise name, the goal target, the achieved result, the achievement date, optional identity, and optional branding.
   - A goal that is not reached never shows a "Goal achieved" action.
   - The goal engine and its formulas are unchanged.
   - No achievement, record, percentage, or improvement claim is invented.
4. **What a set card may show:** the exercise name, the logged weight with its unit, the reps, the performance date, optional identity, and optional branding.
   - Bodyweight, reps-only, and unit rules follow the existing application.
   - A set is never labeled a personal record unless the existing application already establishes that.
5. **Entry points and flow.**
   - Cards start from contextual actions in the existing Goals and completed-workout details.
   - The flow is: Select result → Customize → Preview → Share or Download → Return.
   - There is no social dashboard, feed, or card gallery.
   - The composer never opens on its own after a workout or a goal.
   - Making a card never requires going through Friends.
   - Cards are a visual export, distinct from Pitch 27's revocable template sharing.
6. **Three visual treatments: Dark, Light, and an optional Photo background.**
   - The style is premium, restrained, and on brand.
   - There is one portrait format suitable for stories.
   - No template editor, aspect-ratio matrix, stickers, custom fonts, AI art, or photo editor.
7. **Privacy and optional identity.** Exported content defaults to the selected achievement or set and its essential labels.
   - **Optional identity (display name or username) is off by default** and included only when the lifter selects it. This resolves §18 Q2.
   - Date and branding controls are visible and understandable.
   - The preview represents exactly what exports.
   - An exported card never embeds email addresses, account ids, unselected identity fields, unselected gym names or locations, other exercises or workouts, private plan contents, full workout history, other users' records, or hidden metadata.
   - Discoverability and incoming-share preferences are unchanged, and a discoverable profile does not imply the lifter wants their username on a card.
8. **Photos are temporary composition only.**
   - Nothing is persisted to Supabase Storage, the database, or any third party.
   - There is no photo library, media model, or public asset endpoint.
   - Camera and location metadata are not kept in the export.
   - A required new native module or dependency is evaluated against the Expo runtime and documented. No OTA or Production build is published to solve a development dependency.
   - Persistent uploads would halt the run.
9. **iPhone sharing uses the native iOS share sheet.**
   - Cancellation and recoverable errors are supported.
   - No guarantee is made about how a destination app places, crops, or edits the image.
   - No social-network APIs, no social credentials, and nothing posts automatically.
10. **The web offers equivalent selection, customization, and preview, with a downloadable image.** Browser sharing may be added where supported, never in place of the download. Both clients follow one visual specification. There is no separate card product per platform.
11. **Data integrity.**
    - No LoggedSet, LoggedExercise, Goal, baseline, or block is written.
    - No stored PR label, stored card, or stored card data.
    - No second progression or goal calculation.
    - A new card reflects the latest authorized values. An exported image is a static snapshot that cannot be revoked.
12. **Account isolation.**
    - Every card source is resolved against the authenticated account.
    - Another account's id reveals nothing.
    - No public training-history API, image endpoint, or anonymous lookup.
    - Adversarial authorization tests are required.
13. **Failure states** to handle:
    - no achieved goals, or no eligible completed workouts;
    - archived exercises, long names, and missing profile fields;
    - bodyweight sets;
    - an unavailable photo picker or a denied permission;
    - a render failure, a share cancellation, or a download failure;
    - a record that changed between selection and export, or a stale id;
    - units;
    - small screens and accessibility settings.

    No demo training records go into Production.
14. **Out of scope** (pitch §13 plus the run prompt): feeds, followers, leaderboards, comments, messaging, video or animated cards, social publishing APIs, automatic posts, AI captions or photos, media libraries, card galleries, public performance endpoints, new PR detection, new goal or progression formulas, nutrition or body cards, new analytics, and paid templates.

---

## 1. The Problem

Overload already helps lifters record workouts, measure progress, and determine when to progress, hold, or deload.

However, when a lifter accomplishes something worth celebrating—a goal reached, a difficult working set, or a meaningful improvement—there is no dedicated way to turn that moment into something visually compelling and easy to share.

Today, a lifter would need to take a screenshot, crop away unrelated interface elements, or manually create a graphic in another application.

Screenshots are not designed for sharing. They may include unrelated workout information or personal details, and they do not communicate the achievement as clearly as a purpose-built card.

Overload should make it easy to celebrate a specific achievement without exposing more information than the lifter intended.

**The opportunity:** Transform an existing, verified training result into a clean, shareable visual in a few deliberate actions.

This complements Overload's core purpose without changing its progression logic.

## 2. Desired Outcome

A lifter can select a completed goal or logged set, customize an attractive progress card, preview precisely what information will appear, and share it using their iPhone's native share sheet.

The same capability is available on the web through an image download.

The experience should feel native to Overload and require no design skills or external image editor.

**The central product rule: Nothing is shared unless the lifter explicitly chooses to share it.**

## 3. Appetite and Scope

**Medium complexity.**

This is one complete vertical feature spanning selection, composition, image generation, preview, and export on both supported clients.

The feature is intentionally limited to two card categories and a small set of customization controls.

A full social-media designer, template marketplace, public achievement feed, or photo-editing application would exceed the appetite.

If platform-specific image rendering becomes substantially more complex than expected, preserve the core goal/set card flow and reduce secondary visual customization rather than expanding the project.

## 4. The Proposed Experience

### 4.1 Entry points

A lifter can create a progress card from an eligible achievement or training record.

**A. Goal achieved**

From the existing Goals experience, a goal that has been reached offers a **Share achievement** action.

The card can communicate:

* Exercise.
* Goal target.
* Achieved result.
* Achievement date.
* Optional Overload branding.

A goal that has not actually been achieved must not be presented as completed.

**B. Logged set**

From the details of a completed workout, the lifter can select an individual logged set and choose **Share set**.

The card can communicate:

* Exercise.
* Weight and unit.
* Repetitions.
* Date performed.
* Optional Overload branding.

This should work for ordinary completed workouts and Wing-It workouts.

A manually selected logged set may be shared even when it is not a personal record. The card must not falsely describe it as a PR or goal achievement.

### 4.2 Card creation flow

The experience follows five simple stages:

1. **Choose:** Select a completed goal or logged set.
2. **Customize:** Choose the information and appearance.
3. **Preview:** See the exact resulting card.
4. **Export:** Share through iOS or download on web.
5. **Return:** Go back to the original achievement or workout.

The lifter must never be forced through a posting workflow.

A generated card is an output artifact, not a new workout or training-history record.

## 5. Card Types

### 5.1 Goal Achievement Card

**Purpose:** Celebrate a verified training goal being reached.

The card emphasizes the completed achievement rather than overwhelming the viewer with statistics.

Example content:

**GOAL ACHIEVED**

Bench Press

Target: 225 lb
Achieved: 230 lb

November 30, 2026

OVERLOAD

The actual exercise, values, and date must come from the lifter's authorized records.

The presentation should feel celebratory but restrained.

No arbitrary trophy, estimated strength improvement, ranking, or percentage achievement should be invented.

### 5.2 Logged Set Card

**Purpose:** Share a particular set the lifter is proud of.

Example content:

**TODAY'S WORK**

Incline Dumbbell Press

80 lb × 10 reps

December 3, 2026

OVERLOAD

The card is deliberately simple.

It celebrates the work without implying that the set was a record, an improvement, or a completed goal unless the underlying product can verify that designation.

The lifter chooses the set; Overload doesn't determine whether the performance is socially impressive.

## 6. Customization

The first release supports a small collection of intentional controls.

### 6.1 Information selection

The lifter can control whether optional details appear.

**Core content**

* Card category.
* Exercise name.
* The selected achievement or set result.

**Optional content**

* Performance date.
* Profile display name or username, when available.
* Overload branding.

Sensitive or identifying optional fields are initially excluded unless explicitly selected.

The card must remain understandable when optional information is hidden.

The preview updates when the lifter changes selections.

No information from unrelated workouts or other exercises should appear.

### 6.2 Visual styles

Provide a small number of coherent styles using Overload's existing brand language.

Proposed initial choices:

* **Dark:** A strong, minimal dark background.
* **Light:** A clean light background.
* **Photo:** A user-selected photo as the background.

The actual styles, typography, color treatments, and composition belong to the design-doc and native UI design stages.

All templates must make the performance details readable.

### 6.3 Optional photo background

The lifter can choose a photo from their device.

The selected photo appears behind the progress information, with a readable visual treatment.

The photo should not become a permanent training attachment or profile image.

No photo is required to generate a card.

The first release does not provide:

* Photo filters.
* Multiple photo layers.
* Background removal.
* AI-generated imagery.
* Advanced photo retouching.
* Video backgrounds.

The scope is selecting a background, previewing the composition, and exporting the finished image.

### 6.4 Image format

The primary iPhone presentation should be suitable for vertical sharing, especially Instagram Stories.

The design stage should define a consistent portrait output and readable safe areas so the card can be resized or positioned in the destination app.

Additional formats should not become a large matrix of templates.

A single consistently rendered, high-quality portrait format is sufficient for the MVP.

## 7. iPhone Experience

### Native sharing

On iPhone, the final card can be shared using the operating system's native share sheet.

This allows the lifter to select a compatible destination, such as:

* Instagram.
* Messages.
* WhatsApp.
* AirDrop.
* Files or an image-saving destination.

Destination availability is determined by installed apps and iOS support.

Overload provides the rendered image and lets the destination application handle its own composition or positioning.

**Overload never posts directly to an external social account.**

### Native expectations

The experience should:

* Feel consistent with Overload's current native navigation.
* Work with one-handed interaction.
* Support light and dark appearances.
* Respect existing safe-area and accessibility conventions.
* Clearly indicate whether the card is being prepared or is ready.
* Allow dismissal without modifying training data.
* Handle canceling the native share sheet without treating it as an error.

If the destination app does not appear in the share sheet, Overload still offers a supported image-saving or sharing path.

## 8. Web Experience

The web provides equivalent access to the two card categories, with a simpler export path.

The lifter can:

1. Open an eligible goal or completed workout.
2. Choose Share achievement or Share set.
3. Select visual preferences and optional details.
4. Preview the image.
5. Download the resulting image.

The web does not need to reproduce iOS-specific sharing behavior.

Where supported, ordinary browser sharing can be considered by the design stage, but **image download is the required fallback**.

The web and iPhone should produce recognizably consistent cards rather than unrelated visual products.

## 9. Privacy and Data Boundaries

Privacy is a first-class feature requirement.

### 9.1 Explicit user action

Generating a progress card is private until the lifter chooses to export or share it.

No automatic sharing occurs when:

* A goal is reached.
* A workout finishes.
* A personal best is detected.
* A progress recommendation changes.
* The lifter creates a preview.

No automatic invitation is sent to friends.

### 9.2 Explicit field selection

The exported image contains only the authorized card content and the fields the lifter selected.

It must not silently include:

* Email addresses.
* Private profile information.
* Unselected gym names or locations.
* Other logged exercises.
* Entire workout histories.
* Other users' data.
* Account identifiers or internal record identifiers.
* Private plan information unrelated to the selected result.

Using a card does not change profile discoverability or friends-only incoming-share preferences.

### 9.3 Account ownership

The selected goal or logged set must belong to the authenticated lifter.

One user must not generate a card from another user's private records by guessing an identifier or modifying a request.

Existing account-isolation guarantees remain mandatory.

The card-sharing workflow must not introduce a public endpoint for browsing logged performance.

### 9.4 Photo privacy

A user-selected photo should be handled as a temporary composition input, not as a new permanent user-uploaded data category.

The preferred product behavior is to avoid uploading the photo to Overload's servers.

Any architectural limitation that would require persistent uploads or third-party processing must be surfaced as a separate decision before implementation.

The exported image must not retain unnecessary location or camera metadata.

### 9.5 Local image destination

Once the lifter exports the final image to another application, Overload cannot control how that destination stores or redistributes it.

The user should understand that they are sharing a rendered image.

No promise of revocation applies after the image leaves Overload.

This is distinct from Pitch 27's revocable workout-template sharing.

## 10. Historical Accuracy

A progress card represents an existing training result.

It must never alter the result it represents.

The underlying logged set, goal, exercise, gym context, and training history remain authoritative.

If a past set has been edited, a newly generated card should reflect the corrected record.

A previously exported image is a snapshot and cannot be retroactively corrected or revoked.

The feature must not:

* Write back to LoggedSet.
* Modify a gym baseline.
* Recalculate progression differently from Overload's existing engine.
* Create a new achievement or PR classification.
* Change a goal's status.
* Rewrite an exercise name in historical records.

The image is a presentation of data, not another source of truth.

## 11. Empty States and Failure Behavior

### No eligible records

If the lifter has no completed goals or logged sets, the relevant share action should not present an empty or fabricated achievement.

A clear explanation can indicate that a completed result is needed.

### Goal not reached

A goal that is still in progress must not produce a "Goal Achieved" card.

### Missing or archived exercise

Historical results must remain readable even when the original exercise is no longer selectable in the active library.

### Bodyweight and different units

Cards should honor the existing exercise and unit conventions.

Do not force a weight onto a repetition-only or bodyweight performance that the original result does not contain.

### Rendering failure

If image generation fails, the lifter receives a recoverable error and can retry.

No workout, goal, privacy setting, or profile record is affected.

### Canceling export

Closing the share sheet or canceling the download leaves the original record unchanged.

### Photo permission denied

The lifter can still create a card with a built-in background.

The feature should request only the permissions it needs.

### Long content

Long custom exercise names and optional profile names must not overlap or disappear outside the exported image.

### Offline behavior

The app should follow its existing connectivity policy.

Pitch 28 must not introduce a new offline synchronization system merely to support image creation.

## 12. Plan and Entitlement Placement

**Free.**

Creating, downloading, and sharing progress cards is available to Free and Pro lifters.

This follows Overload's standing rule that capturing, retaining, and exporting one's own training records remains accessible on Free.

The feature must not require:

* A Pro subscription.
* A paid template.
* A watermark-removal purchase.
* An additional export entitlement.

Any optional branding is part of the product's visual presentation, not an advertising system.

Existing subscription behavior remains unchanged.

## 13. Explicitly Out of Scope

The following are deferred:

* Video cards or animations.
* Direct Instagram, TikTok, or other social API publishing.
* A public Overload achievement feed.
* Likes, reactions, comments, followers, or leaderboards.
* Automatic sharing with friends.
* Automatically generated posts after workouts.
* Social account linking.
* Public profile galleries.
* A template marketplace.
* AI-generated inspirational text.
* AI-enhanced photos.
* An advanced photo editor.
* Branded marketing campaigns or promotional automation.
* New personal-record detection algorithms.
* New progression, goal, or strength-estimation formulas.
* Body measurements, nutrition, and wellness achievements.
* A persistent library of uploaded progress-card images.
* A revocation system for images already exported outside Overload.

Any future expansion of social sharing should be separately scoped.

## 14. Rabbit Holes and No-Gos

### Rabbit hole A — Building a design application

Image cards naturally invite endless template options, fonts, stickers, layouts, and photo tools.

**Boundary:** The first release is a small, opinionated card composer, not Canva.

### Rabbit hole B — Inventing achievements

A lift may look impressive without meeting a tracked goal.

**Boundary:** Do not call a set a PR or goal achieved unless existing authoritative logic establishes that fact.

### Rabbit hole C — Public training-data exposure

It may appear convenient to create public image links or shareable data endpoints.

**Boundary:** A static exported image satisfies the product goal. Do not introduce a publicly readable training-history surface.

### Rabbit hole D — Permanent photo storage

Photo backgrounds may tempt a new media library or cloud-storage workflow.

**Boundary:** Temporary image composition is in scope; permanent user-photo storage is not.

### Rabbit hole E — Deep social integrations

Direct social posting may appear smoother than the share sheet.

**Boundary:** Use system sharing. Do not integrate social publishing APIs.

### Rabbit hole F — Turning cards into progression analytics

Generating cards from training records may encourage a new system of estimated records, milestones, or rankings.

**Boundary:** The card uses existing facts and never expands Overload's performance calculations.

### Rabbit hole G — Cross-platform rendering differences

An iPhone preview that differs from the exported file, or a web card with different data, undermines trust.

**Boundary:** The design stage must establish how output consistency and accurate final previews will be verified. Keep the number of formats limited.

## 15. Dependencies

### Product dependencies

**Pitch 6 — Goals**

Provides existing goal targets and progress/achievement state.

**Pitch 21 — Native iPhone**

Provides the Expo/React Native app, authenticated mobile API access, native navigation, and the device environment for sharing.

**Guided Workout Logging and History**

Provide authoritative completed-set records.

**Pitch 27 — Friends & Workout Sharing**

Provides neighboring share-related user experiences and established privacy conventions, but progress-card exports are fundamentally distinct from revocable workout-template sharing.

### Release dependencies

* Existing Production web/API and TestFlight functionality remains intact.
* The current account-isolation and history-integrity suites remain green.
* Native sharing and image-export capabilities are reviewed for compatibility with the current Expo runtime.
* New native dependencies, if genuinely required, are treated as a build/distribution decision rather than assumed to be OTA-compatible.

## 16. Acceptance Criteria and Definition of Done

The required product acceptance criteria trace to the PRD and roadmap's Shareable Progress Cards feature.

### A. Goal card

A lifter can generate a shareable card representing a real achieved goal.

The result accurately reflects the selected goal and does not invent an achievement.

### B. Logged-set card

A lifter can generate a card from a selected logged set.

The card shows the selected performance correctly, including relevant units.

### C. User-controlled content

The lifter controls the optional information included.

No unselected personal data or unrelated training information appears in the exported card.

### D. Photo background

A lifter can optionally select a photo background without being required to upload or permanently attach it to their training history.

A card can also be created without a photo.

### E. Native sharing

The completed image can be passed through the iOS native share sheet.

Overload does not automatically post or publish it.

### F. Web fallback

A lifter can generate and download a card from the web.

### G. Account isolation

No user can generate cards from another account's private goals or logged sets.

Existing account-isolation tests remain green.

### H. Historical integrity

Generating or sharing a card never changes the original training record, goal, gym baseline, or progression state.

### I. Reliable preview and export

The exported image accurately represents what the user saw and chose in the preview.

### J. Accessible interaction

The composer and its controls work within existing Overload accessibility, contrast, touch-target, and supported-screen conventions.

### K. Release verification

Required automated checks pass, and the owner performs a physical-iPhone check covering card creation and the native share sheet before native Production distribution.

A browser check confirms web image download.

No unperformed manual check is reported as passed.

## 17. Proposed Delivery Sequence

This is one feature pitch delivered through the existing pipeline, not multiple independent feature pitches.

**Phase 1 — Product and design**

* Approve the pitch boundaries.
* Establish the composition experience and card visuals.
* Confirm privacy and rendering architecture.
* Produce mobile and web design artifacts.

**Phase 2 — Complete vertical implementation**

* Build the selected-record flow.
* Build the card composer and final image output.
* Integrate native sharing and web download.
* Cover authorization, correctness, failure states, and historical integrity.

**Phase 3 — Staging verification**

* Run automated and security tests.
* Perform independent code review.
* Verify web export.
* Check the composer and native sharing on an iPhone.
* Correct findings before release preparation.

**Phase 4 — Separately authorized Production release**

* Prepare the reviewed web/API promotion.
* Verify Production deployment.
* Determine whether the native change requires a new TestFlight build or compatible OTA.
* Obtain the owner's explicit authorization before any native Production distribution.

No production promotion is implied merely because the staging implementation is complete.

## 18. Open Questions for the Design and Specification Stages

These decisions are intentionally visible rather than silently buried in implementation.

1. **Card layout and branding:** Which specific visual styles and branding placement best fit Overload? Design-stage decision.
2. **Optional identity fields:** Should the initial composer offer a display name, username, both, or neither? Privacy-sensitive product decision requiring explicit agreement before a public-facing default is set. *(Settled by the run prompt: optional, off by default; see Approved decision 7.)*
3. **Photo handling:** What existing platform capabilities can provide temporary photo composition without server-side persistence? Architecture/design decision; escalate if it requires new upload infrastructure.
4. **Image sizing:** Which portrait export size delivers acceptable iOS sharing quality while remaining reliable on web? Design/spec decision.
5. **Goal achievement source:** Which existing goal states qualify for a completed-goal card, including goals later edited or retired? Inspect existing rules and preserve their authority.
6. **Partial workout states:** Must a set's containing workout be completed, or is an already-saved set from an in-progress workout eligible? Product decision; default proposed scope is completed workouts only. *(Settled by the run prompt: completed workouts only; see Approved decision 1.)*
7. **Saved-card history:** Should generated cards be remembered in Overload? Proposed answer: no, not in Pitch 28. *(Settled: no; see Approved decision 11.)*
8. **Export metadata:** How will unnecessary photo metadata be stripped or avoided in final output? Architecture/spec decision, with privacy invariant fixed by this pitch.

## 19. Success Evaluation

Success should be judged by whether the lifter can complete the intended flow reliably, without oversharing, and without requiring help.

Qualitative success looks like:

* A lifter chooses a real achievement or set.
* They immediately understand what the card will reveal.
* The resulting image is legible and visually appealing.
* The card exports successfully to a chosen destination.
* The source training data remains unchanged.
* The user feels comfortable sharing it without having to crop away private information.

No new tracking infrastructure or third-party analytics is required to evaluate the first release.

## 20. Final Pitch Statement

**Pitch 28 turns an existing training result into an intentional, attractive, shareable image.**

It gives Overload a lightweight way for lifters to celebrate real progress while preserving the application's identity as a private, data-driven training tool.

The experience is user-initiated, accurate, privacy-conscious, available on Free, and shared through existing platform capabilities.

**Build the card. Let the lifter choose what appears. Let the operating system handle sharing. Never turn private training history into a public feed.**
