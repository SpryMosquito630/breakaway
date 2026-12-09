# Companion and content capabilities audit — November 16, 2026

This audit distinguishes existing local prototypes from completed new features. No parent accounts, remote sharing, telemetry, localization setting, or new tools cards were added.

## Idea 20: local coach/parent companion

Existing `src/screens/CoachTools.tsx`, `src/coach/domain.ts`, `src/coach/state.ts` and `src/coach/export.ts` provide developer-only Coach workspace and Team workspace routes. Settings exposes them through Developer tools only when `EXPO_PUBLIC_DEVELOPER_FEATURES=true`. The normal player experience remains account-free local training.

The local coach prototype supports original offline session generation, actual player/equipment/space constraints, session save/favorite/checklist and explicit PDF export. The team prototype stores organizer-entered aliases and eight subjective ratings, manual attendance, constrained balanced team suggestions, keeper rotation, editable lineups, manually entered results, and explicit CSV/SVG/PDF export. Independent storage has restore validation and destructive-action confirmation. `docs/coach-team-tools.md` records details and content limitations. The targeted Coach batch reran existing coach/team domain tests successfully.

This is not a parent companion account or a multi-device product. There is no verified guardian relationship, linked player identity, invitation delivery, remote permission grant, shared training feed or live RSVP. No such behavior should be described as shipped. Recommendation: preserve this prototype until a concrete local companion workflow is selected; review its existing routes before expanding navigation. The current pass audited code/contracts but did not exercise native PDF/share sheets or the developer-only companion UI.

## Idea 27: content editor

An existing player-owned local custom-drill editor is reachable through Train → Drills → Manage library → Create drill. It supports name, cue, up to eight steps, reminder, focus, space and equipment; validates before save; caps the custom library at 40; versions edits; and preserves frozen active-session instructions. Custom drills enter the actual catalog and can be opened, added to plans and organized into playlists. Deletion checks references in active practice, the saved plan and playlists.

Browser fixture QA on the existing 8086 app, isolated `coach-saved` Playwright session at 390×844: opened the route through its real controls, pressed Save with empty fields and observed its validation alert, entered an original two-step fixture with Ball control/Small space, saved, and read the exact version-1 record back from local storage. The screenshot is `output/playwright/content-editor-fixture-dark-390.png`. No user data was changed; the fixture exists only in the isolated browser context. Existing training contracts cover custom record sanitation and frozen-session behavior. This establishes the existing local editor; no new editorial CMS was implemented. Remote publishing, staff roles, catalog approval, translated content and licensed media management remain separate work.

## Idea 28: localization groundwork (read-only proposal)

The app currently has inline English UI copy and fixed English domain values such as focus, equipment, weekdays and protocol text. Dates often use platform `toLocaleDateString`, but this is date formatting, not product localization. No i18n package or translation catalog was found in the inspected app dependencies/source.

Recommendation: keep persisted domain IDs/legacy values stable; introduce a small typed presentation-message catalog first, beginning with the ten-step onboarding and core Train/Practice/Progress/Coach routes. Localize labels separately from saved values, pluralization and accessibility text. Decide the first additional language and qualified reviewer before claiming language support. Device QA must include text expansion, large text, date/number formats and RTL only if a selected language needs it. No locale selector or partial translation was shipped in this pass.

## Idea 29: analytics groundwork (read-only proposal)

No analytics event SDK or event collector was found in the inspected application source/dependencies. Firebase packages are used for existing hosted analysis identity, not evidence of analytics. Existing local history already records actual elapsed practice, completion and manual test results; it should remain the source for player-facing progress.

Recommendation: define a small event dictionary and privacy boundary before adding a collector. Potential operational events are setup completed, session started, session ended with elapsed-time bucket, test saved with protocol identifier, and explicit plan edit; exclude names, age, body measurements, journal text, questions/replies, clip data and raw test values. Keep operational diagnostics distinct from training outcomes. The owner still needs to choose whether any remote analytics is warranted, its purpose, retention and opt-in behavior. A local-only aggregate export can validate usefulness first. No tracking or consent UI was added.

## November 16 overnight follow-up: ideas 24, 28 and 29

The read-only proposals above describe the earlier audit, not the final overnight state. Settings now exposes a native-content Offline library (idea 24) and opt-in Local diagnostics (idea 29). A typed English/Spanish presentation catalog and locale formatting helpers provide limited localization groundwork (idea 28), with no language selector or claim of full Spanish support. Exact asset bytes, current coverage, privacy boundaries, implementation paths and verification limits are recorded in `docs/offline-localization-diagnostics.md`.

## November 17 staff authoring follow-up: idea 27

A separate local staff workflow now exists in `tools/content_authoring/` (see its README), using `src/domain/staffContent.ts`. It seeds authored program/drill text into a draft, edits through validated JSON pointers, saves versioned audit snapshots, previews actual weeks/setup/selected stages in standalone HTML, and exports SHA-256-addressed reviewable JSON. Import validates the actual envelope, digest, content schema and local media bytes, then creates a new draft with source lineage. It does not repurpose the player custom-drill editor or change the app catalog.

Media assignments require source/license/evidence URLs, creator and attribution, reviewer/time/rights notes, a bounded local asset path and matching SHA-256. Seeds deliberately have no media; there is no generation, placeholder fallback or remote fetch. Required evidence is structurally checked; legal rights, source truth and movement quality still require human review. The tool supports local authoring and editorial handoff, not hosted CMS roles, remote publishing or production approval.

Verification: seven passing authoring tests including spawned real CLI edit/preview/export/import, invalid stages/cross-references/setup/rights, traversal, digest tamper and missing asset rejection. Generated HTML was opened in an isolated browser at 1100×850 and 375×812; four weeks/twelve drill slots rendered, an edited stage-three selection appeared, native disclosure controls worked and no horizontal overflow was measured. Screenshots are `output/playwright/staff-content-preview-1100.png` and `output/playwright/staff-content-preview-375.png`. No deployment or app catalog import occurred.
