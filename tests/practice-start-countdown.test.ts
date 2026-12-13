import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { makeSession, type Active } from "../src/domain/model";
import {
  createPracticeStartCountdown,
  samePreparedPractice,
  type PracticeStartCountdownState,
} from "../src/domain/practiceStartCountdown";
import { practiceFlowCopy } from "../src/i18n/practiceFlow";
import { practiceCountdownClock } from "./helpers/practiceCountdownClock";

function extracted(path: string, name: string, scope: Record<string, unknown>) {
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const node = source.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === name,
  )!;
  const code = ts.transpileModule(node.getText(source).replace(/^export /, ""), {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return new Function(...Object.keys(scope), `${code}; return ${name};`)(
    ...Object.values(scope),
  );
}
function harness(manual = false) {
  const timers = practiceCountdownClock();
  let active: Active | null = makeSession(["sole"], 5, 1000);
  let focused = true;
  const app = {
    currentState: "active",
    listeners: new Set<(state: string) => void>(),
    addEventListener: (_event: string, callback: (state: string) => void) => {
      app.listeners.add(callback);
      return { remove: () => app.listeners.delete(callback) };
    },
  };
  const route = { blur: new Set<() => void>(), focus: new Set<() => void>() };
  const navigation = {
    isFocused: () => focused,
    addListener: (event: "blur" | "focus", callback: () => void) => {
      route[event].add(callback);
      return () => route[event].delete(callback);
    },
  };
  const slots: any[] = [];
  let cursor = 0;
  let effects: (() => void)[] = [];
  const pulses: number[] = [];
  const starts: Active[] = [];
  const preparations: ((ready: boolean) => void)[] = [];
  let completed = (expected: Active) => {
    starts.push(expected);
    active = {
      ...expected,
      phase: "timer",
      running: true,
      warmed: true,
      last: timers.now,
    };
  };
  const effect = (run: () => (() => void) | void, deps: unknown[]) => {
    const index = cursor++;
    const previous = slots[index];
    if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) {
      effects.push(() => {
        previous?.cleanup?.();
        slots[index] = { deps, cleanup: run(), effect: true };
      });
    }
  };
  const useHook = extracted(
    "src/hooks/usePracticeStartCountdown.ts",
    "usePracticeStartCountdown",
    {
      useIsFocused: () => focused,
      useRef: (initial: unknown) => {
        const index = cursor++;
        return (slots[index] ??= { current: initial });
      },
      useState: (initial: unknown) => {
        const index = cursor++;
        if (!(index in slots)) slots[index] = initial;
        return [
          slots[index],
          (value: unknown) => {
            slots[index] = value;
          },
        ];
      },
      useEffect: effect,
      useCallback: (callback: unknown) => callback,
      AppState: app,
      samePreparedPractice,
      createPracticeStartCountdown: (
        options: Parameters<typeof createPracticeStartCountdown>[0],
      ) => {
        const controller = createPracticeStartCountdown({
          ...options,
          show: (state) => {
            options.show(state);
            if (state && !manual) controller.presented(state);
          },
          schedule: timers.schedule,
          clear: timers.clear,
        });
        return controller;
      },
      usePracticeCountdownFeedback: () => ({
        prepare: () =>
          manual ? new Promise<boolean>((resolve) => preparations.push(resolve)) : true,
        pulse: () => pulses.push(timers.now),
        stop: () => {},
      }),
    },
  );
  function render() {
    cursor = 0;
    const result = useHook({
      active,
      current: () => active,
      navigation,
      onComplete: completed,
    }) as {
      countdown: PracticeStartCountdownState | null;
      busy: boolean;
      presented: (state: PracticeStartCountdownState) => boolean;
      begin: (active: Active) => boolean;
      cancel: (token?: number) => void;
    };
    const pending = effects;
    effects = [];
    pending.forEach((run) => run());
    return result;
  }
  return {
    timers,
    preparations,
    pulses,
    starts,
    render,
    get active() {
      return active!;
    },
    replace: (next: Active | null) => {
      active = next;
    },
    focus(value: boolean, notify = true) {
      focused = value;
      if (notify) for (const callback of route[value ? "focus" : "blur"]) callback();
    },
    appState(value: string, notify = true) {
      app.currentState = value;
      if (notify) for (const listener of app.listeners) listener(value);
    },
    setComplete(callback: typeof completed) {
      completed = callback;
    },
    unmount() {
      for (const slot of slots) if (slot?.effect) slot.cleanup?.();
    },
    restartEffects() {
      for (let i = 0; i < slots.length; i++)
        if (slots[i]?.effect) {
          slots[i].cleanup?.();
          slots[i] = undefined;
        }
      return render();
    },
  };
}

