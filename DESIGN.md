# Breakaway — native training notebook

## December 12 video-first Practice

Practice is a focused drill screen: the native back control and real drill name,
an existing demonstration video, one clear localized action instruction explaining the
drill, the timer, and one primary action. Preparation
shows the actual Set 1 of N above 0:00 and Start drill. Start opens a full-screen,
softly blurred and dimmed 3–2–1 overlay, one second per number with one short
beep and one gentle haptic per number. Audio is loaded, silently warmed and
rewound before the sequence; each fully opaque numeral's native presentation
starts its prepared one-shot beep and full one-second interval. The training
clock starts only after all three presented seconds, without an additional start beep. Cancelling the countdown stops
its audio and prevents delayed audio callbacks from an older attempt playing.
The countdown is ephemeral, earns no practice time and cancels on native Back,
dismissal, background, route blur, session replacement or unmount. Resume and between-set
rests do not repeat it. Native blur targets the current Practice view on Android;
the modal covers the header and footer without a visible Cancel control.
Training shows the large set countdown and Pause or Resume. Completion offers
Next drill or Finish session. The user's latest refinement removes Details,
Photo and Movement guide from Practice, including its hidden advanced controls.
Every drill entry now opens the same simple preparation surface, headed by the
actual localized drill name, with no legacy details interstitial, stage chips,
bookmark, photo or movement guide. Catalog preview never creates or replaces an
active session. Start drill checks setup, protects any existing session, and
hands a newly created session directly to the single 3–2–1 countdown. Media
attribution and source licenses remain in Settings → Privacy & practice notes →
Sources & licenses. Practice shows real bundled footage first, an
eligible online video only after explicit loading, or an honest unavailable state.
Practice instruction copy covers every authored drill and its material stage
differences; content guards preserve custom or changed frozen instructions verbatim.
Video playback and training time remain independent.

New interval drills use their authored work periods with ten seconds of rest
between sets and no final rest, within the frozen planned drill duration.
Rest uses the same layout and lime countdown without a next-set caption.
A quiet Skip set or Skip rest control follows Pause/Resume; skipped work remains
partial or skipped and earns no completion credit, while skipping rest adds no
practiced time. Skipping preserves a paused timer's paused state. Main drill
controls use light haptics; Start's first numbered pulse supplies its feedback.
Rest does not earn practiced seconds or XP. Continuous drills remain one set; already-started
legacy sessions retain their exact saved countdown and frozen instructions.

Back pauses before asking Keep training, Save & exit or Discard session. Keeping
training restores the prior running state. Saving retains the current drill,
set, phase and time; discarding removes only the unfinished session. Prior saved
history and earned results remain intact.

## December 12 connected daily drill flow

The approved drill-flow mockup replaces Train's drill cards. The user's subsequent
refinement groups focus, actual time/count and the thin progress rail in one
quiet raised summary card, with its outer edges aligned to the Monday and Sunday
calendar cards and its content inset by 14 points. A short connected sequence
uses the real assigned drill count: completed
checks, distinct partial/skipped marks, quiet numbered upcoming steps, and one
larger volt play node with an attached Start drill, Continue or Review label.
Names and rounded minute labels stay beside their steps; no filler nodes, invented
progress, extra XP claims or sprawling program path are introduced.
Positive recorded work below one minute reads <1 min. Stored seconds and the
Practice countdown stay precise. The action label is a compact 32-point visual
inside the full row's touch target; a slim centered pointer touches its play
circle at the tip without merging the two shapes.

The current step opens existing Practice preparation or the exact frozen active
session. It never starts a timer merely by opening. Other today's drills retain
their Detail destination. Other-date previews remain dated, clearly marked and
inert, with Back to today; saved sessions retain recap and Train again. Practice now follows the video/timer-only refinement above; its former warm-up
disclosure is removed. Narrow phones and large text put the action label above its play node
when necessary. The whole row is a single accessible touch target.

Header typography, position program/week, weekly calendar, selected segment,
five permanent tabs and forest/volt palette remain the shared system above the
sequence. This supersedes the earlier bordered checklist-row presentation below.

## December 12 content reduction

Content earns its place by helping with the next action. Remove repeated labels
and generic explanations; do not add sections or expand spacing to fill the
viewport. Keep actual instructions, saved results, errors, consent and meaningful
limits available where the user needs them.

Train keeps the full current date under its native title, with the position plan
and week close to This week. The Today summary leads with focus, time and progress;
other-day previews retain their exact date and Past/Upcoming context. The drill sequence has no repeated section heading. Today’s
calendar card is taller on both sides of the compact surrounding cards, uses
solid volt with dark text, and shows Train or Rest. It stays highlighted while
another day is previewed. Equal outer touch frames preserve chronological accessibility order.
The small starter segment changes only presentation; saved completion counts and
spoken progress remain exact.

Analyze omits its upfront file-size caption while enforcing the same upload
limit. Coach keeps its offline identity and actionable suggestions without an
intro that repeats them. Progress retains all four overview values in compact
rows and one trophy-case title/count. Settings omits static row descriptions that
repeat clear labels; onboarding omits self-evident selection instructions while
retaining every choice and disclosure. No filler replaces the removed content.

## December 12 shared reference typography

The approved Train typography now carries through Analyze, Coach, League and
Progress, their native navigation headers, shared controls and supporting views.
The shared type roles live in `src/theme/typography.ts`: platform system sans,
bold primary titles, regular body text and muted metadata, with compact uppercase
tracked section labels. Player names, chat messages, user notes and report titles
retain normal casing. Pitch marks important context and actions; the softer
derived sage marks dates and secondary context. Error, warning, locked and
inactive states retain their existing semantic colors.

Existing specialized measurement numerals, the brand wordmark, rank artwork and
all screen interactions remain intact. No additional font download is required.

## December 12 Train reference typography

Train's native title, current date, Plan/Drills labels and minimal Plan content
use the platform system sans: iOS System, Android sans-serif and web system-ui.
This reference match establishes the shared treatment described above.
The screen title, session focus and drill names use bold primary ink. The actual
program title is compact, uppercase and tracked in semantic pitch (volt in dark,
forest in light), followed inline by the real, muted Week N of 4. This week,
Warm-up and Main work use matching small uppercase, tracked muted labels.
The selected session date uses uppercase tracked sage, mixed from 40% pitch and
60% muted ink in each theme; durations, weekdays,
week numbers and the full current date remain regular muted text. Larger text
may wrap naturally, including the program/week line. No new session behavior,
font asset or additional description is introduced.

## December 12 selectable week and minimal drill rows

Train keeps Plan/Drills and the five permanent tabs. The header identifies the
actual saved position program and real Week N of 4 when enrolled; an existing
adaptive or custom plan keeps its own honest label. Only pristine new onboarding
may automatically enroll in the matching authored four-week program. Legacy
players can explicitly start one when no active, manual, path or paused program
would be overwritten. Existing calendar/checkpoint gates remain authoritative.

