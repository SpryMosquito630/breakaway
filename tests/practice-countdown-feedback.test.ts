import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { makeSession, type Active } from "../src/domain/model";
import {
  createPracticeCountdownFeedback,
  type PracticeCountdownVoice,
} from "../src/domain/practiceCountdownFeedback";
import {
  createPracticeStartCountdown,
  samePreparedPractice,
  type PracticeStartCountdownState,
} from "../src/domain/practiceStartCountdown";
import { practiceCountdownClock } from "./helpers/practiceCountdownClock";

const settle = async () => {
  for (let index = 0; index < 16; index++) await Promise.resolve();
};
class Voice implements PracticeCountdownVoice {
  volume = 1;
  playing = false;
  removed = false;
  seeks = 0;
  pauses = 0;
  listeners = new Set<(status: any) => void>();
  rewinds: (() => void)[] = [];
  constructor(
    public isLoaded: boolean,
    public warmReady: boolean,
    public rewindReady: boolean,
    private audible: () => void,
  ) {}
  get currentStatus() {
    return { isLoaded: this.isLoaded, playing: this.playing };
  }
  addListener(_event: string, callback: (status: any) => void) {
    this.listeners.add(callback);
    return { remove: () => this.listeners.delete(callback) };
  }
  emit() {
    for (const callback of [...this.listeners]) callback(this.currentStatus);
  }
  load() {
    this.isLoaded = true;
    this.emit();
  }
  warm() {
    this.playing = true;
    this.emit();
  }
  pause() {
    this.pauses++;
    this.playing = false;
  }
  play() {
    assert.equal(this.removed, false);
    if (this.volume > 0) this.audible();
    if (this.warmReady) this.warm();
  }
  seekTo(seconds: number, before?: number, after?: number) {
    assert.deepEqual([seconds, before, after], [0, 0, 0]);
    this.seeks++;
    return this.rewindReady
      ? Promise.resolve()
      : new Promise<void>((resolve) => this.rewinds.push(resolve));
  }
  remove() {
    this.removed = true;
    this.playing = false;
  }
}
function harness({ loaded = true, warm = true, rewind = true, configured = true } = {}) {
  const time = practiceCountdownClock();
  const expected = makeSession(["sole"], 5, 1000);
  let active: Active | null = expected,
    visible: PracticeStartCountdownState | null = null;
  let foreground = true,
    focused = true,
    busy = false,
    starts = 0;
  const modes: (() => void)[] = [];
  const voices: Voice[] = [],
    pulses: number[] = [],
    beeps: { at: number; digit: number; voice: number }[] = [];
  const available = () => foreground && focused && samePreparedPractice(active, expected);
  const feedback = createPracticeCountdownFeedback(
    () =>
      Array.from({ length: 3 }, () => {
        const index = voices.length;
        const voice = new Voice(loaded, warm, rewind, () => {
          assert.ok(visible);
          beeps.push({ at: time.now, digit: visible.digit, voice: index });
        });
        voices.push(voice);
        return voice;
      }),
    {
      canPrepare: available,
      canPlay: (state) =>
        available() && visible?.token === state.token && visible.digit === state.digit,
      haptic: () => pulses.push(time.now),
      configure: () =>
        configured
          ? Promise.resolve()
          : new Promise<void>((resolve) => modes.push(resolve)),
      now: () => time.now,
      schedule: time.schedule,
      clear: time.clear,
    },
  );
  feedback.activate();
  const countdown = createPracticeStartCountdown({
    canContinue: available,
    prepare: feedback.prepare,
    activity: (value) => {
      busy = value;
    },
    show: (state) => {
      visible = state;
    },
    pulse: feedback.pulse,
    stop: feedback.stop,
    complete: () => {
      starts++;
      active = { ...expected, phase: "timer", running: true, last: time.now };
    },
    schedule: time.schedule,
    clear: time.clear,
  });
  return {
    time,
    readyMode: () => modes.forEach((resolve) => resolve()),
    expected,
    voices,
    feedback,
    countdown,
    pulses,
    beeps,
    get active() {
      return active;
    },
    get visible() {
      return visible;
    },
    get busy() {
      return busy;
    },
    get starts() {
      return starts;
    },
    ack: () => countdown.presented(visible!),
    background: () => {
      foreground = false;
      countdown.cancel();
    },
    blur: () => {
      focused = false;
      countdown.cancel();
    },
    replace: () => {
      active = { ...expected };
      countdown.reconcile();
    },
    dispose: () => {
      countdown.dispose();
      feedback.dispose();
    },
  };
}

