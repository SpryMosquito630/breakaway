# Breakaway: competitor-informed mega plan

Prepared November 15–16, 2026 for the November 16 morning review. Planning and research only; this document does not authorize implementation, an EAS build, a TestFlight upload, a deployment or a git push.

## The recommendation

Keep the current Expo preview's intended four-destination structure: **Train, Analyze, Coach, Progress**. Shipping availability remains conditional: default release flags expose Train/Progress, hosted Analyze has its own gate, and Coach still needs its public delivery path. This recommendation does not turn those gates on. Keep **Plan / Drills inside Train**, the forest/volt identity, real football imagery and concise copy. Make the existing training and analysis loops dependable, connect them to saved evidence, then selectively expose existing progression and coaching actions. Do not rebuild the app as a collection of every competitor's tabs.

The strongest transferable quality is **coherence**: a question leads to a meaningful choice; a program leads to today's session; a video leads to a report; a recommendation leads to a real drill; a retest leads to visible growth. Dark surfaces, colored rings and impressive marketing cards only support those loops.

## Read the evidence in this order

1. [Screenshot-by-screenshot design analysis](screenshot-design-analysis.md): every one of the 15 inline images, including duplicate and promotional-art limitations.
2. [Skiller AI recording analysis](video-nov13-analysis.md): complete temporal coverage of the recovered November 13 video, plus readable states.
3. [Motion and formatting specification](motion-and-formatting-spec.md): measured reference windows versus proposed Breakaway values; existing animations distinguished from missing functionality.
4. [Current Breakaway audit](current-breakaway-audit.md): actual current source and feature visibility, not stale roadmap claims.
5. [60-capability gap matrix](feature-gap-matrix.md): observed/advertised evidence, current implementation, true gap, priority and dependency.
6. [Footly supplementary recording](video-supplementary-img6208-analysis.md), [Baller Lab supplementary recording](video-supplementary-img6235-analysis.md) and the [coverage ledger](coverage-ledger.md): these extend the evidence without pretending to replace missing attachments.

The coverage ledger is authoritative about which recordings were available. A feature advertised in a screenshot is not automatically demonstrated in a recording; neither proves measurement accuracy or backend reliability.

## What the three recordings add beyond the still images

| Recorded product | Strongest demonstrated design behavior                                                                                                                          | Useful lesson                                                               | Avoid importing                                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Skiller AI       | Reversible page slides, in-place title emphasis, unit changes, valid-answer gating, retained position/day answers and a coherent monochrome profile             | A predictable scaffold can feel polished with very little decoration        | Treating empty home score placeholders or a profile value as evidence of working shot analysis                                                 |
| Footly           | Single-choice auto-advance versus explicit multi-select/forms, role confirmation, centered-player selection, editable weekly schedule, a theatrical card reveal | Make every input's consequence visible and retain state across backtracking | Its very long/repetitive funnel, questionnaire-derived precise ratings, duplicate generators, theme shifts and keyboard overlap                |
| Baller Lab       | Coach-led questionnaire, editable single choices, schedule/constraint grouping, animated illustrative bars/charts and staged paywall                            | Clear selected states and a concise summary of real input consequences      | Unsupported improvement forecasts, treating EXAMPLE demos as validated tracking, early rating solicitation or paid-funnel delays in a free app |

Baller Lab's showcase also advertises juggling rhythm/counts and tactical match analysis. Those are separate modalities, not small extensions automatically supplied by our shot pipeline. Keep them as later research candidates with their own evidence and validation. Footly's Health and notification primers do not prove successful access or sync.

## What is already done, and must not become duplicate work

The current working tree already includes the requested UI polish, shorter copy, camera-style Analyze landing, side-by-side Upload / Record, merged Plan / Drills navigation, and a fix for iOS raw-versus-display video dimensions. These are current work, not future recommendations. Some remain uncommitted and are not present in the existing TestFlight binary.

