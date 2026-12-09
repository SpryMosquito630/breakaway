# Competitor screenshots: design, formatting and feature evidence

Review date: November 15, 2026. Source: the 15 images visibly attached to this chat. The Photos temporary file paths are unavailable; the images themselves are visible in the conversation and were reviewed. This report does not claim local pixel sampling or animation measurement from these still images.

## How to interpret the evidence

- **Visible:** the image actually contains this control, label or composition.
- **Advertised:** marketing copy or a staged product image claims a capability. This does not verify the implementation, quality, quantity or accuracy.
- **Inferred:** a likely interaction, explicitly not demonstrated.
- **Proposed:** a recommendation for Breakaway, not a competitor fact.

Several images are App Store/Google Play advertisements with tilted devices and floating panels. Their outer composition is marketing design; their inner phone UI is only partial product evidence. A screenshot proves no animation, backend, scoring validity, data persistence, notification delivery or payment experience.

## Source inventory

| ID  | Attachment   | Surface / identity                                                  | Evidence class                                 |
| --- | ------------ | ------------------------------------------------------------------- | ---------------------------------------------- |
| S01 | IMG_6251.png | Blue program app: Training; identity not visible                    | Marketing screenshot                           |
| S02 | IMG_6250.png | Same visual family: Film Room                                       | Marketing screenshot                           |
| S03 | IMG_6249.png | Same visual family: Fuel                                            | Marketing screenshot                           |
| S04 | IMG_6248.png | Same visual family: Profile / ranking                               | Marketing screenshot                           |
| S05 | IMG_6233.png | Unidentified shot-analysis app: recording                           | Marketing screenshot                           |
| S06 | IMG_6232.png | Same shot-analysis app: results                                     | Marketing screenshot                           |
| S07 | IMG_6220.png | Footly Coach                                                        | Branded promotional composition                |
| S08 | IMG_6219.png | Footly Fuel                                                         | Branded promotional composition                |
| S09 | IMG_6218.png | Footly run tracking                                                 | Branded promotional composition                |
| S10 | IMG_6217.png | Footly Analyze                                                      | Branded promotional composition                |
| S11 | IMG_6216.png | Footly Train / Drills                                               | Branded promotional composition                |
| S12 | IMG_6215.png | Footly Fuel                                                         | Lower-resolution repeat of the S08 composition |
| S13 | IMG_6197.png | Baller AI Skill DNA                                                 | Social-video still                             |
| S14 | IMG_6195.png | Baller AI movement replay                                           | Social-video still                             |
| S15 | IMG_6246.png | Monochrome profile; visually matches recovered Skiller AI recording | Direct app screenshot                          |

The blue app's identity is deliberately left unassigned. A similar color palette is insufficient to attribute it to Baller Lab or another product. Personal profile values in S15 are not reproduced here.

## S01 — Training organized around a program

**What is visible.** A Training title, date, history icon, Plan / Drills / Fitness switch, positional program label, week counter, Customize action, seven-day calendar, session summary, warm-up and main-work sections. The summary includes duration, drill count and completion progress. A drill row has a short cue, duration, category and play affordance. Bottom destinations separate training, film, home, nutrition and profile. The headline advertises 100+ premade sessions; the image does not establish their actual count or instructional quality.

**Why it looks organized.** The composition has a clear sequence: program → day → session → phase → drill. The primary accent highlights active context and playback, while subdued surfaces group information. The program name makes otherwise generic workouts feel connected to a longer objective. Warm-up and main work are visually distinct without an essay explaining the sequence. The right-aligned Customize action is secondary to starting the session.

**What to adapt.** Keep our new Plan / Drills architecture. Add program identity only when a real authored curriculum backs it. Show session phases at the moment a player needs them. A selectable training day should identify the session it previews; the current-day marker and selected-day marker must remain distinct.