This week has seven individual date controls, with a filled volt selection and
a permanent Today label on the real date. Narrow phones scroll the date strip
instead of shrinking touch targets below 44 points. Other dates are clearly
Past/Upcoming with an exact date and Back to today. Future sessions are read-only
previews of the currently earned curriculum stage; past dates show only saved
results. Selecting a date never starts practice or changes program state.

Today's compact summary leads with date, then actual drill focus, duration/count
and a thin completion rail. Customize opens only time, equipment and space for
today, retaining existing readiness caps and frozen-session guards. A collapsed
two-minute warm-up row expands its self-paced instructions inline, without a
Done gate. Main work uses compact quiet bordered rows: a tiny thin sage geometric
stick figure and plain ball, drill name, duration and play. No arrows, patterned
balls, colored artwork tiles or instruction paragraphs appear on the list.
The next row opens existing preparation; Start drill remains the explicit timer
action. Other today's drills open details without replacing a frozen session.


## December 11 checklist-first Train

Train preserves the existing Plan/Drills segment, five permanent tabs and
forest/volt identity. This week and Adjust today lead the Plan page, followed
by a compact focus, saved timing/status, truthful completion summary and the
actual session checklist.
The current drill's whole row is the leading action into Practice. Other rows
open drill details; skipped and partial work retain their own labels. No standalone start hero or
ornamental path is added.

View program opens a separate native stack screen. An active four-week program
shows its eight actual session slots, authored stages, distinct-day progress,
calendar/checkpoint gates and final retest status. A selected training path shows
its existing three stages; a personalized/custom plan shows the actual daily
plan without invented lesson totals. Viewing never enrolls, restarts or resets.

First-drill preparation includes the existing self-paced two-minute warm-up
instructions. Start drill is the single explicit action into the real drill
timer; warm-up remains unlogged. Active IDs, snapshots and timing remain frozen.
Recorded done, partial and skipped rows use saved evidence, and the current
finished timer remains actionable until Next/Finish. XP encouragement contains
no assumed earned amount.

## December 4 expandable achievement collection

The user's Duolingo recording refines the trophy-case flow: the profile shows
four fixed artwork previews with an earned/total counter and chevron. The
header opens the native Achievements screen; each preview badge opens its own
full-screen detail modal. The preview has no sideways scrolling. Its four equal slots adapt the existing artwork to the
available width. Earned tracks appear first, newest earned level first.

The full collection uses a borderless three-column grid with artwork, names
and current levels. Only this full collection scrolls vertically. Each badge
opens a fixed, non-scrolling detail: X to close, large artwork, a labeled
progress bar and one concise requirement. Earned awards retain a small Share
header action. Milestone lists and footer actions are absent from this modal.
Past-position awards remain under an expandable section in the full collection.
The native stack supplies collection navigation and a bottom-up full-screen
detail presentation; the existing reduced-motion setting selects a fade. Forest/off-white/volt artwork, gray locked silhouettes,
English/Spanish and earned-data rules remain unchanged. This replaces the
previous horizontal Sereno rail and the older category-card layout.

## December 4 achievement cards

The development app uses twenty active achievement cards: fourteen shared
six-level practice tracks, two one-time community achievements and four tracks
for the player's current position. A card evolves in place. Its title, earned
level and next cumulative target remain visible; the detail shows the full set
of milestones. Earned cards from a previous position stay available separately.
Practice counts describe completed work, never an invented skill rating.

Achievement artwork follows the actual Sereno asset workflow: individually
generated, sculpted illustrations with transparent backgrounds, contained in
512px PNGs and rendered through `expo-image` using static Metro references.
The approved palette uses forest green and neutral off-white, with controlled
volt focal accents that signal an earned award. Materials stay softly sculpted
and matte-to-satin. Gold, warm cream and metallic silver belong to the earlier
color studies; silver was rejected because it read as locked. Every track
concept keeps its distinct subject and silhouette. Locked cards tint that same
image into a solid quiet gray silhouette;
the first earned level reveals the original color. Level numbers are interface
elements, never baked into the artwork. The icon layer has no ornamental loop,
glow or unrelated generic replacement image. Current prompts and provenance are
kept with the assets; no unrecovered historical model or prompt is claimed.

English and Spanish use natural singular/plural units. Locked detail actions
lead to the activity that can earn the card: training, skill tests, clip review,
session reflection or finding players. The accepted thresholds and counting
rules are in `docs/achievement-levels-plan.md`.

## November 28 reel-led refinement

This refinement applies the six user-supplied design references to the existing app. It supersedes earlier editorial timing specifications below: questions, answers and primary actions must not wait for staged text or illustration reveals. Ordinary onboarding transitions take 240 ms; suitable content entrances take 220 ms; action-button press feedback uses a restrained 0.97 scale over 150 ms with reduced-motion and interruption handling. Existing native gestures, selection semantics, data, consent and task ordering remain authoritative.

- **Product:** soccer players receive a practical training plan, follow real drills and review their saved practice.
- **Character:** focused, practical, athletic.
- **World:** the training ground and a player's training notebook.
- **Moments:** real drill footage, the live practice timer and actual saved results.
- **Signature:** the session context strip connects the player's focus, position and available time to the next action.

Keep the green soccer mark, Archivo, forest/volt palette, four permanent tabs and all existing capabilities. Each screen has one visually leading action; advanced tools remain reachable through clear disclosure and appear when relevant. Group related content with spacing, keep ordinary headings within Archivo 400–600, and use tabular numerals for real changing values. Theme-aware Analyze controls follow the shared control geometry. Coach reserves space for actual pending replies and labels waiting, sources and failures truthfully. Qualitative onboarding comparisons explain the product without fabricated improvement curves or quantitative promises.

The conformance record is `docs/reel-design-conformance-2026-11-28.md`. Design vocabulary and psychology examples are evaluated in context; they do not require inventing widgets, citations, prices, scarcity, social proof, progress or processing delays. Browser-specific mechanisms use native equivalents where the corresponding interaction exists. This pass uses Unslop by Damir Sokolovsky (@heydamir), CC BY 4.0, and the existing React Native/Expo implementation guidance.

## Direction

The November 24 refinement makes Breakaway a focused, practical, athletic training companion. Preserve the forest/volt identity, Archivo, the green logo, real media and all existing tasks/data. Train explains the actual session context; the drill catalog gets the player to content quickly; Coach opens as a conversation; Progress leads with saved practice or a useful first test. Interfaces stay quiet so footage and the next action carry the identity. Unslop and Impeccable inform the editing and consistency pass. Earlier dated sections below document historical implementations; the current direction takes precedence for changed surfaces.