Existing foundations also include rotating equipment-aware plans, difficulty variants, five three-stage paths, an actual 30-drill catalog, manual assessments, a six-axis radar and OVR, local XP/levels/seasons, recorded replays, subjective Gemini technique scoring, sampled body landmarks, and developer-hidden fitness/GPS/fuel notebooks. Avoid coding new versions of those features because an old status document made them look absent.

Existing hosting matters: the Analyze service has already been deployed, and an owner TestFlight build was prepared. The remaining work is release integration, physical-device end-to-end evidence, operations and correct feature gating. Cloud Coach remains a separate unfinished delivery path. The ordinary Expo preview and the native hosted path are different environments.

## Design decisions to preserve

- The user selected the radar skill profile; do not restore a second FIFA-style card in Progress.
- The current-day calendar circle belongs only to today. If date selection is added, use a different treatment such as an underline. Completion uses a check; it is not the same state as selection or a rest day.
- Keep height and weight in onboarding, with reliable metric/imperial controls. Keep the user's accepted default behavior for those controls and centered inspiration selection. Do not infer ability or generate OVR from these answers.
- Keep the active onboarding short and free. Do not reactivate long marketing interstitials, comparison graphs or a paywall just because they looked polished in another product.
- Do not restore the removed Coach footer, normal offline-mode link, Analyze processing paragraph or filming-instructions section as permanent clutter. Necessary permissions, error recovery and genuinely required informed choices still need clear contextual behavior.
- Keep distinct, relevant real photographs. Distinct media should mean appropriate content, not a random new image for every row.
- Separate numeric truth: practice XP is activity; assessment OVR is an app-defined test summary; technique is subjective AI feedback; speed is currently a manually calibrated average. A visual unification must not collapse these into one misleading score.

## Workstream A — Dependability before another visual expansion

### A1. Make Analyze deterministic on the phone

**Problem.** The user has repeatedly reached replay without usable tracking or review. A polished upload surface cannot compensate for an unreliable result.

**Work.** Validate the new metadata fix on physical iOS hardware, including fresh imports and reopening saved clips. Cover portrait/landscape, 0/90/180/270-degree rotation, trimmed Photos assets, HEVC and H.264, variable frame rate, very short clips, long clips, large files, interrupted uploads and cancellation. Exercise landscape-in-portrait recordings and orientation changes while reviewing. Verify actual landmarks, not only a valid result schema.

The recent synthetic native/decoder checks establish an orientation bug and its correction; they do not verify this user's exact video or guarantee that a small/out-of-frame player can be tracked. Keep the strict source/duration validation. Do not guess an orientation from an unrelated returned skeleton.

**Acceptance.** A supported clip yields correctly aligned real landmarks throughout evidenced frames; uncertain or missing landmarks disappear rather than becoming invented limbs. Retry does not double-charge, cancel fences late results, and playback/save remain available after failure. A legacy replay with incorrect metadata has a clear reimport path.

### A2. Verify ordinary-user access independently of the owner's preview

**Work.** Keep provider keys on the server. Confirm native anonymous identity/App Attest/token refresh, real-device connectivity, server quotas, idempotency and expiry behavior. Test a clean install with no owner pairing history. Coach needs a separately planned hosted path. An owner preview working through a special link is not proof that a new public user will connect.

**Acceptance.** A supported production-configured install uses normal app actions, without laptop presence, pasted URLs, developer codes or a special owner QR. Offline/unavailable/quota states are distinguishable and recoverable. No API key or reusable public billing credential is bundled. Existing data and access restrictions are preserved.

### A3. Preserve data and establish a small regression baseline

**Work.** Validate malformed/older/newer saves, safe recovery and backups, import/export and account-change fences. Continue small branches and PR checks. Keep accidental sync duplicates out of commits. Native QA should cover silent-mode sound, lock screen, background timers, notifications, camera and Photos permissions, keyboard, large text and reduced motion.

