> **November 16 media-count correction:** Active coverage is 19 of 30 drill IDs, using 16 distinct clips, with 11 filming gaps. The historical 18/15/12 snapshot below predates the accepted `wall-open` excerpt. No additional clip was accepted on November 16. See [dated evidence](../../drill-video-gap-search-2026-11-16.md).

# Current Breakaway capability audit — November 15, 2026

## Scope and confidence

Read-only review of the current working tree on `codex/train-plan-drills`, including uncommitted Train navigation/copy changes and the new shot-video metadata helper. This describes implemented source, not an App Store release or a production deployment. Only this report was written; no builds, provider requests, deployments, service restarts, or changes to application source were performed.

Primary evidence is the actual imported source. Existing documentation and screenshots are secondary corroboration. `graphify` guidance was read; no existing `graphify-out/graph.json` exists, and no graph was generated for this bounded source audit. Duplicate files named `… 2.ts`, `… 2.tsx`, and `… 2.md` are present in the untracked working tree; they are not treated as active implementations unless imported. The active unsuffixed files are the basis of this report.

**Critical distinction:** documentation is stale in several places. `docs/implementation-status.md` still says ten-screen onboarding and describes older Analyze limits; `docs/coach-chat.md` calls Coach the fifth tab beside a separate Drills tab. Current code has twelve onboarding entries, merged Plan/Drills navigation, subjective technique scoring, and manual estimated speed. Do not use those older summaries as the feature inventory.

## Visibility and delivery state

| Capability                                          | Actual current status                                                                                                                                                |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Train → Plan / Drills                               | Visible local core; new merged navigation exists in uncommitted source and saved browser screenshots.                                                                |
| Progress six-test radar / OVR                       | Visible local core; real saved self-entered test results drive it.                                                                                                   |
| Analyze                                             | Visible in explicitly enabled debug local-service preview, or a valid hosted-analysis build configuration; not unconditional in default release navigation.          |
| Coach                                               | Visible only with local-service preview gate; live provider additionally requires server capability, private development authorization or account auth, and consent. |
| Training planner, paths, custom drills, playlists   | Implemented local core routes; planner through My plan, custom tools behind Drills overflow.                                                                         |
| Fitness, GPS runs, fuel, recovery, matches          | Implemented developer tools, behind developer flag and Tools navigation.                                                                                             |
| XP, levels, challenges, skill tree, monthly seasons | Implemented local routes, but current Progress landing no longer links to their summary; effectively undiscoverable from the main Progress flow.                     |
| Hosted Analyze backend                              | Already deployed and enabled for controlled owner validation; default production client flag remains off.                                                            |
| Cloud Coach / public leaderboard                    | Coach remains laptop-backed; no deployed cloud Coach or shipped public leaderboard is established.                                                                   |

Evidence: [App.tsx:219](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/App.tsx:219), [features.ts:1](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/config/features.ts:1), [hostedAnalysis.ts:1](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/config/hostedAnalysis.ts:1), [App.tsx:445](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/App.tsx:445), [Settings.tsx:119](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/Settings.tsx:119).

The default build flags expose local Train and Progress; merely having Analyze/Coach source does not ship these destinations. Hosted configuration is a separate capability path, and the deployment record confirms an actual controlled-validation endpoint already exists (details below). The saved dark-mode Train screenshots show four preview tabs: Train, Analyze, Coach, Progress.

## Training and adaptation

### What exists

- The new Train wrapper provides Plan and Drills segments. Both panes remain mounted so their local filters persist, while inactive content uses `display: none` and is removed from accessibility traversal. Legacy Drills destinations redirect into Train → Drills. There is **no Fitness segment**.
- Plan landing shows actual next session/rest-day/completed/resume state, focus, session time, three selected drills, an actionable weekly calendar, and a start/resume action. The current screenshot shows a De Bruyne action photograph, lime CTA and real drill photography.
- Plans respect equipment, available space, experience, focus and broad position. Automatic plans rotate by local scheduled day/week, favor focus and positional support, and cap selection at three drills. Explicitly edited plans remain authoritative.
- Five optional paths exist: Goalkeeper, Defender, Midfielder, Forward, and Weaker foot. Each has three authored stages of drill IDs. Stage advances after three completed sessions containing done path drills, to a maximum stage of two (zero-based). This is session-count progression, **not a periodized multiweek positional program** with authored week-by-week workload, testing checkpoints, or program completion certification.
- Daily readiness stores Low/Usual/High energy and current equipment. Low energy and match days cap today’s requested time at ten minutes. High energy does not automatically increase workload. A today-only 10/15/20/30 minute override is supported; active sessions retain frozen timing.
- Eligible drill variants advance after two Easy completed sessions at the same drill revision and stage. Non-Easy relevant completions reset that counter. This adapts authored stages, not video-verified mastery. A weekly review suggests shorter sessions after two Challenging logs, but that recommendation is not an automatic permanent schedule rewrite.
- Practice setup provides instructions/media before timed work. Timers use frozen block duration and drill targets; saved session snapshots preserve the specific revision/stage. Recap asks perceived effort and saves completed/partial practice. Background timing is optional and reconciles wall time, with local notification behavior dependent on the OS.
- Searchable library supports My setup / Saved / All scopes, skill/custom/video filters, favorites, detail, swapping plan drills, individual practice, custom drill authoring and playlists. Storage sanitizers allow up to 40 custom drills, 20 playlists, eight drill IDs per playlist. User-authored drills do not automatically gain expert media or reviewed progression.