## Hierarchy

The current primary navigation has four tabs: Train, Analyze, Coach and Progress. Train contains Plan and Drills. This refinement preserves that structure and keeps Coach and Analyze always visible. Train prioritizes one start/resume action, truthful session focus/position/time and compact weekly context. Today's drill rows remain visible; My plan stays a secondary destination. Settings retains all existing training, privacy and optional connected-service destinations.

Drills keeps search visible; scope, skill and video controls live together behind Filter with clear active-state feedback. Every existing filter, saved scope, custom drill and playlist stays reachable. Simple photo rows open details rather than repeating save buttons. Real demonstrations lead where available; a photo, related-action example or authored guide is never presented as exact filmed instruction. Saving lives in drill details. Custom drills without difficulty variants do not show empty challenge controls.

Progress uses saved practice records for activity summaries. With no assessments, one coordination baseline provides a clear first step and all six tests remain reachable. Actual partial/full test results and their histories keep their existing rules: overall score requires all six tests, raw values remain available, and practice does not invent skill improvement. History, practice milestones and notebook remain separate destinations. XP stays distinct from test scores.

Coach has a brief conversational opening and two locally authored suggestions grounded in the available plan. Suggestions fill the composer; they never send by themselves. Provider availability, local-guide status, source labels, permission choices and errors remain explicit. Visual simplification never changes age, consent, request cancellation, context-sharing or connection behavior.

The session context strip is the repeated identifying detail: actual focus, optional position and duration, followed by the next action. No decorative pitch graphics, new font, generated athlete or ornamental animation is added. Navigation icons use a consistent light outline; header typography matches shared heading roles, and decorative icons are omitted. Screens keep 20-point gutters and 8/12/16/24-point grouping, 12-point controls, 16-point containers, scalable text and at least 48-point touch targets.

Settings consolidates training preferences, keeps Replay onboarding visible, discloses privacy/practice notes and shows reminder time controls only while reminders are enabled. Practice, onboarding, data, upload consent, clock accounting and all feature implementations remain intact. The simplification reduces competing entry points rather than deleting capabilities.

## Tokens

Neutral background #F6F7F5; white rows/cards; ink #14231C; muted #616B64; line #E3E7E1. Forest #0C4A34, pressed #082D20, soft #E1EDE5, volt #C6EF2E. Orange #C2410C indicates a running timer only; danger #B42318 identifies destructive actions. Muted text retains contrast on soft surfaces.

Archivo400/500/600 carries the interface. Screen titles27/34, section18/24, row15/22, secondary13/19. Barlow Condensed800 appears only as the compact brand wordmark. IBM Plex Mono is restricted to real timers and practice/result data. Text respects accessibility scaling.

20-point page gutters; gaps8/12/16/24. Cards16 radius, controls10–12. Flat fills, no shadows, gradients, decorative pitch stripes or fake graphics. Native headers, back navigation and confirmation alerts; reduced-motion transitions remain enabled.

## Visuals and content

The bundled editorial photo `assets/training-editorial.webp` is tightly cropped in the session panel and used on onboarding editorial breaks. Welcome uses the footage documented below. See `assets/README.md` for tracked provenance. Category icons identify library rows. Movement diagrams are specific to the drill and appear only in guidance/detail contexts, never as repeated decorative thumbnails. Actual drill instructions remain intact; operational reading is progressively disclosed.

No fake scores, zero-dashboard, slogans, repeated disclaimers, decorative metrics or invented progress. The app remains phone-first, local-only and Expo SDK58 compatible. Appearance follows the system by default, with Light and Dark overrides. Reference tokens live in `src/theme/tokens.json`; semantic palette roles resolve them for both themes. Control boundaries use line-strong, and inverse text uses dedicated on-fill roles.

## Review

Pre-edit audit and screen plan: `work/redesign-audit.md`. Main-agent screenshot and interaction review covers the native app and390×844 browser surface. Domain tests retain session accounting guarantees.

## Interaction feedback

Native taps use a centralized, non-blocking haptic utility. Selection ticks acknowledge changed tabs, choices, filters, drill/settings rows, disclosure, navigation icons and appearance choices; weekday and reminder switches use toggle feedback. Primary actions use medium impacts, secondary actions and swaps use light impacts. Confirmed onboarding/preferences/benchmark saves use success feedback; skips, early-finish confirmations and confirmed resets use warning feedback. Invalid reminder-time submissions use error feedback, while reminder operations acknowledge intent without claiming an asynchronous success.

Shared controls accept `feedback={false}` or a semantic override. Benchmark start/retry disable generic control feedback because the countdown already emits its own light ticks/start cue. Timer warning and finish patterns remain separate and occur once per block. Disabled controls, unchanged tabs, passive renders, scrolling and typing produce no haptics. Android uses the platform haptic engine; iOS uses selection, impact and notification feedback. Web and unavailable/background/OS-suppressed feedback stay silent; no permission or override is requested.

## Practice controls and transitions

Running and paused practice keep the frozen drill name, stage, “Aim for” target, dominant timer and one cue together. A single68-point primary control stays pinned, with12-point separation from secondary actions; Pause uses volt for visibility, while Resume and Start use pitch. Small screens compact spacing and timer size without truncating targets or cues. Instructions remain available through disclosure.

Completion identifies the finished drill and actual completed count, then previews the next session-assigned drill and target. Next opens setup and never starts a timer automatically. Warm-up, setup, completion and drill changes reset reading position; pauses and ticks preserve it. Early finish/end confirmation, haptics, keep-awake, accounting and storage semantics are unchanged.


## Skill profile and touch-test growth

Progress leads with a dark six-axis Skill profile for Pace, Shooting, Passing, Dribbling, Defending and Physical. Radar and Ratings offer the same skill breakdown through touch targets of at least 44 points. An actual skill receives a test score only after a saved assessment using its fixed, versioned protocol. Unassessed skills remain dashed. Partial coverage shows individual points; the filled polygon and OVR unlock after all six tests are recorded. OVR is the rounded mean of each skill’s latest chronological test score, and can decrease. These app-defined 0–100 test targets are gamification, not validated player ratings or population norms. Defending is explicitly a lateral-footwork proxy and Physical a sustained-coordination proxy. Raw results, recent history, date and score changes remain visible in skill details even when a score reaches its cap.

Assessments begin through the selected skill’s detail. Setup confirmation is explicit, with a defer action and concise equipment/space requirements. A three-second countdown precedes every test. Pace and slalom require a helper at the finish to stop the captured stopwatch; recorded time cannot be edited. Fixed-duration tasks end automatically. Accuracy tasks require every attempt before count entry. Counts begin blank; invalid values cannot save. Cancellation, backgrounding or leaving a live test cancels without saving. Retrying clears the entry. Timers reuse keep-awake and sound/haptic feedback. Assessment records are local, protocol-versioned and sanitized on restore; old data works without conversion. Existing touch benchmarks are never silently imported.

