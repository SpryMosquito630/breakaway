# Breakaway: conformance against six design reels

Reviewed November 28, 2026. This is an implementation/source audit of all **88 enumerated items** in the reference inventory: 20 cleanup rules, 10 motion rules, 8 chat techniques, 25 vocabulary terms, 20 psychology strategies and 5 Hick's Law rules. It is not a claim that every conditional technique should become a new feature. The objective is useful, truthful native training UI with existing features intact.

Final source, browser and native checks are complete for the scope recorded below. The canonical check passes **620/620 tests, TypeScript and formatting**. It excludes unchanged synchronized `* 2.*` files, generated/ignored paths and symlinks; no synchronization copy was deleted or altered to obtain this result. Main verified the four native primary screens, native test-setup deferral and six-test disclosure, completed the full browser onboarding flow and reviewed English 390-dark / Spanish 320-light surfaces. This is bounded verification, not a claim of exhaustive device coverage.

## Sources and evidence limits

1. [Interface cleanup, Charles Liu](https://www.instagram.com/reel/DfcnAJFhAa1/)
2. [Motion techniques, Charles Liu](https://www.instagram.com/reel/Df2jIVJxcTM/)
3. [AI running-coach redesign, Charles Liu](https://www.instagram.com/reel/DffBKUZhy6B/)
4. [Design vocabulary, Charles Liu](https://www.instagram.com/reel/Dfh24cUh4KF/)
5. [Product psychology, Charles Liu](https://www.instagram.com/reel/DgK53zbSRlh/)
6. [Hick's Law, Ben Broch](https://www.instagram.com/reel/Derh6MRlvot/)

The complete visible enumerations and original descriptions are recorded in `work/reel-design-rules-2026-11-28.md`. Review used public downloaded videos, sampled frames, source descriptions and a denser subtitle pass for reel 6. No native speech transcript or paid transcription was used. Psychological and retention claims are the creators' interpretations, not validated Breakaway research.

Status vocabulary: **Changed** = an implementation correction exists in current source; **Already satisfied** = current feature already matches the applicable principle; **Native equivalent** = native behavior supplies the intended effect without copying web mechanics; **Not applicable** = the prerequisite feature/context is absent or the strategy would introduce unsupported behavior. Rows combine final source evidence with the bounded browser/native checks in the verification section. Conditional features are not claimed tested merely because they share a component.

Preserve the lime soccer mark, Archivo, neutral/forest identity, actual footage, four tabs including Coach and Analyze, existing sessions/tests/history, all ten help choices, distinct location/equipment steps, joint height/weight slide, name without helper text, four or more real players per supported position, and explicit data-sharing consent. No fake citations, scores, testimonials, deadlines, loading time or progress.

## 1. Cleanup — 20 items

| # | Principle | Status | Concrete evidence and interpretation |
|---|---|---|---|
| 1 | Remove decorative badges | Already satisfied | `src/screens/Home.tsx`, `Library.tsx`, `Coach.tsx` and `Progress.tsx` use real context/status; Library suppresses decorative play badges. Provider, offline, saved and permission labels remain because they explain actual behavior. |
| 2 | Remove duplicate labels | Already satisfied | Train shows one session context strip; Drills uses Search and a scope/count row, Coach one conversational opening; `ProgressSkillProfile.tsx` starts with a concrete first test. Repeating a real status in an accessibility label is not visual duplication. |
| 3 | Avoid arbitrary italics | Already satisfied | No italic emphasis in the reviewed active screen/shared-component source. No type-style decoration was added. |
| 4 | Restrict monospace to data | Already satisfied | `src/theme/styles.ts` stat role and Practice/PersonalRating/ProgressSkillProfile use IBM Plex Mono for genuine timers/results. Interface copy remains Archivo. |
| 5 | Reuse the design system | Changed | `src/theme/{tokens.json,palette.ts,styles.ts}`, `ui.tsx` supply semantic colors, type and controls. Analyze custom controls now use semantic lime and 12-point control radii. Train/Drills/Progress gaps were normalized locally; player-card ordinary type is now Archivo 500/600 and its specialized outline/five looks remain matte. |
| 6 | Show real product content | Changed | Home/DrillRow retain actual drill media. `OnboardingComparison.tsx` now explains Focus/Drills/Routine and Plan/Practice/Review instead of drawing arbitrary numerical superiority. These are legacy editorial branches outside the current 15-step onboarding; their source changed, but this is not a claim that the current player flow showed or removed those graphs. No generated athlete or mock score replaces real content. |
| 7 | Prioritize the main feature | Already satisfied | Train leads with start/resume, Analyze with capture/replay, Coach with conversation/composer and Progress with actual tests. Practice retains its dominant actual timer and cue. |
| 8 | Use proximity to group | Changed | Home session details 4; Library filter/detail gaps 8; WeeklyCalendar day gap 8; ProgressSkillProfile label/score gap 4; PersonalRating card gap 16. Existing lists use quiet dividers instead of new nested cards. |
| 9 | Make headings concrete | Changed | Current context/first-test titles are specific. The current welcome headline states Your soccer training plan (and its Spanish translation), replacing generic welcome marketing; short headings/helpers omit trailing periods where appropriate. The legacy comparison describes actual planning actions; notification scene uses sentence-case Archivo rather than a shout headline. |
| 10 | Make the next action clear | Already satisfied | Home has one start/resume action. Progress has one first baseline. Analyze Record is primary/Choose video secondary; consent confirms Send versus secondary Keep local. Coach suggestions populate the composer rather than sending. |
| 11 | Use a meaningful accent | Already satisfied | Semantic forest/lime roles indicate primary, selected, active or actual saved result states. `ShotAnalysis.tsx` no longer has a divergent hard-coded NEON constant. |
| 12 | Align icon language | Changed | Shared and Analyze primary controls use Lucide 18/1.5 and 48+ targets; Library icon/label spacing is 8. `Progression.tsx` now omits the decorative star before a real personal best and normalizes its meaningful level Shield to 18/1.5. Larger practice stage/completion icons describe different status roles, not competing control sizes. |
| 13 | Remove ornamental effects | Changed | Legacy editorial comparison source is qualitative rather than invented bars/journey; those branches are not in the current 15-step flow. Generic application surfaces stay flat. `OnboardingPlayerCard.tsx` now draws matte base/edge/outline only, preserving five user-requested looks and actual ratings/avatar; foil, etched planes, reverse face and decorative spin are gone. Actual video loops and actual pending-response dots are functional, not filler. |
| 14 | Coordinate nested corners | Native equivalent | Shared 12-point controls and 16-point containers remain consistent. Closely inset surfaces should use outer radius minus padding. Train CTA is a separate control at 16-point safe inset, not a parallel-contour frame; this rule does not require a square CTA or inflated outer card. Circular play/current-date controls express their roles. Main reviewed final Train and the expanded 252-point default card at 320 width; the card is readable without inflating surrounding panels. |
| 15 | Maintain readable contrast | Already satisfied | Theme tokens define ink/muted/on-fill roles; Home uses onDeep, primary uses onPrimary, lime uses onLime. Shared inputs use lineStrong. Main measured semantic token contrast with linearized sRGB: light ink 14.14–16.81, muted 5.62–6.68, on-pitch 8.58, on-volt 13.89; dark ink 15.87–18, muted 8.56–9.72, on-pitch/on-volt 16.02. This establishes those role pairings, not every bespoke combination. Rendered screenshots remain main-owned. |
| 16 | Wrap text coherently | Changed | Home action has 22-point leading and flexShrink next to arrow; PersonalRating title/baseline can wrap. OnboardingHeading is complete native Text, not per-word flex wrapping. Font scaling remains enabled. English 390-dark and Spanish 320-light settled screens, final 320 card and joint measurements were reviewed; exhaustive OS larger-text settings remain outside completed device coverage. |
| 17 | Balance optically | Changed | Filter icon/label gap 8 and calendar columns/current-date sizing improved. Consistent icon boxes/line strokes retained. Main reviewed the final rendered primary screens, real player photos, expanded 320 card and wheel spacing; optional reminder Bell uses the shared 18/1.5 treatment. |
| 18 | Stabilize numeric widths | Changed | Explicit tabular variants added to session metadata, calendar dates, skill scores and touch index. Analyze timeline/speed/technique already use tabular figures. MeasurementWheel readout/value and player-card overall/statValue now explicitly use tabular numerals. |
| 19 | Represent real pending work | Changed | Coach shows a real waiting state; Analyze picker exposes busy/Opening, save/tracking states are explicit. No artificial loading waits. Onboarding editorial actions now appear immediately instead of waiting 1.5–3.5 seconds. |
| 20 | Animate helpful feedback | Changed | `usePressScale.tsx` supplies 150 ms 0.97 press feedback and resets on release/blur/background/disable; reduced motion skips scale. Shared Disclosure animates its real expansion. No blanket entrance loop added. |

## 2. Motion — 10 items

| # | Technique | Status | Concrete evidence and boundary |
|---|---|---|---|
| 1 | Restrained entrance rather than scale from zero | Native equivalent | `useOnboardingEntrance.ts` uses one 220 ms opacity/8-point movement; full headings are readable immediately. `SkillHistorySheet.tsx` uses bottom-sheet translation/opacity. Neither scales text from zero. Static consent modals do not need an entrance added merely for this rule. |
| 2 | Short press compression | Changed | `usePressScale.tsx` implements 0.97/150 ms ease-out with explicit reduced-motion/cancellation lifecycle; shared Button/IconButton/Link and onboarding action use it. Selection rows retain immediate surface/haptic feedback rather than turning every list into a moving object. |
| 3 | Shake a wrong password | Not applicable | There is no ordinary password form in the active training app. Existing pairing/reminder validation uses readable errors. No unrelated control is shaken and no authentication flow is introduced. |
| 4 | Follow step navigation direction | Already satisfied | `Onboarding.tsx` uses scene translateX based on next/back direction; reduced motion settles. Editorial/photo transitions may crossfade where the scene itself changes. Practice resets the reading position only on meaningful stage/drill changes. |
| 5 | Animate disclosure size | Changed / Native equivalent | `ui.tsx` measures content and animates actual height 180 ms; opacity/chevron transform are native-driven. `disclosureTransition.ts` prevents a stale close completion from unmounting a reopened disclosure. Web closing children are inert and hidden to accessibility. |
| 6 | Prefer transforms for movement | Already satisfied | Press, sheet and scene movement use transform/opacity. Accordion height is the necessary layout exception because surrounding content must move; text is not scaled to fake expansion. No arbitrary top/left animation introduced. |
| 7 | Avoid theme-change animation | Already satisfied | `ThemeProvider.tsx` changes semantic palette through React state without global CSS transitions or animated theme interpolation. No transition-disabling feature is needed. |
| 8 | Tooltip delay depends on an active tooltip group | Not applicable | Active phone flows have no pointer-hover tooltip system. Detail sheets use taps/focus and clear labels. No hover-only controls are invented. |
| 9 | Keep drag release momentum | Native equivalent | Onboarding player carousel uses native ScrollView deceleration/snap and scroll/end/momentum callbacks; measurement wheel similarly uses native snapping. No custom drag physics discards release velocity. Platform/browser behavior remains platform-specific. Browser checks exercised 13 pitch markers, four photos per relevant selection and centered choice behavior; custom release velocity was not exhaustively device-tested. |
| 10 | Resist carousel overscroll | Native equivalent | Player carousel retains platform ScrollView bounds/overscroll and clamped centered-card selection. There is no custom translated track needing a new resistance equation. Measurement wheel intentionally sets bounces=false to avoid out-of-range measurement choices. |

## 3. Chat techniques — 8 items

| # | Technique | Status | Concrete evidence and boundary |
|---|---|---|---|
| 1 | Recognition rather than blank recall | Already satisfied | `Coach.tsx` provides two locally authored plan-relevant suggestions; tapping only fills message text. No message is sent until the player submits. |
| 2 | Grain to soften an intentional gradient | Not applicable | App chrome has flat tinted-neutral surfaces, not a banding-prone background gradient needing noise. Card foil has been removed; no grain replaces it. |
| 3 | Show real work during a wait | Changed | `CoachTyping.tsx` says Waiting for AI reply and mounts only for an actual awaitingReply. Real source, errors and provider availability remain explicit. No fabricated thinking time, chain of thought, progress percentage or delay. |
| 4 | Open details from meaningful origins | Native equivalent | Shared Disclosure opens directly beneath its trigger; skill/speed/technique details use native-style sheets from the screen edge. Coach does not have numbered source-citation popovers, so there is no fake citation anchor to animate. |
| 5 | Keep layout stable while waiting | Changed | Coach pendingAnswer reserves 96 points; composer remains in its own area. Analyze reserves its video frame and metric layout; complete headings replace late word fragments. Main inspected the real offline native composer and completed browser flow checks. Full keyboard configurations and unknown remote response paragraph lengths are not claimed predictable or exhaustively device-tested. |
| 6 | Link related evidence interactively | Native equivalent | `ShotEvidence.tsx` and technique timestamp actions call onSeek; target selection links the chosen player to the video overlay; tapping a skill opens its real history. Touch/select replaces the example's hover linkage. No invented plan/calendar citation links. |
| 7 | Require a person before changing data | Already satisfied | Coach recommendations show explicit Add and Undo; suggestions do not send. Video transfer consent occurs before uploading and optional saved-training sharing is chosen explicitly. Permission/age/cancel rules remain intact. |
| 8 | Update reversible local actions promptly | Already satisfied | Coach Add updates the local plan immediately and offers Undo/blocked-state feedback; appearance/filter/saved choices update UI promptly. Async replay export/save show actual pending/error results instead of pretending a remote operation succeeded. |

## 4. Vocabulary — 25 terms

| # | Term | Status | Concrete application or reason |
|---|---|---|---|
| 1 | Kerning | Already satisfied | Brand Archivo remains; ordinary text uses native font shaping. No manual per-letter spacing hack is needed. The final flat card preserves its brand role and is readable in the reviewed 320 viewport. |
| 2 | Optical centre | Changed | Calendar date geometry and icon/label grouping use consistent visual boxes; shared icons are centered in 48-point targets. Final primary-screen and card visual review completed by main at the recorded viewports. |
| 3 | Tabular numbers | Changed | Same actual numeric roles as cleanup 18; no fabricated data added. |
| 4 | Layout shift | Changed | Flexible CTA/header/date containers and real pending space reduce avoidable shifts; disclosure intentionally moves surrounding content. Browser flow checks and main offline-composer review completed; unexercised online response/device keyboard configurations remain outside coverage. |
| 5 | Tracking | Changed | Ordinary Train/onboarding headings, MeasurementWheel 12-point labels and player-card small type now use normal tracking. Archivo 500/600 carries card labels/results; Barlow 800 is restricted to the actual compact BREAKAWAY wordmark. |
| 6 | Optimistic update | Already satisfied | Same reversible local Add/Undo/filter behavior as chat 8; remote analysis/save remains truthful about failures. |
| 7 | x-height | Already satisfied | Archivo is the established readable family; a glossary term does not justify replacing it. Current 15/22–24 body roles and scalable text preserve legibility. |
| 8 | Touch target | Already satisfied | Shared primary 52+, icon/chip/link 48, skill buttons 56 high/44 minimum width. Whole calendar is one 76+ schedule control, not seven tiny buttons. Main inspected native primary screens and browser interaction checks; no blanket measurement of every OS/accessibility configuration is asserted. |
| 9 | Leading | Changed | Train CTA 22; shared headings 28/34, section 18/24 and body 15/24; calendar dates 14/20. Scalable multiline copy remains in normal flow. |
| 10 | Origin-aware animation | Native equivalent | Same trigger-adjacent Disclosure and edge-origin sheet behavior as chat 4. No unsupported citation widget. |
| 11 | OKLCH | Not applicable | A palette-design representation, not a mandatory runtime format. Existing tested semantic hex tokens remain compatible with Expo/native; no color-system rewrite is justified. |
| 12 | Widow | Changed | Complete native Text headings, flexible title/action widths and explicit line-height reduce stranded fragments. English 390-dark and Spanish 320-light settled screens were reviewed; no universal no-widow claim across every dynamic string or OS larger-text setting. |
| 13 | Safe area | Already satisfied | Page footer uses safe-area bottom inset; onboarding uses inset top/bottom; ShotAnalysis applies modalInsets; SkillHistorySheet bottom inset and Coach keyboard/composer structure are explicit. Main inspected native primary-screen safe areas and the real offline composer; browser checks cover the named flows. Full native capture/transfer modals and all OS keyboard/larger-text configurations remain outside exhaustive testing. |
| 14 | Stagger | Changed | Long editorial/word staggers are removed; one short group entrance instead. Stagger is optional, not a feature to add to every screen. Actual waiting dots remain a small live-status sequence. |
| 15 | Line length | Already satisfied | Phone gutters 20/24 and Coach content max 720/answer max 520 constrain text; normal multiline content stays readable. The app is not shrunk into a desktop marketing mockup. |
| 16 | Affordance | Already satisfied | Search input, chevrons, segmented tabs, selected chips, explicit labels, record/play actions and disclosure expanded state communicate function; decorative icons are not the only cue. |
| 17 | Combobox | Not applicable | Existing search filters drill/replay lists; no active field needs typed autocomplete selection. Do not invent a combobox solely for vocabulary coverage. |
| 18 | Interruptibility | Changed | Press scale stops prior animation and resets; Disclosure revisions cancel stale completion; onboarding owned animation/timer lifecycle stops on leaving/background. Existing sheet presence cancels old transitions. |
| 19 | Progressive disclosure | Changed | Library filters/manage, Progress all tests/details/history and Analyze tracking options are disclosed. Replay search/filter controls now require records.length>0; import/archive recovery remains reachable. |
| 20 | Shared-element transition | Not applicable | No active request requires continuity animation of an element between these routes. Existing native navigation and retained replay data provide continuity without new cross-route animation ownership. |
| 21 | Orphan | Not applicable | A page/column-break concept; this pass edits scrollable native UI, not pagination. Exported reports are separate artifacts and were not changed. Multiline wrapping still covered by 12. |
| 22 | Tinted neutral | Already satisfied | Semantic forest-biased light/dark neutrals remain in tokens/palette; no unrelated gray/purple direction introduced. |
| 23 | Skeleton screen | Not applicable | These local screens do not have an unknown network content layout that would benefit from skeleton rows. Actual async chat/analysis uses honest busy text/progress affordances. No fake skeleton delay. |
| 24 | Ease-out | Changed | Shared press and 220 ms editorial entrance use bezier(0.22,1,0.36,1); disclosure uses a short established ease. Platform scrolling retains native dynamics. |
| 25 | Empty state | Changed | Progress offers a first test; Drills explains saved/no-match state with browse/reset; Coach offers suggestions; replay has real capture guidance and no search/filter controls before a saved replay. |

## 5. Psychology — 20 strategies

These are contextual mechanisms, not a requirement to add coercive product behavior. Existing honest implementations are retained; no psychological-effect magnitude is asserted.

| # | Strategy | Status | Actual behavior / boundary |
|---|---|---|---|
| 1 | Variable reward | Not applicable | Do not add random prizes or manufactured intermittent notifications. Existing XP/results are derived deterministically from completed practice/tests. |
| 2 | Loss aversion | Not applicable | No new loss threats or disappearing progress. Actual scores may decrease based on results; history remains saved. |
| 3 | Price anchoring | Not applicable | Commerce is developer-gated (`App.tsx` Membership under DEVELOPER_FEATURES). No pricing/discount manipulation introduced by a training-UI pass. |
| 4 | Reciprocity | Already satisfied | Built-in drill instructions/plans, timers and personal tests supply practical value without a forced upsell or claimed reciprocity effect. |
| 5 | FOMO | Not applicable | No invented deadline/limited access. Actual local-day schedule and optional reminders are factual, not fear-based scarcity. |
| 6 | IKEA effect | Already satisfied | Players choose focus, position, equipment, training space, duration and days and can customize the actual plan. No new fake personalization calculation. |
| 7 | Decoy effect | Not applicable | No intentionally inferior plan/product is created to steer a purchase or training choice. |
| 8 | Commitment and consistency | Already satisfied | Explicit chosen training days and editable plan provide a voluntary commitment; all valid alternatives remain reachable. |
| 9 | Sunk cost | Not applicable | No shame copy, forced continuation or threat of wasted investment. Skip/cancel/back and local history remain available under existing semantics. |
| 10 | Endowed progress | Not applicable | Do not gift fake completion, score or XP. Onboarding progress counts actual answered/visited flow state; saved tests are required for real ratings. |
| 11 | Curiosity gap | Not applicable | Do not conceal essential information behind suspense. Details are disclosed for focus/readability, not to hide required consent or fabricate a reveal. |
| 12 | Framing | Already satisfied | `Progression.tsx` explicitly distinguishes practice XP from ability scores; `PersonalRating.tsx` labels baseline 100 growth; skill profile requires saved assessments. No misleading daily-price framing introduced. |
| 13 | Reminder trigger | Already satisfied | Settings training reminders are optional; time controls show only when enabled. RemindersProvider requests actual permission, schedules actual chosen days and reports failure honestly. No notification is sent by this audit. |
| 14 | Fresh start | Already satisfied | WeeklyCalendar uses real local dates; season view uses actual calendar month and says lifetime XP/test results remain. No history reset or invented challenge expiry. |
| 15 | Digital-pet attachment | Not applicable | Breakaway has no care-dependent pet feature. A mascot cannot be introduced to satisfy this example. |
| 16 | Scarcity | Not applicable | No fake capacity/stock or limited-time availability. Replay storage limits describe real local capacity and are not sales pressure. |
| 17 | Status | Already satisfied | Existing milestones/level/XP derive from saved events; `Progression.tsx` says XP is practice/tests, not athletic ability. Actual OVR requires all six tests; no leaderboard/competitive rank invented. |
| 18 | Social proof | Not applicable | No verified testimonial/population data was supplied; no user-count badges, star ratings or invented peer comparisons added. Real professional player inspiration photos are labeled as inspiration, not endorsement. |
| 19 | Social currency | Already satisfied | Existing result/report and replay export/share flows give players control over actual content. This audit does not publish or send anything. No fabricated achievement card. |
| 20 | Identity-based habits | Already satisfied | Actual position/focus and chosen days give training-specific identity. Keep practical content and avoid unverified claims of becoming a superior player. |

## 6. Hick's Law — 5 rules

| # | Rule | Status | Evidence |
|---|---|---|---|
| 1 | One obvious main task | Already satisfied | Train starts/resumes, Drills searches/browses, Analyze captures/reviews, Coach composes, Progress starts/reviews real tests. Four tabs stay visible; a task hierarchy does not mean deleting navigation/features. |
| 2 | Distinguish the main button | Already satisfied | Primary forest/lime versus quieter secondary actions in shared Button and Analyze picker/consent; actual disabled state remains explicit. |
| 3 | Reveal advanced options on demand | Already satisfied | Filter/Manage, all-tests/history and tracking options use labeled disclosure. Optional reminder time appears only while reminders are enabled. |
| 4 | Avoid equal competing primaries | Already satisfied | Record versus Choose video, Send versus Keep local, start/resume versus secondary destinations and consent/guide choice are differentiated. Player may still choose among equal radio options; those are answers, not competing primary CTAs. |
| 5 | Show controls when relevant | Changed | Compare is gated at>=2 saved clips, saving/tracking/retry are state-dependent. `ShotReplayLibrary.tsx` now requires records.length>0 for search and All/AI reviewed/No AI review. Import/archive recovery stays reachable. Playback is neutral so the actual Analyze action remains primary. |

## Final scope and verification

All 88 enumerated rows have an explicit status and evidence. All identified source corrections are present, including matte player-card/type, wheel numeric/label roles, milestone star/Shield, semantic Analyze controls, neutral playback and zero-record replay search/filter gating. Main completed final integration and the DESIGN.md direction update. No application source was edited by this documentation-finalization pass.

- **Canonical:** 620/620 tests, TypeScript and formatting pass after the final source. Evidence: `work/reel-final-canonical.log` and `work/canonical-check/result.json`. The canonical snapshot explicitly excludes unchanged `* 2.*` sync copies, ignored/generated paths and symlinks; it includes 720 copied files and 117 test files.
- **Browser checks:** 23 craft-flow checks, 32 practice/assessment checks, 11 media/accessibility checks, 16 full-onboarding checks and 12 visual checks pass. Some checks overlap; these numbers are separate suites and must not be summed as unique tests. Browser press verification observed 0.97 while pressed and normal scale after cancellation; automated reduced-motion checks passed.
- **Full browser onboarding:** main completed the actual current 15-step flow and saved Tester / RM / 15 minutes. Verified all ten help choices, single-choice priority skip, multi-choice priority selection, 13 pitch markers, at least four real player photos per relevant choice, separate location/equipment screens, joint height/weight and name without helper text. Current welcome copy is specific in English and Spanish. Default final card now expands to 252 points at 320 width and main reviewed it readable. Native-only SVG accessibility attributes are guarded from web output.
- **Browser visuals:** main reviewed settled English 390-dark and Spanish 320-light screens with actual drill/player photos. Artifacts include `output/playwright/reel-final-{train,drills,analyze,coach,progress}-390.png`, `reel-final-{analyze,coach,progress}-es-light-320.png`, `reel-onboarding-card-320.png` and `reel-onboarding-measurements-320.png`.
- **Native primary screens:** main observed Train with the saved paused 0:00 session preserved; Analyze empty with Choose video/Record, no irrelevant replay filters and archive/import still reachable; Coach with truthful offline status and usable composer; Progress with first-baseline action and All skill tests disclosure. No online inference was run.
- **Native assessment/disclosure:** after a clean terminate/reopen resolved a Fast Refresh white screen, data remained intact. View test setup opened Skill assessment; Start assessment stayed disabled until explicit setup confirmation; Do this later returned to Progress. All skill tests expanded to six actual test buttons and closed again. Returning to Train retained the same paused 0:00 / 30-minute saved plan. No assessment was started/saved and no user plan was changed.
- **Simulator connection:** initial launch referenced an old LAN address; main used `exp://127.0.0.1:8086` for the Mac simulator. This does not establish that a physical phone's Wi-Fi/QR connection is valid.

Completed verification does **not** include exhaustive native capture, complete native video-transfer consent-modal interaction, every OS larger-text/keyboard setting, or custom carousel release-velocity/bounce measurements on devices. Privacy, service connection, consent gates and user-data semantics are unchanged. Legacy qualitative comparison source was checked, but it is outside the current 15-step onboarding and is not claimed exercised by that flow.

User constraints remain authoritative: keep all features and four tabs, ten help choices, real player rosters, separate location/equipment, joint measurements, no name helper, true scores/results, explicit sharing consent and no fabricated deadlines/citations/social proof. No native rebuild, deployment, account/auth change or provider activation was performed.

Review incorporates unslop by Damir Sokolovsky (https://x.com/heydamir), CC BY 4.0. Reference techniques are interpreted for this existing native product; the six videos remain the sources linked above.


## Extended active-state source review

Read-only review also covered Settings/Preferences, drill detail and practice states; no blanket claim is made about unviewed inactive/developer screens.

- `Settings.tsx`: grouped real training/age/plan/privacy destinations, appearance radios, explicit reset confirmation, reminder permission/error text and conditional reminder-time controls. No extra primary action is required on a settings index. `Preferences.tsx` separates actual position/focus/experience/schedule/setup groups; native 48-point day controls, shared Choice/Chip targets and a single save destination remain. Small 2-point spacing between adjacent day targets is functional grouping, not a reason to change data/forms.
- `Library.tsx` Detail: one footer Start action, a quiet save icon, conditional difficulty choices only when real variants exist, genuine setup mismatch feedback, actual instructions/media and a custom-editor link only for custom drills. No content/feature deletion is justified.
- `Practice.tsx`: warm-up explains its unlogged self-paced status; setup shows actual drill/target/equipment; running/paused retain dominant captured timer, stage and cue; footer owns the relevant Pause/Resume/Start/Next/Finish action. Instructions and screen-lock explanation are disclosed. Completion uses actual done/time counts and next assigned drill; it does not auto-start the next timer. Big timer/semantic stage/completion icons are role-based emphasis, not decorative miniature controls. Browser practice/assessment checks passed and compact primary surfaces were reviewed; exhaustive device keyboard/larger-text configurations remain outside coverage.
- `Progression.tsx`: personal best keeps actual title/date/detail after decorative star removal; meaningful Shield now 18/1.5. XP/challenges/badges retain deterministic event accounting, documented daily caps, actual local calendar reset periods and explicit separation from test-based athletic scores. No rewards, deadlines or ranks were fabricated.
- Developer-gated Membership/products are outside the active training path (`App.tsx` guards its route with DEVELOPER_FEATURES); no purchase/provider behavior was activated or redesigned.

Source reread confirms Coach/Analyze owner's four-file batch: semantic controls and numeric roles, safe-area modal insets, actual pending reply space/status, neutral playback action, and replay search/filter gating. Owner reports 52 targeted checks passed; final integrated canonical and main browser/native evidence above supersede the earlier source-only checkpoint.


Final shared-source reread: MeasurementWheel label 12/16 tracking 0, Archivo 600 readout 38/44, tabular readout/value; no measurement math/gesture changes. PlayerCardFinish is now a flat SVG Path with preserved outline, five base/edge looks and no gradient definitions; card type is Archivo 500/600 except compact brand wordmark. Overall/skill ratings remain derived from real saved tests, unassessed remains dash; tap targets are 48 high. Card is immediately static. `usePressScale.tsx` composes caller style/transform with a real static Animated style and forwards refs/events; lifecycle tests are owned by the shared implementation agent. Native carousel still uses ScrollView snap/fast deceleration/platform bounds rather than new custom physics. Main native primary-screen and browser coverage is specified above; custom device carousel physics was not exhaustively tested.