Evidence: [TrainingHome.tsx:10](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/TrainingHome.tsx:10), [navigation/training.ts:1](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/navigation/training.ts:1), [Home.tsx:33](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/Home.tsx:33), [planning.ts:29](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/domain/planning.ts:29), [training.ts:59](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/domain/training.ts:59), [training.ts:266](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/domain/training.ts:266), [sessionTime.ts:27](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/domain/sessionTime.ts:27), [planning.ts:83](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/domain/planning.ts:83), [Library.tsx:40](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/Library.tsx:40), [Training.tsx:261](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/Training.tsx:261).

### Actual drill and video coverage

The combined starter catalog is **30 drills**, including two gentle keeper drills. Current reviewed media records document distinct photographic references for all 30 and **18 drill IDs covered by 15 distinct active in-app filmed core-action clips**. Weaker-foot variations deliberately reuse the relevant action; footage does not demonstrate every authored stage or validate whole-program coaching. Twelve filming gaps remain.

`getInAppDrillDemo` prioritizes reviewed additional clips over older sole footage, then uses original local entries. The current Videos filter checks this direct registry; external YouTube references do not inflate in-app video coverage. Public online references remain separate provider links where child-directed status is unknown. Authored animated movement guides and written cues/steps exist, but are not filmed human demonstrations.

Accepted clips are bundled/offline, start after Play, loop muted, support half-speed, and have explicit source/license/change and movement-limit records. Prior browser QA documented real playback; this audit did not replay or decode every file. Existing documentation records successful media checks and native exports, but physical-device playback remains a separate validation requirement.

Evidence: [drills.ts:412](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/data/drills.ts:412), [training.ts:18](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/domain/training.ts:18), [drill-demos.ts:52](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/data/drill-demos.ts:52), [drill-direct-demos.ts:4](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/data/drill-direct-demos.ts:4), [drill-media-verification.md:3](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/docs/drill-media-verification.md:3).

## Analyze: three distinct mechanisms

### Body tracking

The current landing uses Upload video and Record actions (accessibility labels append “and analyze”). The visible processing-disclosure landing copy and How to film section have been removed in the current working tree. Processing information remains in saved-replay Analyze movement and Tracking options copy; this must not be described as a pre-selection landing disclosure. A newly selected clip initiates one attempt after player metadata is usable and screen/picker gates allow it. Reopening a saved replay does not automatically upload it again. Failures preserve local playback and expose explicit retry.

The preview backend uses genuine MediaPipe PoseLandmarker, one person, sampled up to five frames per second, in a local Python/OpenCV worker. No GPU delegate is explicitly selected in this code. Expo Go uses the laptop-backed Python path, **not on-device phone pose estimation**. The separately deployed hosted Analyze worker runs its server-side processing on Cloud Run with one CPU (see deployment evidence below). Overlay uses actual sampled 2D landmarks near playback time, suppresses low-confidence/missing/out-of-frame points, and validates source metadata. It does not reconstruct motion in missing intervals.

Labels for torso lean, arm position, kicking knee and support leg identify visible regions; choosing the kicking foot establishes relative side. No automated contact/backswing/follow-through phase segmentation, joint-angle benchmark report, causal biomechanical diagnosis, or validated form accuracy is implemented by this pose overlay.

### Subjective Gemini technique

Technique is now a visible metric alongside Shot speed. The isolated Gemini shot-review path samples sparse timestamped frames (bounded to at most 40), identifies the shot style, and scores body control, striking action and follow-through against ordinal anchors. Server derives the mean /100. Every scored category requires an actual supplied timestamp. Unknown shot style, low confidence or missing phase evidence withholds the score rather than fabricating one.

