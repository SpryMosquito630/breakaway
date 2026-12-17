import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { drills } from "../src/data/drills";
import {
  initialData,
  makeSession,
  normalizeHistoryCredit,
  tick,
  type Active,
  type AppData,
  type History,
} from "../src/domain/model";
import {
  finalPracticeBlockEnded,
  finalPracticeResult,
  finishPracticeData,
  persistedPracticeXp,
  practiceBlockEnded,
  successfulPractice,
} from "../src/domain/practiceCompletion";
import {
  advancePractice,
  samePracticeBlock,
  skipPracticeSegment,
} from "../src/domain/practiceActions";
import { createAppStoreCore } from "../src/state/appStoreCore";
import { observeReducedMotionPreference } from "../src/domain/reducedMotionPreference";
import { startPracticeSets } from "../src/domain/practiceSets";
import { COMPLETION_TIMING } from "../src/domain/completionMotion";

function extracted(path: string, name: string, scope: Record<string, unknown>) {
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const declaration = source.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === name,
  )!;
  const code = ts.transpileModule(declaration.getText(source).replace(/^export /, ""), {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return new Function(...Object.keys(scope), `${code}; return ${name}`)(
    ...Object.values(scope),
  );
}
const at = new Date("2026-12-13T18:00:00Z").getTime();
function ended(ids = ["inside"]): Active {
  const prepared = makeSession(ids, 3, at, drills);
  return tick(
    { ...prepared, phase: "timer", warmed: true, running: true },
    at + prepared.duration * 1000,
  );
}

test("the final timer completes atomically once; intermediate, setup and paused blocks do not hand off", () => {
  const active = ended();
  const owner: AppData = { ...initialData(), onboarded: true, active };
  assert.equal(finalPracticeBlockEnded(active), true);
  assert.equal(finalPracticeBlockEnded(ended(["inside", "sole"])), false);
  assert.equal(finalPracticeBlockEnded(makeSession(["inside"], 3, at, drills)), false);
  assert.equal(finalPracticeBlockEnded({ ...active, remaining: 1 }), false);
  const result = finalPracticeResult(active, at + 60000)!;
  const saved = finishPracticeData(owner, active, result, at + 60000);
  assert.equal(saved.active, null);
  assert.equal(saved.history.length, 1);
  assert.equal(saved.history[0].done, 1);
  assert.equal(successfulPractice(saved.history[0]), true);
  assert.equal(saved.profile, owner.profile);
  assert.equal(finishPracticeData(saved, active, result), saved);
  const replacement = { ...owner, active: { ...active, id: "replacement" } };
  assert.equal(finishPracticeData(replacement, active, result), replacement);
});

test("skipping after recorded work retains credit, while a zero-work skip has no celebration or XP", () => {
  for (const work of [0, 1000]) {
    const start = {
      ...makeSession(["inside"], 3, at, drills),
      warmed: true,
      phase: "timer" as const,
      running: true,
    };
    const visible = tick(start, at + work);
    const skipped = skipPracticeSegment(visible, visible, at + work)!;
    assert.equal(finalPracticeBlockEnded(skipped), true);
    const finished = finalPracticeResult(skipped, at + work)!;
    const saved = finishPracticeData(
      { ...initialData(), active: skipped },
      skipped,
      finished,
      at + work,
    );
    assert.equal(successfulPractice(saved.history[0]), work > 0);
    assert.equal(saved.history[0].completed, work > 0);
    assert.equal(saved.history[0].done, work > 0 ? 1 : 0);
    assert.equal(saved.history[0].seconds, work / 1000);
    assert.equal(
      persistedPracticeXp(saved, skipped.id, drills, new Date(at + work)),
      work > 0 ? 10 : 0,
    );
  }
});

test("acknowledged XP uses the canonical daily cap and duplicate fence while crediting short recorded work", () => {
  const active = ended();
  const saved = finishPracticeData(
    { ...initialData(), active },
    active,
    finalPracticeResult(active, at + 60000)!,
    at + 60000,
  );
  assert.equal(persistedPracticeXp(initialData(), active.id, drills), null);
  assert.equal(persistedPracticeXp(saved, active.id, drills, new Date(at + 60000)), 12);
  assert.equal(
    persistedPracticeXp(
      { ...saved, history: [...saved.history, saved.history[0]] },
      active.id,
      drills,
      new Date(at + 60000),
    ),
    12,
  );
  const capped = {
    ...saved,
    history: [
      ...Array.from({ length: 20 }, (_, index) => ({
        ...saved.history[0],
        id: `prior-${index}`,
        date: new Date(at - 1000 + index).toISOString(),
      })),
      ...saved.history,
    ],
  };
  assert.equal(persistedPracticeXp(capped, active.id, drills), 0);
  const short = {
    ...saved,
    history: [
      {
        ...saved.history[0],
        seconds: 5,
        drills: saved.history[0].drills!.map((drill) => ({ ...drill, seconds: 5 })),
      },
    ],
  };
  assert.equal(persistedPracticeXp(short, active.id, drills), 10);
});

test("failed async persistence retains the whole optimistic result and retry saves it without a duplicate", async () => {
  const active = ended();
  const owner = { ...initialData(), onboarded: true, active };
  let raw = JSON.stringify(owner),
    fail = true;
  const writes: AppData[] = [];
  const store = createAppStoreCore({
    getItem: async () => raw,
    removeItem: async () => {},
    setItem: async (_key, value) => {
      if (fail) throw Error("disk full");
      const next = JSON.parse(value);
      writes.push(next);
      raw = value;
    },
  });
  await store.load();
  store.update((data) =>
    finishPracticeData(
      data,
      active,
      finalPracticeResult(active, at + 60000)!,
      at + 60000,
    ),
  );
  assert.equal(store.getData().active, null);
  assert.equal(store.getData().history.length, 1);
  assert.equal(store.getPersistedData().history.length, 0);
  await store.settled();
  assert.ok(store.getSnapshot().error);
  assert.equal(JSON.parse(raw).active.id, active.id);
  fail = false;
  store.update((data) => data);
  await store.settled();
  assert.equal(store.getSnapshot().error, null);
  assert.equal(store.getPersistedData().history.length, 1);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].active, null);
});

