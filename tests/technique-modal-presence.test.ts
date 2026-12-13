import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { createSheetPresence } from "../src/domain/sheetPresence";
import { analysisCoachFormat } from "../src/i18n/analysisCoachCopy";

type Element = { type: string; props: Record<string, any> };
type Effect = { deps: unknown[]; cleanup?: () => void };
class Value {
  constructor(public current: number) {}
  setValue(value: number) {
    this.current = value;
  }
  interpolate(config: object) {
    return { value: this, ...config };
  }
}

// No native renderer is installed. Exercise the component's actual effects and
// event handlers; platform presentation/large text remain native QA checks.
function harness(platform = "ios") {
  const slots: any[] = [];
  let cursor = 0;
  let dirty = false;
  let pending: (() => void)[] = [];
  let reducedMotion = false;
  const listeners = new Set<(state: string) => void>();
  const timings: {
    value: Value;
    config: Record<string, any>;
    stopped: boolean;
    finish: (finished?: boolean) => void;
  }[] = [];
  const effects = (run: () => (() => void) | void, deps: unknown[]) => {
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
      return (slots[index] ??= { current: initial });
    },
    useState: (initial: unknown) => {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [
        slots[index],
        (next: unknown) => {
          if (!Object.is(slots[index], next)) dirty = true;
          slots[index] = next;
        },
      ];
    },
    useEffect: effects,
    useLayoutEffect: effects,
  };
  const native = {
    Animated: {
      View: "Animated.View",
      Value,
      timing: (value: Value, config: Record<string, any>) => {
        const timing = {
          value,
          config,
          stopped: false,
          finish: (_finished = true) => {},
        };
        return {
          start: (callback: (result: { finished: boolean }) => void) => {
            timing.finish = (finished = true) => callback({ finished });
            timings.push(timing);
          },
          stop: () => (timing.stopped = true),
        };
      },
    },
    AppState: {
      currentState: "active",
      addEventListener: (_event: string, listener: (state: string) => void) => {
        listeners.add(listener);
        return { remove: () => listeners.delete(listener) };
      },
    },
    Easing: { bezier: (...points: number[]) => points },
    Platform: { OS: platform },
    Modal: "Modal",
    Pressable: "Pressable",
    ScrollView: "ScrollView",
    Text: "Text",
    View: "View",
    StyleSheet: { create: (value: object) => value, absoluteFill: {} },
  };
  const module = { exports: {} as Record<string, any> };
  const jsx = (type: string, props: Element["props"]) => ({ type, props });
  const compiled = ts.transpileModule(
    readFileSync(new URL("../src/components/ShotTechnique.tsx", import.meta.url), "utf8"),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  runInNewContext(compiled, {
    module,
    exports: module.exports,
    require: (name: string) => {
      if (name === "react") return react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "Fragment" };
      if (name === "react-native") return native;
      if (name === "lucide-react-native") return { ChevronRight: "ChevronRight" };
      if (name.includes("LocaleProvider")) return { useLocale: () => ({ locale: "en" }) };
      if (name.includes("analysisCoachCopy"))
        return {
          analysisCoachText: (value: string) => value,
          analysisCoachStatus: (value: string) => value,
          analysisCoachFormat,
        };
      if (name.includes("theme/typography")) return { systemFontFamily: "System" };
      if (name.includes("sheetPresence")) return { createSheetPresence };
      if (name.includes("useReducedMotion"))
        return { useReducedMotion: () => reducedMotion };
      if (name === "./ui")
        return { Button: "Button", useTheme: () => ({ C: {}, s: {} }) };
      if (name.includes("haptics")) return { haptic() {} };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  const calls: (string | number)[] = [];
  const props = {
    review: {
      score: 75 as number | null,
      shotStyle: "instep",
      summary: "Original result",
      limitations: "Subjective fixture",
      categories: [
        {
          id: "body_control",
          score: 75,
          reason: "Visible control",
          timestampSeconds: 0.2,
        },
      ],
    },
    busy: false,
    error: "",
    connectionRequired: false,
    retryDisabled: true,
    onSeek: (time: number) => calls.push(time),
    onRetry: () => calls.push("retry"),
  };
  let tree: Element;
  const render = () => {
    do {
      dirty = false;
      cursor = 0;
      tree = module.exports.ShotTechnique(props);
      const queued = pending;
      pending = [];
      queued.forEach((run) => run());
    } while (dirty);
    return tree;
  };
  const nodes = (node: Element = tree): Element[] => [
    node,
    ...[node.props.children]
      .flat(5)
      .filter((child) => child && typeof child === "object" && child.props)
      .flatMap((child) => nodes(child)),
  ];
  const find = (predicate: (node: Element) => boolean) => nodes().find(predicate)!;
  return {
    render,
    timings,
    calls,
    props,
    listeners,
    modal: () => find((node) => node.type === "Modal"),
    shade: () => find((node) => node.type === "Modal").props.children as Element,
    sheet: () => find((node) => !!node.props.accessibilityViewIsModal),
    button: (label: string) => find((node) => node.props.label === label),
    label: (label: string) => find((node) => node.props.accessibilityLabel === label),
    text: (text: string | number) => find((node) => node.props.children === text),
    open: () => tree.props.children[0].props.onPress(),
    motion: (value: boolean) => (reducedMotion = value),
    app: (state: string) => listeners.forEach((listener) => listener(state)),
    unmount: () => slots.forEach((slot) => slot?.cleanup?.()),
  };
}

test("Technique retains only the latest exit and keeps dismissal semantics immediate", () => {
  const view = harness();
  view.render();
  view.open();
  view.render();
  const entrance = view.timings.at(-1)!;
  assert.equal(entrance.config.duration, 220);
  assert.equal(entrance.config.useNativeDriver, true);
  assert.deepEqual(Array.from(entrance.config.easing), [0.22, 1, 0.36, 1]);
  view.label("Close technique details").props.onPress();
  view.render();
  const exit = view.timings.at(-1)!;
  assert.equal(exit.config.duration, 160);
  assert.equal(view.modal().props.visible, true);
  assert.equal(view.shade().props.pointerEvents, "none");
  assert.equal(view.shade().props.accessibilityElementsHidden, true);
  view.modal().props.onRequestClose(); // Repeated back must not invalidate its exit.
  view.open();
  view.render();
  exit.finish();
  view.render();
  assert.equal(view.modal().props.visible, true);
  assert.equal(view.shade().props.pointerEvents, "auto");
  view.modal().props.onRequestClose();
  view.render();
  const latest = view.timings.at(-1)!;
  latest.finish(false);
  view.render();
  assert.equal(view.modal().props.visible, true);
  latest.finish();
  view.render();
  assert.equal(view.modal().props.visible, false);
  view.unmount();
  assert.ok(view.timings.every((timing) => timing.stopped));
  assert.equal(view.listeners.size, 0);
});

test("batched close-reopen-close cannot strand the retained dialog", () => {
  const view = harness();
  view.render();
  view.open();
  view.render();
  view.modal().props.onRequestClose();
  view.render();
  const obsolete = view.timings.at(-1)!;
  view.open();
  view.modal().props.onRequestClose();
  view.render();
  const current = view.timings.at(-1)!;
  assert.notEqual(current, obsolete);
  obsolete.finish();
  view.render();
  assert.equal(view.modal().props.visible, true);
  current.finish();
  view.render();
  assert.equal(view.modal().props.visible, false);
  view.unmount();
});

test("timestamp/retry actions force-dismiss immediately and retain current result/gates", () => {
  const view = harness();
  view.render();
  view.open();
  view.render();
  const count = view.timings.length;
  view.props.review = { ...view.props.review, summary: "Updated result", score: 82 };
  view.render();
  assert.ok(view.text("Updated result"));
  assert.ok(view.text(82));
  assert.equal(view.timings.length, count, "Result updates do not replay entry");
  assert.equal(view.button("Review again").props.disabled, true);
  view.label("View Body control at 0.20 seconds").props.onPress();
  assert.deepEqual(view.calls, [0.2], "Seek is called in the same handler");
  view.render();
  assert.equal(view.modal().props.visible, false);
  assert.equal(view.timings.length, count, "Seek does not wait for an exit");
  view.props.retryDisabled = false;
  view.open();
  view.render();
  view.button("Review again").props.onPress();
  assert.deepEqual(view.calls, [0.2, "retry"]);
  view.render();
  assert.equal(view.modal().props.visible, false);
  view.unmount();
});

test("reduced motion is fade only and backgrounding settles without replay", () => {
  const view = harness("web");
  view.motion(true);
  view.render();
  view.open();
  view.render();
  assert.equal(view.timings.at(-1)!.config.duration, 160);
  assert.equal(view.timings.at(-1)!.config.useNativeDriver, false);
  assert.equal(view.sheet().props.style[1].transform[0].scale, 1);
  const entrance = view.timings.at(-1)!;
  view.app("background");
  assert.equal(entrance.stopped, true);
  assert.equal(entrance.value.current, 1);
  const count = view.timings.length;
  view.app("active");
  view.render();
  assert.equal(view.timings.length, count);
  view.modal().props.onRequestClose();
  view.render();
  const exit = view.timings.at(-1)!;
  view.app("inactive");
  view.render();
  assert.equal(view.modal().props.visible, false);
  view.open();
  view.render();
  exit.finish();
  view.render();
  assert.equal(view.modal().props.visible, true);
  assert.equal(exit.value.current, 1, "Opening while inactive settles immediately");
  view.unmount();
});

test("the compact score row preserves real zero and never substitutes a default for missing scores", () => {
  const view = harness();
  view.props.review = { ...view.props.review, score: 0 };
  view.render();
  assert.ok(view.text(0));
  assert.ok(view.text("/100"));
  assert.ok(view.text("AI estimate"));
  view.props.review = { ...view.props.review, score: null };
  view.render();
  assert.ok(view.text("Not scored"));
  assert.equal(view.text("/100"), undefined);
  assert.equal(view.text(50), undefined);
  view.props.review = null as any;
  view.props.error = "Service unavailable";
  view.render();
  assert.ok(view.text("Unavailable"));
  assert.equal(view.text(0), undefined);
  assert.equal(view.text(50), undefined);
});
