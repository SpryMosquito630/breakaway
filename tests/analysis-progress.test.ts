import assert from "node:assert/strict";
import test from "node:test";
import {
  createAnalysisProgressFlow,
  ANALYSIS_COMPLETE_HOLD_MS,
  analysisFinishDuration,
  ANALYSIS_PROGRESS_PERCENT_PER_SECOND,
  type AnalysisProgressState,
} from "../src/domain/analysisProgress";
import type { ShotTechnique } from "../src/domain/shotTechnique";
import { fakeClock } from "./helpers/nativeHookHarness";

export function syntheticReview(score: number | null = 75): ShotTechnique {
  return {
    source: "gemini",
    subjective: true,
    label: "AI coaching estimate",
    score,
    confidence: score === null ? "low" : "medium",
    shotStyle: "instep",
    summary: "Offline test feedback",
    limitations: "Synthetic test only",
    durationSeconds: 2,
    sampledFrames: 5,
    improvement: null,
    categories: (["body_control", "striking_action", "follow_through"] as const).map(
      (id, i) => ({
        id,
        score,
        reason: `Offline observation ${i + 1}`,
        timestampSeconds: 0.2 + i * 0.2,
      }),
    ),
  };
}
function setup() {
  const clock = fakeClock();
  let state: AnalysisProgressState | null = null;
  const history: Array<AnalysisProgressState | null> = [];
  let context = true;
  const abort = new AbortController();
  const flow = createAnalysisProgressFlow((next) => {
    state = next;
    history.push(next);
  }, clock);
  const ticket = flow.begin({ signal: abort.signal, isCurrent: () => context });
  return {
    clock,
    flow,
    ticket,
    abort,
    history,
    state: () => state,
    invalidate: () => {
      context = false;
    },
  };
}
test("estimated work stays monotonic below 100 until a valid current review is accepted", () => {
  const run = setup();
  run.clock.advance(50000);
  assert.ok(run.state()!.percent <= 14);
  assert.equal(
    run.state()!.videoReady,
    false,
    "elapsed time cannot claim a video is ready",
  );
  run.flow.videoReady(run.ticket);
  run.clock.advance(180000);
  assert.ok(run.state()!.percent <= 94);
  assert.equal(run.flow.accept(run.ticket, { score: 99 }, 2), false);
  assert.equal(run.state()!.phase, "processing");
  const percents = run.history.filter(Boolean).map((s) => s!.percent);
  assert.ok(percents.every((x, i) => i === 0 || x >= percents[i - 1]));
  assert.equal(run.state()!.percent, 94);
  run.flow.dispose();
  assert.equal(run.clock.jobs.size, 0);
});
test("valid feedback presents 100 first; the reading beat starts only after its presentation acknowledgement", () => {
  const run = setup();
  run.flow.videoReady(run.ticket);
  const finishDuration = analysisFinishDuration(run.state()!.percent);
  assert.equal(run.flow.accept(run.ticket, syntheticReview(0), 2), true);
  assert.equal(run.state()!.phase, "finishing");
  assert.ok(run.state()!.percent < 100);
  run.flow.presented(run.ticket);
  run.clock.advance(finishDuration - 1);
  assert.ok(run.state()!.percent < 100);
  run.clock.advance(1);
  assert.equal(run.state()!.percent, 100);
  assert.equal(run.state()!.phase, "complete");
  run.clock.advance(10000);
  assert.equal(run.state()!.phase, "complete", "receipt alone cannot launch the reveal");
  run.flow.presented(run.ticket);
  run.flow.presented(run.ticket);
  run.clock.advance(ANALYSIS_COMPLETE_HOLD_MS - 1);
  assert.equal(run.state()!.phase, "complete");
  run.clock.advance(1);
  assert.equal(run.state()!.phase, "reveal");
  assert.equal(run.state()!.score, 0);
  run.flow.finish(run.ticket);
  assert.equal(run.state(), null);
  assert.equal(run.clock.jobs.size, 0);
});
test("ungradable feedback cannot finish progress or bypass the technique score", () => {
  const run = setup();
  assert.equal(run.flow.accept(run.ticket, syntheticReview(null), 2), false);
  run.flow.presented(run.ticket);
  run.clock.advance(analysisFinishDuration(0) + ANALYSIS_COMPLETE_HOLD_MS);
  assert.equal(run.state()!.phase, "processing");
  assert.ok(
    run.history.every((s) => s === null || (s.phase === "processing" && s.percent < 100)),
  );
  run.flow.cancel(run.ticket);
});
test("cancel, abort, context changes and disposal invalidate work and owned completion callbacks", () => {
  for (const stop of ["cancel", "abort", "context", "dispose"]) {
    for (const completed of [false, true]) {
      const run = setup();
      if (completed) {
        const finishDuration = analysisFinishDuration(run.state()!.percent);
        run.flow.accept(run.ticket, syntheticReview(), 2);
        run.clock.advance(finishDuration);
        run.flow.presented(run.ticket);
      }
      if (stop === "cancel") run.flow.cancel(run.ticket);
      if (stop === "abort") run.abort.abort();
      if (stop === "context") run.invalidate();
      if (stop === "dispose") run.flow.dispose();
      const boundary = run.history.length;
      run.clock.advance(100000);
      assert.equal(run.flow.accept(run.ticket, syntheticReview(), 2), false);
      run.flow.presented(run.ticket);
      assert.ok(run.history.slice(boundary).every((s) => s === null));
      assert.equal(run.clock.jobs.size, 0);
    }
  }
});
test("replacement and invalid begin clear previous visible state; late old tickets cannot finish new work", () => {
  const run = setup();
  const nextAbort = new AbortController();
  const next = run.flow.begin({ signal: nextAbort.signal, isCurrent: () => true });
  run.flow.cancel(run.ticket);
  assert.equal(run.state()!.ticket, next);
  assert.equal(run.flow.accept(run.ticket, syntheticReview(), 2), false);
  nextAbort.abort();
  run.flow.begin({ signal: nextAbort.signal, isCurrent: () => true });
  assert.equal(run.state(), null);
  run.flow.begin({ signal: new AbortController().signal, isCurrent: () => false });
  assert.equal(run.state(), null);
});

