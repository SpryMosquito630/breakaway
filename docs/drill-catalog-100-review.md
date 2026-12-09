# 100-drill catalog review — 2026-12-01

The active catalog now contains **100 distinct IDs**: the previous 38 plus 62 original app-authored practices. The base export contains 98; the existing `combinedCatalog` function adds the two legacy keeper routines. Legacy IDs, revision numbers, storage version, saved manual plans and frozen session snapshots retain their existing behavior.

| Focus        | Active routines |
| ------------ | --------------: |
| Ball control |              19 |
| Dribbling    |              16 |
| Passing      |              25 |
| Weaker foot  |               6 |
| Finishing    |              12 |
| Defending    |               9 |
| Quickness    |               7 |
| Stamina      |               6 |

There are eight goalkeeper-specific practices, including six new handling/distribution routines. There are 30 small-space and 70 open-space routines. Thirty-three require no extra gear beyond a ball; 45 use a partner, seven a wall and 56 markers (these equipment counts overlap). All 100 have English and Spanish instructions, individual observation/common-error prompts, and three task-specific stages: **300 stages**. Ten new ball-path diagrams extend the existing 28. Diagrams illustrate paths and are not human technique demonstrations.

## Content decisions

New learning problems include grounded aerial control with foot, thigh and chest; moving reception; live shielding and opponent-dependent exit choices; Cruyff turns, body feints and double touches; first-time passing, support runs, overlaps, disguise and delivery to a moving player; first-time, cutback, turn, combination, low-bounce and diagonal-arrival finishing; passing-lane screening, interception, recovery and press-or-drop decisions; reactive footwork; sustainable football movement; and grounded goalkeeper handling and distribution.

Each new ID records its learning distinction, practical development scope, primary coaching source and the principle used. The source is conceptual grounding, not a published reproduction of that routine. The app authors the setup, pacing, stage counts, English/Spanish copy and adaptations. FIFA, the FA and US Youth Soccer do not certify or endorse these routines. No physical coaching trial or professional technique review has been claimed. Youth age ranges in sources do not establish validated loads for every app age band; first stages use simple coordination tasks and later tasks depend on demonstrated control.

Progression changes the task: feed type, continuous movement, visual cue, opponent choice or a new contact sequence. Work/rest counts remain optional pacing guidance. A cross-author figure-eight overlap was removed during editorial review and replaced with chest reception. Finishing setups explicitly allow ground markers and clear empty runout; a goal or backstop is optional, matching the existing equipment profile.

## Planner and persistence

The existing position support pools now include selected new outfield tasks and all six new keeper tasks. Recommendations continue to apply equipment, space and position eligibility. Explicit library selection stays available. Tests cover both experience choices, all three age bands, all five positions, all eight focuses, both spaces and all eight gear combinations: **3,840 profile combinations**. Dated rotation tests confirm every new ID can enter a real generated plan, including all six new keeper IDs reserved as position support alongside a Dribbling focus. Each appended routine also survives session snapshot restoration while a legacy manual plan remains unchanged.

## Media truth

| Current delivery                                              | Count |
| ------------------------------------------------------------- | ----: |
| Written guides                                                |   100 |
| IDs with reviewed professional online technique references    |   100 |
| Distinct original professional online source videos           |    45 |
| IDs with existing licensed offline core-action video examples |    19 |
| Distinct existing bundled video files                         |    16 |
| IDs without an offline video example                          |    81 |
| IDs with a contextual photograph/poster                       |    30 |
| Exact complete routines verified on film                      |     0 |

All 62 added IDs retain **no bundled offline video or photograph mapping**. Each now has a separate professional online technique reference. None borrows offline assets to inflate coverage. In-app details distinguish the online example from the offline written guide and disclose the precise movement/setup difference. The 2026-11-16 media inventory remains a dated audit of its original 30-drill cohort; it is not the current 100-drill inventory.

[Current machine-readable inventory](research/catalog-expansion-2026-12-01.json) lists all 62 sources/development notes and all 81 missing-video IDs. It can be rebuilt with `npx tsx tools/content_authoring/audit-catalog-expansion.ts`. Existing clips, licenses, hashes and offline asset bytes are unchanged.

The 2026-12-02 media pass matched professional online sources against actual visible movements across ball mastery, receiving/passing, finishing, defending, reactive/endurance and grounded goalkeeper groups. A technique excerpt remains a component reference; it does not verify the whole routine or every stage. Online availability and rights to bundle offline remain separate checks. Temporary research downloads were used for motion inspection; no source video entered production assets, and no creator contact, purchase or offline licensing grant occurred.

## Verification

Focused catalog, complete EN/ES presentation, pacing, position, planning, training-program, media-license/hash and offline-manifest tests pass. The root agent's canonical check passes TypeScript, formatting and the full test suite, excluding preserved sync duplicates named `* 2.*`. New focused checks additionally exercise all new IDs through dated rotation and persistence. Local web catalog verification is recorded in `output/playwright/catalog-100/`; no native build, deployment, or modification of native app data is part of this task.

The completed 2026-12-02 media pass provides **100 drill references from 45 original professional source videos**, played inside the app for eligible older profiles. Existing offline coverage remains 19 mappings and 81 gaps. See [the current in-app reference review](professional-video-reference-review.md) for exact movements, source intervals, limitations, provider metadata freshness and platform verification. The [initial 15-reference batch](7mlc-video-reference-review.md) remains historical context.
