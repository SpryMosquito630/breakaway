import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { preparePracticeTimerVoices } from "../src/domain/practiceTimerPreparation";
import {
  makeSession,
  pause,
  tick,
  tickWithSignals,
  type Active,
} from "../src/domain/model";
import { samePracticeBlock } from "../src/domain/practiceActions";
import { practiceCountdownClock } from "./helpers/practiceCountdownClock";

function extracted(path: string, name: string, scope: Record<string, unknown>) {
  const file = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const declaration = file.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === name,
  )!;
  const code = ts.transpileModule(declaration.getText(file).replace(/^export /, ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
  }).outputText;
  return new Function(...Object.keys(scope), `${code};return ${name}`)(
    ...Object.values(scope),
  );
}
async function flush() {
  for (let index = 0; index < 24; index++) await Promise.resolve();
}
function hooks() {
  const slots: any[] = [];
  let cursor = 0;
  const effects: (() => void)[] = [];
  return {
    begin() {
      cursor = 0;
      effects.length = 0;
    },
    effects,
    useRef: (value: unknown) => (slots[cursor++] ??= { current: value }),
    useState: (initial: unknown) => {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [
        slots[index],
        (value: any) => {
          slots[index] = typeof value === "function" ? value(slots[index]) : value;
        },
      ];
    },
    useCallback: (callback: unknown, deps: unknown[]) => {
      const index = cursor++,
        previous = slots[index];
      if (
        !previous ||
        deps.some((value, position) => !Object.is(value, previous.deps[position]))
      )
        slots[index] = { callback, deps };
      return slots[index].callback;
    },
    useEffect: (effect: () => unknown, deps: unknown[]) => {
      const index = cursor++,
        previous = slots[index];
      if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i])))
        effects.push(() => {
          previous?.cleanup?.();
          slots[index] = { deps, cleanup: effect() };
        });
    },
  };
}
function voice() {
  const callbacks = new Set<(status: any) => void>();
  let resolveSeek!: () => void;
  const order: string[] = [];
  return {
    isLoaded: true,
    playing: false,
    volume: 1,
    order,
    play() {
      order.push(`play:${this.volume}`);
    },
    pause() {
      this.playing = false;
      order.push("pause");
    },
    remove() {},
    seekTo() {
      order.push("seek");
      return new Promise<void>((resolve) => {
        resolveSeek = resolve;
      });
    },
    addListener(_event: string, callback: (status: any) => void) {
      callbacks.add(callback);
      return {
        remove: () => {
          callbacks.delete(callback);
        },
      };
    },
    report(status: any) {
      if (status.playing) this.playing = true;
      callbacks.forEach((callback) => callback(status));
    },
    rewindDone() {
      resolveSeek();
    },
    get listeners() {
      return callbacks.size;
    },
  };
}

test("native loaded state alone cannot arm a beep: actual muted play, pause and rewind must finish", async () => {
  const player = voice();
  const preparing = preparePracticeTimerVoices([player], {
    configure: async () => {},
    valid: () => true,
  });
  await flush();
  assert.deepEqual(player.order, ["play:0"]);
  assert.equal(player.volume, 0);
  player.report({ playing: true });
  await flush();
  assert.deepEqual(player.order, ["play:0", "pause", "seek"]);
  assert.equal(player.volume, 0, "a pending rewind never unmutes a moving voice");
  player.rewindDone();
  assert.deepEqual(await preparing.promise, [true]);
  assert.equal(player.volume, 1);
  assert.equal(player.listeners, 0);
});
test("cancelled or timed-out warmup cannot unmute after a late seek/play status", async () => {
  for (const mode of ["cancel", "timeout"] as const) {
    const player = voice(),
      clock = practiceCountdownClock();
    const preparing = preparePracticeTimerVoices([player], {
      configure: async () => {},
      valid: () => true,
      now: () => clock.now,
      schedule: clock.schedule,
      clear: clock.clear,
      timeout: 1000,
    });
    await flush();
    player.report({ playing: true });
    await flush();
    if (mode === "cancel") preparing.cancel();
    else clock.advance(1000);
    assert.deepEqual(await preparing.promise, [false]);
    player.rewindDone();
    player.report({ playing: true });
    await flush();
    assert.equal(player.volume, 0);
    assert.equal(player.listeners, 0);
    assert.equal(clock.pending, 0);
  }
});