**What not to copy automatically.** The screenshot is information-dense, and a long session is not an appropriate default merely because it looks professional. Do not claim a huge program catalog before content exists. Do not add a separate Home destination that duplicates Train. Our user's existing calendar preference—circle only around today—takes precedence over reproducing two similarly emphasized dates.

## S02 — Film Room as a capture-to-report workflow

**Visible / advertised.** New Clip and My Reports segments, a central upload surface, Choose Video, and four explanatory cards describing upload, AI breakdown, verdict and plan. Marketing claims include body/ball/space understanding, scoring and moment-specific drill recommendations.

**Strength.** The permanent reports destination makes analysis feel like accumulated work instead of a disposable video player. The segmented switch separates creation from retrieval. One central action keeps initial capture understandable.

**Breakaway implication.** We already have recording/import and real pose/subjective scoring. The meaningful gap is a versioned report that survives closing the screen. Save the video and actual findings together; reopening must not silently make another paid request. An archive is more valuable than adding four marketing cards to our landing screen.

**Restraint.** The long four-step tutorial conflicts with this user's repeated request for less text. Keep the current minimal camera landing. If a report archive is added, use New / Reports or an equally short switch; show instructions only at the relevant task. The screenshot does not prove the analysis can understand arbitrary matches or identify every player.

## S03 — Fuel with one dominant metric

**Visible.** Day selection, Edit goals, a large remaining-calories ring, eaten/goal figures, carbohydrate/protein/fat bars, meal rows and a Meal Plans item explicitly marked Coming soon.

**Strength.** Large-number/small-unit hierarchy makes the primary quantity immediately identifiable. Secondary totals align symmetrically; macro bars share a common track and label structure. Completion is indicated with a check as well as color.

**Limitations / risks.** A neat ring does not establish the nutritional appropriateness of its target or accuracy of food estimates. A disabled Coming soon row is an unfulfilled promise, not a demonstrated feature. Body, diet and calorie goals require a distinct expert-reviewed product decision for our teen audience. They should not be added as visual filler.

**Adaptable principle.** Use a dominant metric only where a reliable, meaningful quantity exists. Do not turn uncertainty into an impressive-looking ring. Our current fuel notebook is hidden; assess it before writing a second implementation.

## S04 — Identity and reward hierarchy

**Visible / advertised.** Rank, movement since a previous rank, XP, podium illustration, level, overall rating, customizable photo/name/position, six skill bars, theme colors and season/game navigation.

**Strength.** The player's identity anchors the page; six aligned bars make values easier to compare than six unrelated cards. Rank delta and season suggest a reason to return. Theme selection offers ownership without changing the information structure.

**What this does not establish.** No scoring method, rank fairness, opponent population, anti-cheat system, update schedule or calibration is shown. It is unknown whether OVR measures skill, activity or self-report.

**Breakaway recommendation.** Keep the radar the user selected. Add growth through actual retest deltas and past evidence, not a second large identity card. XP should represent practice activity and stay distinct from skill ratings. We already have a local progression engine; exposing a compact, useful entry to it is different from shipping a public leaderboard.

## S05 — Camera composition and body callouts

**Visible / advertised.** Large portrait player view, corner framing guides, torso/arm/knee/plant-leg leader lines, recording status, gallery/camera controls and 0.5× / 1× / 2× choices. The screenshot does not explain whether these choices affect playback or recording, and it does not prove live skeleton estimation.

**Strength.** The athlete is the focal point. Thin lines give labels an unambiguous target. Labels are short anatomical names rather than paragraphs. Frame corners suggest a capture tool without needing a tutorial card.

**Breakaway recommendation.** Preserve our current viewfinder direction. During review, keep overlays tied to real visible landmarks and in-bounds anchors. Label only the current coaching focus when a screen would otherwise be crowded. Do not draw guessed joints to mimic the promotional still.

**Important distinction.** A screenshot of a skeleton during recording is not proof of on-device real-time processing. Our current worker is server/laptop-side; a live camera overlay is a separate engineering project.

