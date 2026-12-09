import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  makeSession,
  pause,
  recap,
  tick,
  type Active,
} from "../src/domain/model";
import { practiceLifecycle } from "../src/domain/practiceClock";
import {
  cancelBenchmark,
  canSaveBenchmark,
  startBenchmark,
  tickBenchmark,
} from "../src/domain/benchmark";
import {
  finishAssessment,
  readyAssessment,
  startAssessment,
  tickAssessment,
} from "../src/domain/assessments";
import { drills } from "../src/data/drills";

test("complete sessions across time and drill-count boundaries exclude pauses and never auto-start another block", () => {
  for (const minutes of [10, 15, 20, 30])
    for (const count of [1, 2, 3, 8]) {
      let now = 100000;
      let active = makeSession(
        drills.slice(0, count).map((d) => d.id),
        minutes,
        now,
        drills,
      );
      const duration = active.duration;
      for (let index = 0; index < count; index++) {
        assert.equal(active.running, false);
        active = { ...active, warmed: true, phase: "timer", running: true, last: now };
        const first = Math.floor(duration / 2);
        now += first * 1000;
        active = pause(active, now);
        const before = active.elapsed;
        now += 60000;
        assert.equal(tick(active, now).elapsed, before);
        active = { ...active, running: true, last: now };
        now += (duration - first + 20) * 1000;
        active = tick(active, now);
        assert.equal(active.remaining, 0);
        assert.equal(active.elapsed, (index + 1) * duration);
        active = advance(active, false, now);
        assert.equal(active.index, index + 1);
        assert.equal(active.running, false);
        assert.equal(active.phase, "setup");
      }
      const result = recap(active, now);
      assert.equal(result.completed, true);
      assert.equal(result.done, count);
      assert.equal(result.seconds, count * duration);
      assert.equal(
        result.drills!.reduce((sum, row) => sum + row.seconds, 0),
        result.seconds,
      );
      assert.ok(result.seconds + 120 <= minutes * 60);
    }
});

test("background completion is bounded to its frozen block and repeated foreground events cannot spend the next drill", () => {
  for (const keepClock of [false, true]) {
    let active: Active = {
      ...makeSession(["sole", "inside"], 10, 1000, drills),
      backgroundClock: keepClock,
      warmed: true,
      phase: "timer" as const,
      running: true,
    };
    active = practiceLifecycle(active, false, 11000);
    active = practiceLifecycle(active, true, 1000000);
    active = practiceLifecycle(active, true, 2000000);
    assert.equal(active.elapsed, keepClock ? active.duration : 10);
    assert.equal(active.index, 0);
    assert.equal(active.running, false);
    const next = advance(active, false, 2000000);
    assert.equal(next.index, 1);
    assert.equal(next.elapsed, active.elapsed);
    assert.equal(next.phase, "setup");
    assert.equal(next.running, false);
  }
});

test("cancelled count and helper timers cannot become results after a delayed frame or contaminate a fresh attempt", () => {
  for (const time of [1000, 2000, 4000, 12000]) {
    const old = cancelBenchmark(tickBenchmark(startBenchmark(1000), time).run);
    assert.equal(canSaveBenchmark(tickBenchmark(old, 100000).run, "12"), false);
    const fresh = startBenchmark(100000);
    assert.equal(tickBenchmark(fresh, 102999).run.phase, "countdown");
    assert.equal(tickBenchmark(fresh, 103000).run.remaining, 30);
  }
  for (const duration of [null, 30, 60]) {
    const running = tickAssessment(startAssessment(1000), duration, 5000).run;
    const cancelled = { ...readyAssessment(), phase: "cancelled" as const };
    assert.equal(finishAssessment(cancelled, 100000).phase, "cancelled");
    assert.equal(tickAssessment(cancelled, duration, 100000).run.phase, "cancelled");
    const fresh = tickAssessment(startAssessment(100000), duration, 103000).run;
    assert.equal(fresh.elapsed, 0);
    assert.equal(fresh.warningSent, false);
    assert.equal(running.elapsed, 1);
  }
});
