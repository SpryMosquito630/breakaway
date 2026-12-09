# Agreed achievement tracks — December 4, 2026

Accepted after the Grill Me discussion. Implement in the current development app,
not the frozen 1.1.0 (13) App Store candidate. Twenty active cards per player:
fourteen shared progressive tracks, two one-time community cards and four
position-specific progressive tracks. Each progressive card has six levels and
shows the earned level, cumulative progress and next target on the same card.
These are cumulative thresholds, not additional work required at every level.

## Shared progressive tracks

| Track | Counted activity | Six cumulative targets |
| --- | --- | --- |
| Showing Up | Distinct days with completed practice; multiple sessions in one day count once | 1, 3, 7, 14, 30, 60 days |
| On a Roll | Longest consecutive scheduled training-day streak; rest days preserve, missed scheduled days reset only the current run | 2, 3, 5, 10, 20, 30 scheduled days |
| Plan Keeper | Weeks in which all originally planned sessions were completed; changing settings cannot rewrite past requirements | 1, 2, 4, 8, 12, 24 weeks |
| Long Game | Distinct calendar weeks with at least one completed session; not necessarily consecutive | 2, 4, 8, 16, 26, 52 weeks |
| Drill Finisher | Completed individual drills; repeat completions in separate practice can count; opening a drill/video cannot | 1, 10, 25, 50, 100, 250 drills |
| Session Finisher | Fully completed planned or custom sessions; ending early is not a full completion | 1, 5, 15, 30, 60, 100 sessions |
| Time on the Ball | Active completed practice time, excluding pause and browsing | 5, 30, 60, 180, 600, 1200 minutes |
| Explorer | Distinct completed drills | 1, 3, 5, 10, 15, 25 drills |
| Both Feet | Completed explicitly weaker-foot practice; do not infer actual foot usage from ordinary drills | 1, 5, 15, 30, 60, 100 drills |
| Focused | Completed drills matching saved training weaknesses/focus at the time of practice | 1, 5, 15, 30, 60, 100 drills |
| Benchmark | Saved valid protocol assessments; count each assessment type at most once per local day | 1, 3, 6, 12, 24, 40 assessments |
| Personal Best | Better than the prior best in the same comparable assessment protocol; first result establishes a baseline; at most one improvement per protocol/day | 1, 3, 5, 10, 20, 30 personal bests |
| Film Student | A distinct saved clip reviewed with a saved takeaway; importing/opening alone does not count; each clip once | 1, 3, 5, 10, 20, 40 clips |
| Reflective Player | One saved short reflection per fully completed session | 1, 3, 10, 20, 40, 75 reflections |

## One-time community cards

- First Connection: one successful follow of a real player through the live social
  service. Starter/practice profiles never count. Later unfollow does not revoke it.
- Training Partner: after a fully completed session, the player explicitly checks
  “Trained with a friend.” No friend account or confirmation is required. Do not
  infer this from equipment or selected drill type. This card has no next level.

## Four position tracks

Each active role card counts relevant completed practice, with cumulative targets
1, 5, 15, 30, 60, 100. They indicate practice completed, not validated ability,
successful passes or actual match actions. Match existing drill metadata honestly;
where metadata is missing, add reviewed explicit catalog classifications, not broad
substring guesses. One activity can contribute to multiple relevant cards.

| Role | Four active cards |
| --- | --- |
| Goalkeeper | Safe Hands (handling); Keeper Footwork; Distribution; Shot-Stopping |
| Centre-back | One-on-One Defending; Reading the Play (interceptions/anticipation); Defensive Footwork; Playing Out |
| Fullback / wingback | One-on-One Defending; Recovery Movement; Delivery (crossing/cutbacks); Playing Out |
| Defensive midfielder | Winning It Back; First Touch; Passing; Turning Away |
| Central midfielder | Passing; First Touch; Turning; Ball Carrying |
| Attacking midfielder | First Touch; Creating Chances; Beating a Player; Finishing |
| Winger / wide midfielder | Close Control; One-on-One Moves; Delivery; Finishing |
| Striker | Finishing; First Touch; Attacking Movement; Two-Foot Finishing |

Previously earned role-card levels remain accessible when the position changes.
Relevant past practice may contribute when the activity's original evidence is
adequate. Do not fabricate historical focus, foot selection, planned schedules,
completion status, clip review or friend participation for old records.

## Preservation and presentation

- Retain existing earned legacy drill/day/minute/variety award IDs and timestamps.
- Levels never disappear from normal history pruning or older training restores;
  explicit reset still clears them. Do not leak shared/private cloud-only totals.
- Show twenty clear cards grouped by category; one card evolves through its levels.
- Use the verified Sereno artwork workflow: individual custom illustrations made
  with ChatGPT's built-in image tool, real transparent PNGs prepared to 512px,
  and static Metro asset references displayed with `expo-image`. Retain the
  previous four illustrations as source history, but give all 39 unique track
  concepts their own new artwork. The current position selects four of the 23
  role concepts, alongside the 16 shared concepts.
- Match Sereno's sculpted forest-green, ivory and gold badge style with restrained
  Breakaway volt details. Locked artwork uses the actual illustration's alpha
  silhouette; the first earned level reveals its full color. Levels belong to
  one evolving card, with no baked-in numbers or text in the illustration.
- Preserve EN and ES, meaningful accessibility labels and clear empty/max-level
  states. The historical image model ID and original prompts were not recovered;
  record the new prompts and asset provenance without claiming they were.
- Level changes should explain the earned level and the next cumulative target.
  One-time cards say unlocked/completed rather than showing a nonexistent next level.
- Test zero/exact-boundary/overshoot/multiple/max levels, input deduplication,
  missed/rest days, fixed historical schedules, assessment comparability/day caps,
  note and clip uniqueness, successful-follow gating, role changes, durable restore,
  error/reset handling and existing source/provenance boundaries.
