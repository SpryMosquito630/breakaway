import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

class Value {
  stops = 0;
  constructor(public current: number) {}
  stopAnimation() {
    this.stops += 1;
  }
  setValue(value: number) {
    this.current = value;
  }
  interpolate(config: object) {
    return { value: this, ...config };
  }
}
type Element = { type: string; props: Record<string, any> };
type Effect = { deps: unknown[]; cleanup?: () => void };

// The project uses node:test, with no RNTL/native renderer installed. Exercise
// the actual component's state/effects; real DOM retention is checked in QA.
function harness(initialPane?: string) {
  const slots: any[] = [];
  let cursor = 0;
  let dirty = false;
  let pending: (() => void)[] = [];
  let focused = true;
  let pane = initialPane ?? "new";
  let active = true;
  const listeners = {
    motion: new Set<(value: boolean) => void>(),
    app: new Set<(value: string) => void>(),
  };
  let resolvePreference!: (enabled: boolean) => void;
  const preference = new Promise<boolean>((resolve) => (resolvePreference = resolve));
  const timings: { value: Value; config: Record<string, any>; stopped: boolean }[] = [];
  const effect = (run: () => (() => void) | void, deps: unknown[]) => {
    const index = cursor++;
    const previous: Effect | undefined = slots[index];
    if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) {
      pending.push(() => {
        previous?.cleanup?.();
        slots[index] = { deps, cleanup: run() };
      });
    }
  };
  const react = {
    useRef: (initial: unknown) => {
      const index = cursor++;
      slots[index] ??= { current: initial };
      return slots[index];
    },
    useState: (initial: unknown) => {
      const index = cursor++;
      if (!(index in slots))
        slots[index] = typeof initial === "function" ? initial() : initial;
      return [
        slots[index],
        (next: unknown) => {
          if (!Object.is(slots[index], next)) dirty = true;
          slots[index] = next;
        },
      ];
    },
    useEffect: effect,
    useLayoutEffect: effect,
  };
  const flatten = (style: any): Record<string, any> =>
    Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : style || {};
  const native = {
    AccessibilityInfo: {
      isReduceMotionEnabled: () => preference,
      addEventListener: (_: string, listener: (enabled: boolean) => void) => {
        listeners.motion.add(listener);
        return { remove: () => listeners.motion.delete(listener) };
      },
    },
    AppState: {
      currentState: "active",
      addEventListener: (_: string, listener: (value: string) => void) => {
        listeners.app.add(listener);
        return { remove: () => listeners.app.delete(listener) };
      },
    },
    Animated: {
      View: "Animated.View",
      Value,
      timing: (value: Value, config: Record<string, any>) => {
        const timing = { value, config, stopped: false };
        return {
          start: () => timings.push(timing),
          stop: () => (timing.stopped = true),
        };
      },
      parallel: (animations: { start: () => void; stop: () => void }[]) => ({
        start: () => animations.forEach((animation) => animation.start()),
        stop: () => animations.forEach((animation) => animation.stop()),
      }),
    },
    Easing: { bezier: (...points: number[]) => points },
    Keyboard: { dismiss: () => {} },
    Platform: { OS: "ios" },
    Pressable: "Pressable",
    Text: "Text",
    View: "View",
    StyleSheet: { create: (styles: object) => styles },
  };
  const module = { exports: {} as Record<string, any> };
  const compiled = ts.transpileModule(
    readFileSync(new URL("../src/components/AnalysisPanes.tsx", import.meta.url), "utf8"),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const jsx = (type: string, props: Element["props"]) => ({ type, props });
  runInNewContext(compiled, {
    exports: module.exports,
    module,
    require: (name: string) => {
      if (name === "react") return react;
      if (name === "react-native") return native;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name.includes("ConcentricBackground"))
        return {
          ConcentricSegmentBackground: "NativeBackground",
          hasNativeConcentricCorners: false,
        };
      if (name === "@react-navigation/native") return { useIsFocused: () => focused };
      if (name.includes("LocaleProvider")) return { useLocale: () => ({ locale: "en" }) };
      if (name.includes("analysisCoachCopy"))
        return { analysisCoachText: (value: string) => value };
      if (name.includes("ThemeProvider"))
        return { useTheme: () => ({ C: {}, s: {}, isDark: true }) };
      if (name.includes("haptics")) return { haptic: () => {} };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  let tree: Element;
  const render = () => {
    do {
      dirty = false;
      cursor = 0;
      tree = module.exports.AnalysisPanes({
        pane,
        active,
        newClip: { type: "NewClip", props: {} },
        reports: { type: "Reports", props: {} },
        onChange: (next: string) => {
          pane = next;
          dirty = true;
        },
      });
      const effects = pending;
      pending = [];
      effects.forEach((run) => run());
    } while (dirty);
    return tree;
  };
  const nodes = (node: Element = tree): Element[] => [
    node,
    ...[node.props.children]
      .flat(2)
      .filter((child) => child && typeof child === "object")
      .flatMap((child) => nodes(child)),
  ];
  return {
    render,
    timings,
    listeners,
    resolvePreference,
    tab: (name: string) =>
      nodes().find(
        (node) =>
          node.props.accessibilityRole === "tab" &&
          node.props.children.props.children === name,
      )!,
    panels: () => tree.props.children[1] as Element[],
    style: (node: Element) => flatten(node.props.style),
    request: (next: string) => (pane = next),
    workspace: (visible: boolean) => (active = !visible),
    focus: (value: boolean) => (focused = value),
    motion: (enabled: boolean) => listeners.motion.forEach((f) => f(enabled)),
    app: (state: string) => {
      native.AppState.currentState = state;
      listeners.app.forEach((f) => f(state));
    },
    unmount: () => slots.forEach((slot) => slot?.cleanup?.()),
  };
}

function assertSelected(view: ReturnType<typeof harness>, selected: "new" | "reports") {
  for (const [index, name] of ["new", "reports"].entries()) {
    const active = name === selected;
    const panel = view.panels()[index];
    assert.equal(
      view.tab(name === "new" ? "New clip" : "My reports").props.accessibilityState
        .selected,
      active,
    );
    assert.equal(panel.props.pointerEvents, active ? "auto" : "none");
    assert.equal(panel.props.accessibilityElementsHidden, !active);
    assert.equal(
      panel.props.importantForAccessibility,
      active ? "auto" : "no-hide-descendants",
    );
    assert.equal(view.style(panel).display, active ? undefined : "none");
    assert.equal(panel.props.children.type, index === 0 ? "NewClip" : "Reports");
    assert.equal(panel.props.children.key, undefined, "Screens do not remount per mode");
  }
}

test("rapid retargeting keeps the latest selected pane actionable and cancels prior motion", async () => {
  const view = harness();
  view.render();
  view.resolvePreference(false);
  await Promise.resolve();
  view.render();
  view.tab("My reports").props.onPress();
  view.render();
  assertSelected(view, "reports");
  assert.deepEqual(
    view.timings.map((t) => t.config.duration),
    [180, 160],
  );
  assert.ok(view.timings.every((t) => t.config.useNativeDriver));
  const indicator = view.timings[0].value;
  indicator.current = 0.4; // Interrupt midway, rather than faking a finished timing.
  view.tab("New clip").props.onPress();
  view.render();
  assertSelected(view, "new");
  assert.equal(indicator.current, 0.4, "Pill retargets from its present position");
  assert.ok(view.timings.slice(0, 2).every((t) => t.stopped));
  assert.equal(view.timings.at(-2)?.config.toValue, 0);
  // Also accept two opposing taps before a React commit.
  view.tab("My reports").props.onPress();
  view.tab("New clip").props.onPress();
  view.render();
  assertSelected(view, "new");
  view.unmount();
  assert.ok(view.timings.every((t) => t.stopped));
  assert.equal(view.listeners.app.size, 0);
  assert.equal(view.listeners.motion.size, 0);
});

test("motion preference defaults to still, honors live events and ignores stale initial reads", async () => {
  const view = harness();
  view.render();
  view.tab("My reports").props.onPress();
  view.render();
  assertSelected(view, "reports");
  assert.equal(view.timings.length, 0);
  view.motion(true);
  view.resolvePreference(false);
  await Promise.resolve();
  view.render();
  view.tab("New clip").props.onPress();
  view.render();
  assert.equal(view.timings.length, 0);
  view.motion(false);
  view.render();
  view.tab("My reports").props.onPress();
  view.render();
  assert.equal(view.timings.length, 2);
  view.motion(true);
  view.render();
  assert.ok(view.timings.every((t) => t.stopped));
  assert.equal(view.timings[0].value.current, 1);
  assert.equal(view.timings[1].value.current, 1);
  assertSelected(view, "reports");
  view.unmount();
});

test("review and comparison workspaces hide both landing panes without remounting their content", async () => {
  const view = harness("reports");
  view.render();
  const reports = view.panels()[1].props.children;
  view.resolvePreference(false);
  await Promise.resolve();
  view.render();
  view.workspace(true);
  const root = view.render();
  assert.equal(view.style(root).display, "none");
  assert.equal(root.props.pointerEvents, "none");
  assert.equal(root.props.accessibilityElementsHidden, true);
  assert.equal(root.props.importantForAccessibility, "no-hide-descendants");
  assert.ok(view.panels().every((panel) => panel.props.pointerEvents === "none"));
  view.workspace(false);
  view.render();
  assertSelected(view, "reports");
  assert.equal(view.panels()[1].props.children.type, reports.type);
  assert.equal(view.panels()[1].props.children.key, undefined);
  view.tab("New clip").props.onPress();
  view.render();
  view.app("background");
  assert.ok(view.timings.every((t) => t.stopped || t.value.current === t.config.toValue));
  view.app("active");
  view.focus(false);
  view.render();
  const count = view.timings.length;
  view.request("reports");
  view.render();
  assertSelected(view, "reports");
  assert.equal(view.timings.length, count);
  view.unmount();
});