test("3, 2 and 1 each remain for a full second, each pulses once and no training second is earned before completion", () => {
  const app = harness();
  let hook = app.render();
  const prepared = app.active;
  assert.equal(hook.begin(prepared), true);
  assert.equal(hook.begin(prepared), false);
  hook = app.render();
  assert.equal(hook.countdown?.digit, 3);
  assert.deepEqual(app.pulses, [0]);
  app.timers.advance(999);
  assert.equal(app.render().countdown?.digit, 3);
  app.timers.advance(1);
  assert.equal(app.render().countdown?.digit, 2);
  app.timers.advance(999);
  assert.equal(app.render().countdown?.digit, 2);
  app.timers.advance(1);
  assert.equal(app.render().countdown?.digit, 1);
  app.timers.advance(999);
  assert.equal(app.render().countdown?.digit, 1);
  assert.equal(app.active, prepared);
  assert.equal(app.active.elapsed, 0);
  assert.equal(app.active.blockElapsed, 0);
  assert.equal(app.active.running, false);
  assert.equal(app.active.phase, "setup");
  assert.equal(app.starts.length, 0);
  app.timers.advance(1);
  assert.equal(app.starts.length, 1);
  assert.equal(app.active.last, 3000);
  assert.equal(app.active.elapsed, 0);
  assert.equal(app.active.running, true);
  assert.equal(app.render().countdown, null);
  assert.deepEqual(app.pulses, [0, 1000, 2000]);
  for (const callback of app.timers.callbacks) callback();
  assert.equal(app.starts.length, 1);
  assert.equal(app.pulses.length, 3);
});

test("replayed or obsolete timeout callbacks cannot repeat numbers, pulses or completion", () => {
  const app = harness();
  const hook = app.render();
  hook.begin(app.active);
  const oldThree = app.timers.callbacks[0];
  app.timers.advance(1000);
  oldThree();
  oldThree();
  assert.deepEqual(app.pulses, [0, 1000]);
  app.timers.advance(1000);
  oldThree();
  assert.deepEqual(app.pulses, [0, 1000, 2000]);
  app.timers.advance(1000);
  assert.equal(app.starts.length, 1);
});

test("cancel and stale modal dismissal fence old attempts while a new explicit Start begins at three", () => {
  const app = harness();
  let hook = app.render();
  hook.begin(app.active);
  const first = app.render().countdown!;
  app.timers.advance(500);
  hook.cancel(first.token);
  assert.equal(app.render().countdown, null);
  assert.equal(app.timers.pending, 0);
  hook = app.render();
  assert.equal(hook.begin(app.active), true);
  const second = app.render().countdown!;
  assert.notEqual(first.token, second.token);
  hook.cancel(first.token);
  for (const callback of app.timers.callbacks.slice(0, 1)) callback();
  assert.equal(app.render().countdown?.digit, 3);
  app.timers.advance(3000);
  assert.equal(app.starts.length, 1);
  assert.deepEqual(app.pulses, [0, 500, 1500, 2500]);
});

test("background, route blur and unmount cancel pending starts without catch-up or automatic resume", () => {
  for (const kind of ["inactive", "background", "blur", "unmount"] as const) {
    const app = harness();
    const hook = app.render();
    const prepared = app.active;
    hook.begin(prepared);
    app.timers.advance(500);
    if (kind === "blur") app.focus(false);
    else if (kind === "unmount") app.unmount();
    else app.appState(kind);
    app.timers.advance(10000);
    app.timers.callbacks.forEach((callback) => callback());
    assert.equal(app.starts.length, 0, kind);
    assert.equal(app.active, prepared, kind);
    assert.deepEqual(app.pulses, [0], kind);
    if (kind !== "unmount") {
      app.appState("active");
      app.focus(true);
      assert.equal(app.render().countdown, null);
      app.timers.advance(5000);
      assert.equal(app.starts.length, 0);
    }
  }
});

test("final callback checks native focus and foreground even before React or lifecycle events catch up", () => {
  for (const kind of ["focus", "foreground"] as const) {
    const app = harness();
    const hook = app.render();
    hook.begin(app.active);
    app.timers.advance(2000);
    if (kind === "focus") app.focus(false, false);
    else app.appState("inactive", false);
    app.timers.advance(1000);
    assert.equal(app.starts.length, 0);
    assert.equal(app.active.phase, "setup");
    assert.equal(app.render().countdown, null);
  }
});