Preview example explicitly labels the entire surface SAMPLE PROFILE and shows illustrative values only. Preview state is temporary, never persisted or mixed into training data.

The separate Touch-test growth section retains the personal benchmark index: earliest positive self-counted 30-second result establishes 100; subsequent results show `round(latest / baseline × 100)`, without an upper cap. It is labeled as growth, never OVR. Zero before a positive baseline stays unrated. Saved benchmark data supplies the trend and history; sessions never increase the index.

## Position in onboarding

Position is the first question after welcome: Goalkeeper, Defender, Midfielder, Forward or Still exploring. Every fresh onboarding/replay draft starts unanswered, and Continue requires an explicit choice. The flow now has six question/summary steps. A chosen answer survives Back within that draft. The summary includes position. Settings exposes Position separately and within all training preferences; legacy users may leave it unset while editing other preferences.

The chosen focus remains primary. Generated daily sessions keep two focus drills where available; supporting drills rotate within position-relevant existing skill families: goalkeeper/defender use passing and ball control, midfielder passing and weaker foot, forward dribbling and ball control. Still exploring and legacy unset positions retain balanced existing behavior. Goalkeeper options promise ball work/distribution only, with no specialist keeper curriculum added. Equipment/space eligibility and deterministic calendar rotation remain authoritative. Position-only edits or replay answers preserve manually customized drill plans. Other substantive preference changes retain existing plan regeneration behavior.

`Profile.position` is optional for backward compatibility. Restore retains recognized positions and drops only malformed position values; old saves continue without forced onboarding or cleared progress. New onboarding validates position explicitly. All existing sessions, assessments, benchmarks and replay data remain intact.

## Saved replays and daily time

Personal clips can be explicitly saved after analysis. My replays stores the copied video and validated tracking data locally, with limits of 10 clips and 200 MB. Native media lives in app Documents; browser previews use IndexedDB blobs. Opening a saved replay does not require another analysis request. Individual deletion and clearing replay storage require confirmation; replay-only recovery preserves training preferences and history. Sample clips remain separate. Unsaved selected clips are temporary.

Today offers 10, 15, 20 or 30 minutes for the current local calendar day. The optional override survives reopening, expires at the next local day and never edits weekly preferences. Active sessions keep their original timing. Today totals, per-block previews and newly started sessions use the same effective duration; My Plan continues to show the usual schedule.

## Drill demonstrations

The November 14 library has rights-cleared in-app core-action footage for 18 of 30 built-in drills, using 15 distinct active clips. Closely related weaker-foot drills reuse the relevant real technique with explicit learner-foot guidance. Twelve filming gaps are specified in docs/drill-filming-gaps.md. The 24 public online-reference records remain separate and never inflate in-app coverage; visible limits distinguish different equipment, pace and cadence.

All 24 online sources currently have unknown Made for Kids status, so they open an original timestamped YouTube link only. No provider frame, script or thumbnail is requested automatically. The typed online player is available only after explicit loading for a recognized 13+/adult profile and verified non-child-directed source; unknown age, under-13 age or unknown source status cannot create an embed. It uses the official privacy-enhanced player with provider controls/ads preserved, true native application identity, and unloads on navigation/background or timed-practice entry. Provider data collection is disclosed; no privacy guarantee is inferred from the no-cookie domain. Public demo identifiers/timestamps are separate from profiles and private recordings. Existing photos and authored guides remain available offline. Source rights, intervals, gaps and runtime limitations are recorded in `docs/drill-online-video-sources.json` and `docs/drill-media-verification.md`.

Drill details and pre-timer setup share one instruction flow. Accepted footage leads with a paused video and direct poster Play target. In-app clips loop silently after Play, with Play/Pause and half-speed controls. They pause on navigation blur/background, release on unmount and never remain mounted in timed practice. Optional remote MP4s load only after Play; accepted clips currently use bundled assets.

Every built-in library row retains distinct genuine photographic media: 28 real still references plus two existing filmed posters. No built-in thumbnail uses a generated person, authored diagram, or alternate crop of another drill’s photograph. Photos show a relevant real setup/contact/handling phase, with individual captions distinguishing that component from a complete demonstration. Photo-backed details use a 4:3 Photo / Movement guide switch where a guide exists. Selecting Movement guide replaces the photo with an authored animated top-view schematic and starts one sequence when Reduce Motion is off. Play, pause and replay remain explicit controls; these optional guides illustrate written ball/foot paths rather than human technique. Guide playback pauses on screen blur/background, resets on drill replacement, and unmounts when timed practice starts; no library row mounts a player or animation. Both keeper drills now have real handling photographs. Custom drills inherit no starter media. The two wall-work preview frames are native 240×180 and softer in large detail views; L-turn uses a 440×330 macro contact crop. Other photos are at most 900 px wide, with the 28-still payload totaling 1,435,950 bytes. Six relevant carry/control/cut/pass references now show Davies, Van Dijk, Rice, Salah, Busquets and Gervinho in genuine action, preserving player heads and ball/contact areas. Thirteen drill IDs have documented professional/international action references; specialized contact and wall photographs remain for their instructional relevance.

Shared library and training rows use compact static photo thumbnails. A play badge identifies an in-app filmed example. Filters → Video demos composes with existing search, scope and skill filters and includes 18 in-app examples. Online references stay quiet detail disclosures and do not earn the play badge. All 30 starter drills retain their authored observation cue and common mistake, separate from measured results. Custom drills never inherit starter media or feedback. One observation cue stays visible; selected-stage steps, mistakes, tips, target guidance, schematic limits and source credits share Instructions & notes. This content is illustrative and not coach reviewed. Photo authors, licenses, transformations and hashes are recorded in `assets/drill-photos/provenance.json` and `LICENSE.md`.

In-app footage is accepted only after genuine visible movement and reuse rights are checked. The new sole roll-and-stop film replaces the earlier partial one-foot contact example. Source titles, creator credits, license links, changes, hashes and limits appear under assets/drill-clips and in each drill’s notes. Original footage/overlays are retained; no coach endorsement or artificial seamless loop is claimed. All library photos remain distinct.

Historical November 12 verification (preceding the full real-photo registry): all 205 tests, TypeScript and owned-file formatting checks pass. Photo hashes, 28 explicit drill-ID photo mappings and asset references were checked; those shared-photo assignments have since been replaced. A 390-point browser review confirmed photo loading and clean library/detail presentation, guide completion and Replay/Pause/Resume, Photo switching, and removal of setup media when the timer starts. The web blur crash was fixed and rechecked. The browser connection stalled at End session; filmed playback, the Video demos filter and final exit were not runtime verified in this pass. Native/iOS runtime behavior has not yet been tested. See `docs/drill-media-verification.md` for verification limits for the scoped change record.

