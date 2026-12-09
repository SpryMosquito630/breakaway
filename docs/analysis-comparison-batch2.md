# Replay comparison and compatibility — November 16, 2026

The replay library offers Compare saved clips when two clips exist. Choose A/B, step each independently or jump to its genuine provider observation, then explicitly use the current frames as the aligned start. Shared half-speed playback, restart and 0.1-second stepping stay inside the remaining overlap. The view uses two columns at 600 points and above and stacks readable clips on phones. It claims no automated event alignment, player identity tracking, physical accuracy or calibrated improvement.

Both saved clips are leased before opening. Failed and canceled opens release all successful object URLs, including late completions, exactly once. Closing, changing the selection, navigating away or app background unmounts both players and releases both leases and URLs. Source errors stop the pair and offer re-export guidance. Playback uses the primary player's actual time and playing-change event; drift correction seeks B when it exceeds 120 ms. These are ordinary independent players, not frame-locked hardware synchronization.

Analysis import guidance now uses decoded duration and dimensions. Overlong clips receive trim guidance; frames above the analysis pixel budget receive 1080p export guidance; unreadable metadata and playback failures explain how to export a fresh copy. No codec is diagnosed from its filename. The existing byte-size validation and persistence safety remain.

## Verification

29 focused TypeScript tests pass, covering batch 1 plus manual overlap math, invalid origins, clipping both seek ends, dual lease/open cleanup, early cancellation, one-side failure and metadata guidance. `git diff --check` passes for owned changes. The repository-wide typecheck still reports only the preserved duplicate `tests/clip-url-owner.test 2.ts` missing `ReplayDriver.update`.

Actual browser testing at localhost:8086 used clearly named synthetic ffmpeg fixtures. At 320 wide in Light, independent steps set A=0.20/B=0.10; shared +0.1 reached A=0.30/B=0.20. Playback stopped at the remaining overlap. Close revoked exactly two URLs and removed both video elements; navigation blur revoked the next two. A simulated document visibility change passed through React Native AppState and also revoked both URLs/unmounted both videos. Native background behavior still needs device validation. A discovered stale pause-label bug was corrected to use the primary event's `isPlaying`; the rerun confirmed Play returned while both real videos were paused.

Visually reviewed artifacts: `output/playwright/batch2-comparison-light-320.png`, `batch2-comparison-dark-390.png`, `batch2-comparison-wide-light-900.png`, `batch2-comparison-wide-dark-900.png`. Narrow layout had no horizontal overflow. Comparison data is local and does not alter saved reports or training history.

Run the offline compatibility lab:

```
python3 tools/replay_analysis/compatibility_lab.py --output output/compatibility-lab
```

It generated and verified ten actual media files with ffprobe metadata and complete ffmpeg decoding: H.264 landscape, portrait, rotated, very short, exactly 30 seconds, over 30 seconds, VP9 WebM, audio-only MP4, corrupt bytes and truncated MP4. Results are in `output/compatibility-lab/report.json`. The lab confirms this installed decoder's behavior; it does not certify iOS, Android or browser codec support. No providers, paid calls, uploads, native builds or deployment were used.

## Ownership review follow-up

Native player construction now occurs inside an effect, outside render. The owned-pair helper registers each resource before configuring it, rolls back if the second allocation or configuration fails, and releases both even if one cleanup throws. Three injection tests cover those cases and idempotence. Browser recheck after a fresh bundle load confirmed play/pause and two-URL cleanup with no retained video nodes.