test("replacement, completion elsewhere or discarded state invalidates an immutable preparation", () => {
  for (const replacement of ["clone", "next", "timer", "discard"] as const) {
    const app = harness();
    const hook = app.render();
    hook.begin(app.active);
    app.timers.advance(1000);
    const next =
      replacement === "discard"
        ? null
        : replacement === "timer"
          ? { ...app.active, phase: "timer" as const, running: true }
          : replacement === "next"
            ? { ...app.active, id: "new-session" }
            : { ...app.active };
    app.replace(next);
    app.render();
    app.timers.advance(5000);
    assert.equal(app.starts.length, 0, replacement);
    assert.equal(app.render().countdown, null);
  }
});

test("effect restart never starts or pulses and the terminal callback uses current render data", () => {
  const app = harness();
  app.render();
  app.restartEffects();
  assert.equal(app.pulses.length, 0);
  assert.equal(app.starts.length, 0);
  const hook = app.render();
  hook.begin(app.active);
  app.timers.advance(1000);
  const tags: string[] = [];
  app.setComplete(() => tags.push("latest"));
  app.render();
  app.timers.advance(2000);
  assert.deepEqual(tags, ["latest"]);
  assert.deepEqual(app.pulses, [0, 1000, 2000]);
});

test("resumed active drills are never eligible for the pre-start countdown", () => {
  const app = harness();
  app.replace({
    ...app.active,
    phase: "timer",
    warmed: true,
    remaining: 246,
    running: false,
  });
  const hook = app.render();
  assert.equal(hook.begin(app.active), false);
  app.timers.advance(5000);
  assert.equal(app.pulses.length, 0);
  assert.equal(app.starts.length, 0);
  assert.equal(app.active.remaining, 246);
});

const settlePresentation = async () => {
  for (let index = 0; index < 8; index++) await Promise.resolve();
};
function overlayHarness() {
  type Element = { type: string; props: Record<string, any>; children: any[] };
  const refs: any[] = [];
  let cursor = 0;
  let pendingEffects: (() => void)[] = [];
  let nextFrame = 0;
  const frames = new Map<number, () => void>();
  const allFrames: (() => void)[] = [];
  const renderOverlay = extracted(
    "src/components/PracticeStartOverlay.tsx",
    "PracticeStartOverlay",
    {
      React: {
        createElement: (type: string, props: object, ...children: any[]) => ({
          type,
          props: props ?? {},
          children,
        }),
      },
      useRef: (value: unknown) => {
        const index = cursor++;
        return (refs[index] ??= { current: value });
      },
      useEffect: (effect: () => (() => void) | void, deps: unknown[]) => {
        const index = cursor++;
        const previous = refs[index];
        if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i])))
          pendingEffects.push(() => {
            previous?.cleanup?.();
            refs[index] = { deps, cleanup: effect(), effect: true };
          });
      },
      useTheme: () => ({ C: { lime: "#C6EF2E" } }),
      useLocale: () => ({ locale: "es" }),
      useWindowDimensions: () => ({ width: 390 }),
      practiceFlowCopy,
      requestAnimationFrame: (callback: () => void) => {
        const id = ++nextFrame;
        frames.set(id, callback);
        allFrames.push(callback);
        return id;
      },
      cancelAnimationFrame: (id: number) => frames.delete(id),
      StyleSheet: { absoluteFill: {} },
      styles: {},
      ...Object.fromEntries(
        ["Modal", "View", "Text", "BlurView"].map((name) => [name, name]),
      ),
    },
  );
  const nodes = (node: Element): Element[] => [
    node,
    ...node.children.filter((child) => child && typeof child === "object").flatMap(nodes),
  ];
  return {
    render(
      countdown: PracticeStartCountdownState,
      onPresented: (state: PracticeStartCountdownState) => void,
      reducedMotion = false,
    ) {
      cursor = 0;
      const tree = renderOverlay({
        countdown,
        blurTarget: { current: null },
        reducedMotion,
        onPresented,
        onCancel: () => {},
        onBack: () => {},
      }) as Element;
      const effects = pendingEffects;
      pendingEffects = [];
      effects.forEach((effect) => effect());
      return {
        modal: tree,
        digit: nodes(tree).find((node) => node.props.accessibilityRole === "timer")!,
        nodes: nodes(tree),
      };
    },
    flushFrame() {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((callback) => callback());
    },
    get pendingFrames() {
      return frames.size;
    },
    allFrames,
    unmount() {
      for (const ref of refs) if (ref?.effect) ref.cleanup?.();
    },
  };
}

