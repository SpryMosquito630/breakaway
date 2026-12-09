# Evidence coverage and limitations

Review date: November 15–16, 2026. This ledger distinguishes the files requested in the latest message, files actually available, supplementary prior sources, visual-review resolution and unsupported claims.

## Requested assets

The latest message contains **six video file entries representing five recording/date groups**, plus **15 inline screenshots**. The November 14 MOV/MP4 entries share a base name; they are only candidate alternate encodings. They were not available to hash, so they are not declared identical.

| Requested recording/date group | File entries | Availability and review                                                            |
| ------------------------------ | ------------ | ---------------------------------------------------------------------------------- |
| November 14, 13:22:03          | MOV + MP4    | Both new Photos paths unavailable. No exact copy recovered.                        |
| November 13, 21:59:24          | MP4          | Exact named prior upload recovered from earlier chat attachment storage; reviewed. |
| November 10, 21:58:56          | MP4          | New Photos path unavailable. No exact copy recovered.                              |
| November 8, 10:30:44           | MP4          | New Photos path unavailable. No exact copy recovered.                              |
| November 6, 07:51:26           | MP4          | New Photos path unavailable. No exact copy recovered.                              |

All 15 images were visually available inline in the chat and individually reviewed. Their temporary Photos files were not readable locally; no local image-pixel measurement is claimed. S12 is a visibly repeated/lower-resolution Footly Fuel composition. [Screenshot inventory and analysis](screenshot-design-analysis.md) assigns S01–S15 and preserves the original attachment names.

## Available recordings reviewed

| Evidence                       | Verified identity      |      Duration | Actual decoded frames | Sequential all-frame sheets | Provenance                                                                                                                          |
| ------------------------------ | ---------------------- | ------------: | --------------------: | --------------------------: | ----------------------------------------------------------------------------------------------------------------------------------- |
| V1: November 13 MP4            | Skillers / Skiller AI  |      51.408 s |                 3,066 |                          64 | Exact named prior upload recovered; container metadata lists 3,067 frames, but decoder and extraction agree on 3,066 actual frames. |
| V2: supplementary IMG_6208.mov | Footly                 |     258.013 s |                 7,741 |                         162 | Earlier user-provided Messages attachment; no proof it is byte-identical to any currently missing named video.                      |
| V3: supplementary IMG_6235.mov | Baller Lab             |     100.372 s |                 3,011 |                          63 | Earlier user-provided Messages attachment; brand visible in recorded demo. No proof it replaces a currently missing named video.    |
| **Total available review**     | Three recorded sources | **409.793 s** |            **13,818** |                     **289** | One exact requested recording plus two supplementary sources.                                                                       |

Do not summarize this as “all six uploaded videos watched” or “three of five requested recordings recovered.” The supplementary sources are useful additional evidence with different filenames and explicit provenance, not verified matches.

## What frame-by-frame review means here

Every decoded temporal frame in V1–V3 was represented in a sequential, numbered contact sheet and visually inspected by the assigned reviewer. These sheets use small thumbnails to establish complete state/motion coverage; this is **not a claim that all 13,818 frames were individually read at full original resolution**.

Readable original-resolution keyframes were inspected for screen content and controls. Dense consecutive original-frame crops were used to examine selected motion windows. The motion reviewer independently inspected 334 consecutive source-frame crops across 13 Skiller interaction windows; the media reviewer also reviewed the complete Skiller timeline and original-resolution states. Footly and Baller Lab detail coverage is recorded in their individual reports. Counts from separate reviewers must not be added together as unique source frames without deduplication.

The original recordings, hashes, exact presentation timestamps, sequential sheets and selected keyframes permit rechecking a finding. A high frame count does not prove an app's rendering performance, and a still image cannot prove motion timing.

## Reports and reproducibility

- [V1 full screen/state analysis](video-nov13-analysis.md)
- [V2 supplementary Footly analysis](video-supplementary-img6208-analysis.md)
- [V3 supplementary Baller Lab analysis](video-supplementary-img6235-analysis.md)
- [Measured motion windows and proposed tokens](motion-and-formatting-spec.md)
- [Screenshot-by-screenshot review](screenshot-design-analysis.md)
- [Actual current Breakaway audit](current-breakaway-audit.md)
- [Feature-gap matrix](feature-gap-matrix.md)

Local raw evidence is kept under the git-ignored work/competitor-review-2026-11-15 directory. The recovered-manifest.json and supplementary-manifest.json record source provenance, hashes and probe metadata. Frame-index manifests map numbers to presentation timestamps instead of assuming a perfectly constant frame interval.

Only derived frame sets created for this review may be removed after inspection, when no reviewer needs them. Original source copies, sequential contact sheets, timestamp indices and selected evidence remain available; frames can be regenerated from the retained recording. No original user attachment or existing project history is deleted for cleanup.

## What was not verified

- The four unavailable newly named recording/date groups, their motion or their screen sequences.
- Spoken audio: no paid transcription or remote video/audio upload was used.
- Actual competitor workout completion, video-analysis accuracy, score calibration, GPS precision, live body tracking, backend reliability, public-rank integrity, food recognition, payment completion or notification delivery unless a specific report explicitly records the corresponding visible interaction. A primer or staged screenshot does not establish a working integration.
- Competitor source fonts, exact shadow recipes, easing constants, spring values or native frame performance.
- Downloads, revenue, retention, prices or review sentiment. Those require a separate store/review research task rather than inference from attractive design.
- New native-device validation of Breakaway. The current-source audit and saved browser screenshots do not replace a physical-device test.

## How to close the missing-source gap

Provide persistent copies of the four remaining recording/date groups through a Finder folder, a ZIP, or a newly readable attachment. Keep the file names so the manifest can establish identity. The November 14 MOV/MP4 pair needs only one playable source if they show the same recording; a hash/content check can confirm that after access is restored.

Until then, the mega plan is supported by the 15 visible images and three explicitly identified recordings, and its missing-evidence section remains open. No transition from a missing recording is invented.
