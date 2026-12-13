import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import {
  makeSession,
  pause,
  tick,
  tickWithSignals,
  replaceActiveDrill,
  type Active,
} from "../src/domain/model";
import { startPracticeSets } from "../src/domain/practiceSets";
import { skipPracticeSegment } from "../src/domain/practiceActions";
import {
  createPracticeTimerFeedback,
  type TimerVoice,
} from "../src/domain/practiceTimerFeedback";
import { practiceCountdownClock } from "./helpers/practiceCountdownClock";

function running(): Active {
  return {
    ...makeSession(["inside"], 1, 0),
    duration: 5,
    remaining: 5,
    phase: "timer",
    warmed: true,
    running: true,
  };
}
test("visible 3/2/1 boundaries each beep once despite 200ms jitter, then zero has only the end cue", () => {
  let active = running();
  for (const [now, expected] of [
    [1999, []],
    [2000, ["countdown"]],
    [2190, []],
    [2999, []],
    [3000, ["countdown"]],
    [3199, []],
    [4000, ["countdown"]],
    [4199, []],
    [5000, ["finish"]],
    [9000, []],
  ] as const) {
    const result = tickWithSignals(active, now);
    assert.deepEqual(result.signals, expected, String(now));
    active = result.active;
  }
});
test("a delayed tick emits only its current visible second, never catch-up or a second end cue", () => {
  const delayed = tickWithSignals(running(), 4200);
  assert.deepEqual(delayed.signals, ["countdown"]);
  assert.equal(Math.ceil(delayed.active.remaining), 1);
  assert.deepEqual(tickWithSignals(running(), 8000).signals, ["finish"]);
  const paused = pause(tickWithSignals(running(), 2200).active, 2200);
  assert.deepEqual(tickWithSignals(paused, 9000).signals, []);
  assert.deepEqual(
    tickWithSignals({ ...paused, running: true, last: 9000 }, 9100).signals,
    [],
  );
});
test("work sets beep at 3/2/1; rest has only its existing end cue and skipped segments do not beep", () => {
  const prepared = { ...makeSession(["inside"], 1, 0), duration: 20, remaining: 20 };
  let active: Active = {
    ...startPracticeSets(prepared, "Work for up to 5 seconds, then rest"),
    phase: "timer" as const,
    warmed: true,
    running: true,
  };
  for (const now of [2000, 3000, 4000]) {
    const result = tickWithSignals(active, now);
    assert.deepEqual(result.signals, ["countdown"]);
    active = result.active;
  }
  let result = tickWithSignals(active, 5000);
  assert.deepEqual(result.signals, ["finish"]);
  result = tickWithSignals(result.active, 13000);
  assert.deepEqual(result.signals, []);
  result = tickWithSignals(result.active, 15000);
  assert.deepEqual(result.signals, ["finish"]);
  result = tickWithSignals(result.active, 17000);
  assert.deepEqual(result.signals, ["countdown"]);
  const skipped = skipPracticeSegment(result.active, result.active, 17000)!;
  assert.deepEqual(tickWithSignals(skipped, 19000).signals, []);
});