This **is a real implemented AI scoring path**, so “Breakaway has no technique score” is obsolete. It is explicitly subjective coaching, not validated biomechanics or OVR. Private/account authorization and quota checks occur before provider use; unavailable or failed AI can fall back to ordinary pose processing. When available, combined review/pose avoids uploading twice. This audit made no provider requests; the existing deployment record separately establishes one successful real Gemini/cloud schema verification, described below.

### Speed and storage

Shot speed is **manual estimated average flight speed**. Player enters a measured distance and marks Start/End from the paused player clock. Formula is `3.6 × metres / seconds`; intervals under 0.20 seconds, bad/reversed marks and invalid inputs withhold the result. No automatic radar-equivalent or calibrated automatic ball speed is present in this current screen.

Save replay copies the video into local replay storage with a `manual-review` metadata record. Pose, technique, distance and speed marks are temporary component state; they are not persisted in that record. Existing replay capacity is ten clips / 200 MB. The app therefore has a **saved video archive**, not a durable analysis reports archive with comparable past scores, biomechanical phase findings or exported reports. Neither technique nor speed updates Progress/OVR.

The new metadata helper preserves iOS picker preferred-transform display dimensions over late raw track-size events; it addresses orientation consistency, not a new analysis capability.

Evidence: [ShotAnalysis.tsx:413](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/ShotAnalysis.tsx:413), [ShotAnalysis.tsx:580](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/ShotAnalysis.tsx:580), [ShotAnalysis.tsx:683](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/ShotAnalysis.tsx:683), [ShotAnalysis.tsx:706](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/ShotAnalysis.tsx:706), [coaching_worker.py:60](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/tools/replay_analysis/coaching_worker.py:60), [shot_review.py:25](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/tools/replay_analysis/shot_review.py:25), [shotSpeed.ts:31](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/domain/shotSpeed.ts:31), [shotVideoMetadata.ts:13](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/domain/shotVideoMetadata.ts:13), [shot-analysis.md:19](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/docs/shot-analysis.md:19).

Legacy developer Replay/CoachAI tools also exist. Their automatic ball tracks/manual authored annotations must not be conflated with the current Analyze tab’s independently implemented pose, technique and speed mechanisms.

## Coach and backend limits

Current Coach has actual messaging UI: immediate queued user bubbles, truthful source labels, typing state only during a real pending request, error/retry state and compatible real catalog drill cards. Starter chips and the initial greeting have already been removed from the current working tree. An offline catalog guide is explicitly fixed-rule and non-AI. Cards open actual drill detail/practice. **Coach does not add a recommended drill directly to the plan or mutate profile, history, assessments, OVR or workload.**

Live chat first-send includes provider disclosure/consent and private development authorization or an account session. No provider request occurs merely by opening the screen. Current Coach age handling is intentionally independent of saved age; this does not grant provider/legal clearance or remove restrictions elsewhere.

Conversation memory is implemented, but bounded: last 20 exchanges in screen memory; up to six recent completed AI exchanges sent when backend advertises memory support, constrained by a 24,000-byte request budget and identity/provider scope. Offline, failed and queued messages are excluded. New chat clears conversation and fences late completions. It is **not a durable cross-session coaching memory**, a longitudinal athlete model, or automatic use of full training history. Shared structured context uses broad position, focus and compatible catalog IDs/names/cues; it excludes saved age, nickname, body measurements, practice logs and assessment results. Explicit user-written chat text is of course shared.

Private preview supports code pairing and owner-issued QR capability, with native secure storage and web-specific limits. Provider credentials stay server-side. This is laptop-backed preview infrastructure with bounded per-run quotas; it is not the deployed anonymous production service. Cloud Coach remains undeployed and still needs its own hosting/production identity and durable-budget work. Analyze is separate: its Cloud Run service, anonymous Firebase identity configuration and durable quotas are already deployed; remaining release gates concern native end-to-end verification and operational controls, not creating hosting from zero. No secrets or private QR artifacts were read for this audit.

Evidence: [Coach.tsx:1](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/Coach.tsx:1), [memory.ts:15](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/coachAi/memory.ts:15), [server.py:76](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/tools/replay_analysis/server.py:76), [server.py:131](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/tools/replay_analysis/server.py:131), [coach-chat.md:23](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/docs/coach-chat.md:23).

## Existing hosted Analyze deployment and prior verification

