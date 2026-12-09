# Staff content authoring

A local CLI for staff-authored program weeks, drill setup, all three stages, and media rights records. This is separate from the player-owned custom-drill editor. It never writes the player catalog, player data, app navigation, or a remote service.

Run from the repository root with the existing `tsx` dependency:

```sh
npx tsx tools/content_authoring/cli.ts init midfielder-review 'Staff author'
npx tsx tools/content_authoring/cli.ts set midfielder-review /programs/0/weeks/0/title '"Control and release"' 'Clarified the opening week'
npx tsx tools/content_authoring/cli.ts set midfielder-review /programs/0/weeks/0/drills/0/stage 2 'Selected the build stage'
npx tsx tools/content_authoring/cli.ts validate midfielder-review
npx tsx tools/content_authoring/cli.ts preview midfielder-review
```

Open the printed HTML path in a browser. Weeks show the actual referenced drill, selected stage, setup/equipment, target, cue, full steps, reminder, and any assigned media with attribution/evidence links. Details expand/collapse with native keyboard controls. There are no external scripts, fonts or automatic remote requests. Source/license/evidence links open only when followed. `preview` verifies all media bytes first.

`init` copies the existing midfielder program and its referenced drills as an editable draft. It assigns **no media**: existing assets must be deliberately selected with source and license evidence. Seeded text is existing app-authored instruction, not newly verified coaching advice. The schema supports 1–20 programs, 1–12 weeks per program, 1–8 unique drill references per week, 1–100 authored drills, and exactly three stages per drill. Program/drill IDs are stable lowercase slugs. New programs/drills/media can be added by replacing their complete JSON arrays via `set`; valid complete records are required at every saved revision.

`set` uses JSON Pointer, with `~0` for `~` and `~1` for `/`. Values must be JSON; shell-quote them literally as above. Replace an entire array to add/remove an entry. Identity and audit fields are tool-managed. Invalid edits fail without changing the saved draft. Every successful save writes a separately named immutable revision snapshot and increments the revision. The current draft remains in `work/drafts/`; snapshots are in `work/revisions/`. These directories are ignored by git. Save/export failures report retained snapshots; no automatic cleanup discards them.

After local editorial review:

```sh
npx tsx tools/content_authoring/cli.ts set midfielder-review /status '"review-ready"' 'Reviewed instructions, setup and media evidence'
npx tsx tools/content_authoring/cli.ts export midfielder-review
# Substitute the exact filename printed by export:
npx tsx tools/content_authoring/cli.ts import midfielder-review-r4-012345abcdef.json midfielder-next 'Importing staff author'
```

Exports are non-overwriting, reviewable JSON envelopes named with content ID, revision and SHA-256 prefix. They contain schema version, author/change note/timestamp, complete content and the full content digest. Put an externally reviewed bundle in `work/exports/` to import it. Import accepts a basename from that directory, verifies envelope/schema/digest and every local media file, then saves under a **new** draft ID at revision 1 with source-bundle lineage in its change note. Existing drafts are never replaced by import. A digest detects accidental/tampered bytes; it is not an identity signature or approval.

## Media contract

Each media entry requires `id`, repository-relative `file`, `kind` (`image` or `video`), full lowercase `sha256`, `sourceUrl`, `creator`, `license`, `licenseUrl`, `attribution`, `evidenceUrl`, `reviewedBy`, `reviewedAt` (UTC ISO timestamp), and `rightsNotes`. Each drill assigns entries through `mediaIds`. All reference IDs must resolve. There are no remote-media fallbacks or generated placeholders.

Use existing provenance files under `assets/drill-photos/`, `assets/drill-demos/`, etc. as source evidence, and review their actual source/license links and usage restrictions. Record the exact source page and rights evidence, required attribution, actual reviewer/date and relevant use limits; preserve any release/endorsement limitations. Do not invent evidence. `shasum -a 256 assets/path/file.webp` computes local bytes. The validator requires all evidence fields, safe HTTPS URLs, safe `assets/` paths, matching kind/extension, regular existing local files without symlinks, a 100 MiB media cap and matching hashes. **It cannot verify legal entitlement, link availability, attribution accuracy, movement quality or the reviewer's identity.** Those remain editorial review responsibilities. No media package has been licensed or cleared by this implementation.

All JSON inputs are limited to 1 MiB; IDs/path inputs are bounded. No deployment, staff authentication, remote publishing, concurrent editing, translation workflow, app-catalog importer or production approval system is included. App catalog adoption requires a separately reviewed application change. The CLI's `review-ready` flag means ready for local human review; it does not grant publishing approval.

## Verification

```sh
npx tsx --test tests/staff-content.test.ts
```

The suite covers real CLI init/edit/save/validate/preview/export/import, revision/lineage preservation, export gating, digest tampering, unknown schema, oversized/malformed JSON, invalid dates, missing/duplicate references, invalid stages, incomplete setup, required media evidence, path traversal and missing assets. Browser QA opened a generated preview on loopback at 1100×850 and 375×812, confirmed four weeks/twelve drill slots, rendered a real stage-three edit, operated the disclosure control, and found no horizontal overflow. Screenshots: `output/playwright/staff-content-preview-1100.png` and `staff-content-preview-375.png`. The only initial browser console message was a harmless missing favicon request from the temporary static server. Native app behavior was untouched.