**Acceptance.** A damaged optional field never silently erases history. A failed read cannot overwrite the original without backup. Training survives the timer edge cases actually supported. CI reports only checks it ran. No native build is started without the user's separate approval.

## Workstream B — A repeatable screen system

### B1. Freeze a compact set of patterns

Define only the patterns already needed: page header, two-way/three-way segment, image row, primary action, quiet action row, form group, bottom sheet, empty state, inline error, chart/metric summary and evidence callout. Use the existing tokens and fonts; do not introduce a second palette or a new design system per feature.

**Formatting targets.** A shared page gutter, stable type hierarchy, consistent icon family, readable units, and approximately 48-point controls. At 320 logical pixels and large text, labels wrap or groups reflow before content is clipped. Tab names, selected state and semantic order stay available to screen readers. Large empty regions are not filled with motivational paragraphs.

**Acceptance.** All four tabs look related in dark and light mode. A component's behavior is predictable wherever it appears. There are no competing nested cards simply to create structure. Essential actions remain visible above the keyboard and safe areas. Selected, disabled, complete and unavailable are not communicated by color alone.

### B2. Treat photography and film as instructional content

Maintain a registry linking each drill, photographed action, filmed demonstration, source/license, stage coverage and limitations. A recognizable professional action can provide context; it is not necessarily a full demonstration of the exact prescribed drill. Prefer a real short loop showing the core action and enough approach/return to understand it. Do not substitute a generated sports illustration for a missing human demo.

Current inventory documents 18 drill IDs supported by 15 distinct active core-action films; some weaker-foot variations intentionally share the relevant action. Twelve drill filming gaps remain. Filling those gaps requires sourcing/filming rights and technical coaching review, not merely replacing poster images.

## Workstream C — Make training feel like a program

### C1. Complete the drill experience first

For each of the 30 drills, define the minimum useful content: a representative photo, verified demo if available, setup, a few concrete steps, one quality cue, equipment/space, a realistic duration-aware target, common error and genuinely different easier/standard/harder stages. Keep the detail screen concise by grouping setup and coaching information; do not delete the actual instruction to achieve a low word count.

**Acceptance.** A teen can set up, understand, practice and progress without another timer or a separate explanation. Stage changes alter constraints, technique demand or target in a defensible way. The Videos filter reports real in-app demo availability. No sample media is presented as proof of a drill it does not demonstrate.

### C2. Turn existing paths into a small authored curriculum

Start with one reviewed four-week positional pilot over the current path system, rather than copying a marketing claim of 50 weeks or 100 sessions. Specify goal, weekly progression, skill mix, work/rest structure, optional alternatives, rest/match-day adjustment and a baseline/retest checkpoint. Support equipment constraints and an explicit escape back to an ordinary session.

**Acceptance.** A player can explain what they are working toward this week. The plan changes coherently across weeks, keeps manual choices authoritative and offers a suitable alternative when equipment is missing. Program progress and skill change are distinct quantities. A named curriculum has actual authored content behind it.

### C3. Show phase structure without growing the home dashboard

The plan screen should answer: what session, when, how long, which drills and the next action. During practice, expose warm-up/main work/cool-down and work/rest at the relevant stage. Keep the simple week strip unless day-preview navigation is explicitly approved. Rest-day wording should consistently identify the next scheduled session.

Fitness may later become a third Train segment, as in S01, but only after the two existing routines are tested and the product purpose is clear. A third segment is a scope decision, not a decoration needed to match the screenshot.

## Workstream D — Turn video analysis into saved evidence

### D1. Persist a real report

This is the clearest substantive gap behind the competitors' report/archive imagery. Breakaway currently saves a replay; temporary technique/pose/speed state is not a durable report.

Proposed report fields: local report ID, source asset reference, display dimensions/orientation, duration, capture/import date, model/protocol versions, processing status, evidence timestamps, actual pose data or a bounded derived representation, subjective technique findings and confidence/withheld reasons, optional speed measurement method/inputs, and user-visible deletion/export state. Avoid storing credentials or unnecessary personal context. Schema migrations and bounds are part of this feature.

