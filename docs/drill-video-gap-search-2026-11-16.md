# November 16 drill-video coverage and source review

The active catalog contains **30 drill IDs; 19 have in-app filmed core-action examples using 16 distinct active MP4 clips. Eleven gaps remain. Zero clips were added in this pass.** The November 15 audit's 18/15/12 count predates the accepted November 14 `wall-open` excerpt. This corrects the current count without changing that historical audit.

The authoritative active inventory, including registry precedence, every file's SHA256, dimensions, duration, codec, bytes and remaining IDs, is [coverage-review-2026-11-16.json](../assets/drill-demos/coverage-review-2026-11-16.json). Active video payload is 10,234,305 bytes (9.76 MiB). The older `sole-contact.mp4` is superseded by `ballwork-sole.mp4` and is excluded from active counts. Variant reuse is limited to the same underlying technique (`weak`, `weak-v`, `weak-cut`).

## Additional primary-source research

This pass ran 12 Creative Commons filtered YouTube searches across gate dribbling, shielding, foundations/stopping, sole paths, pass/follow/collect, keeper distribution/self-toss and scanning. Search membership was only discovery: each candidate below received a separate original creator metadata request. All eleven returned the explicit `Creative Commons Attribution license (reuse allowed)` field. Normal public acquisition succeeded for two sources and returned HTTP403 for eight; one remained metadata-only. No login, access-control bypass, alternative mirror or standard-copyright download was used. The source/license metadata fields and metadata hashes are preserved in [research-2026-11-16.json](../assets/drill-demos/research-2026-11-16.json); full transient research stays under `work/drill-gap-research-2026-11-16/`.

