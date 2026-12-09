import assert from "node:assert/strict";
import test from "node:test";
import { shotVideoDisplaySize } from "../src/domain/shotVideoMetadata";
import { poseMatchesVideo } from "../src/domain/shotPose";
import type { JointResult } from "../src/coachAi/service";

// Metadata only; no invented body landmarks or technique scores.
function decoded(width: number, height: number, durationSeconds = 1.4) {
  return { width, height, durationSeconds } as JointResult;
}

test("iOS rotated portrait and landscape files keep the picker's displayed orientation", () => {
  for (const [display, encoded] of [
    [
      { width: 720, height: 1280 },
      { width: 1280, height: 720 },
    ],
    [
      { width: 1280, height: 720 },
      { width: 720, height: 1280 },
    ],
  ]) {
    const pose = decoded(display.width, display.height);
    // Reproduces the old naturalSize overwrite and its false alignment rejection.
    assert.equal(poseMatchesVideo(pose, encoded.width, encoded.height, 1.4), false);
    const size = shotVideoDisplaySize("ios", display, encoded)!;
    assert.deepEqual(size, display);
    assert.equal(poseMatchesVideo(pose, size.width, size.height, 1.4), true);
  }
});

test("late sourceLoad, readyToPlay and timeUpdate metadata cannot reverse iOS picker orientation", () => {
  const display = { width: 1280, height: 720 };
  for (const events of [
    [undefined, { width: 1080, height: 1920 }, { width: 720, height: 1280 }],
    [{ width: 720, height: 1280 }, undefined, { width: 720, height: 1280 }],
  ]) {
    let size = display;
    for (const track of events) size = shotVideoDisplaySize("ios", display, track)!;
    assert.deepEqual(size, display);
    assert.equal(
      poseMatchesVideo(decoded(1280, 720), size.width, size.height, 1.4),
      true,
    );
  }
});

test("preserving displayed dimensions does not accept unrelated aspect ratios or durations", () => {
  const size = shotVideoDisplaySize(
    "ios",
    { width: 1280, height: 720 },
    { width: 720, height: 1280 },
  )!;
  assert.equal(poseMatchesVideo(decoded(720, 1280), size.width, size.height, 1.4), false);
  assert.equal(poseMatchesVideo(decoded(640, 480), size.width, size.height, 1.4), false);
  assert.equal(
    poseMatchesVideo(decoded(1280, 720, 4), size.width, size.height, 1.4),
    false,
  );
});

test("web and Android retain mounted-player dimensions rather than stale picker dimensions", () => {
  for (const platform of ["web", "android"]) {
    assert.deepEqual(
      shotVideoDisplaySize(
        platform,
        { width: 640, height: 480 },
        { width: 1280, height: 720 },
      ),
      { width: 1280, height: 720 },
    );
  }
});

test("a newly saved rotated clip retains its display orientation after reopening", () => {
  const encoded = { width: 720, height: 1280 };
  const display = shotVideoDisplaySize("ios", { width: 1280, height: 720 }, encoded)!;
  const saved = JSON.parse(JSON.stringify({ ...display, duration: 1.4 }));
  const reopened = shotVideoDisplaySize("ios", saved, encoded)!;
  assert.deepEqual(reopened, saved);
  assert.equal(
    poseMatchesVideo(decoded(1280, 720), reopened.width, reopened.height, saved.duration),
    true,
  );
});

test("missing or legacy incorrect metadata never implies a transposition", () => {
  const raw = { width: 720, height: 1280 };
  assert.deepEqual(shotVideoDisplaySize("ios", null, raw), raw);
  const legacySaved = shotVideoDisplaySize("ios", raw, raw)!;
  assert.equal(
    poseMatchesVideo(decoded(1280, 720), legacySaved.width, legacySaved.height, 1.4),
    false,
  );
  assert.equal(poseMatchesVideo(decoded(1280, 720), raw.width, raw.height, 1.4), false);
  assert.equal(shotVideoDisplaySize("ios", { width: 0, height: 0 }, undefined), null);
  assert.equal(shotVideoDisplaySize("ios", { width: NaN, height: 720 }, undefined), null);
  assert.deepEqual(shotVideoDisplaySize("ios", { width: 0, height: 0 }, raw), raw);
});