## Simplification review, November 6, 2026

The user's critique identified clutter and too many competing actions. The taste skill's redesign audit was applied contextually to native product UI: variance 3, motion 1, density 2. Existing forest identity, typography, controls, accessibility and themes remain. No new animation, decoration or dependencies were added. Marketing-specific SEO, marquee and bento patterns do not apply. Audit: work/simplification-audit.md. Browser review covers 390px/320px primary screens and changed navigation paths.

## Focused shipping scope

The default app exposes training, drills, progress and reminders. Today’s drills are visible. Laptop-dependent replay and all other experimental products are hidden behind an explicit developer build flag, including their screen dependencies. Privacy and recovery protections are functional boundaries, not merely hidden buttons. Age onboarding is neutral and unanswered; local age ranges never become cloud profile data. No subscription benefits or public leaderboards are advertised. See docs/implementation-status.md.

## Drill guidance distillation — November 8, 2026

Detail and pre-timer setup prioritize title, compact requirements, a movement visual, one cue and one Instructions & notes disclosure. Licensed full-frame posters replace black paused video regions; Play is secondary to the pinned Start action. Footage limitations remain concise and visible. Detail uses a quiet bookmark action and compact challenge chips; setup places optional screen-lock settings after guidance. Running targets, timers, saved data, skill profile and navigation remain unchanged. Audit: `work/distill-ui-audit.md`.

## Recorded onboarding reference, November 8, 2026

The user requested the full visible Footly onboarding sequence. Breakaway now uses 39 screens with dark forest/lime quiz and photo beats, purple plan/profile beats, bold Archivo headings, pinned pill CTAs, numbered question rows, an interactive position pitch, a horizontal training-style photo carousel, optional explicit metric pickers, editable local week notes, colored goals, and an onboarding-only snapshot/style carousel. Full source map and data audit: `breakaway-onboarding-spec.md`.

Every fresh or replay draft starts unanswered. Required training inputs stay explicit; only reference-verified screens offer Skip, while optional private notes can remain blank. No questionnaire answer creates a skill score, body assessment, calorie prescription, fabricated loading sequence or 12-week forecast. Account/referral/Health controls are omitted because the shipping app does not implement them. Skill profile remains the sole persistent skill-rating destination. Existing replay history, age restrictions, custom-plan semantics and recovery fences remain intact. Optional local notes are allowlisted, sanitized and excluded from connected payloads; reminders use the existing scheduler only after final save.

## Onboarding card reference refinement

The onboarding-only snapshot now follows the recorded collectible card's compact 0.77 width/height proportion, shallow crowned shoulders, near-vertical stepped sides and rounded, rippled foot. Native SVG supplies three metallic contour lines, clipped dark foil facets and diagonal metallic ribbons. The unset preview is black/gold; Forest, Volt, Slate, Plum and Blue remain explicit optional choices, with no initial selection. Each finish uses the same ornamental geometry. Breakaway branding, left-aligned real test OVR/position, centered neutral portrait, name band and six compact saved-test ratings replace the previous generic green shield. Unassessed ratings remain dashed. The card remains inside onboarding only; no new destination, generated score, photo upload or persistent player-card feature is introduced.

## Welcome field video — November 8, 2026

Welcome alone uses a licensed, silent approximately ten-second indoor urban astroturf shot sequence by Ruben Velasco (Mixkit 2918), beneath the headline and transparent Get started footer. The player takes on a defender, changes direction, advances and strikes around 7.9 seconds before the ball travels toward goal. The 540×1170 portrait crop keeps the shooting foot visible at contact and follows the ball afterward; the loop resets with an intentional cut. Bundled welcome media totals 1,318,340 bytes. Source rights, transformations and hashes are recorded under assets/welcome; chronological 4fps crop evidence is in work/welcome-footage-review/extended-final-portrait-sequence.jpg. The existing marker-slalom drill example remains intact.

A matching bundled poster covers loading/error and remains static until the system Reduce Motion preference resolves false. Inactive/background, blurred replay, leaving welcome and unmount pause/release the owned player. It never claims the app audio session, prevents device idle, publishes Now Playing controls, or updates the practice clock. All later onboarding surfaces retain their existing imagery/layout.

## Quiz tap-to-continue — November 8, 2026

The numbered single-choice quiz and position pitch now advance after an explicit tap: frequency, club, ambition, tracking, blocker, motivation, technical focus, position, experience, training goal, consistency and food source. Those screens omit Continue; only reference-verified screens retain Skip. Level, commitment, playstyle, diet, multiple-choice, text, pickers, schedule and summary screens retain their explicit actions. Selection feedback lasts 180 ms, or advances on the next event turn with Reduce Motion. No answer is selected automatically.

Position plus pitch abbreviation, and experience plus year range, update atomically before advancing. One tokenized pending transition rejects repeated taps and stale callbacks; navigation, cancellation, blur, background and unmount invalidate it. Back retains only this draft’s chosen answers. This changes onboarding navigation only, with no practice auto-start or history/age behavior change.


## Reference skips and horizontal scene handoff — November 8, 2026

Generic Skip rows are removed. Measurements, training/body goal and plan comparison use “Skip quiz”; plan brief uses “Skip”; reminders use “Not right now”. Private dietary/allergy/measurement/week notes remain optional, and notification decline clears the temporary reminder request. No question-number changes were made.

A 260 ms horizontal body/footer handoff follows the observed reference transition. Forward exits left/enters right, Back reverses; cubic Bézier (0.22, 0.61, 0.36, 1), transform only, native driver on iOS/Android. Header, progress, background and video remain stationary. Stable scene keys preserve outgoing scroll position; scenes are inert during motion. Interruptions cancel stale completions and settle at zero translation; Reduce Motion has no spatial transition. Full reference/data notes remain in `breakaway-onboarding-spec.md`.

## Answer feedback cards — November 8, 2026

Five evidenced contexts now show a nonblocking floating feedback card: club teams, starting-lineup ambition, consistency/enjoyment motivation, final Ball only equipment and a final four-day schedule. Known reference headings remain; unsupported selection, medical and training-load promises are rewritten around actual choices. No scores or saved data are created.

The card is independent of the question scene and does not delay auto-advance. It anchors above the measured active footer or safe area, enters with 220 ms opacity/12-point upward translation, holds 2,400 ms and exits over 160 ms. Reduce Motion removes movement; interruption/replacement cancels timers and native animation completions. No X or touch interception is added. Source evidence, exact triggers and accessibility handling are recorded in `breakaway-onboarding-spec.md`.

## Position-specific playing styles — November 8, 2026