test("audio load, actual muted route warm-up and rewind all finish before any numeral or audible beep", async () => {
  const app = harness({ loaded: false, warm: false, rewind: false });
  app.countdown.begin(app.expected);
  await settle();
  assert.equal(app.busy, true);
  assert.equal(app.visible, null);
  assert.equal(app.pulses.length, 0);
  app.time.advance(300);
  app.voices.forEach((voice) => voice.load());
  await settle();
  assert.equal(app.visible, null);
  assert.equal(app.voices[0].volume, 0);
  assert.equal(app.beeps.length, 0);
  app.time.advance(200);
  app.voices[0].warm();
  await settle();
  assert.ok(app.voices.every((voice) => voice.seeks === 1));
  assert.equal(app.visible, null);
  app.time.advance(150);
  app.voices.forEach((voice) => voice.rewinds[0]());
  await settle();
  assert.equal((app.visible as PracticeStartCountdownState | null)?.digit, 3);
  assert.equal(app.beeps.length, 0);
  assert.equal(app.pulses.length, 0);
  assert.equal(app.active, app.expected);
  assert.equal(app.active?.elapsed, 0);
});

test("delayed Modal/native render acknowledgment controls both prepared one-shot playback and each full one-second interval", async () => {
  const app = harness();
  app.countdown.begin(app.expected);
  await settle();
  assert.equal(app.visible?.digit, 3);
  const seeks = app.voices.map((voice) => voice.seeks);
  app.time.advance(400);
  assert.equal(app.beeps.length, 0);
  assert.equal(app.starts, 0);
  app.ack();
  assert.deepEqual(app.beeps, [{ at: 400, digit: 3, voice: 0 }]);
  app.time.advance(999);
  assert.equal(app.visible?.digit, 3);
  app.time.advance(1);
  assert.equal(app.visible?.digit, 2);
  assert.equal(app.beeps.length, 1);
  app.time.advance(120);
  app.ack();
  app.time.advance(1000);
  assert.equal(app.visible?.digit, 1);
  assert.equal(app.beeps.length, 2);
  app.time.advance(80);
  app.ack();
  assert.deepEqual(
    app.beeps.map((beep) => [beep.at, beep.digit]),
    [
      [400, 3],
      [1520, 2],
      [2600, 1],
    ],
  );
  assert.deepEqual(app.pulses, [400, 1520, 2600]);
  assert.deepEqual(
    app.voices.map((voice) => voice.seeks),
    seeks,
    "Presentation never awaits or starts another seek",
  );
  app.time.advance(999);
  assert.equal(app.starts, 0);
  assert.equal(app.active?.elapsed, 0);
  app.time.advance(1);
  assert.equal(app.starts, 1);
  assert.equal(app.beeps.length, 3);
  assert.ok(app.voices.every((voice) => voice.removed));
  assert.equal(app.busy, false);
});

test("duplicate or old presentation acknowledgments cannot replay a voice, haptic or completion", async () => {
  const app = harness();
  app.countdown.begin(app.expected);
  await settle();
  const three = app.visible!;
  app.ack();
  assert.equal(app.countdown.presented(three), false);
  app.time.advance(1000);
  assert.equal(app.countdown.presented(three), false);
  app.ack();
  app.time.advance(1000);
  app.ack();
  app.time.advance(1000);
  app.time.callbacks.forEach((callback) => callback());
  assert.equal(app.starts, 1);
  assert.equal(app.beeps.length, 3);
  assert.equal(app.pulses.length, 3);
});

test("cancel/background/blur/replacement/unmount during preparation release every voice and fence late readiness", async () => {
  for (const reason of ["cancel", "background", "blur", "replace", "dispose"] as const) {
    const app = harness({ loaded: false });
    app.countdown.begin(app.expected);
    await settle();
    if (reason === "cancel") app.countdown.cancel();
    else app[reason]();
    app.voices.forEach((voice) => voice.load());
    await settle();
    app.time.advance(5000);
    await settle();
    assert.equal(app.visible, null, reason);
    assert.equal(app.starts, 0, reason);
    assert.equal(app.beeps.length, 0, reason);
    assert.ok(
      app.voices.every((voice) => voice.removed && voice.listeners.size === 0),
      reason,
    );
  }
});

test("late rewind from a cancelled pool cannot affect a fresh prepared attempt or play after a delayed frame", async () => {
  const app = harness({ rewind: false });
  app.countdown.begin(app.expected);
  await settle();
  const old = app.voices.slice();
  app.countdown.cancel();
  app.countdown.begin(app.expected);
  await settle();
  const fresh = app.voices.slice(3);
  fresh.forEach((voice) => voice.rewinds[0]());
  await settle();
  assert.equal(app.visible?.digit, 3);
  const current = app.visible!;
  old.forEach((voice) => voice.rewinds[0]());
  await settle();
  assert.equal(app.beeps.length, 0);
  app.countdown.presented(current);
  assert.equal(app.beeps.length, 1);
  assert.equal(app.beeps[0].voice, 3);
  app.countdown.cancel();
  assert.equal(app.countdown.presented(current), false);
  assert.ok(app.voices.every((voice) => voice.removed));
});

