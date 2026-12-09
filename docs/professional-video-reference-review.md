# Professional video reference review

Reviewed 2026-12-02. **All 100 built-in drills have a reviewed online technique reference from 45 original source videos.** These are core-action examples, not 100 unique videos, complete filmed routines, or certification of all 300 authored stages. Each mapping records exact bounds, visible foot/direction, setup differences, source provenance and evidence in the [coverage manifest](research/professional-video-coverage-2026-12-02.json). Production sources live in `src/data/drill-professional-references.ts` and `src/data/professional-reference-expansion.ts`.

The original 7MLC library remains the main source for ball mastery and technical work. Original professional coaches and specialists supply movements it does not show: partner combinations, defensive interception/recovery, grounded goalkeeper handling/distribution, and reactive footwork. The review favors clear professional coach/player-led footage and adult primary demonstrators; participant ages are not independently certified, and a professional demonstration can include a younger feeder. We rejected clips where children perform the principal movement, unrelated stock/action aliases, animations, repost montages, unclear contact surfaces, and unlisted paid-course material.

## What the player sees

The first media action is **Technique video**, credited to its actual creator and selected interval. **Watch video** loads the official inline YouTube player. The provider’s own Play control starts playback; the app does not launch an external YouTube link as its professional viewing path. No provider iframe or thumbnail request occurs while browsing or before this tap. Close, screen blur and app background stop/remove the player; failure offers an in-app retry.

The short EN/ES caption identifies the actual mismatch, such as partner instead of wall, an extra receiving touch, no called target, different marker layout, omitted carry/reset, or timer/rest rules supplied by the written guide. The source camera does not establish a player’s foot dominance. The learner chooses their own weaker foot. Live-pressure or contact examples explicitly retain the app’s slow/no-contact setup.

All 19 previous offline video mappings remain available under **Offline movement example**. Written instructions and existing diagrams stay available without a provider connection. The Library Videos filter and row accessibility labels share the same age/metadata eligibility check; they do not make provider requests.

## Coverage and delivery

| Coverage                                                | Count |
| ------------------------------------------------------- | ----: |
| Built-in drill IDs with a professional online reference |   100 |
| Distinct original online source videos                  |    45 |
| IDs without a professional reference                    |     0 |
| Existing offline video mappings, unchanged              |    19 |
| IDs without a bundled offline video, unchanged          |    81 |
| Complete filmed routines / all-stage certifications     |     0 |

No source video was added to production assets or offered as an offline download. Official-player availability is separate from permission to redistribute video; no offline redistribution grant is inferred.

## Creators

Counts below are drill references, so several mappings can use different bounded parts of one original video.

| Original creator       | Drill references |
| ---------------------- | ---------------: |
| 7mlc                   |               43 |
| Unisport               |               18 |
| Become Elite           |               16 |
| Conor O'Keefe          |                6 |
| Nike Canada            |                4 |
| Beestera Soccer        |                3 |
| Will John              |                3 |
| André Caro Futsal      |                1 |
| DICK'S                 |                1 |
| Daniel Meyn Football   |                1 |
| Football Skills Coach  |                1 |
| Joner Football         |                1 |
| Kevin Cralley          |                1 |
| Profive Futsal Academy |                1 |

## Deliberately narrow examples

The exact source action always takes precedence over a generic drill title. Examples with shared footage are documented as components:

- Passing and simple inside-foot finishing share the underlying controlled contact only where the actual surface and ground direction agree. A solo collection, target wall, receiver movement or scoring setup can remain in the written guide.
- Wall passing, switching targets, touch-and-finish at a wall and the wall/triangle endurance task share a real wall receive/pass phase; the two-target call, self-feed, triangle carry and timed work/rest remain distinct app instructions.
- Diagonal arrival, lead passing and combination finishing share an actual two-person grounded combination; the description identifies which participant/action is relevant and the extra checking movement.
- Defensive containment is used only for containment/screen/press-or-drop phases, never labelled as pass interception. Actual adult interception footage supplies the interception IDs. The return/new-lane release difference is explicit.
- Goalkeeper excerpts are grounded catch, scoop, lateral set, backpass or distribution phases. Selected intervals exclude the later dive or knee-drop demonstration. Self-toss versus partner serve, wall chest return versus partner throw, and the written reset are named when different.
- Reactive cone departures and leader-follow starts use real adult athletic demonstrations; cone count, cue type, forward-facing shuffle and start position differences remain explicit. These clips do not certify the full custom decision rule.

## Source framing review, 2026-12-03

All 100 references were checked against the view the action needs, using complete source frames at 320px phone width. Tiny contacts need feet and ball close enough to distinguish the surface; feints, turns and shielding need the relevant body; passing, runs, defense and partner decisions need the participants and ball path. Futsal is retained where the actual movement and view fit. The [framing audit](research/professional-video-framing-2026-12-03.json) records every ID and the evidence inspected.