The onboarding inspiration carousel now follows the detailed pitch choice: strikers, wide players, attacking/central/defensive midfielders, left/right fullbacks, centre backs and goalkeepers have relevant named-player groups. Still exploring mixes four roles; legacy broad-only drafts receive representative groups. The 20-player catalog keeps persisted names compatible and keys photos by stable ID. Every fresh choice remains unanswered; changing position clears an incompatible inspiration atomically, keeps a compatible one, and Continue validates against the visible group. Photos are bundled with per-group source and license links; full provenance lives in `assets/player-styles/manifest.json` and `LICENSE.md`.

The playstyle frame follows measurements from the clean 444×960 recording at approximately 1:29: card x67/y182, width310/height669, photo about390 high, title y84, and CTA y880. The native card therefore uses 70% of viewport width (capped at 360), 69.7% of viewport height (minimum 500 for readable content), a photo at 58% of card height, centered side insets and a 7.4%-width gap. At390×844 this is a273×588 frame with a341-point photo. The position badge and selected check sit on the photograph; an SVG fade meets the compact body and deliberate lower breathing room. This slide omits the bulky brand/progress rows, retains accessible Back/Cancel controls in a separate 48-point row, and uses a readable 24/30-point heading with normal tracking and natural wrapping on narrow phones. The controls, question and subtitle remain outside the scrolling carousel content so selection focus or scrolling cannot move or clip the question. The whole frame fits above the pinned action at a comparable phone aspect ratio; shorter phones can scroll vertically. Group-specific licensing disclosure remains below the carousel. Existing selection, storage, transition and saved training behavior stays intact.

## Measurement wheel interaction repair — November 8, 2026

Height/weight now select the centered row while the player drags or flings, then snap at 32-point boundaries. Taps commit and center the tapped row. The containing page pauses vertical scrolling during wheel interaction, and native momentum-end plus a web/idle fallback settle the row. Gesture state is initialized once per mounted wheel and survives controlled readout updates.

Metric/imperial changes remount the wheel at the nearest supported integer row for the existing canonical cm/kg value. Unit presentation and initial viewport positioning do not write answers; unanswered readouts remain dashes. Converted fractional cm/kg values display as matching rounded rows; an explicit new selection commits the selected unit value. Existing optional Skip, local-only metadata, bounds, age/history protections and other onboarding behavior remain unchanged.

## Reference measurement presentation — November 8, 2026

The measurement screen now follows the supplied clean reference stills: compact 28/34 heading, an 8-point subtitle gap, a 204×44 unit segment, two grouped readouts and 32-point wheel rows with three visible rows. Faded edges and a flat dark center pill replace the outlined green selection. Imperial height has independent feet and inches wheels with a combined `5' 9"`-style readout; weight uses lbs. The extra instruction line and measurement CTA arrow are removed. Branding, privacy subtitle, optional Skip and other onboarding screens remain.

Fresh feet/inches are independent unanswered draft parts; choosing only one cannot create a height. Feet 2 restrict inches to 8–11, feet 7 to 0–10. A feet change that invalidates the chosen inch clears the inch and pending canonical height until the player explicitly chooses a valid partner. Existing canonical metric height may derive both display parts on a unit flip without writing or losing precision. Wheel row geometry is shared by snapping/selection, and cancelled gestures cannot commit late movement.

## First-question entry — November 8, 2026

The intro’s “I’m ready” opens Question #1 with a 240 ms opacity crossfade instead of the general horizontal scene slide. The static intro photo, outgoing body and CTA fade out while the first question appears as one group. Header/back/progress stay stationary. No blur dependency, row stagger or spring is introduced. Back, the first answer-to-Q2 handoff and later scene transitions retain existing behavior. Reduced Motion and interruption use the same immediate-settle/token cancellation path.

The pre-question intro also has its own entrance beat: the headline starts 80 points lower, then the group rises while the supporting copy and checklist fade in together. Welcome-to-intro uses a stationary 240 ms dissolve instead of combining a horizontal handoff with the vertical reveal. The rise begins immediately and decelerates over 900 ms; supporting content uses a separate native opacity animation with a 160 ms delay and 600 ms duration. This removes the previous 180 ms pause, slow-fast-slow 1,100 ms rise and thresholded opacity interpolation. Welcome’s existing mounted background remains in a stable sibling layer only through the 240 ms dissolve, fading out while the intro photo fades in; it then unmounts and releases its player. This avoids a dark gap or a restarted video during the handoff. The intro photo fades out on exit to Q1; crossfade opacity eases continuously over 240 ms. These are tuned implementation values, not exact timings recovered from the recording. A 15 fps inspection at 14–16.8 seconds confirms vertical staging; a 30 fps inspection at 17.7–18.4 seconds shows roughly seven frames of Q1 overlap. The existing final layout and Breakaway copy are preserved. “I’m ready” does not wait for this reveal; an early tap freezes the visible intro for its outgoing dissolve. Back replays the entrance. Reduced Motion shows the settled content immediately; background, blur and unmount stop both owned animations.

## Core app continuity with onboarding — November 8, 2026

Train, Drills and details, Progress and history, Settings and preferences, and Practice and recap now share onboarding’s forest background #080F0B, panel #151E16, lime #B6FF3B and olive selection fill through centralized semantic tokens. Archivo Bold titles and headers, pill actions and chips, quiet outlined panels and a tonal timer surface preserve the existing compact hierarchy. Back controls use the primary ink role. Existing drill media, instructions, disclosures and empty progress states remain intact; no new widgets, claims or capabilities were added. Weekly day cells are 48 points high, appearance choices expose checked state on native and web, and History uses the singular session label when appropriate.

Fresh installs default to Dark without saving a preference. Explicit stored Light, Dark and System choices restore unchanged. Light adapts the same identity with pale green-neutral surfaces, forest actions and dark ink; inverse action roles remain readable in both themes. Theme tests enforce 3:1 control-boundary and 4.5:1 text/action contrast. Practice clocks, accounting, alerts, reminders, assessments and local history retain their existing behavior. Browser review covers the core navigation, drill search/details/save, warm-up/setup/run/pause and empty test profile; device verification is recorded separately.


## Onboarding materials and action photography — November 8, 2026

The 39-step reference pass refines numbered rows, local selected halos, editorial layouts, purple setup surfaces, reminder previews, feedback cards and metallic player-card detail. Shared navigation, no-preselection, measurement privacy and real rating behavior remain intact. Nineteen visible player images now use credited action photography with whole footballs inside the portrait crops; the shortened bottom fade preserves the ball. Haaland remains compatible with old saved answers but is outside visible rosters. See `docs/onboarding-visual-parity.md` for scope and verification limits.

## Player carousel sizing, centered selection and goal video — November 9, 2026

