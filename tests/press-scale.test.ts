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
  setValue(next: number) {
    this.current = next;
  }
}
type Element = { type: unknown; props: Record<string, any> };
type Effect = { deps?: unknown[]; cleanup?: () => void };

/** Exercise the actual hook and prop composition without loading a native runtime. */
function harness() {
  const slots: any[] = [];
  let cursor = 0;
  let pending: (() => void)[] = [];
  const listeners = {
    motion: new Set<(value: boolean) => void>(),
    app: new Set<(value: string) => void>(),
  };
  const timings: { toValue: number; duration: number; useNativeDriver: boolean }[] = [];
  let resolvePreference!: (value: boolean) => void;
  const preference = new Promise<boolean>((resolve) => {
    resolvePreference = resolve;
  });
  const react = {
    forwardRef: (render: unknown) => render,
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
          slots[index] = next;
        },
      ];
    },
    useEffect: (run: () => void | (() => void), deps: unknown[]) => {
      const index = cursor++;
      const previous: Effect | undefined = slots[index];
      if (!previous || deps.some((value, i) => !Object.is(value, previous.deps?.[i]))) {
        pending.push(() => {
          previous?.cleanup?.();
          slots[index] = { deps, cleanup: run() };
        });
      }
    },
  };
  const flatten = (style: any): Record<string, any> =>
    Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : style || {};
  const native = {
    AccessibilityInfo: {
      isReduceMotionEnabled: () => preference,
      addEventListener: (_: string, listener: (value: boolean) => void) => {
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
      Value,
      createAnimatedComponent: () => "AnimatedPressable",
      timing: (value: Value, config: (typeof timings)[number]) => ({
        start: () => {
          timings.push(config);
          value.setValue(config.toValue);
        },
      }),
    },
    Easing: { bezier: (...coordinates: number[]) => coordinates },
    Platform: { OS: "ios" },
    Pressable: "Pressable",
    StyleSheet: { flatten },
  };
  const module = { exports: {} as Record<string, any> };
  const source = readFileSync(
    new URL("../src/components/usePressScale.tsx", import.meta.url),
    "utf8",
  );
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  runInNewContext(compiled, {
    exports: module.exports,
    module,
    require: (name: string) => {
      if (name === "react") return react;
      if (name === "react-native") return native;
      if (name === "react/jsx-runtime")
        return { jsx: (type: unknown, props: Element["props"]) => ({ type, props }) };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  return {
    timings,
    flatten,
    listeners,
    resolvePreference,
    motion(value: boolean) {
      listeners.motion.forEach((listener) => listener(value));
    },
    app(value: string) {
      native.AppState.currentState = value;
      listeners.app.forEach((listener) => listener(value));
    },
    render(props: Record<string, any>, ref?: unknown): Element {
      cursor = 0;
      const element = module.exports.ScalePressable(props, ref);
      const effects = pending;
      pending = [];
      effects.forEach((run) => run());
      return element;
    },
    unmount() {
      slots.forEach((slot) => slot?.cleanup?.());
    },
  };
}

test("press feedback is discoverable by native Animated and preserves caller props, ref, styles and events", async () => {
  const view = harness();
  const ref = {};
  const events: string[] = [];
  const event = {};
  const props = {
    accessibilityRole: "button",
    accessibilityLabel: "Save plan",
    children: "Save",
    onPress: () => events.push("press"),
    onPressIn: (received: unknown) => {
      assert.equal(received, event);
      events.push("in");
    },
    onPressOut: () => events.push("out"),
    onBlur: () => events.push("blur"),
    style: ({ pressed }: { pressed: boolean }) => ({
      flex: 1,
      opacity: pressed ? 0.8 : 1,
      transform: [{ translateY: 2 }],
    }),
  };
  let element = view.render(props, ref);
  view.resolvePreference(false);
  await Promise.resolve();
  element.props.onPressIn(event);
  element = view.render(props, ref);
  assert.equal(
    typeof element.props.style,
    "object",
    "Animated must receive the scale in static props, outside the Pressable style callback",
  );
  assert.equal(element.props.ref, ref);
  assert.equal(element.props.children, "Save");
  assert.equal(element.props.accessibilityLabel, "Save plan");
  const style = view.flatten(element.props.style);
  assert.equal(style.flex, 1);
  assert.equal(style.opacity, 0.8);
  assert.equal(style.transform[0].translateY, 2);
  assert.equal(style.transform[1].scale.current, 0.97);
  assert.equal(view.timings[0].duration, 150);
  assert.equal(view.timings[0].useNativeDriver, true);
  assert.deepEqual(events, ["in"], "Motion never dispatches the action");
  element.props.onPress();
  element.props.onPressOut(event);
  element.props.onBlur(event);
  assert.deepEqual(events, ["in", "press", "out", "blur"]);
  assert.equal(
    view.flatten(view.render(props).props.style).transform[1].scale.current,
    1,
  );
  view.unmount();
});

test("reduced motion, disabled state and late preference reads cannot leave a compressed button", async () => {
  const view = harness();
  let element = view.render({ children: "Continue" });
  element.props.onPressIn({});
  assert.equal(view.timings.length, 0, "Unknown motion preference defaults to still");
  view.motion(true);
  view.resolvePreference(false);
  await Promise.resolve();
  element.props.onPressIn({});
  assert.equal(
    view.timings.length,
    0,
    "A late initial read cannot override the newer preference event",
  );
  view.motion(false);
  element.props.onPressIn({});
  assert.equal(view.timings.at(-1)?.toValue, 0.97);
  view.motion(true);
  assert.equal(view.flatten(view.render({}).props.style).transform[0].scale.current, 1);
  element = view.render({ disabled: true, reducedMotion: false });
  const count = view.timings.length;
  element.props.onPressIn({});
  assert.equal(view.timings.length, count);
  assert.equal(
    view.flatten(view.render({ disabled: true }).props.style).transform[0].scale.current,
    1,
  );
  view.unmount();
});

test("rapid re-press, blur, background and unmount settle or interrupt the current gesture", () => {
  const view = harness();
  let element = view.render({ reducedMotion: false });
  element.props.onPressIn({});
  element.props.onPressOut({});
  element.props.onPressIn({});
  assert.deepEqual(
    view.timings.map((timing) => timing.toValue),
    [0.97, 1, 0.97],
  );
  element.props.onBlur({});
  element = view.render({ reducedMotion: false });
  const scale = view.flatten(element.props.style).transform[0].scale as Value;
  assert.equal(scale.current, 1);
  element.props.onPressIn({});
  view.app("background");
  assert.equal(scale.current, 1);
  view.app("active");
  element.props.onPressIn({});
  view.unmount();
  assert.equal(scale.current, 1);
  const count = view.timings.length;
  element.props.onPressIn({});
  assert.equal(
    view.timings.length,
    count,
    "Stale gesture callbacks cannot restart after unmount",
  );
  assert.equal(view.listeners.app.size, 0);
  assert.equal(view.listeners.motion.size, 0);
});