The hosted result cache currently has a 24-hour read expiry/TTL policy. Durable reports must explicitly copy approved, bounded findings into the player's local report store on Save, or go through a separate reviewed server-retention change. They must not rely on the server cache lasting indefinitely. Preserve quota/idempotency records separately; deletion and export must match the chosen retention model.

**Acceptance.** Close/reopen the app and see the same evidence-backed report without a new paid call. Deleting the report/video has clear consequences and no broken references. Older reports retain their model/version context. A failed or partial analysis can be saved honestly and retried explicitly. Orphan assets are recoverable/cleanable without deleting unrelated history.

### D2. Add report navigation only after reports exist

Use a compact New / Reports switch or an equally clear archive destination inside Analyze. New retains the current camera/viewfinder layout and adjacent Upload / Record. Reports show an actual thumbnail, date, short result/state and one action. Do not create three decorative scores or a long four-step tutorial to fill space.

### D3. Add phase-specific findings cautiously

Proposed first sequence: approach, plant, contact, follow-through. Only expose a phase when there is enough evidence to locate it. Selecting a phase seeks to the supporting frame; labels have leader lines to valid joints and remain inside the visible viewport. Fit/Fill must transform overlay coordinates consistently and suppress off-crop anchors.

Angles, temporal curves, ball trails, feint recognition and shot speed are separate measurement features. The promotional curve in S06/S14 does not supply a validated algorithm. Prefer a selected-phase evidence strip to a decorative unlabelled graph. A score may be withheld; a missing measurement is not zero.

### D4. Decide the speed product deliberately

Retain manual average-speed measurement until a defensible automatic estimator has camera geometry/scale, ball evidence and validation. An automatic path would need a stated method, supported capture conditions, confidence/range and a benchmark set. Do not promise radar-gun speed from any arbitrary single-view clip or fill a number because a competitor advertises one. Keep technique feedback and speed independent.

## Workstream E — Make Coach useful beyond a response bubble

### E1. Add one explicit plan action

Proposed first action: Add a valid recommended drill to an eligible future session, via an explicit user tap. Resolve drill IDs on the server/client against the real catalog, validate equipment and available time, avoid silently altering an active timed session, and show the resulting change. Provide a clear way to undo. Opening the drill remains available without modifying the plan.

**Acceptance.** A sentence cannot mutate the plan by itself. Invalid tool arguments, incompatible gear, duplicate drill, stale active-session state, request retry and new-chat cancellation cannot cause a silent or duplicate change. The response only says Added after the action succeeds.

### E2. Define durable memory before adding more context

Current bounded in-screen memory is valuable but not a longitudinal athlete profile. If durable memory is approved, define what is saved, for how long, how it is scoped to identity/provider, and how the player can inspect/reset it. Prefer small structured preferences and chosen goals over sending entire history or measurements by default. Keep user-entered facts separate from model inferences.

**Acceptance.** The coach can explain which saved preference it used; a new session/account cannot inherit someone else's data. Clearing memory works on the appropriate stores. Advice for pain/dizziness and other safety-sensitive questions continues to take precedence over drill recommendations.

## Workstream F — Show growth without confusing activity and ability

Keep the radar as the compact landing. A tapped skill should show its actual protocol, latest result, prior result, change direction, evidence date and retest action. Retain an accessible ordinary reading order. Do not grant a higher OVR for answering onboarding, choosing a professional player, spending time in the app or watching a demonstration.

The local progression engine already supports XP, levels, challenges and seasons. A small, optional Activity entry can expose those after a deliberate UI decision; it should not crowd six new cards onto Progress. Personal bests, completed training and test improvement answer different questions.