The playstyle slide now uses a single width-based scale from the clean 444×960 reference: heading at y84, card at x67/y182, 310×669 frame and 390-point photograph, with a 33-point inter-card gap. At 390 wide this yields a 272.3×587.6 frame and 342.6-point photo. Removing the 48-point back-control row prevents the heading and cards being displaced. Back is omitted on the playstyle and position confirmation screens as in the reference; replay Cancel remains. Native safe insets and larger text can expand the layout, and shorter displays retain vertical scrolling and photo credits.

The user's November 9 override applies only to the player inspiration carousel: its first relevant player is selected on entry, and the nearest centered card becomes selected as the carousel moves. A compatible previous choice is restored at its own card. Midpoint calculations clamp overscroll; initial positioning stays stable while selection changes, taps scroll to their card, and native/web scroll and momentum events update the choice. This does not auto-advance. Other questionnaire screens remain unanswered until chosen. Role changes still clear incompatible choices before the carousel chooses the first relevant player.

Position confirmation uses a dedicated 4.6-second licensed penalty take filmed from behind the goal, with the ball visibly entering and deforming the foreground net. The portrait crop preserves that action. Source, Free License and hashes are in `assets/position-confirmation`. The same silent player ownership, motion-preference poster, loading/error fallback, blur/background pause and release behavior is shared with welcome. Welcome's footage is unchanged. This is a licensed substitute, not identical private-reference footage.

## Measurement defaults, comparison and action timing — November 9, 2026

The user's explicit follow-up replaces the earlier unanswered measurement policy. On first entering Height & weight, Metric starts at 175 cm and 70 kg, matching the recording's initial settled measurement state at approximately 101–106 seconds. Imperial converts those same canonical values to 5′9″ and 154 lbs; later recorded 5′11″ is a subsequent wheel edit, not the initial state. Changed measurements survive Back and unit changes. Skip quiz clears both measurement notes from the draft. They remain local optional data, and visiting the slide does not save a profile. Other questionnaire defaults remain unchanged.

The “A week that works for you” comparison now uses the reference's narrow equal-height columns: 114×268 at 444 width, 42-point gap, compact cadence values above the bars and captions below. The values reflect actual frequency/commitment answers (for example, “A few / times a week” and “2–3× / a week”) instead of wrapping full answer sentences into the bars. No analysis score or invented frequency is added. This identified slide is the comparison after notifications, not the later seven-day schedule editor.

The complete recording was audited for action presence. All observed numbered single-choice/pitch screens already omitted the primary CTA and advanced on selection. The newly corrected difference is temporal: assessment, strengths, growth and fuel initially reveal content without a primary CTA, then show a manual action. Their footer actions now appear after approximate observed heading-to-action delays of 3,500/2,000/2,500/1,500 ms respectively (recording samples bound these to roughly ±500 ms; these are tuned delays, not recovered source constants). The footer reserves its eventual height and does not mount a hidden interactive button. Reduce Motion shows the action immediately. Step changes, blur, background and unmount cancel the owned timer; foreground/focus restart an interrupted reveal. No editorial step advances or saves automatically. Equipment uses the reference's Next label. Nutrition/permission wording stays adapted to real app capabilities.

## Reference bar growth and editorial entrances — November 9, 2026

Plan comparison and the week comparison now grow their colored bars vertically, with a small upward settle and a separate upright label entrance. Only the gradient layer scales; label glyphs retain their size and travel with the rising top edge. Final bar dimensions, captions and comparison data stay unchanged. Native Animated drives scale/translation/opacity, without per-frame height or width updates. The 750 ms growth, 120 ms start offset, 10-point settle and eased curve are implementation choices within the observed settling window, not recovered source constants. The source shows minor lower-edge drift; an exact transform origin cannot be established.

Assessment rows rise/fade at 300 ms intervals. Strengths and growth panels arrive in groups roughly 500 ms apart, while fuel checklist groups have a shorter sequence. Actual assessed horizontal rating fills grow from the left; unassessed rails remain empty. No fabricated counters, nutrition targets or source sample ratings are introduced. Every content group finishes before or at its existing manual action's reveal; none advances the screen. Quiz choice rows and editable inputs do not receive new staggers. The existing snapshot flip remains unchanged.

Forward handoffs now dissolve over 300 ms for body goal to plan comparison, consistency to reminders, comparison entry, assessment entry, assessment to strengths, strengths to growth and snapshot to fuel. Reminder-to-comparison and food-source-to-assessment bridge omitted source loading/dislikes screens and are deliberate adaptations. Growth to snapshot retains its horizontal entrance, consistent with the recorded purple heading moving in from the right. Other quiz and Back navigation retains the existing slide. Intro retains its earlier 240 ms dissolve.

The entrance hook owns separate Animated values for each scene, freezes outgoing values on step cleanup, stops native animations on unmount, and settles the current scene when backgrounded, blurred or Reduce Motion is enabled. Re-entering an actual step creates a fresh entrance; editing answers inside the same step does not restart it. Background/focus return retains the settled frame. Reduced Motion renders the final content immediately. Interactive controls and saved data are unaffected.

## Short onboarding supersedes the long reference recreation — November 14, 2026

The required route is ten screens: licensed football welcome, actual training focus, detailed pitch position, experience, equipment plus space, training days plus minutes, age range plus optional nickname, optional height/weight, player inspiration, then the actual first-session preview. The historical 39-screen notes above describe earlier implementations. No club, food, comparative-chart, assessment/editorial, card-style or fuel question is required before the plan.

The eight existing profile fields and validation remain unchanged. Equipment/space and days/minutes are merged explicit forms; focus, pitch and experience keep tap-to-continue. Fresh actual training choices remain unanswered. The player carousel retains the user's centered-card auto-selection preference. Main questions become the primary left-aligned heading with a short reason below; a compact segmented header and pinned action keep the route legible. Competitor-inspired word-level heading reveals use the dedicated OnboardingHeading component without adding a new question or result claim.

The final screen shows actual matched drill artwork, time and cues. A collapsed optional player-card reveal uses saved test ratings or dashes; optional reminder opt-in appears beside the finished plan, with native permission deferred until final save. Finish setup opens the existing Train route; replay uses Save changes and preserves the existing custom-plan/history/active-session and under-13 behavior. Previous private reflections remain parser-compatible and are retained on short replay. No new settings destinations, account gate, paywall or analytics are introduced.

The user explicitly retained Height & weight as one optional-value screen between age/name and player inspiration. Existing Metric defaults of 175 cm / 70 kg, metric/imperial presentation, first-mount offset initialization and wheel gesture handling remain. It adds no profile field, plan calculation or unsupported assessment. Continue remains available without editing the defaults; no legacy Skip quiz row is restored. The compact header now contains nine setup segments.

## Video-guided Expo Go refinement — November 21, 2026

