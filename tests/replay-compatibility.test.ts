import test from "node:test";
import assert from "node:assert/strict";
import { replayMetadataIssue, replayPlaybackError } from "../src/replays/compatibility";
test("compatibility guidance follows measured duration and dimensions", () => {
  for (const [duration, width, height] of [
    [0.1, 1920, 1080],
    [30, 1080, 1920],
    [30.05, 4096, 2160],
  ])
    assert.equal(replayMetadataIssue(duration, width, height), "");
  assert.match(replayMetadataIssue(30.1, 1920, 1080), /30.1 seconds.*Trim/);
  assert.match(replayMetadataIssue(1, 7680, 4320), /7680 × 4320.*1080p/);
  for (const duration of [0, -1, NaN, Infinity])
    assert.match(replayMetadataIssue(duration, 1920, 1080), /duration/);
  for (const size of [0, 9, NaN, Infinity])
    assert.match(replayMetadataIssue(2, size, 1080), /dimensions/);
  assert.match(replayPlaybackError, /could not be played on this device/);
  assert.doesNotMatch(replayPlaybackError, /unsupported codec|extension/i);
});
