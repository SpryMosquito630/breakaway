import { initialData, makeSession, type AppData } from "../src/domain/model";
import {
  adoptLegacyPositionProgram,
  canAdoptLegacyPositionProgram,
} from "../src/domain/trainingWeekPlan";
import { trainingHeaderDate } from "../src/i18n/trainingWeekPlan";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { requestedTrainingPane } from "../src/navigation/training";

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
function harness(initialPane?: string, initial = initialData()) {
  let data: AppData = initial;
  let loading = false,
    recovery = false,
    error: string | null = null;
  const update = (change: (current: AppData) => AppData) => {
    const next = change(data);
    if (next !== data) dirty = true;
    data = next;
  };
  const slots: any[] = [];
  let cursor = 0;
  let dirty = false;
  let pending: (() => void)[] = [];
  let focused = true;
  const route = { params: { pane: initialPane } };
  const consumed: object[] = [];
  const navigation = {
    setParams: (params: object) => {
      consumed.push(params);
      Object.assign(route.params, params);
    },
  };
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
    readFileSync(new URL("../src/screens/TrainingHome.tsx", import.meta.url), "utf8"),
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
      if (name.includes("LocaleProvider"))
        return { useLocale: () => ({ text: (value: string) => value, locale: "en" }) };
      if (name.includes("AppState"))
        return { useApp: () => ({ data, update, loading, recovery, error }) };
      if (name.includes("useLocalDay"))
        return { useLocalDay: () => new Date(2026, 11, 12, 12) };
      if (name.includes("i18n/trainingWeekPlan")) return { trainingHeaderDate };
      if (name.includes("domain/trainingWeekPlan"))
        return { adoptLegacyPositionProgram, canAdoptLegacyPositionProgram };
      if (name.includes("ThemeProvider"))
        return { useTheme: () => ({ C: {}, s: {}, isDark: true }) };
      if (name === "../components/TrainingStreak")
        return { TrainingStreakSummary: "TrainingStreakSummary" };
      if (name === "./Home") return { Today: "Today" };
      if (name === "./Library") return { Library: "Library" };
      if (name.includes("haptics")) return { haptic: () => {} };
      if (name.includes("navigation/training")) return { requestedTrainingPane };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  let tree: Element;
  const render = () => {
    do {
      dirty = false;
      cursor = 0;
      tree = module.exports.TrainingHome({ navigation, route });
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
    get data() {
      return data;
    },
    readiness: (next: {
      loading?: boolean;
      recovery?: boolean;
      error?: string | null;
    }) => {
      if (next.loading !== undefined) loading = next.loading;
      if (next.recovery !== undefined) recovery = next.recovery;
      if (next.error !== undefined) error = next.error;
    },
    timings,
    consumed,
    listeners,
    resolvePreference,
    tab: (name: string) =>
      nodes().find(
        (node) =>
          node.props.accessibilityRole === "tab" &&
          node.props.children.props.children === name,
      )!,
    panels: () =>
      (tree.props.children as Element[]).filter(
        (child) => child.type === "Animated.View",
      ),
    style: (node: Element) => flatten(node.props.style),
    request: (pane: string) => (route.params.pane = pane),
    focus: (value: boolean) => (focused = value),
    motion: (enabled: boolean) => listeners.motion.forEach((f) => f(enabled)),
    app: (state: string) => {
      native.AppState.currentState = state;
      listeners.app.forEach((f) => f(state));
    },
    unmount: () => slots.forEach((slot) => slot?.cleanup?.()),
  };
}

function assertSelected(view: ReturnType<typeof harness>, selected: "Plan" | "Drills") {
  for (const [index, name] of ["Plan", "Drills"].entries()) {
    const active = name === selected;
    const panel = view.panels()[index];
    assert.equal(view.tab(name).props.accessibilityState.selected, active);
    assert.equal(panel.props.pointerEvents, active ? "auto" : "none");
    assert.equal(panel.props.accessibilityElementsHidden, !active);
    assert.equal(
      panel.props.importantForAccessibility,
      active ? "auto" : "no-hide-descendants",
    );
    assert.equal(view.style(panel).display, active ? undefined : "none");
    assert.equal(panel.props.children.type, index === 0 ? "Today" : "Library");
    assert.equal(panel.props.children.key, undefined, "Screens do not remount per mode");
  }
}

test("rapid retargeting keeps the latest selected pane actionable and cancels prior motion", async () => {
  const view = harness();
  view.render();
  view.resolvePreference(false);
  await Promise.resolve();
  view.render();
  view.tab("Drills").props.onPress();
  view.render();
  assertSelected(view, "Drills");
  assert.deepEqual(
    view.timings.map((t) => t.config.duration),
    [180, 160],
  );
  assert.ok(view.timings.every((t) => t.config.useNativeDriver));
  const indicator = view.timings[0].value;
  indicator.current = 0.4; // Interrupt midway, rather than faking a finished timing.
  view.tab("Plan").props.onPress();
  view.render();
  assertSelected(view, "Plan");
  assert.equal(indicator.current, 0.4, "Pill retargets from its present position");
  assert.ok(view.timings.slice(0, 2).every((t) => t.stopped));
  assert.equal(view.timings.at(-2)?.config.toValue, 0);
  // Also accept two opposing taps before a React commit.
  view.tab("Drills").props.onPress();
  view.tab("Plan").props.onPress();
  view.render();
  assertSelected(view, "Plan");
  view.unmount();
  assert.ok(view.timings.every((t) => t.stopped));
  assert.equal(view.listeners.app.size, 0);
  assert.equal(view.listeners.motion.size, 0);
});

test("motion preference defaults to still, honors live events and ignores stale initial reads", async () => {
  const view = harness();
  view.render();
  view.tab("Drills").props.onPress();
  view.render();
  assertSelected(view, "Drills");
  assert.equal(view.timings.length, 0);
  view.motion(true);
  view.resolvePreference(false);
  await Promise.resolve();
  view.render();
  view.tab("Plan").props.onPress();
  view.render();
  assert.equal(view.timings.length, 0);
  view.motion(false);
  view.render();
  view.tab("Drills").props.onPress();
  view.render();
  assert.equal(view.timings.length, 2);
  view.motion(true);
  view.render();
  assert.ok(view.timings.every((t) => t.stopped));
  assert.equal(view.timings[0].value.current, 1);
  assert.equal(view.timings[1].value.current, 1);
  assertSelected(view, "Drills");
  view.unmount();
});

test("route destinations are consumed repeatedly and blur/background settle without changing panels", async () => {
  const view = harness("Drills");
  view.render();
  assertSelected(view, "Drills");
  assert.equal(view.consumed.length, 1);
  view.resolvePreference(false);
  await Promise.resolve();
  view.render();
  view.request("Plan");
  view.render();
  assertSelected(view, "Plan");
  assert.equal(view.consumed.length, 2);
  view.app("background");
  assert.equal(view.timings.at(-2)?.value.current, 0);
  assert.equal(view.timings.at(-1)?.value.current, 1);
  view.app("active");
  view.request("Drills");
  view.render();
  assertSelected(view, "Drills");
  view.focus(false);
  view.render();
  assert.ok(view.timings.every((t) => t.stopped));
  assert.equal(view.timings.at(-2)?.value.current, 1);
  assertSelected(view, "Drills");
  view.request("Plan");
  const count = view.timings.length;
  view.render();
  assertSelected(view, "Plan");
  assert.equal(view.timings.length, count, "Background routes settle without animating");
  view.focus(true);
  view.render();
  assert.equal(view.timings.length, count, "Refocus does not replay a mode change");
  view.request("Drills");
  view.render();
  assertSelected(view, "Drills");
  assert.equal(view.consumed.length, 5);
  view.unmount();
});

test("legacy program adoption waits for ready focused Train and preserves the active block", () => {
  const active = {
    ...makeSession(["inside", "weak"], 15),
    warmed: true,
    phase: "timer" as const,
    elapsed: 15,
    blockElapsed: 15,
    remaining: 375,
  };
  const initial = {
    ...initialData(),
    onboarded: true,
    profile: { ...initialData().profile, position: "Defender" as const },
    active,
  };
  const view = harness(undefined, initial);
  view.readiness({ loading: true });
  view.render();
  assert.equal(view.data, initial);
  view.readiness({ loading: false, recovery: true });
  view.render();
  assert.equal(view.data, initial);
  view.readiness({ recovery: false, error: "Save failed" });
  view.render();
  assert.equal(view.data, initial);
  view.focus(false);
  view.readiness({ error: null });
  view.render();
  assert.equal(view.data, initial);
  const before = Date.now();
  view.focus(true);
  view.render();
  assert.equal(view.data.active, active);
  assert.equal(view.data.trainingProgram?.id, "defender-4-week");
  assert.ok(Date.parse(view.data.trainingProgram!.startedAt) >= before);
  const enrolled = view.data;
  view.render();
  view.focus(false);
  view.render();
  view.focus(true);
  view.render();
  assert.equal(view.data, enrolled, "Focus never resets the program clock");
  assert.equal(
    trainingHeaderDate(new Date(2026, 11, 12, 12), "en"),
    "Saturday, December 12",
  );
  assert.match(trainingHeaderDate(new Date(2026, 11, 12, 12), "es"), /diciembre/);
  view.unmount();
});