test("actual automatic handoff defers background and blur, retries a rejected update, and accepts only once", () => {
  let options: any;
  const refs: { current: any }[] = [];
  let index = 0;
  const callbacks = new Set<(state: string) => void>();
  const effects: (() => void)[] = [];
  const app = {
    currentState: "background",
    addEventListener: (_event: string, callback: (state: string) => void) => {
      callbacks.add(callback);
      return { remove: () => callbacks.delete(callback) };
    },
  };
  const hook = extracted(
    "src/hooks/useFinalPracticeCompletion.ts",
    "useFinalPracticeCompletion",
    {
      useRef: (value: unknown) => (refs[index++] ??= { current: value }),
      useEffect: (effect: () => void) => effects.push(effect),
      AppState: app,
      finalPracticeBlockEnded,
    },
  );
  let calls = 0,
    accepted = false;
  const active = ended();
  options = {
    active,
    focused: true,
    blocked: false,
    current: () => active,
    finish: () => {
      calls++;
      return accepted;
    },
  };
  const render = () => {
    index = 0;
    effects.length = 0;
    hook(options);
    effects.forEach((effect) => effect());
  };
  render();
  assert.equal(calls, 0);
  options = { ...options, focused: false };
  render();
  app.currentState = "active";
  callbacks.forEach((callback) => callback("active"));
  assert.equal(calls, 0);
  options = { ...options, focused: true };
  render();
  assert.equal(calls, 1);
  accepted = true;
  render();
  assert.equal(calls, 2);
  render();
  callbacks.forEach((callback) => callback("active"));
  assert.equal(calls, 2);
});