test("real overlay waits for native Modal show, freshly keyed numeral layout and a render frame in either event order", () => {
  for (const order of ["layout-first", "show-first"]) {
    const overlay = overlayHarness();
    const acknowledged: PracticeStartCountdownState[] = [];
    const state: PracticeStartCountdownState = { token: 1, digit: 3 };
    const tree = overlay.render(state, (shown) => acknowledged.push(shown));
    assert.equal(tree.modal.props.transparent, true);
    assert.equal(tree.modal.props.presentationStyle, "overFullScreen");
    assert.equal(tree.digit.props.style.opacity, 1);
    assert.equal(tree.digit.props.key, "1:3");
    assert.equal(
      tree.nodes.some((node) => node.props.accessibilityRole === "button"),
      false,
    );
    assert.ok(
      tree.nodes.some(
        (node) => node.type === "BlurView" && node.props.blurMethod === "dimezisBlurView",
      ),
    );
    if (order === "layout-first") tree.digit.props.onLayout();
    else tree.modal.props.onShow();
    overlay.flushFrame();
    assert.deepEqual(acknowledged, []);
    if (order === "layout-first") tree.modal.props.onShow();
    else tree.digit.props.onLayout();
    assert.equal(overlay.pendingFrames, 1);
    assert.deepEqual(acknowledged, []);
    overlay.flushFrame();
    assert.deepEqual(acknowledged, [state]);
    tree.digit.props.onLayout();
    tree.modal.props.onShow();
    overlay.flushFrame();
    assert.equal(acknowledged.length, 1);
  }
});

test("the real hook and overlay do not pulse or spend seconds while audio readiness, Modal mount or a later numeral commit is delayed", async () => {
  const app = harness(true);
  const overlay = overlayHarness();
  let hook = app.render();
  const prepared = app.active;
  hook.begin(prepared);
  app.timers.advance(600);
  assert.equal(app.render().countdown, null);
  assert.equal(app.render().busy, true);
  assert.equal(app.pulses.length, 0);
  app.preparations[0](true);
  await settlePresentation();
  hook = app.render();
  assert.equal(hook.countdown?.digit, 3);
  let tree = overlay.render(hook.countdown!, (state) => hook.presented(state));
  tree.digit.props.onLayout();
  app.timers.advance(400);
  assert.equal(app.pulses.length, 0);
  assert.equal(app.starts.length, 0);
  tree.modal.props.onShow();
  overlay.flushFrame();
  assert.deepEqual(app.pulses, [1000]);
  app.timers.advance(1000);
  hook = app.render();
  assert.equal(hook.countdown?.digit, 2);
  const oldDigit = tree.digit;
  tree = overlay.render(hook.countdown!, (state) => hook.presented(state));
  oldDigit.props.onLayout();
  overlay.flushFrame();
  assert.deepEqual(app.pulses, [1000]);
  app.timers.advance(160);
  tree.digit.props.onLayout();
  overlay.flushFrame();
  assert.deepEqual(app.pulses, [1000, 2160]);
  app.timers.advance(1000);
  hook = app.render();
  tree = overlay.render(hook.countdown!, (state) => hook.presented(state), true);
  assert.equal(tree.digit.props.style.opacity, 1);
  tree.digit.props.onLayout();
  overlay.flushFrame();
  assert.deepEqual(app.pulses, [1000, 2160, 3160]);
  app.timers.advance(999);
  assert.equal(app.starts.length, 0);
  assert.equal(app.active, prepared);
  assert.equal(app.active.elapsed, 0);
  app.timers.advance(1);
  assert.equal(app.starts.length, 1);
  assert.equal(app.active.last, 4160);
});

test("late audio readiness and native frame callbacks after cancellation cannot resurrect a countdown or pulse", async () => {
  const pending = harness(true);
  let hook = pending.render();
  hook.begin(pending.active);
  hook.cancel();
  pending.preparations[0](true);
  await settlePresentation();
  assert.equal(pending.render().countdown, null);
  assert.equal(pending.pulses.length, 0);
  const app = harness(true);
  const overlay = overlayHarness();
  hook = app.render();
  hook.begin(app.active);
  app.preparations[0](true);
  await settlePresentation();
  hook = app.render();
  const old = hook.countdown!;
  const tree = overlay.render(old, (state) => hook.presented(state));
  tree.modal.props.onShow();
  tree.digit.props.onLayout();
  hook.cancel(old.token);
  overlay.unmount();
  overlay.allFrames.forEach((callback) => callback());
  assert.equal(app.pulses.length, 0);
  assert.equal(app.starts.length, 0);
  app.timers.advance(5000);
  assert.equal(app.starts.length, 0);
});
