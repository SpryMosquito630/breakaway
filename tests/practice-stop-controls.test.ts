import test from "node:test";
import assert from "node:assert/strict";
import { makeSession, pause, recap, tick, type Active } from "../src/domain/model";
import { advancePractice } from "../src/domain/practiceActions";
import { practiceStopConfirmation } from "../src/i18n/practiceControls";

function running(ids = ["sole", "inside"]): Active {
  return {
    ...makeSession(ids, 15, 1000),
    warmed: true,
    phase: "timer",
    running: true,
    backgroundClock: true,
  };
}

test("stop prompts describe a paused drill and cancellation leaves it paused", () => {
  const stopped = pause(running(), 6000);
  for (const action of ["end", "finish", "skip"] as const) {
    const en = practiceStopConfirmation(action, stopped, "en");
    const es = practiceStopConfirmation(action, stopped, "es");
    assert.equal(en.cancel, "Back to drill");
    assert.equal(es.cancel, "Volver al ejercicio");
    assert.match(en.message, /timer is paused/);
    assert.match(es.message, /temporizador está en pausa/);
  }
  const afterDismissal = tick(stopped, 60000);
  assert.equal(afterDismissal.running, false);
  assert.equal(afterDismissal.elapsed, 5);
  assert.equal(afterDismissal.remaining, stopped.remaining);
  assert.equal(afterDismissal.backgroundClock, true);
});

test("warm-up and setup prompts do not claim a timer was paused", () => {
  const warmup = makeSession(["sole", "inside"], 15, 1000);
  assert.equal(practiceStopConfirmation("end", warmup, "en").cancel, "Back to drill");
  for (const active of [warmup, { ...warmup, warmed: true }]) {
    assert.doesNotMatch(
      practiceStopConfirmation("end", active, "en").message,
      /timer is paused/,
    );
  }
});

test("confirmed skip preserves partial work and untouched drills stay skipped", () => {
  for (const elapsed of [0, 5]) {
    const stopped = pause(running(), 1000 + elapsed * 1000);
    const prompt = practiceStopConfirmation("skip", stopped, "en");
    assert.equal(prompt.title, "Skip this drill?");
    assert.equal(prompt.confirm, "Skip drill");
    assert.match(prompt.message, /Recorded training counts as a completed drill/);
    assert.match(prompt.message, /next drill opens without starting/);
    const result = advancePractice(stopped, stopped, true, 60000)!;
    assert.equal(result.kind, "advance");
    assert.equal(result.active.index, 1);
    assert.equal(result.active.running, false);
    assert.equal(result.active.phase, "setup");
    assert.equal(result.active.results?.[0].seconds, elapsed);
    assert.equal(result.active.results?.[0].status, elapsed ? "done" : "skipped");
  }
});

test("finish drill and end session prompts describe their different scopes", () => {
  const stopped = pause(running(), 6000);
  const finish = practiceStopConfirmation("finish", stopped, "en");
  const end = practiceStopConfirmation("end", stopped, "en");
  assert.equal(finish.confirm, "Finish drill");
  assert.match(finish.message, /next drill/);
  assert.equal(end.confirm, "Save and end");
  assert.match(end.message, /ends this session/);
  assert.doesNotMatch(end.message, /next drill/);
  const advanced = advancePractice(stopped, stopped, false, 60000)!;
  assert.equal(advanced.kind, "advance");
  assert.equal(advanced.active.results?.[0].status, "done");
  const saved = recap(stopped, 60000);
  assert.equal(saved.seconds, 5);
  assert.equal(saved.drills?.[0].status, "done");
  assert.equal(saved.completed, false);
});

test("last-drill finish and skip disclose that they save and end the session", () => {
  const stopped = pause(running(["sole"]), 6000);
  for (const action of ["finish", "skip"] as const) {
    assert.match(
      practiceStopConfirmation(action, stopped, "en").message,
      /last drill.*saved and ended/,
    );
    assert.match(
      practiceStopConfirmation(action, stopped, "es").message,
      /último ejercicio.*guardará y terminará/,
    );
    const result = advancePractice(stopped, stopped, action === "skip", 60000)!;
    assert.equal(result.kind, "finish");
    assert.equal(recap(result.active, 60000).seconds, 5);
  }
});