function nextDrillHarness(initial: Active) {
  let active: Active | null = initial;
  let cursor = 0;
  const refs: { current: any }[] = [];
  const effects: (() => void)[] = [];
  const callbacks = new Set<(state: string) => void>();
  const app = {
    currentState: "active",
    addEventListener: (_event: string, callback: (state: string) => void) => {
      callbacks.add(callback);
      return { remove: () => callbacks.delete(callback) };
    },
  };
  const hook = extracted("src/hooks/useNextPracticeDrill.ts", "useNextPracticeDrill", {
    useRef: (value: unknown) => (refs[cursor++] ??= { current: value }),
    useEffect: (effect: () => void) => effects.push(effect),
    AppState: app,
    practiceBlockEnded,
    samePracticeBlock,
  });
  let calls = 0;
  let accepted = true;
  let options = { active: initial as Active | null, focused: true, blocked: false };
  const render = (changes: Partial<typeof options> = {}) => {
    options = { ...options, active, ...changes };
    cursor = 0;
    effects.length = 0;
    hook({
      ...options,
      current: () => active,
      advance: (expected: Active) => {
        calls++;
        if (!accepted) return false;
        const command = advancePractice(active, expected, false, expected.last);
        assert.equal(command?.kind, "advance");
        active = command!.active;
        return true;
      },
    });
    effects.forEach((effect) => effect());
  };
  return {
    render,
    get active() {
      return active!;
    },
    get calls() {
      return calls;
    },
    replace(next: Active | null) {
      active = next;
    },
    accept(value: boolean) {
      accepted = value;
    },
    appState(state: string) {
      app.currentState = state;
      callbacks.forEach((callback) => callback(state));
    },
    repeatEffects: () => effects.forEach((effect) => effect()),
  };
}

test("actual next-drill effect waits through work/rest boundaries, opens stopped setup once per drill, and leaves final completion alone", () => {
  const prepared = {
    ...makeSession(["inside", "sole", "v-pull"], 5, at, drills),
    duration: 70,
    remaining: 70,
  };
  const running: Active = {
    ...startPracticeSets(prepared, "Work for up to 30 seconds, then rest"),
    warmed: true,
    phase: "timer",
    running: true,
  };
  const app = nextDrillHarness(running);
  app.render();
  const rest = tick(running, at + 30000);
  app.replace(rest);
  app.render();
  assert.equal(rest.setClock?.phase, "rest");
  assert.equal(app.calls, 0);
  const secondSet = tick(rest, at + 40000);
  app.replace(secondSet);
  app.render();
  assert.equal(secondSet.setClock?.index, 1);
  assert.equal(app.calls, 0);
  const end = tick(secondSet, at + 70000);
  app.replace(end);
  app.render();
  assert.equal(app.calls, 1);
  assert.equal(app.active.index, 1);
  assert.equal(app.active.phase, "setup");
  assert.equal(app.active.running, false);
  assert.equal(app.active.results?.length, 1);
  assert.equal(app.active.results?.[0].fullDrill, true);
  assert.equal(app.active.blockElapsed, 0);
  assert.equal(app.active.setClock, undefined);
  app.repeatEffects();
  app.appState("active");
  app.render();
  assert.equal(app.calls, 1);
  app.replace(end); // A replayed completion cannot earn the same slot twice.
  app.render();
  assert.equal(app.calls, 1);
  const later = { ...end, index: 1, results: app.active.results };
  app.replace(later);
  app.appState("active"); // Old rendered drill cannot advance a newer live block.
  assert.equal(app.calls, 1);
  app.render();
  assert.equal(app.calls, 2);
  assert.equal(app.active.index, 2);
  app.replace({ ...end, index: 2 });
  app.render();
  app.appState("active");
  assert.equal(app.calls, 2);
  assert.equal(finalPracticeBlockEnded(app.active), true);
});