class Voice implements TimerVoice {
  isLoaded = true;
  playing = false;
  volume = 1;
  warmPlays = 0;
  seeks = 0;
  plays = 0;
  pauses = 0;
  removed = 0;
  listeners = new Set<
    (status: { isLoaded?: boolean; didJustFinish?: boolean }) => void
  >();
  play() {
    this.playing = true;
    if (this.volume === 0) this.warmPlays++;
    else this.plays++;
  }
  pause() {
    this.playing = false;
    this.pauses++;
  }
  remove() {
    this.removed++;
  }
  async seekTo() {
    this.seeks++;
  }
  addListener(_event: "playbackStatusUpdate", callback: (status: object) => void) {
    this.listeners.add(callback);
    return {
      remove: () => {
        this.listeners.delete(callback);
      },
    };
  }
  status(status: { isLoaded?: boolean; didJustFinish?: boolean }) {
    this.listeners.forEach((callback) => callback(status));
  }
}
function audioHarness(loaded = true) {
  const voices: Voice[][] = [],
    clock = practiceCountdownClock();
  let inactive: (() => void) | undefined,
    foreground = true,
    haptics = 0;
  const feedback = createPracticeTimerFeedback({
    create: () => {
      const pool = Array.from({ length: 4 }, () => {
        const voice = new Voice();
        voice.isLoaded = loaded;
        return voice;
      });
      voices.push(pool);
      return pool;
    },
    configure: async () => {},
    foreground: () => foreground,
    subscribeInactive: (callback) => {
      inactive = callback;
      return () => {
        inactive = undefined;
      };
    },
    finishHaptic: () => {
      haptics++;
    },
    schedule: clock.schedule,
    clear: clock.clear,
    now: () => clock.now,
  });
  const active = running();
  feedback.activate();
  feedback.sync(active);
  return {
    feedback,
    active,
    voices,
    clock,
    get haptics() {
      return haptics;
    },
    get subscribed() {
      return Boolean(inactive);
    },
    background() {
      foreground = false;
      inactive?.();
    },
    foreground() {
      foreground = true;
    },
  };
}
async function prepared() {
  for (let index = 0; index < 24; index++) await Promise.resolve();
}
test("four primed one-shot voices play without cue-time seeks; finish survives immediate recap disposal", async () => {
  const app = audioHarness();
  await prepared();
  const active = app.active;
  assert.ok(app.voices[0].every((voice) => voice.warmPlays === 1 && voice.seeks === 1));
  for (const remaining of [3, 2, 1]) {
    app.feedback.play("countdown", active, { ...active, remaining });
    app.feedback.play("countdown", active, { ...active, remaining });
  }
  assert.deepEqual(
    app.voices[0].map((voice) => voice.plays),
    [1, 1, 1, 0],
  );
  assert.ok(app.voices[0].every((voice) => voice.seeks === 1));
  assert.equal(app.haptics, 0, "the three beeps add no warning vibrations");
  app.feedback.play("finish", active, { ...active, remaining: 0 });
  app.feedback.sync({ ...active, running: false, remaining: 0 });
  app.feedback.dispose();
  assert.equal(app.voices[0][3].plays, 1);
  assert.equal(app.voices[0][3].removed, 0);
  assert.equal(app.haptics, 1);
  app.voices[0][3].status({ didJustFinish: true });
  assert.equal(app.voices[0][3].removed, 1);
  assert.equal(app.subscribed, false);
  assert.equal(app.clock.pending, 0);
});
test("pause, replacement, background and late readiness cannot replay or queue obsolete audio", async () => {
  const app = audioHarness(false);
  await prepared();
  const active = app.active;
  app.feedback.play("countdown", active, { ...active, remaining: 3 });
  app.voices[0][0].isLoaded = true;
  app.voices[0][0].status({ isLoaded: true });
  assert.equal(app.voices[0][0].plays, 0);
  app.feedback.sync({ ...active, running: false });
  app.feedback.play("finish", active, { ...active, remaining: 0 });
  assert.equal(app.haptics, 0);
  app.feedback.sync({ ...active, id: "replacement" });
  app.feedback.play("countdown", active, { ...active, remaining: 1 });
  assert.equal(
    app.voices.flat().some((voice) => voice.plays > 0),
    false,
  );
  app.background();
  assert.ok(app.voices.flat().every((voice) => voice.removed === 1));
  app.feedback.dispose();
  assert.equal(app.subscribed, false);
});
test("detached finish is stopped in background and bounded if native end status is missing", async () => {
  for (const background of [false, true]) {
    const app = audioHarness();
    await prepared();
    app.feedback.play("finish", app.active, { ...app.active, remaining: 0 });
    app.feedback.dispose();
    if (background) app.background();
    else app.clock.advance(1200);
    assert.equal(app.voices[0][3].removed, 1);
    assert.equal(app.subscribed, false);
    assert.equal(app.clock.pending, 0);
  }
});
test("muted prime completion statuses never consume the actual distinctive finish voice", async () => {
  const app = audioHarness();
  await prepared();
  app.voices[0].forEach((voice) => voice.status({ didJustFinish: true }));
  assert.equal(app.voices[0][3].removed, 0);
  app.feedback.play("finish", app.active, { ...app.active, remaining: 0 });
  assert.equal(app.voices[0][3].plays, 1);
  assert.equal(app.haptics, 1);
  app.feedback.dispose();
  app.clock.advance(1200);
});
test("a slow end voice cannot queue a missed beep when preparation finishes later", async () => {
  const app = audioHarness();
  app.voices[0][3].isLoaded = false;
  await prepared();
  app.feedback.play("countdown", app.active, { ...app.active, remaining: 3 });
  assert.equal(app.voices[0][0].plays, 0);
  app.voices[0][3].isLoaded = true;
  app.voices[0][3].status({ isLoaded: true });
  await prepared();
  assert.equal(app.voices[0][0].plays, 0);
  app.feedback.play("countdown", app.active, { ...app.active, remaining: 2 });
  assert.equal(app.voices[0][1].plays, 1);
  app.feedback.dispose();
});
test("actual same-drill replacement gets fresh voices and fences the old frozen block", async () => {
  const app = audioHarness();
  await prepared();
  app.feedback.play("countdown", app.active, { ...app.active, remaining: 3 });
  const replacement = replaceActiveDrill(app.active, 0, app.active.ids[0], undefined, 0);
  app.feedback.sync(replacement);
  const started = { ...replacement, phase: "timer" as const, running: true };
  app.feedback.sync(started);
  await prepared();
  assert.equal(app.voices.length, 2);
  app.feedback.play("countdown", app.active, { ...app.active, remaining: 3 });
  assert.equal(app.voices[1][0].plays, 0);
  app.feedback.play("countdown", started, { ...started, remaining: 3 });
  assert.equal(app.voices[1][0].plays, 1);
  app.feedback.dispose();
});
test("the actual practice clock starts the final voice before a synchronous recap unmount", async () => {
  for (const trigger of ["interval", "current", "pauseCurrent"] as const) {
    const app = audioHarness();
    await prepared();
    let active = app.active,
      interval!: () => void;
    const effects: (() => void)[] = [];
    const file = ts.createSourceFile(
      "clock.ts",
      readFileSync("src/hooks/usePracticeClock.ts", "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    const declaration = file.statements.find(
      (node): node is ts.FunctionDeclaration =>
        ts.isFunctionDeclaration(node) && node.name?.text === "usePracticeClock",
    )!;
    const code = ts.transpileModule(declaration.getText(file).replace(/^export /, ""), {
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const scope = {
      useState: (value: unknown) => [value, () => {}],
      useRef: (value: unknown) => ({ current: value }),
      useCallback: (value: unknown) => value,
      useEffect: (callback: () => void) => effects.push(callback),
      useApp: () => ({
        data: { active },
        update: (change: (data: object) => { active: Active }) => {
          active = change({ active }).active;
          if (active.remaining === 0) app.feedback.dispose();
        },
        checkpointActive: () => {},
      }),
      usePracticeTimerFeedback: () => app.feedback,
      useKeepTimerAwake: () => {},
      setInterval: (callback: () => void) => {
        interval = callback;
      },
      clearInterval: () => {},
      AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) },
      tickWithSignals,
      tick,
      pause,
    };
    const actual = new Function(
      ...Object.keys(scope),
      `${code}; return usePracticeClock();`,
    )(...Object.values(scope));
    effects.forEach((effect) => effect());
    if (trigger === "interval") interval();
    else actual[trigger]();
    actual.current();
    interval();
    assert.equal(active.remaining, 0);
    assert.equal(app.voices[0][3].plays, 1);
    assert.equal(app.voices[0][3].removed, 0);
    app.clock.advance(1200);
    assert.equal(app.voices[0][3].removed, 1);
  }
});
