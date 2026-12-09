# Offline selected-target evaluation — release gate remains closed

## Diagnosis and implementation correction

The first marker-slalom run selected the earliest MediaPipe torso output at 1.0417 s. Visual inspection shows the athlete's upper body is cropped from the image then. Nearby frames have no person detection; some detections hallucinate a torso over legs or grass despite high visibility. Reporting that isolated sample as a usable tracking segment was misleading. A seed chosen from the actual visible athlete at 4.5833 s gives 21 consecutive associated frames from 3.3333–7.5 s (4.17 s) without relaxing ambiguity rules.

A second defect was full-box scale gating: when ankle confidence falls below threshold, the box can instantly shrink to a torso box. That is visibility loss rather than a person scale change. Association now gates using the confidently visible shoulder/hip centre and shoulder-midpoint-to-hip-midpoint distance. Display boxes still reflect visible landmarks; missing joints stay blank. Sudden torso displacement/scale changes, competing candidates, overlap, cuts and detection gaps still halt association permanently. Constant-velocity extrapolation was evaluated but rejected as an acceptance gate: legitimate reversals and pose jitter produced additional false stops. No appearance or face identity model was added.

Every boundary now has a reason (`no_confident_candidate`, `motion_or_torso_scale_gate`, `competing_or_overlapping_candidates`, `scene_cut`, `sampling_gap`, or `outside_associated_interval`). This makes abstention inspectable.

## Real source evaluation

All observations below come from decoded licensed repository footage and the verified MediaPipe lite model, with up to six poses. Source hashes, license/provenance locations, visually chosen seed points and target descriptions are recorded in `tools/replay_analysis/target_fixture_manifest.json`. The original full-width Mixkit clip is used for the goalkeeper/shooter evaluation: its bundled portrait derivative excludes the keeper and cannot establish multi-person behavior.

| Source / selected person | Accepted interval | Frames | Agent visual inspection |
|---|---|---:|---|
| Pexels marker-slalom / dark foreground athlete | 3.3333–7.5 s | 21 of 37 | Every accepted box remains on selected athlete. Earlier cropped-body segment is blank. |
| CC-BY partner-two-touch / nearer black passer | 0.6006–6.2062 s | 29 of 48 | Both passers visible and separated. All accepted boxes remain on black passer; duplicate model detections cause false ambiguity boundaries. |
| Mixkit 43495 full source / blue keeper | 0–2.294 s | 12 of 35 | All accepted boxes remain on keeper; net/limb occlusion often leaves torso-only box. A missing detection at 2.5025 s stops permanently. |
| Same Mixkit / distant burgundy shooter | None | 0 of 35 | Seed rejected because shooter was not detected. No switch to the foreground keeper. |

The coding agent inspected every sampled contact panel for the three distinct sources, including accepted boxes and later blank intervals. This is **agent visual review**, not independent human annotation or a validated identity benchmark. There were no observed wrong-person assignments among 62 accepted frames in these separated-person sequences. This small, selected sample cannot establish an identity error rate. The model misses distant people and can emit duplicate/hallucinated confident poses. Full-body form visibility is separate from target association.

No source here contains a difficult person-to-person crossing, complete shared occlusion, or a hard camera cut. Pure adversarial fixtures still verify permanent stop at those boundaries, but real-footage release proof for them is absent. Health capability remains false, and seeded provider interpretation has only mocked-contract verification. No paid call was made.

## Reproduce and inspect

```sh
PYTHONPATH=tools/replay_analysis work/analysis-prototype/.venv313/bin/python \
  tools/replay_analysis/evaluate_target_tracking.py \
  tools/replay_analysis/target_fixture_manifest.json \
  work/target-tracking-evaluation/revised
```

Outputs include `summary.json`, source/seed/per-frame candidate and association JSON, and every sampled frame in timestamped contact sheets. `visual-annotations.json` in that output directory records the agent's manual visual checks and known failures; the evaluator does not generate those judgments. Local original source `work/position-goal-review/43495.mp4` must be retained for exact hash reproduction; licensed source provenance is in `assets/position-confirmation/provenance.json`.

The gate requires broader licensed crossing, occlusion, cut and distractor fixtures, independent reviewed labels, and target-marked Gemini/device validation. The current implementation provides useful visible segments and conservative refusals; it does not provide verified person identity.

## Gated client browser verification

An isolated Chromium session exercised the existing preview on port 8086 at 320×844 and 390×844. Browser-local route interception supplied explicitly mocked health/review contracts and blocked every real analysis/provider request; the live backend capability was never enabled. Real licensed source videos supplied playback and uploaded bytes.

- With capability false, Choose player was absent. With all v1 capabilities explicitly true, the chooser appeared. Full-source fit, confirmation, clear/reselection and small-screen wrapping were usable; no horizontal overflow was observed at 320 points.
- Arrow keys moved the visible cursor from left/top 163/86.4375 px to 170/90.375 px. Native accessibility actions also have explicit up/down/left/right handlers. Browser QA found a missing web `aria-valuetext`, corrected with explicit web slider values; native accessibility uses the existing value/hint interface. Native device and screen-reader operation have not been evaluated.
- The real portrait fixture rendered a 179.03125 px inner image. Clicking its outer fit margin left the selected cursor unchanged, proving the margin did not produce a source point.
- A real tap yielded source point `(0.4685714, 0.3961905)` at 4 s. The mock server recomputed SHA-256 from the actual multipart source bytes before accepting the exact seed header and returned the matching binary selection hash.
- After explicit confirmation, the old generic QA score disappeared immediately and showed Reviewing while the selected request was pending. No old report was accepted for the new seed. The validated selected response rendered five body-region observations; tapping the head observation sought the actual video player to 4.5 s.

Evidence is in `work/target-tracking-evaluation/browser-results.txt` and `gate-false-390.png`, `chooser-320.png`, `chooser-390.png`, `target-reset-320.png`, `regions-320.png`, `regions-390.png`, `portrait-margin-320.png`, and `portrait-margin-390.png`. The scripts in that directory document the browser-only mocks. These screenshots demonstrate interaction/layout, **not real Gemini judgments or measured pose accuracy**. A browser automation file-chooser collision and existing React Native Web overlay-property warnings appeared during setup; the target interactions completed. No service was restarted and no production capability or provider setting changed.

The client validates source hashes on the exact File/Blob subsequently uploaded, verifies returned source/selection hashes, rejects association re-entry and stale metadata, and gives a capable connection a player-choice opportunity before an automatic unseeded review. Shared Python/TypeScript hash vectors include tiny coordinates and negative-zero normalization. Native File source hashing and changed-source rejection are covered by the installed Expo upload harness; actual native/device transforms remain a release check.