test("next-drill effect defers background, blur and dialogs; retries rejection and ignores replaced or missing blocks", () => {
  const active = ended(["inside", "sole"]);
  const app = nextDrillHarness(active);
  app.appState("background");
  app.render();
  assert.equal(app.calls, 0);
  app.render({ focused: false });
  app.appState("active");
  assert.equal(app.calls, 0);
  app.render({ focused: true, blocked: true });
  app.appState("active");
  assert.equal(app.calls, 0);
  app.accept(false);
  app.render({ blocked: false });
  assert.equal(app.calls, 1);
  app.accept(true);
  app.render();
  assert.equal(app.calls, 2);
  app.repeatEffects();
  app.appState("active");
  assert.equal(app.calls, 2);
  app.replace({ ...active, id: "replacement" });
  app.appState("active");
  assert.equal(app.calls, 2);
  app.replace(null);
  app.appState("active");
  app.render();
  assert.equal(app.calls, 2);
});

function presentationHarness(
  initial: {
    saved?: boolean;
    saveError?: boolean;
    animate?: boolean;
    preview?: boolean;
    session?: History;
    xp?: number | null;
  } = {},
  initialFocused = true,
  locale = "en",
) {
  let focused = initialFocused;
  let cursor = 0;
  const slots: any[] = [];
  const effects: (() => void)[] = [];
  const nodes: any[] = [];
  const listeners = new Map<string, Set<(value: any) => void>>();
  let preference!: (value: boolean) => void;
  const preferencePromise = new Promise<boolean>((resolve) => {
    preference = resolve;
  });
  const app = {
    currentState: "active",
    addEventListener: (event: string, callback: (value: any) => void) => {
      const values = listeners.get(event) ?? new Set();
      values.add(callback);
      listeners.set(event, values);
      return { remove: () => values.delete(callback) };
    },
  };
  const animations: any[] = [];
  class Value {
    value: number;
    constructor(value: number) {
      this.value = value;
    }
    setValue(value: number) {
      this.value = value;
    }
    interpolate(config: unknown) {
      return config;
    }
  }
  const component = extracted(
    "src/components/PracticeCompletion.tsx",
    "PracticeCompletion",
    {
      React: {
        createElement: (type: unknown, props: any, ...children: unknown[]) => {
          const node = { type, props: { ...props, children } };
          nodes.push(node);
          return node;
        },
      },
      useState: (value: unknown) => {
        const id = cursor++;
        if (!(id in slots)) slots[id] = value;
        return [
          slots[id],
          (next: unknown) => {
            slots[id] = next;
          },
        ];
      },
      useRef: (value: unknown) => (slots[cursor++] ??= { current: value }),
      useEffect: (effect: () => unknown, deps: unknown[]) => {
        const id = cursor++;
        const prior = slots[id];
        if (!prior || deps.some((value, i) => !Object.is(value, prior.deps[i])))
          effects.push(() => {
            prior?.cleanup?.();
            slots[id] = { deps, cleanup: effect() };
          });
      },
      useTheme: () => ({ C: {}, s: {}, isDark: true }),
      useLocale: () => ({ locale }),
      useWindowDimensions: () => ({ width: 390, height: 844, fontScale: 1 }),
      useIsFocused: () => focused,
      AccessibilityInfo: { ...app, isReduceMotionEnabled: () => preferencePromise },
      AppState: app,
      Animated: {
        Value,
        View: "AnimatedView",
        timing: (clock: any, config: any) => {
          const record = {
            started: false,
            stopped: false,
            clock,
            config,
            start() {
              this.started = true;
            },
            stop() {
              this.stopped = true;
            },
          };
          animations.push(record);
          return record;
        },
      },
      Easing: { linear: "linear" },
      Platform: { OS: "ios" },
      observeReducedMotionPreference,
      successfulPractice,
      COMPLETION_TIMING,
      completionStatLayout: () => ({ stacked: false, availableWidth: 334, gap: 18 }),
      PracticeCompletionStat: "PracticeCompletionStat",
      CompletionConfetti: "CompletionConfetti",
      FoxMascot: "FoxMascot",
      Zap: "Zap",
      CircleCheck: "CircleCheck",
      Clock3: "Clock3",
      Page: "Page",
      View: "View",
      Text: "Text",
      Button: "Button",
      time: (value: number) => String(value),
    },
  );
  const active = ended();
  const session = finishPracticeData(
    { ...initialData(), active },
    active,
    finalPracticeResult(active, at + 60000)!,
    at + 60000,
  ).history[0];
  let continued = 0;
  let props = {
    session,
    xp: 12,
    saved: true,
    saveError: false,
    preview: false,
    animate: true,
    onRetry: () => {},
    onContinue: () => {
      continued++;
    },
    ...initial,
  };
  const render = () => {
    cursor = 0;
    effects.length = 0;
    nodes.length = 0;
    component(props);
    effects.forEach((effect) => effect());
  };
  render();
  return {
    render,
    nodes,
    animations,
    preference,
    focus: (value: boolean) => {
      focused = value;
      render();
    },
    set: (change: typeof initial) => {
      props = { ...props, ...change };
      render();
    },
    fire: (event: string, value: unknown) =>
      listeners.get(event)?.forEach((callback) => callback(value)),
    get continued() {
      return continued;
    },
  };
}