Thirteen intervals now use better parts of the same original sources. Sole rolls, toe taps, inside/double touches, inside-outside touches, V pulls and L touches use the creator’s original close camera. The related weaker-foot and touch-interval references share the appropriate contact view. Outside cuts use a clearer original contact shot; weak sole rolls exclude the wide lead-in. Slalom excludes the distant opening and ending while retaining the marker route and original low contact camera. Cruyff turns retain the readable body view for the pivot. Changed contact windows were reviewed chronologically at 2 fps; compact proof is under `work/consistent-video-sources/framing-2026-12-03/`.

One framing limitation remains explicit: **foundation-stop** retains the genuine moving-ball sole trap in a medium view. Its entire original source has no close camera; the closer Howcast candidate demonstrates inside-foot cushioning, so it was rejected. A wrong contact surface is not substituted to obtain a tighter view. Passing and partner clips retain suitable wider views.

All 100 IDs, 45 original sources, existing creator credits, EN/ES limits, authored routines/stages and the unchanged 19/81 offline ledger remain intact. Provider results and the 13+ gate are unchanged. These choices select original timestamps only: the official player is never cropped, zoomed or masked, and no source media is bundled.

## Provider review and maintenance

The [dated public provider evidence](research/professional-video-provider-2026-12-02.json), together with the [initial two-source check](research/7mlc-provider-2026-12-02.json), records official YouTube Data API `videos.list` results for every original video: public, embeddable and `madeForKids=false`. These values were looked up, never inferred from adult appearance or family-safe metadata. The app still allows in-app YouTube only for recognized 13–17/adult profiles. Under-13 and unknown ages retain offline/written content, with no provider frame.

Each cached provider result expires no later than 30 days after its check. The earliest current expiry is **2027-01-01 16:09:36 UTC**. Expired evidence disables that online reference until a fresh official review is applied. The private API key stays outside the served project at `~/.config/breakaway/youtube-review/api-key.private`; no key is bundled, logged, or published.

Refresh procedure:

1. Read the video IDs from `professionalReferenceSources`; pass up to 50 at once to `npx tsx tools/content_authoring/verify-youtube-metadata.ts --ids ID,ID --out work/youtube-metadata-check/refresh.json`.
2. Review missing/private/MFK/embedding status changes. Update the source records and dated public evidence from that actual response; do not retain a false status by assumption. Use a new reviewed alternative when the original no longer qualifies.
3. Rebuild the coverage/catalog audits, run the focused provider/interval/age/offline tests, and verify changed sources through the official in-app player. The private review key never enters app configuration.

Official references: [made-for-kids lookup](https://developers.google.com/youtube/data/guides/made_for_kids_status), [YouTube API data policy](https://developers.google.com/youtube/terms/developer-policies), [official player parameters](https://developers.google.com/youtube/player_parameters), and [object-syntax cue/load API](https://developers.google.com/youtube/iframe_api_reference#cueVideoById).

## Verification

Focused source/coverage tests verify all 100 built-in IDs, actual creator credit, original URLs, current official status, bounds/durations, EN/ES limits, age and expiry gates, and unchanged 19/81 offline coverage. Library availability is 100 for eligible older profiles and 19 offline mappings for under-13, unknown-age or expired-metadata cases. Catalog/planner tests preserve legacy IDs, manual plans, snapshots and authored stage coverage.

The official player uses integer inner bounds in its initial URL parameters and an exact fractional `cueVideoById` object before Play. A PLAYING-only official API guard handles out-of-range seeks; pause, buffering and page hiding clear the guard. The selected interval loops through the official player, with controls unchanged. This fixes an actual QA finding where decimal URL `end` was ignored and playback escaped a 9–14.5 second excerpt.

Real production browser traversal checked all 100 details: attributed Technique video and Watch action, 100-row Videos filter, all row accessibility labels, 320px layout, and zero provider iframes before tapping. Evidence: `output/playwright/professional100-root/`.

Actual provider playback also verified the original 7MLC clips and the Profive fractional 9–14.5 second excerpt, including repeat loops. The Mandy goalkeeper source produced HTML5 error 5 / CDN403 in the headless browser, also on its direct official watch page. A real Expo Go WKWebView check with the production HTML and genuine application identity played 418.5–423.8 seconds, showed goalkeeper footage, and looped at the fractional end without error. That isolated native probe used muted autoplay after CUED only for QA; production remains user initiated. See `output/playwright/youtube-inline-native/`. These checks do not claim every one of the 45 source videos was manually played on every platform.

No native build, deployment, production media download, new account sign-in, creator contact or user-data reset was required. Temporary research footage was inspected outside production assets.