## S06 — Results with a legible hierarchy, not literal floating cards

**Visible / advertised.** A shot video with leader-line callouts, a strike-power figure, km/h, foot, an overall-looking 78 badge, a backswing/impact/release curve and joint-angle rows. Some panels extend outside the phone frame as marketing emphasis.

**Strength.** The video establishes evidence; the summary gives a quick verdict; phase detail gives a path to understand it. Short callouts are tied to visible anatomy. Units are adjacent to their numbers. Phase labels imply temporal navigation, which could be useful if backed by timestamps.

**Weakness.** The relationship between strike power /100, km/h and the separate 78 score is not defined by the image. The graph lacks enough visible measurement context to judge its validity. Exact angles and speed are not evidence of accurate measurement. The ball may be a stylized promotional asset; its appearance is not validation of ball tracking.

**Breakaway recommendation.** Keep normal in-app layout with summary below the replay, not floating promotional panels. Add phase navigation only for phases that can actually be identified. A selected phase should seek to its evidence timestamp. Do not auto-fill speed or a score when the source cannot support it. An uncertainty state is preferable to invented precision.

## S07 — Footly Coach connects advice to action

**Visible / advertised.** Branded assistant identity, status treatment, user/assistant messages, a recommendation card, Start drill, and an Add to Fuel action elsewhere in the composition.

**Strength.** The answer does not stop at prose: a compact, named drill gives the player something to do. Visual alignment differentiates speakers. A drill object separates action metadata from the answer body.

**Adaptation.** We already open real catalog drills from Coach. A carefully scoped Add to plan action would close the loop. It must use valid drill IDs, equipment/time compatibility and an explicit user tap, then visibly confirm the actual change. Do not claim a drill was added when no mutation happened. Avoid imitating human-presence indicators if service availability is unknown.

**Content critique.** The photographed answer repeats name, category, duration, level, positions and explanation. That is not the minimal copy direction requested for Breakaway. Our response can contain one useful cue plus one actionable drill row.

## S08 and S12 — Footly Fuel uses images to reduce abstraction

**Visible / advertised.** Weekly completion, a shortfall alert, calorie/protein rings, hydration progress, meal photography, meal type, quick-add and nutrition/time metadata. The headline advertises meal-photo logging. S12 is a lower-resolution repeat, not a separate implementation.

**Strength.** Real food imagery lets people recognize meals faster than a text-only list. Shared row anatomy—photo, name, compact metadata, action—creates rhythm. A small number of accent families differentiates energy, protein and hydration.

**Do not import wholesale.** A full fuel dashboard would compete with our core training task. Shortfall language can make the interface feel punitive. Photo estimates require user review; attractive photos do not make estimates reliable. No meal-recognition result is demonstrated in these images.

## S09 — Footly runs make recording state obvious

**Visible / advertised.** A map, route cards, route distance, elapsed-time/distance/pace region, and distinct Pause and Stop controls. The headline advertises runs, sprints and sessions.

**Strength.** The map is the main visual; the control tray remains clear. Pause and finish are different actions rather than one ambiguous toggle. Route cards preview saved content with consistent dimensions.

**Gap interpretation.** Breakaway already has a developer-hidden foreground run tracker. A production version would need physical-device GPS/background/lock-screen/battery validation, clear permission behavior and safe route privacy. The image does not prove background recording, accurate sprint speed or match tracking.

## S10 — Footly analysis is visually anchored

**Visible.** A central football-video thumbnail, adjacent Upload Video and Record controls, a compact three-step explanation and Recent Analyses. Floating tags outside the device advertise coaching breakdowns and recommended drills.

**Strength.** The capture actions are parallel and easy to compare. Recent analyses answer the retrieval problem without a wall of instructions. Football imagery gives the feature context.

**Breakaway status.** Side-by-side Upload / Record and a viewfinder have already been implemented at the user's request. Avoid treating them as future work. The next meaningful improvement is durable, useful reports, not restoring the removed explanatory text.