test("actual native timer text waits for fresh layout and a render frame; stale or background frames cannot beep", () => {
  const react = hooks();
  let node: any;
  const frames = new Map<number, () => void>();
  let nextFrame = 0,
    calls = 0;
  const app = { currentState: "active", addEventListener: () => ({ remove() {} }) };
  const component = extracted(
    "src/components/PracticeTimerValue.tsx",
    "PracticeTimerValue",
    {
      ...react,
      React: {
        createElement: (_type: unknown, props: unknown) => {
          node = props;
          return props;
        },
      },
      Text: "Text",
      AppState: app,
      requestAnimationFrame: (callback: () => void) => {
        frames.set(++nextFrame, callback);
        return nextFrame;
      },
      cancelAnimationFrame: (id: number) => frames.delete(id),
    },
  );
  const render = (stamp: string, enabled = true) => {
    react.begin();
    component({
      stamp,
      enabled,
      onPresented: () => {
        calls++;
      },
    });
    react.effects.forEach((effect) => effect());
  };
  render("work:3");
  assert.equal(calls, 0);
  assert.equal(frames.size, 0);
  node.onLayout();
  const oldFrame = [...frames.values()][0];
  assert.equal(calls, 0);
  render("work:2");
  oldFrame();
  assert.equal(calls, 0);
  node.onLayout();
  [...frames.values()].at(-1)!();
  assert.equal(calls, 1);
  node.onLayout();
  assert.equal(calls, 1);
  render("work:1");
  node.onLayout();
  app.currentState = "background";
  [...frames.values()].at(-1)!();
  assert.equal(calls, 1);
});

test("actual timer clock queues no audible beep before presentation and drops an obsolete displayed numeral", () => {
  const react = hooks();
  let now = 1000,
    interval!: () => void;
  const initial: Active = {
    ...makeSession(["inside"], 1, now),
    duration: 5,
    remaining: 5,
    phase: "timer",
    warmed: true,
    running: true,
  };
  const played: number[] = [];
  const feedback = {
    sync() {},
    play(signal: string, _before: Active, after: Active) {
      if (signal === "countdown") played.push(Math.ceil(after.remaining));
    },
  };
  const update = () => {},
    checkpointActive = () => {};
  const useClock = extracted("src/hooks/usePracticeClock.ts", "usePracticeClock", {
    ...react,
    Date: { now: () => now },
    useApp: () => ({ data: { active: initial }, update, checkpointActive }),
    usePracticeTimerFeedback: () => feedback,
    useKeepTimerAwake() {},
    AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) },
    setInterval(callback: () => void) {
      interval = callback;
      return 1;
    },
    clearInterval() {},
    tick,
    pause,
    tickWithSignals,
    samePracticeBlock,
  });
  const render = () => {
    react.begin();
    const result = useClock();
    react.effects.forEach((effect) => effect());
    return result;
  };
  let clock = render();
  now = 3000;
  interval();
  clock = render();
  const three = clock.active;
  assert.equal(Math.ceil(three.remaining), 3);
  assert.deepEqual(played, []);
  now = 4000;
  interval();
  clock.presented(three);
  assert.deepEqual(played, [], "late native layout for3 cannot catch up during2");
  clock = render();
  clock.presented(clock.active);
  assert.deepEqual(played, [2]);
  clock.presented(clock.active);
  assert.deepEqual(played, [2]);
  now = 5000;
  interval();
  clock = render();
  const one = clock.active;
  clock.pauseCurrent();
  clock.presented(one);
  assert.deepEqual(played, [2], "Pause fences an outstanding presentation");
});