The saved deployment record establishes an actual service in GCP project `breakaway-analysis-2026-1115`: revision `breakaway-analysis-00004-l4b` at [the Cloud Run endpoint](https://breakaway-analysis-467843664681.us-west1.run.app). The protected API is enabled for controlled owner TestFlight validation (`HOSTED_AUTH_READY=true`); the ordinary production client feature flag remains disabled and no public App Store release was made.

Firebase Anonymous Auth and the registered iOS App Attest configuration exist, with backend app-ID allowlisting. Firestore deny-all client rules, active TTL policies and runtime permissions were previously verified. Durable limits are two operations per identity and ten globally per day, and uncertain outcomes retain reservations. Completed server results are temporarily accessible for 24 hours; that backend cache is distinct from a durable user-facing reports archive. Runtime bounds include one CPU, 2 GiB, concurrency one, maximum one instance, 25 MiB/30-second uploads and a 90-second media subprocess bound.

Prior owner-authorized admin-only verification successfully processed a licensed short fixture through real Gemini and produced a compatible 14-frame combined pose payload. Existing TypeScript technique/pose/schema/alignment checks passed, and Gemini appropriately withheld the score for insufficient evidence. **Usable body landmarks/overlay were not recorded before result deletion**, so neither meaningful technique grading nor useful overlay quality was proven by this fixture. An earlier attempt with the superseded credential failed for provider billing; the record preserves both attempts and quota reservations. This was an admin job, not a verified native app authentication request.

Owner-only TestFlight **1.0.0 (8)** exists and passed actual IPA microphone/camera/photo permission, production App Attest entitlement and code-signature checks. Apple/group readback confirms availability to the existing owner-only group. Physical iPhone session restoration, anonymous identity plus real App Attest, recording, full upload/overlay, denial and retry/idempotency behavior still lack recorded end-to-end proof. Expo Go cannot prove that attestation path. Billing alerts/provider quotas remain operational review work. Do not request a new deployment or rebuild merely to recreate these existing resources; later build/upload activity has its own owner-approval constraint documented in the client record.

**Evidence boundary:** the above are prior-session verified facts from saved deployment/client records, not cloud state rechecked by this audit. This audit only read those records and active source. No network, cloud or provider calls were made. Some older client-record tab-count descriptions are stale relative to current merged Train navigation.

Evidence: [hosted-analysis-deployment.md:3](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/docs/hosted-analysis-deployment.md:3), [hosted-analysis-deployment.md:59](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/docs/hosted-analysis-deployment.md:59), [hosted-analysis-deployment.md:63](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/docs/hosted-analysis-deployment.md:63), [hosted-analysis-client.md:52](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/docs/hosted-analysis-client.md:52).

## Progress, tests, levels and seasons

The current Progress landing is a compact six-axis `ProgressSkillProfile`, **not the older player card or milestone dashboard**. Empty skills show em dashes. Tapping a skill starts its assessment. The polygon and OVR require all six valid versioned tests; OVR is their rounded mean. Onboarding answers, inspiration-player choice and accumulated practice do not manufacture ability scores.

Tests are self-entered/manual: 10 m run, ten-shot gate, twenty-pass gate, out-and-back slalom, lateral shuffle, and 60-second toe taps. Their formula targets are authored scoring anchors, not established population norms. Defending is a footwork proxy and Physical is sustained coordination, not overall tactical defending or athletic fitness. Local history supports retests and prior values.

Legacy/local routes still implement touch-test progress, practice session history and progression summary. The progression engine derives XP and levels from validated practice events and tests, deduplicates events, caps practice XP per day, and calculates schedule-aware streaks. Challenges, a nonrestrictive skill tree, and monthly seasons with configurable practice-day goals and past-season summaries exist. **These are existing implementation, not missing greenfield work**, but the current Progress landing has no navigation to them. Route registration alone does not make them discoverable.

Leaderboard/community/account code remains developer-only or disabled; there is no shipped public leaderboard promise, and no evidence of deployed score schema. Local monthly seasons are not competitive online seasons.

Evidence: [Progress.tsx:15](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/Progress.tsx:15), [ProgressSkillProfile.tsx:26](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/components/ProgressSkillProfile.tsx:26), [skillProfile.ts:53](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/domain/skillProfile.ts:53), [assessments.ts:1](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/domain/assessments.ts:1), [engine.ts:98](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/progression/engine.ts:98), [Progression.tsx:238](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/Progression.tsx:238).

## Developer-hidden athlete toolkit

**Fitness:** two actual fixed routines, Bodyweight foundations and Mobility reset; timed steps, explicit next/finish, completion logs, 60-second rest timer and manual exercise best/result notebook. Not an absent feature, but not an extensive conditioning library, multiweek physical program or Train Fitness pane.

**GPS runs:** actual foreground location permission/watch, route samples, distance, elapsed time, route preview, pause/resume/save/discard and local run history. It pauses on backgrounding; it is not a lock-screen/background tracking service. Invalid/inaccurate points are filtered, segments prevent joining paused gaps, and recording has a sample limit. No team GPS vest, match heatmap or sprint-zone analytics are established here.

**Fuel:** local meal notebook with optional calories/protein/carbs/fat, portion-based Open Food Facts barcode lookup/scanning, local photo attachments, editing/deletion and separately gated optional AI photo estimate. Values require review; no calorie/weight-loss targets. AI estimate requires separate provider/service configuration and is not proven active by existing text-chat configuration.

**Recovery / matches:** water/sleep notes and manual match records (opponent, minutes, goals, assists, saves, result). These are local notebooks, not sensor recovery detection or automatically imported match statistics. Athlete data has its own local store; the existing models do not feed automatic OVR or Coach memory.

All these screens are registered behind `DEVELOPER_FEATURES` and reached through developer Tools. Promoting them requires product/UX scope and meaningful native QA, not reimplementing from zero.

Evidence: [App.tsx:466](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/App.tsx:466), [AthleteToolkitScreen.tsx:230](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/AthleteToolkitScreen.tsx:230), [athlete/domain.ts:229](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/athlete/domain.ts:229), [useRun.ts:7](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/athlete/useRun.ts:7), [AthleteToolkitScreen.tsx:532](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/AthleteToolkitScreen.tsx:532), [food.ts:33](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/athlete/food.ts:33), [athlete/domain.ts:1](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/athlete/domain.ts:1).

## Onboarding and motion

Actual ordered flow has **12 entries**: welcome, focus, position, playstyle, experience, equipment/location, days/duration, optional name, age identity, measurements, plan, playerCard. Focus/position/experience auto-advance; merged forms require Continue. Position-compatible professional inspiration selection, pitch position markers, location without inventing equipment, days/time setup, height/weight controls and a final card are implemented. The wider legacy questionnaire/render cases remain available in source but are not active steps.

Motion includes scene transitions/crossfades, authored entrance timing, snapping player inspiration carousel, onboarding feedback, welcome video and final card reveal. Reduced-motion preferences are observed; native animation drivers are used where appropriate. Final card reveal is a 1.4-second animation gated by focus/foreground/reduced motion. Comparison charts/journey interludes are retained but inactive. These are polish foundations; do not count inactive renders as live flow screens or imply native physical-device motion was verified here.

Evidence: [onboardingFlow.ts:182](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/domain/onboardingFlow.ts:182), [Onboarding.tsx:552](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/Onboarding.tsx:552), [Onboarding.tsx:1315](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/screens/Onboarding.tsx:1315), [OnboardingPlayerCard.tsx:231](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/components/OnboardingPlayerCard.tsx:231), [useOnboardingEntrance.ts:1](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/src/components/useOnboardingEntrance.ts:1).

## Screenshot review and verification limits

Direct visual inspection of existing [Plan screenshot](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/output/playwright/training-plan-dark-390.png) and [Drills screenshot](/Users/chris_tian/Documents/ChatGPT/PlayerAccelerator/output/playwright/training-drills-dark-390.png) confirms the current merged navigation, photo-backed session/library, setup/saved/all controls, search/filter bar and four-tab preview. Additional stored variants cover 320/375 widths, light/dark and large text; those file names alone are not a fresh interaction test.

This audit did not run tests, build, start a browser session, exercise native permissions or make AI/GPS requests. Historical docs contain extensive prior browser/test/export results, which remain historical evidence rather than a new pass. Before a capability is claimed as shipped, distinguish source completeness, navigational discoverability, preview runtime verification, native-device verification and actual deployed configuration.

## Planning implications against competitor claims

1. **Extend and expose existing foundations:** Train’s missing Fitness pane, positional path presentation, local seasons/levels/history discoverability and athlete toolkit integration are mostly product/promotion work over existing implementations.
2. **Substantive new capability:** durable report archive, persisted technique/speed/pose findings with evidence/versioning, reliable phase-specific biomechanics, multiweek periodized positional curricula, longitudinal AI coaching memory and safe explicit plan-changing AI actions are not completed by current foundations.
3. **Do not overstate measurement:** current OVR is six manually recorded test scores; pose is sampled 2D tracking; technique is subjective Gemini judgment; shot speed is manually calibrated average flight speed. Each needs its own evidence and limits.
4. **Release work remains:** hosted Analyze already has deployed hosting, identity configuration, durable quotas and an owner TestFlight build. It needs recorded native end-to-end verification, public release gating and operational budget review. Cloud Coach remains separate and undeployed. More source screens, browser screenshots or a prior export do not satisfy these remaining gates.