Public leaderboards remain later work. Before exposure, points must be server-authoritative, duplicate-resistant and tied to the intended activity; privacy and age-appropriate community decisions are prerequisites. A beautiful podium does not solve score integrity. Prefer a useful private history before a competitive ranking.

## Workstream G — Optional athlete tools, not compulsory tabs

Fitness, GPS, fuel, hydration, recovery and match notes already have partial implementations. Audit and improve those foundations only after deciding what problem each solves for our player. Do not simply move every hidden screen into navigation.

- **Fitness:** begin with a small reviewed routine set and honest progression; keep safety/instruction quality central.
- **Runs:** verify foreground/background behavior, permission denial, poor accuracy, pause/resume, route privacy, lock screen and battery. Do not equate running GPS with match or sprint analytics.
- **Fuel:** favor useful meal/hydration logging and reviewed information. Automatic calorie targets, body-change goals and nutritional claims require a separate expert-reviewed scope for teens.
- **Matches / season:** manual notes can connect goals to actual play without claiming sensor analysis. Keep local records and public competition distinct.

These are candidates for a later Tools destination or an approved Train Fitness pane. No recommendation here adds a fifth permanent tab by default.

## Workstream H — Onboarding and motion as a single system

Use the recordings to match behavior, not to invent source constants. The detailed motion report documents the exact evidence windows. Page travel, word emphasis, selected fill, keyboard movement and user dwell are different events and overlap in time.

Preserve the current 12-step structure and optional name/measurement semantics. Correct data entry and retained answers outrank a dramatic reveal. Refine the existing heading/scene/wheel components; do not layer a second animation system on top of them. Keep semantic selection and Continue validity immediate even while feedback settles.

**Candidate direction, after comparing the three references:** in-place overlapping word fades, one consistent forward/back direction, brief acknowledgement on selection, canonical measurement storage, native snapping, back navigation with answers retained, and a finite completion acknowledgement. Returning to a previous question should not force the user to rewatch its full title reveal.

The Skiller capture suggests a four-word title reveal around 0.8–0.9 seconds. Our current four-word source-derived bound is approximately 1.49 seconds. That is evidence for a comparison, not permission to ignore the user's earlier request for slower, smoother headings. Footly's editorial sequences and Baller Lab's staged introductions are deliberately slower than ordinary question travel; they do not establish a universal question duration. Show two variants for approval on a real phone. The legacy 1.5–3.5-second editorial footer gates are outside the active free flow; do not misrepresent them as a current universal delay.

**Acceptance.** No hidden action waits for decoration once input is valid. Rapid back/forward, unit changes during picker motion, background/resume, OS reduced motion, screen-reader focus and keyboard submission all preserve the latest intent. Native frame pacing is measured on a real device rather than inferred from a 30/60 fps recording.

## Prioritized execution sequence

Effort labels are planning ranges, not delivery promises. Filming, licensing and expert review can dominate elapsed time. No phase starts merely because it appears here.

| Order | Package                                                    | Why first / dependency                                                      | Done when                                                                                  |
| ----- | ---------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1     | P0 physical-device Analyze + access baseline               | Current user pain; blocks confidence in every later score/report            | Supported real clips and fresh-install access pass, including cancellation/rotation/limits |
| 2     | P0 save/recovery/native practice checks                    | Protects existing players and actual training                               | Recovery, timer, notifications and permissions verified with recorded evidence             |
| 3     | P1 compact screen-system consistency                       | Prevents later features reopening visual clutter                            | Four tabs and core forms share a reviewed set of patterns across sizes/themes              |
| 4     | P1 drill-media and stage audit                             | Highest training value; prerequisites for credible recommendations/programs | Current 30-drill truth and 12 film gaps resolved or honestly labeled, content reviewed     |
| 5     | P1 durable analysis report + retrieval                     | Converts one-off novelty into a repeatable learning loop                    | Save/reopen/delete/export preserves versioned findings without automatic reprocessing      |
| 6     | P2 one reviewed four-week program                          | Reuses current paths and completed content                                  | Weekly curriculum, alternatives and baseline/retest pilot tested                           |
| 7     | P2 Coach Add to plan action                                | Requires valid drill content and plan mutation rules                        | Explicit, validated, idempotent action and undo                                            |
| 8     | P2 skill history / compact activity entry                  | Uses current assessments/progression                                        | Actual growth visible without duplicate identity cards or fake OVR                         |
| 9     | P2 motion variants + device comparison                     | Refines existing behavior after flows are stable                            | Reference-backed pacing approved, accessible and interruptible                             |
| 10    | P3 selected Fitness / tools                                | Separate product decision and physical-device QA                            | A specific useful tool is ready; no blanket hidden-screen promotion                        |
| 11    | Later ball tracking, advanced biomechanics, public ranking | Requires validated methods, trustworthy backend and real use                | A defined supported scope passes measurement/safety/privacy/integrity review               |