test("bounded readiness failure uses the visual countdown and haptics without hanging Start or delayed surprise playback", async () => {
  const app = harness({ loaded: false });
  app.countdown.begin(app.expected);
  await settle();
  app.time.advance(3000);
  await settle();
  assert.equal(app.visible?.digit, 3);
  for (let index = 0; index < 3; index++) {
    app.ack();
    app.time.advance(1000);
  }
  assert.equal(app.starts, 1);
  assert.equal(app.beeps.length, 0);
  assert.equal(app.pulses.length, 3);
  app.voices.forEach((voice) => voice.load());
  await settle();
  assert.equal(app.beeps.length, 0);
});

test("real audio hook preloads the asset and scopes session-keeping players to the countdown instead of the whole Practice route", async () => {
  const path = "src/hooks/usePracticeCountdownFeedback.ts";
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const fn = source.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) &&
      node.name?.text === "usePracticeCountdownFeedback",
  )!;
  const code = ts.transpileModule(fn.getText(source).replace(/^export /, ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const slots: any[] = [];
  let resolveMode!: () => void;
  let cursor = 0,
    guard = true,
    pulses = 0;
  const voices: Voice[] = [],
    modes: unknown[] = [],
    preloaded: string[] = [];
  const hook = new Function(
    "useRef",
    "useMemo",
    "useEffect",
    "createPracticeCountdownFeedback",
    "createAudioPlayer",
    "source",
    "setAudioModeAsync",
    "preload",
    "haptic",
    `${code};return usePracticeCountdownFeedback;`,
  )(
    (value: unknown) => {
      const index = cursor++;
      return (slots[index] ??= { current: value });
    },
    (factory: () => unknown) => {
      const index = cursor++;
      return (slots[index] ??= factory());
    },
    (effect: () => () => void) => {
      const index = cursor++;
      if (!slots[index]) slots[index] = { cleanup: effect() };
    },
    createPracticeCountdownFeedback,
    (_asset: string, options: unknown) => {
      assert.deepEqual(options, { keepAudioSessionActive: true });
      const voice = new Voice(true, true, true, () => {});
      voices.push(voice);
      return voice;
    },
    "assets/audio/warning.wav",
    async (mode: unknown) => {
      modes.push(mode);
      await new Promise<void>((resolve) => {
        resolveMode = resolve;
      });
    },
    async (asset: string) => {
      preloaded.push(asset);
    },
    (feedback: string) => {
      assert.equal(feedback, "light");
      pulses++;
    },
  );
  const render = () => {
    cursor = 0;
    return hook(
      () => guard,
      () => guard,
    ) as ReturnType<typeof createPracticeCountdownFeedback>;
  };
  const feedback = render();
  const expected = makeSession(["sole"], 5, 0);
  assert.equal(
    voices.length,
    0,
    "Merely opening Practice does not hold an audio session",
  );
  const preparation = feedback.prepare(1, expected);
  await settle();
  assert.equal(
    voices.length,
    0,
    "An unresolved native audio-mode change blocks route warm-up",
  );
  resolveMode();
  assert.equal(await preparation, true);
  assert.equal(voices.length, 3);
  feedback.pulse({ token: 1, digit: 3 }, expected);
  assert.equal(pulses, 1);
  guard = false;
  render();
  feedback.pulse({ token: 1, digit: 2 }, expected);
  assert.equal(pulses, 1);
  slots.filter((slot) => slot?.cleanup).forEach((slot) => slot.cleanup());
  assert.ok(voices.every((voice) => voice.removed));
  assert.deepEqual(preloaded, ["assets/audio/warning.wav"]);
  assert.deepEqual(modes, [
    { playsInSilentMode: true, shouldPlayInBackground: false, allowsRecording: false },
  ]);
});

test("native audio-mode configuration is a bounded, cancellation-fenced preparation barrier", async () => {
  const app = harness({ configured: false });
  app.countdown.begin(app.expected);
  await settle();
  app.time.advance(400);
  await settle();
  assert.equal(app.voices.length, 0);
  assert.equal(app.visible, null);
  app.readyMode();
  await settle();
  assert.equal((app.visible as PracticeStartCountdownState | null)?.digit, 3);
  assert.equal(app.beeps.length, 0);
  for (const cancel of ["cancel", "dispose"] as const) {
    const pending = harness({ configured: false });
    pending.countdown.begin(pending.expected);
    await settle();
    if (cancel === "cancel") pending.countdown.cancel();
    else pending.dispose();
    pending.readyMode();
    await settle();
    assert.equal(pending.voices.length, 0);
    assert.equal(pending.visible, null);
    assert.equal(pending.starts, 0);
  }
});