test("a recap mounted before navigation focus keeps its full celebration for the visible screen", async () => {
  const view = presentationHarness({}, false);
  view.preference(false);
  await Promise.resolve();
  view.render();
  assert.equal(
    view.animations.some((animation) => animation.started),
    false,
  );
  view.focus(true);
  assert.equal(view.animations.filter((animation) => animation.started).length, 1);
  const running = view.animations.find((animation) => animation.started);
  assert.equal(running.clock.value, 0);
  assert.ok(running.config.duration > 3150);
  view.focus(false);
  assert.equal(running.stopped, true);
  assert.equal(running.clock.value, 3200);
  view.focus(true);
  assert.equal(view.animations.filter((animation) => animation.started).length, 1);
});

test("actual presentation waits for preference and saved receipt, then animates once; Reduce Motion settles without replay", async () => {
  const view = presentationHarness({ saved: false });
  view.preference(false);
  await Promise.resolve();
  view.render();
  assert.equal(
    view.animations.some((animation) => animation.started),
    false,
  );
  assert.equal(
    view.nodes.find((node) => node.type === "Button" && node.props.label === "Continue")
      .props.disabled,
    true,
  );
  view.set({ saved: true });
  assert.equal(view.animations.filter((animation) => animation.started).length, 1);
  view.fire("reduceMotionChanged", true);
  view.render();
  assert.equal(view.animations[0].stopped, true);
  view.fire("reduceMotionChanged", false);
  view.render();
  assert.equal(view.animations.filter((animation) => animation.started).length, 1);
  const button = view.nodes.find(
    (node) => node.type === "Button" && node.props.label === "Continue",
  );
  button.props.onPress();
  button.props.onPress();
  assert.equal(view.continued, 1);
});

test("reopened recap and failed saves never animate or claim a reward; background stops an active celebration", async () => {
  for (const options of [{ animate: false }, { saveError: true }]) {
    const view = presentationHarness(options);
    view.preference(false);
    await Promise.resolve();
    view.render();
    assert.equal(
      view.animations.some((animation) => animation.started),
      false,
    );
  }
  const view = presentationHarness();
  view.preference(false);
  await Promise.resolve();
  view.render();
  assert.equal(view.animations[0].started, true);
  view.fire("change", "background");
  assert.equal(view.animations[0].stopped, true);
  assert.equal(view.animations[0].clock.value, 3200);
  view.fire("change", "active");
  view.render();
  assert.equal(view.animations.filter((animation) => animation.started).length, 1);
});