User requested the uxpeak tutorial GGg61sdEjeI across the app, explicitly without a new build. Preserve forest/volt and use the reference for hierarchy: tonal navigation leaves the accent for primary actions; title/metadata groups share one grid; empty profiles expose real test actions; settings, onboarding and practice use consistent spacing. This is a preview-source refinement, not an App Store resubmission.

Verification uses the canonical copy so local sync duplicates stay untouched. Native evidence is recorded separately.

## Focused Unslop polish — November 22, 2026

Direction: football practice notebook; grounded, direct, athletic. Preserve forest/volt, Archivo, real media and existing content order. Real photography and the timer are the content moments; the session rail is the signature.

Approved scope is light polish: four-point spacing, 12-point controls, 16-point containers, quieter secondary icons/actions and 400/500/600 shared typography. Native touch targets remain at least 48 points. Onboarding loses decorative washes; player-card finishes and footage remain. No navigation, data, timer, feature or submission changes.

Applied with Unslop by Damir Sokolovsky (@heydamir), CC BY 4.0: https://heydamir.design/unslop .

## Purposeful native motion — November 22, 2026

Occasional transitions only: skill history sheet enters260ms/exits200ms using measured bottom translation and backdrop opacity; reduced motion160msfade. Disclosures use180msopacity/chevron/measured accordion height with cancellation guards. Drill completion180msfade/8-point rise; recap220msiconfade/smallscale, reduced motionfade only. Actions remain immediate. Frequent tabs, countdowns and scores stay stationary. No added library.

## Plan and Drills segmented control — November 29, 2026

The training home uses only Plan and Drills in a rounded sunken rail, with a raised inset selection pill and Archivo labels. The rail has a 4-point inset, 16-point outer radius, 12-point pill radius and 44-point minimum segment targets. The pill retargets from its current position over 180 ms; the incoming mounted panel settles from 6 points horizontally and 0.92 opacity over 160 ms. Both use the existing native cubic Bézier (0.22, 1, 0.36, 1), without overshoot. Selection, input and accessibility change immediately. Inactive panels stay hidden and mounted to preserve search, filters and scroll. Reduce Motion skips both transitions; blur, backgrounding and unmount cancel motion. This requested training selector is the exception to the stationary frequent-tab guidance above.


## Player card and Analyze report navigation — November 30, 2026

The user-requested Progress landing now contains only a rectangular forest player card under the existing navigation header. Its framed diagonal finish, central initials avatar, name/position, practice level and two-column six-stat bars follow the supplied card reference. This supersedes the earlier Progress landing summary/radar composition. Ratings come only from saved, versioned assessments; missing tests stay dashed and overall requires all six. The level derives separately from actual practice/test XP. Stat taps retain setup/history/retest; the avatar pencil opens real nickname/position editing. No profile-photo store or borrowed athlete portrait is introduced. Name-only changes preserve the custom plan, and position changes retain confirmation. Skill tests with adaptive practice, touch tests, reports/export, history, milestones and notebook live in Settings; their saved data and existing screens remain intact.

Analyze now separates New clip and Reports with the existing two-segment rail and its 180 ms selection / 160 ms panel transition, including reduced-motion and interruption handling. Reports exposes the existing result workflow without changing analysis or provider behavior.


## Reference card and starting ratings — November 30, 2026 follow-up

The user's latest request supersedes the earlier card treatment: Progress reconstructs the supplied reference's 378×424 frame, inset level badge, portrait/name placement, system-bold typography and six stat rows, changing its blue accents to green. Whites, gray labels and neutral rails remain neutral; a localized green wash and near-black diagonal finish retain the reference material. No visible footer or additional Progress content is added. The avatar uses real initials until an actual profile-photo capability exists. Larger system text receives an expanded layout.

The user-selected game starting rating is 50 for overall and each untested card stat, on both Progress and onboarding cards. This is presentation only: saved versioned tests replace their matching starting values, tested zero remains zero, and displayed overall is the rounded mean of the six displayed values. Starting/mixed provenance is explicit in accessibility labels and onboarding card captions. Assessment data, true assessed coverage/overall, analytics and history keep their existing null rules. Practice time continues to affect only the existing XP level; no time-to-skill or chess-style rating calculation is introduced.


## Profile-photo pencil — December 1, 2026

The avatar/pencil now opens the system image-library picker directly. A selected photo is displayed with cover cropping inside the existing circular green ring; missing/unreadable photos use the existing initials fallback. Nickname and position editing remain in Settings → Player details, which also offers individual photo removal without saving or discarding pending text/position edits.

The profile photo is a separate local feature: an owned Documents copy and generated-ID pointer on native, or a Blob/generated-ID reference in browser IndexedDB. Picker URIs never enter training data/backups; profile photos are excluded from training backups. Actual image signatures and a10MB/40MP bound are checked before saving. Replacement commits the new owned copy before cleaning the previous one, cancellation/failure retains the old image, and reset/unmount fences late picker work. Reset all data includes both loaded and unloaded profile-photo storage. Native image editing requests a square crop where supported; browser display crops to the circle. No network upload, service, new package or native build is introduced.


## Photo-picker presentation — December 1, 2026

The pencil now selects the modern iOS PHPicker route by disabling iOS's legacy edit/crop picker option. Android retains square editing, and the card continues circular cover display. A small busy indicator replaces the pencil immediately while picking/saving, keeping the current photo visible. The maximum pixel bound is64MP so removing the iOS crop step does not reject common48MP originals; the10MB actual-byte limit,16k per-dimension bound and ownership/transaction protections remain. The avatar explicitly permits expo-image downscaling. This changes the native presentation route, without claiming a measured device speed improvement.


## Analyze capture and automatic feedback — December 12, 2026

Choose video is the leading lime capture action; Record stays secondary. A newly chosen or recorded playable clip opens the existing source-specific transfer approval automatically once. Keeping the video local, cancelling, interrupting, or failing consumes that automatic attempt; further analysis requires an explicit retry. Opening saved reports, autosave updates, rerenders and refocus never restart analysis. Player choice still requires its fresh disclosure, and existing authorization and service capability gates remain authoritative. Processing/recovery sits beside the replay; actual technique feedback uses the existing review cue and evidence. Body tracking alone does not claim successful coaching feedback. No service/provider behavior or native build changes.


## Provider-specific Analyze sharing — December 12, 2026

A playable new clip checks health metadata before displaying one transfer approval; this preflight sends no media or profile. The disclosure names the explicitly advertised OpenAI or Google Gemini technique provider, or states that only body tracking is available. Unknown providers never inherit technique permission. Approval is bound to the endpoint, provider, capabilities and chosen player, with a dispatch recheck and fresh disclosure after changes. Both valid saved Gemini and OpenAI reports retain their real source. Responses from another provider are rejected, and the local technique request pins the disclosed provider in its header. Existing authorization, age gates, automatic-once behavior and interruption cancellation remain in force.