## S11 — Footly drills are treated as content, not settings

**Visible / advertised.** Plan / Drills / Track / Sync, an AI-guided session area, recommended content, coach/action photos, short category/time/effort labels and drill rows. Some rows appear as floating promotional extracts.

**Strength.** A player sees what they will practice. Photos establish technique and scene context. The repeated drill-row pattern makes browsing predictable. The difference between a recommendation and the library is visually apparent.

**Breakaway recommendation.** Prioritize filmed drill quality and clear setup/target/stage variation. Our new Train / Drills integration already addresses placement. Track and Sync labels do not prove device integration, account sync or working third-party partnerships; do not put them on our interface without real behavior.

## S13 — Baller AI's compact skill profile

**Visible.** A six-axis radar with six ratings, Radar / Ratings switch and a cue that skills can be tapped for a breakdown.

**Strength.** A single silhouette gives a recognizable personal profile; exact values remain available at each axis. Ratings view could offer a more accessible reading order, although this still image does not show that alternate screen. The interaction hint matters because chart labels do not look like conventional buttons.

**Breakaway status.** The current radar already exists, with six real saved tests and honest untested states. Do not build another radar or restore a duplicate FIFA-style card. A numeric history or accessible list belongs inside the tapped skill detail if user research confirms the need. OVR must not be manufactured by selecting a professional inspiration player.

## S14 — Baller AI's movement breakdown

**Visible / advertised.** Phase name, a short technique label, one cue, a ring at the ball, a path/trail, an event tag and a small movement curve with an Explode label.

**Strength.** The annotation hierarchy is tightly connected to the action: what phase, what cue, what object. The ring/trail directs attention to the ball. A short label is more usable during motion than a dense paragraph.

**Unknowns.** A social-video still cannot establish whether labels were manually authored, generated by an AI or measured by tracking. The line's quantity, units and accuracy are unknown. It proves neither low-latency processing nor support for every move.

**Adaptation.** Build a single evidence-backed shot report first. Ball tracking, automatic feint/cut recognition and synchronized event labels should be separate validated expansions. Avoid a permanent neon outline around every control; the focus ring belongs to the tracked object, when actually located.

## S15 — Skiller profile as a reusable form pattern

**Visible.** Identity area, three compact summary facts, editable profile rows for role/foot/measurements/training/goal, appearance settings, three navigation destinations and a separate creation action.

**Strength.** The rows share icon, label, value and chevron alignment. Large values and subdued labels reduce reading effort. Editing is centralized; the profile does not require a separate card for every attribute. The monochrome system reserves contrast for selected actions.

**Limits.** The visible text and container nesting are not automatically better than our lean Settings. The three-fact strip has an awkward position abbreviation; copying abbreviations without enough width can reduce clarity. This image cannot establish cloud account behavior or correct data retention.

## Cross-competitor principles worth preserving

1. One screen has one dominant purpose: train, capture, read a report, chat or inspect growth.
2. Repeat a small set of reliable row/card patterns; do not invent a new container for every feature.
3. Images should demonstrate context or technique rather than decorate an empty block.
4. Selected state, completion and rest state are distinct concepts and need distinct treatments.
5. Short, accurate labels beat extra explanation; essential task guidance still earns space.
6. Promotion art can exaggerate depth, floating panels and neon. The operational app needs stable controls, normal reading order and honest measurements.
7. The best feature loops connect tasks: recommendation → real drill → completed practice → evidence/history → next action.
8. A long feature checklist is not proof of a coherent product. Add only what strengthens one of those loops.

## What still images cannot answer

Animation duration/easing, gesture interruptibility, accessibility behavior, actual loading speed, filming permissions, video export quality, data ownership, account flows, notification reliability, pricing, review sentiment, download figures, accuracy, backend availability and ongoing operating costs remain unverified by this screenshot set. Dynamic claims require the corresponding recording or a separate live test.