test("the actual shared completion clock uses Sereno's 3200ms timeline without rerender restarts", async () => {
  const view = presentationHarness();
  view.preference(false);
  await Promise.resolve();
  view.render();
  assert.equal(view.animations[0].config.toValue, 3200);
  assert.ok(view.animations[0].config.duration <= 3200);
  assert.ok(view.animations[0].config.duration > 3150);
  view.render();
  view.render();
  assert.equal(view.animations.length, 1);
  assert.equal(
    view.nodes.find((node) => node.type === "Button" && node.props.label === "Continue")
      .props.disabled,
    false,
  );
});

test("fresh trained work rolls its actual totals after acknowledgement even when the remaining plan was skipped", async () => {
  const active = ended();
  const complete = finishPracticeData(
    { ...initialData(), active },
    active,
    finalPracticeResult(active, at + 60000)!,
    at + 60000,
  ).history[0];
  // A pre-policy record: one trained drill was classified as partial and the
  // untouched rest of the plan was skipped. Its actual 32 seconds stay intact.
  const legacy: History = {
    ...complete,
    completed: false,
    done: 0,
    total: 2,
    skipped: 1,
    seconds: 32,
    drills: [
      { ...complete.drills![0], status: "partial", seconds: 32 },
      { ...complete.drills![0], id: "sole", status: "skipped", seconds: 0 },
    ],
  };
  const session = normalizeHistoryCredit(legacy);
  assert.equal(session.done, 1);
  assert.equal(session.completed, false);
  assert.equal(successfulPractice(legacy), true);
  const savedData = { ...initialData(), history: [session] };
  const xp = persistedPracticeXp(savedData, session.id, drills, new Date(at + 60000));
  assert.ok(xp !== null && xp > 0);
  const view = presentationHarness({ session, saved: false, xp: null }, false);
  view.preference(false);
  await Promise.resolve();
  view.focus(true);
  assert.equal(
    view.animations.some((animation) => animation.started),
    false,
  );
  view.set({ saveError: true });
  assert.equal(
    view.animations.some((animation) => animation.started),
    false,
  );
  view.set({ saved: true, saveError: false, xp });
  assert.equal(view.animations.filter((animation) => animation.started).length, 1);
  const cards = view.nodes.filter((node) => node.type === "PracticeCompletionStat");
  assert.deepEqual(
    cards.map((node) => node.props.still),
    [false, false, false],
  );
  assert.deepEqual(
    cards.map((node) => node.props.value),
    [xp, 1, 32],
  );
  assert.equal(cards[1].props.suffix, "/2");
  const running = view.animations.find((animation) => animation.started);
  assert.equal(running.clock.value, 0);
  assert.ok(running.config.duration > 3150);
  assert.equal(running.config.toValue, 3200);
  view.render();
  view.render();
  assert.equal(view.animations.filter((animation) => animation.started).length, 1);
  assert.ok(cards.every((node) => node.props.clock === running.clock));
  const fox = view.nodes.find((node) => node.type === "FoxMascot");
  assert.equal(fox.props.clock, running.clock);
  assert.equal(fox.props.still, false);
  assert.equal(fox.props.size, 220);
  const reopened = presentationHarness({ session, xp, animate: false });
  reopened.preference(false);
  await Promise.resolve();
  reopened.render();
  assert.equal(
    reopened.animations.some((animation) => animation.started),
    false,
  );
  assert.ok(
    reopened.nodes
      .filter((node) => node.type === "PracticeCompletionStat")
      .every((node) => node.props.still),
  );
  const capped = presentationHarness({ session, xp: 0 });
  capped.preference(false);
  await Promise.resolve();
  capped.render();
  assert.equal(capped.animations.filter((animation) => animation.started).length, 1);
  assert.equal(
    capped.nodes.find((node) => node.type === "PracticeCompletionStat").props.value,
    0,
  );
});