test("cancellation during the finish ramp cannot publish100 or reveal late", () => {
  const run = setup();
  run.flow.videoReady(run.ticket);
  const finishDuration = analysisFinishDuration(run.state()!.percent);
  run.flow.accept(run.ticket, syntheticReview(), 2);
  run.clock.advance(finishDuration / 2);
  assert.equal(run.state()!.phase, "finishing");
  run.abort.abort();
  const boundary = run.history.length;
  run.clock.advance(analysisFinishDuration(0) + ANALYSIS_COMPLETE_HOLD_MS);
  assert.ok(run.history.slice(boundary).every((s) => s === null));
  assert.equal(run.clock.jobs.size, 0);
});

test("one stable clock keeps the same per-tick pace before and after accepted feedback around64", () => {
  const run = setup();
  run.flow.videoReady(run.ticket);
  assert.equal(ANALYSIS_PROGRESS_PERCENT_PER_SECOND, 10);
  run.clock.advance(6100);
  assert.equal(run.state()!.percent, 63);
  const samples: number[] = [run.state()!.percent];
  for (let tick = 0; tick < 2; tick++) {
    run.clock.advance(50);
    samples.push(run.state()!.percent);
  }
  assert.equal(run.state()!.percent, 64);
  run.flow.accept(run.ticket, syntheticReview(), 2);
  assert.equal(run.state()!.percent, 64, "accept cannot advance the number or bar");
  for (let tick = 0; tick < 6; tick++) {
    run.clock.advance(50);
    samples.push(run.state()!.percent);
  }
  assert.deepEqual(samples, [63, 63, 64, 64, 65, 65, 66, 66, 67]);
  run.clock.advance(analysisFinishDuration(run.state()!.percent));
  assert.equal(run.state()!.phase, "complete");
  assert.equal(run.state()!.percent, 100);
  run.flow.presented(run.ticket);
  run.clock.advance(ANALYSIS_COMPLETE_HOLD_MS - 1);
  assert.equal(run.state()!.phase, "complete");
  run.clock.advance(1);
  assert.equal(run.state()!.phase, "reveal");
  run.flow.finish(run.ticket);
  assert.equal(run.clock.jobs.size, 0);
});