[YouTube's primary license explanation](https://support.google.com/youtube/answer/2797468?hl=en) distinguishes standard uploads from CC BY reuse and requires attribution. A CC field does not by itself certify movement suitability, performer releases or third-party rights. None of the candidates below was integrated, so no new license/endorsement claim is made in the app.

| Creator/source | Direct review result | Decision |
| --- | --- | --- |
| [State Soccer — Master Dribbling for Soccer](https://www.youtube.com/watch?v=wwpV-_uHBPY) | Creator description explicitly describes gates; 23 seconds. Public download HTTP403. | Strong gates lead, but actual complete movement could not be inspected; no mapping. |
| [Yael Averbuch West — Basic Soccer Turning Series](https://www.youtube.com/watch?v=J7zzBzbh8ug) | Acquired full 73-second source; chronological frames every two seconds inspected. Shows stop turn, drag back, inside/outside hook, Cruyff, L and step-over. | Useful existing-turn examples, but no verified side-on shielding sole-roll routine, three foundations/sole stop or forward/side/back sole path. No gap mapping. |
| [Yael Averbuch West — Soccer Dribbling Time Trial](https://www.youtube.com/watch?v=WI-s7ZI6R_c) | Acquired full 170-second source; chronological frames every four seconds inspected. Single-file cones, slalom and lateral rolls; picture-in-picture contributions. | No paired-gate choice sequence or passing/collection routine. No mapping; additional contribution rights not independently asserted. |
| [Supreme Sport — Soccer Drills 4–5 year olds](https://www.youtube.com/watch?v=OiPxv-agiOE) | Original-channel metadata reviewed; no source acquisition attempted after other candidates established the access pattern. | Uninspected lead only; no mapping. |
| [The Coaching Manual — Receiving And Turning U8](https://www.youtube.com/watch?v=AgYjTunpVZ8) | Primary creator CC field; public download HTTP403. | No action verification, no mapping. |
| [Progressive Soccer — 10 Easy Ball Mastery Exercises](https://www.youtube.com/watch?v=QreSmFCibAU) | Primary creator CC field; public download HTTP403. | No verified prescribed sole path/foundations-stop sequence. |
| [Progressive Soccer — 5 Beginner Soccer Drills](https://www.youtube.com/watch?v=6m3cQucR2i4) | Primary creator CC field; passing/dribbling chapters listed; public download HTTP403. | No verified pass/follow/opposite-foot-brake or diagonal pass/collect. |
| [Little League Soccer — Goalkeeper Skills Challenge](https://www.youtube.com/watch?v=5IJn3U2GEug) | Primary creator CC field; handling challenge description; public download HTTP403. | Grounded face-height self-toss and catch-to-chest not verified. |
| [GAWFOOTBALL — short U0zdtgbomOg](https://www.youtube.com/watch?v=U0zdtgbomOg), [8qz3TbWDTic](https://www.youtube.com/watch?v=8qz3TbWDTic), [HYjr_QX1Aus](https://www.youtube.com/watch?v=HYjr_QX1Aus) | Three creator CC metadata records; description includes distribution. All public downloads HTTP403. | Neither precise keeper routine verified. |

Acquisition summary: **11 candidates: two downloaded, eight HTTP403, one metadata-only**. No candidate counts as a completed in-app demonstration.

## Stock and Commons checks

Primary [Pexels License](https://www.pexels.com/license/) and [RDNE's 7187083 source page](https://www.pexels.com/video/man-playing-soccer-on-a-soccer-field-7187083/) were reviewed. Existing acquired Pexels 7187083, 7187061 and 7187046 were inspected chronologically at two-second intervals: cone weaving/turning and close sole work, without four paired gates, the prescribed scan rhythm, or pass/collect. They were not relabeled as the missing drills. Existing TopTekkers `2d0XwK1vE84` sole-push footage was inspected through its full duration and does not establish the prescribed forward/side/back sole path.

[Pexels 8813016](https://www.pexels.com/video/a-boy-catching-a-football-8813016/) is described as passing/catching, not the required self-toss. [Pexels 6084018](https://www.pexels.com/video/soccers-player-training-6084018/) describes a shot save. [Real Madrid's Commons training file](https://commons.wikimedia.org/wiki/File:Train_like_a_Real_Madrid_goalkeeper!_-_Courtois,_Lunin_%26_Altube.webm) describes jumps, saves, weights and a mini-match; the Commons page also flags its license as not yet independently reviewed. Those pages do not establish the gentle grounded self-toss or low roll/return/foot-stop/pick-up routine. No professional footage was downloaded or assigned based only on a name or thumbnail.

## Verification and remaining delivery

Every one of the 16 active MP4s passed full forward decoding and ffprobe inspection: H.264, yuv420p, one video stream, no audio, under 30 seconds and below 3 MiB each. Hashes are distinct across distinct active files. The inventory test compares all 30 ground/keeper IDs with actual direct-registry precedence, verifies every hash/byte count, checks codec evidence and confirms every missing ID has a filming brief. Decode checks establish file integrity. An isolated Playwright session on verified Breakaway `localhost:8086` showed All = 30 and Videos = 19. `wall-open` played its actual bundled 854×480, 3.833-second MP4 muted and looping: time advanced 2.7288→3.331 seconds over 600 ms at 1× and 0.6206→0.9211 over 600 ms at 0.5×. At 390×844 the player measured 350×196.875. Leaving detail removed its video element. [Browser screenshot](../output/playwright/drill-wall-open-2026-11-16.png). A fresh isolated local test profile was used with no practice completions/account calls. Existing player behavior and registry source were unchanged; native-device playback remains unverified.

The five direct-video/inventory tests pass. The broader media-photo check currently fails because pre-existing `* 2.webp` duplicate copies are present in the photo directory; no duplicates were deleted in this media research pass. Whole-project TypeScript currently reports a separate duplicate `tests/clip-url-owner.test 2.ts` missing the replay driver `update` member. These unrelated existing issues are reported to the coordinating agent.

The [filming shot list](drill-filming-gaps.md) now gives exact action, camera placement, take duration and acceptance criteria for the 11 remaining routines. They remain an actual licensed-footage delivery dependency. Photographs, external links and authored movement guides are not counted as films.

## Additional source review and delivery ledger

The coverage inventory now includes a machine-checked `unfilledDelivery` ledger, derived from the actual online registry: **11 offline gaps = 7 external technique references + 4 drills without any video reference**. None of those seven is currently eligible for an in-app YouTube embed: creator child-directed status remains unknown, so the existing player exposes an external YouTube link. They show a relevant technique with explicitly recorded differences; none is a verified complete rendition of the authored routine. Adding external references to the 19 bundled demonstrations would therefore overstate filmed routine coverage.

| Remaining drill | Existing delivery | Full routine still needed |
| --- | --- | --- |
| `gates` | External gate-dribbling reference | Four paired gates, close control and visible next-gate choice at walking pace. |
| `foundation-stop` | External foundations/sole-stop reference | Exactly three inside touches, balanced sole-stop hold and opposite-side repetition. |
| `shield-turn` | External shielding-turn reference | Side-on far-foot sole roll and balanced uncrossed turn, at the prescribed pace. |
| `gate-pass` | External partner gate-passing reference | Solo gentle gate pass, walk to collect and alternate-foot reset. |
| `carry-scan` | External close-carry reference | Readable head/eye lift every three touches, stop and return. |
| `keeper-hold` | External general self-throw/catch reference | Football self-toss no higher than face, catch to chest, feet grounded. |
| `keeper-roll` | External goalkeeper ground-roll reference | Ground roll, partner return, foot stop, stopped-ball pickup and other-hand reset. |
| `push` | No video reference | Solo inside-foot push toward a spot, walk after it, stop and alternate foot. |
| `weak-roll` | No video reference | Same working sole guides the ball forward, sideways and back in one complete path. |
| `pass-brake` | No video reference | Soft pass, walk after it, opposite inside-foot stop and alternating reset. |
| `pass-angle` | No video reference | Setup touch, gentle diagonal pass, walk to collect and repeat opposite side. |

Three additional sources were reviewed; **zero accepted clips**. Evidence and metadata/source hashes are recorded in [research-addendum-2026-11-16.json](../assets/drill-demos/research-addendum-2026-11-16.json).

- [The Soccer Specialist's primary training blueprint](https://thesoccerspecialist.com/wp-content/uploads/2023/07/30DayBallControlBlueprint.pdf) directly links [its Bells/Stop video](https://www.youtube.com/watch?v=VQkURHwZiTE). All provider storyboard sheets were acquired, with the Bells/Stop chapter reviewed chronologically at approximately 1.956-second intervals. Foundations and sole stops are visible; the camera crops the head and does not establish the exact three-touch/hold cycle. Creator metadata establishes no redistribution license. It offers no verified improvement over the existing external technique reference.
- [The Coaching Manual — Ball Mastery and Turns: Warm Up](https://www.youtube.com/watch?v=ejMKHzEOGA4) explicitly reports the YouTube Creative Commons Attribution license in primary creator metadata. Its ordinary public download returned HTTP403; no bypass or retry was used. All three provider storyboard sheets were inspected at approximately 4.890-second intervals. They show a group warm-up around scattered single cones, dribbling and turns. That sampling cannot establish a complete unfilled routine; no clip was mapped from a title or equipment match.
- [Kampus Production — Pexels 8813016](https://www.pexels.com/video/a-boy-catching-a-football-8813016/) was acquired through its public download and inspected across its full 9.6 seconds at 2 fps. It shows an incoming ground ball, crouching pickup, then a two-handed overhead throw. It does **not** show the required face-height self-toss/catch or low roll/return/foot-stop/pickup cycle. The [Pexels License](https://www.pexels.com/license/) permits app use, but rights availability does not make this action suitable. The source passed full forward decode; rejected footage was kept in the transient research directory and was not bundled.

To close the quality gate, deliver the eleven original takes specified in the [production shot list](drill-filming-gaps.md), with camera-owner rights and performer releases, or obtain exact matching takes directly from creators with equivalent commercial app/offline redistribution rights. Official external links can remain optional learning references while that delivery is pending; they do not resolve the footage dependency. No creator was contacted and no paid service was used in this review.