test("a zero-work skip remains static, and Reduce Motion keeps a trained recap static", async () => {
  const active = ended();
  const complete = finishPracticeData(
    { ...initialData(), active },
    active,
    finalPracticeResult(active, at + 60000)!,
    at + 60000,
  ).history[0];
  const session: History = {
    ...complete,
    completed: false,
    done: 0,
    skipped: 1,
    seconds: 0,
    drills: complete.drills!.map((drill) => ({
      ...drill,
      status: "skipped",
      seconds: 0,
    })),
  };
  for (const [record, reduced] of [
    [session, false],
    [complete, true],
  ] as const) {
    const view = presentationHarness({ session: record, xp: 0 });
    view.preference(reduced);
    await Promise.resolve();
    view.render();
    assert.equal(
      view.animations.some((animation) => animation.started),
      false,
    );
    assert.ok(
      view.nodes
        .filter((node) => node.type === "PracticeCompletionStat")
        .every((node) => node.props.still),
    );
    assert.equal(view.nodes.find((node) => node.type === "FoxMascot").props.still, true);
  }
});

test("saved recaps omit the success status while pending, failed and preview states stay explicit in both languages", () => {
  for (const locale of ["en", "es"]) {
    const status = (options: Parameters<typeof presentationHarness>[0]) =>
      presentationHarness(options, true, locale)
        .nodes.filter(
          (node) => node.type === "Text" && node.props.accessibilityLiveRegion,
        )
        .flatMap((node) => node.props.children);
    assert.deepEqual(status({}), []);
    assert.deepEqual(status({ saved: false }), [
      locale === "es" ? "Guardando entrenamiento…" : "Saving practice…",
    ]);
    assert.deepEqual(status({ saveError: true }), [
      locale === "es"
        ? "La sesión sigue aquí. Reintenta guardarla antes de salir."
        : "Your session is still here. Retry saving before you leave.",
    ]);
    assert.deepEqual(status({ preview: true }), [
      locale === "es"
        ? "Solo una vista previa. No se guarda ni otorga XP."
        : "Preview only. Nothing saved and no XP awarded.",
    ]);
  }
});

test("recap omits partial-drill prose while retaining actual partial records, zero XP and static reopened state", () => {
  const active = ended();
  const original = finishPracticeData(
    { ...initialData(), active },
    active,
    finalPracticeResult(active, at + 60000)!,
    at + 60000,
  ).history[0];
  const partial = {
    ...original,
    done: 0,
    completed: false,
    drills: original.drills!.map((drill) => ({ ...drill, status: "partial" as const })),
  };
  const nodes: any[] = [];
  const symbols = Object.fromEntries(
    [
      "PracticeCompletion",
      "View",
      "Text",
      "Chip",
      "Disclosure",
      "Link",
      "SessionAchievementActions",
    ].map((name) => [name, name]),
  );
  const render = extracted("src/screens/Practice.tsx", "Recap", {
    ...symbols,
    React: {
      createElement: (type: string, props: any, ...children: unknown[]) => {
        const node = { type, props: { ...props, children } };
        nodes.push(node);
        return node;
      },
    },
    useApp: () => ({
      data: { history: [partial] },
      savedData: { history: [partial] },
      update: () => {},
      catalog: drills,
      practicePreview: false,
    }),
    useTheme: () => ({ s: {} }),
    useLocale: () => ({ text: (value: string) => value, locale: "en" }),
    persistedPracticeXp: () => 0,
    presentPracticeSummary: () => {
      throw Error("Partial summary should not be requested by recap");
    },
  });
  render({ navigation: {}, route: { params: { id: partial.id } } });
  const completion = nodes.find((node) => node.type === "PracticeCompletion");
  assert.equal(completion.props.session, partial);
  assert.equal(completion.props.xp, 0);
  assert.equal(completion.props.animate, false);
  assert.equal(completion.props.session.drills[0].status, "partial");
  assert.deepEqual(
    nodes.filter((node) => node.type === "Text").flatMap((node) => node.props.children),
    ["How did it feel?"],
  );
});