## Suggested milestone shape

**Milestone 1 — dependable core:** complete P0 evidence, settle the compact screen patterns, and identify the highest-use filming gaps. This should be the first reviewable batch.

**Milestone 2 — durable learning:** deliver complete report persistence/retrieval and the first content improvements. Compare a player who trains twice across a week with a player who imports two clips; both should have a clear reason to return.

**Milestone 3 — purposeful guidance:** pilot one curriculum, one Coach plan action and one skill-history detail. Add only features whose data and behavior are already coherent.

**Milestone 4 — deliberate expansion:** choose one optional athlete tool or one new analysis modality after observing use. Do not implement juggle, match analysis, GPS, nutrition and public community simultaneously.

## Testing and review gates

Each package needs a small branch/PR, scoped tests and accurate validation notes. Browser fixtures are useful for layout and navigation; physical iOS/Android behavior is a separate claim. Prefer a compact, repeatable device checklist over another cycle of screenshots that only show ideal states.

Minimum user journeys:

1. First launch → complete short onboarding → start a compatible session → finish → see saved practice.
2. Plan / Drills → search/filter → open real demo → start → Back returns to preserved context.
3. Capture/import → track/review → inspect evidence → save report → reopen after app restart without a new provider call.
4. Analysis error/cancel/offline/quota → recover without losing the chosen video or silently retrying paid work.
5. Coach recommendation → open drill → explicit Add to plan if approved → actual plan change → undo.
6. Assess → save → retest → see direction/date/protocol → no unrelated XP change to skill score.
7. Reduced motion, large text, VoiceOver/TalkBack, keyboard, dark/light, 320-width and supported-device safe areas.

## Decisions for the morning

1. **Recommended:** approve the dependable-core and saved-report sequence first, retaining four tabs and the minimal style. This addresses current pain and strengthens the most convincing competitor loop.
2. **Alternative:** make analysis the flagship and move report/phase work ahead of curriculum work, accepting slower training-library expansion.
3. **Alternative:** make training programs the flagship and prioritize filmed content plus the four-week pilot, keeping advanced analysis deliberately narrower.

Within the chosen direction, choose only one optional later extension: Fitness, a compact activity/season view, or durable Coach memory. Nutrition/GPS/community should each receive their own decision rather than arrive as a bundle.

## Open evidence and decision gaps

- Four newly supplied date groups remain unavailable through expired Photos paths; see coverage ledger. Persistent copies are needed before their frame-specific transitions can be assessed.
- Supplementary recordings are prior sources, not verified byte-identical substitutes for those missing uploads.
- Exact competitor source fonts, shadow recipes, easing functions, algorithms, pricing, download figures and account/data behavior cannot be recovered from visual polish alone.
- A filmed demo catalog needs content/rights review; an analysis method needs measurement validation; a new shipping feature needs native end-to-end QA.
- The user, not this report, chooses what to implement. This plan is intentionally a prioritized decision document rather than authorization to add every competitor feature.
