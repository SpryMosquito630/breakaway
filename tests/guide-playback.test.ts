import assert from "node:assert/strict";
import test from "node:test";
import { createGuidePlayback } from "../src/components/guidePlayback";

function fixture() {
  const starts: { position: number; finish: (finished: boolean) => void }[] = [];
  const acknowledgments: ((position: number) => void)[] = [];
  const updates: { position: number; playing: boolean; complete: boolean }[] = [];
  let resets = 0;
  let onStop = () => {};
  const playback = createGuidePlayback({
    start: (position, finish) => starts.push({ position, finish }),
    stop: (acknowledge) => {
      onStop();
      if (acknowledge) acknowledgments.push(acknowledge);
    },
    reset: () => resets++,
    onChange: (state) => updates.push(state),
  });
  return {
    playback,
    starts,
    acknowledgments,
    updates,
    onStop: (callback: () => void) => (onStop = callback),
    get state() {
      return updates.at(-1);
    },
    get resets() {
      return resets;
    },
  };
}

test("rapid Play/Pause/Play waits for stopped progress before resuming", () => {
  const f = fixture();
  f.playback.play();
  f.playback.pause();
  f.playback.play();
  assert.equal(f.starts.length, 1, "Native stop has not acknowledged progress yet");
  assert.equal(f.playback.playing, true, "Pause can cancel the queued resume");
  f.acknowledgments[0](0.4);
  assert.equal(f.starts.length, 2);
  assert.equal(f.starts[1].position, 0.4, "Resume keeps the linear remaining path");
  assert.deepEqual(f.state, { position: 0.4, playing: true, complete: false });
});

test("a late stop from a replaced drill cannot change new playback or its next resume", () => {
  const f = fixture();
  f.playback.play();
  f.playback.pause();
  const obsoleteStop = f.acknowledgments[0];
  f.playback.reset();
  obsoleteStop(0.85);
  assert.deepEqual(f.state, { position: 0, playing: false, complete: false });
  f.playback.play();
  assert.equal(f.starts[1].position, 0);
  f.playback.pause();
  f.playback.play();
  obsoleteStop(0.9);
  assert.equal(f.starts.length, 2, "An old stop cannot release a newer pending stop");
  f.acknowledgments[1](0.2);
  assert.equal(f.starts[2].position, 0.2);
});

test("repeated pause and background stops cancel pending resume without losing progress", () => {
  const f = fixture();
  f.playback.play();
  f.playback.pause();
  f.playback.play();
  f.playback.pause(); // Background, focus loss, or Reduce Motion cancels the intent.
  f.playback.pause();
  assert.equal(f.acknowledgments.length, 1, "One stop owns native progress");
  f.acknowledgments[0](0.65);
  assert.equal(f.starts.length, 1);
  assert.deepEqual(f.state, { position: 0.65, playing: false, complete: false });
  f.playback.play();
  assert.equal(f.starts[1].position, 0.65);
});

test("an obsolete or repeated stop acknowledgment cannot rewind a resumed guide", () => {
  const f = fixture();
  f.playback.play();
  f.playback.pause();
  f.playback.play();
  f.acknowledgments[0](0.3);
  f.playback.pause();
  f.playback.play();
  f.acknowledgments[0](0.1);
  assert.equal(f.starts.length, 2);
  f.acknowledgments[1](0.7);
  f.acknowledgments[1](0.15);
  assert.equal(f.starts.length, 3);
  assert.equal(f.starts[2].position, 0.7);
  assert.equal(f.state?.position, 0.7);
});

test("stop invalidates animation completion before native cancellation runs", () => {
  const f = fixture();
  f.playback.play();
  f.onStop(() => f.starts[0].finish(true));
  f.playback.pause();
  assert.equal(f.state?.complete, false);
  f.playback.play();
  f.acknowledgments[0](0.5);
  f.starts[0].finish(true);
  assert.deepEqual(f.state, { position: 0.5, playing: true, complete: false });
});

test("completion is once-only and replay rejects the previous run's finish", () => {
  const f = fixture();
  f.playback.play();
  f.starts[0].finish(false);
  assert.equal(f.state?.complete, false);
  f.starts[0].finish(true);
  const updateCount = f.updates.length;
  f.starts[0].finish(true);
  assert.equal(f.updates.length, updateCount);
  assert.deepEqual(f.state, { position: 1, playing: false, complete: true });
  f.playback.play();
  assert.equal(f.resets, 1);
  assert.equal(f.starts[1].position, 0);
  f.starts[0].finish(true);
  assert.deepEqual(f.state, { position: 0, playing: true, complete: false });
  f.starts[1].finish(true);
  assert.equal(f.state?.complete, true);
});

test("reset fences a synchronous finish from stop and discards queued resume", () => {
  const f = fixture();
  f.playback.play();
  f.playback.pause();
  f.playback.play();
  f.onStop(() => f.starts[0].finish(true));
  f.playback.reset();
  f.acknowledgments[0](0.8);
  assert.equal(f.starts.length, 1);
  assert.equal(f.resets, 1);
  assert.deepEqual(f.state, { position: 0, playing: false, complete: false });
});

test("disposal prevents state updates and old callbacks stay invalid after effect reactivation", () => {
  const f = fixture();
  f.playback.play();
  f.playback.pause();
  f.playback.play();
  f.onStop(() => f.starts[0].finish(true));
  const updateCount = f.updates.length;
  f.playback.dispose();
  f.acknowledgments[0](0.8);
  f.playback.play();
  f.playback.pause();
  f.playback.reset();
  assert.equal(f.updates.length, updateCount);
  assert.equal(f.starts.length, 1);
  f.playback.activate();
  f.playback.reset();
  f.playback.play();
  f.acknowledgments[0](0.9);
  f.starts[0].finish(true);
  assert.deepEqual(f.state, { position: 0, playing: true, complete: false });
});

test("synchronous stopped progress can also resume correctly", () => {
  const starts: number[] = [];
  const playback = createGuidePlayback({
    start: (position) => starts.push(position),
    stop: (acknowledge) => acknowledge?.(0.45),
    reset: () => {},
    onChange: () => {},
  });
  playback.play();
  playback.pause();
  playback.play();
  assert.deepEqual(starts, [0, 0.45]);
});