test("preparing14 and pending94 caps discard stalled time and resume without a stage or completion jump", () => {
  const run = setup();
  run.clock.advance(1200);
  assert.equal(run.state()!.percent, 14);
  run.clock.advance(100000);
  assert.equal(run.state()!.percent, 14);
  run.flow.videoReady(run.ticket);
  assert.equal(run.state()!.percent, 14, "local readiness has no minimum18 jump");
  run.clock.advance(50);
  assert.equal(run.state()!.percent, 14);
  run.clock.advance(50);
  assert.equal(run.state()!.percent, 15);
  run.clock.advance(7900);
  assert.equal(run.state()!.percent, 94);
  run.clock.advance(100000);
  assert.equal(run.state()!.percent, 94);
  run.flow.accept(run.ticket, syntheticReview(), 2);
  assert.equal(run.state()!.percent, 94);
  run.clock.advance(50);
  assert.equal(run.state()!.percent, 94);
  run.clock.advance(50);
  assert.equal(run.state()!.percent, 95);
  run.clock.advance(500);
  assert.equal(run.state()!.percent, 100);
  run.flow.dispose();
  assert.equal(run.clock.jobs.size, 0);
});

test("accepting between ticks preserves fractional progress without an accelerated handoff", () => {
  const run = setup();
  run.flow.videoReady(run.ticket);
  run.clock.advance(6250);
  assert.equal(run.state()!.percent, 64);
  run.clock.advance(25);
  run.flow.accept(run.ticket, syntheticReview(), 2);
  assert.equal(run.state()!.percent, 64);
  run.clock.advance(25);
  assert.equal(run.state()!.percent, 65);
  run.clock.advance(50);
  assert.equal(run.state()!.percent, 65);
  run.clock.advance(50);
  assert.equal(run.state()!.percent, 66);
  run.flow.dispose();
  assert.equal(run.clock.jobs.size, 0);
});

test("early accepted feedback uses the same10point pace and never finishes before its shared clock reaches100", () => {
  const run = setup();
  run.flow.accept(run.ticket, syntheticReview(0), 2);
  assert.equal(run.state()!.percent, 2);
  run.clock.advance(analysisFinishDuration(2) - 1);
  assert.ok(run.state()!.percent < 100);
  run.clock.advance(1);
  assert.equal(run.state()!.percent, 100);
  assert.equal(run.state()!.score, 0);
  run.flow.dispose();
  assert.equal(run.clock.jobs.size, 0);
});

test("a delayed progress callback discards elapsed backlog instead of rushing after acceptance", () => {
  let now = 0;
  let tick = () => {};
  let state: AnalysisProgressState | null = null;
  const flow = createAnalysisProgressFlow(
    (next) => {
      state = next;
    },
    {
      now: () => now,
      every: (callback) => {
        tick = callback;
        return 1;
      },
      after: () => 2,
      clearEvery() {},
      clearAfter() {},
    },
  );
  const ticket = flow.begin({
    signal: new AbortController().signal,
    isCurrent: () => true,
  });
  flow.videoReady(ticket);
  now = 5000;
  tick();
  assert.equal(
    state!.percent,
    2,
    "only one half-point tick is credited after a delayed callback",
  );
  now = 5050;
  tick();
  assert.equal(state!.percent, 3);
  flow.accept(ticket, syntheticReview(), 2);
  now = 9050;
  tick();
  assert.equal(state!.percent, 3);
  now = 9100;
  tick();
  assert.equal(state!.percent, 4);
  flow.dispose();
});
