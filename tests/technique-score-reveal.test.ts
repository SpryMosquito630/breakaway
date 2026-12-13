import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import {
  createTechniqueScoreRevealGate,
  TECHNIQUE_REVEAL_DURATION_MS,
  TECHNIQUE_REVEAL_TIMING,
} from "../src/domain/techniqueScoreReveal";
import { techniqueScoreRevealCopy } from "../src/i18n/techniqueScoreReveal";

type Element = { type: string; props: Record<string, any> };

// Execute the real component effects, native handlers and timer without a renderer.
function revealHarness({ reducedMotion = false, platform = "ios", locale = "en" } = {}) {
  const slots: any[] = [];
  let cursor = 0;
  const pending: Array<() => void> = [];
  let now = 0;
  let timerId = 0;
  let completed = 0;
  const timers = new Map<number, { at: number; callback: () => void }>();
  const timings: Array<{ value: Value; config: Record<string, any> }> = [];
  const animations: Array<{ stopped: boolean }> = [];
  const announcements: string[] = [];
  class Value {
    constructor(public current: number) {}
    setValue(next: number) {
      this.current = next;
    }
    interpolate(config: Record<string, any>) {
      return { value: this, ...config };
    }
  }
  const jsx = (type: string, props: Element["props"]) => ({ type, props });
  const module = { exports: {} as Record<string, any> };
  const output = ts.transpileModule(
    readFileSync("src/components/TechniqueScoreReveal.tsx", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  runInNewContext(output, {
    module,
    exports: module.exports,
    setTimeout(callback: () => void, delay: number) {
      const id = ++timerId;
      timers.set(id, { at: now + delay, callback });
      return id;
    },
    clearTimeout(id: number) {
      timers.delete(id);
    },
    require(name: string) {
      if (name === "react")
        return {
          useRef(initial: unknown) {
            return (slots[cursor++] ??= { current: initial });
          },
          useEffect(run: () => unknown, deps: unknown[]) {
            const index = cursor++;
            const previous = slots[index];
            if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i])))
              pending.push(() => {
                previous?.cleanup?.();
                slots[index] = { deps, cleanup: run() };
              });
          },
        };
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name === "react-native")
        return {
          Animated: {
            View: "Animated.View",
            createAnimatedComponent: (component: string) => `Animated.${component}`,
            Value,
            timing(value: Value, config: Record<string, any>) {
              const record = { value, config };
              return { record };
            },
            parallel(children: Array<{ record: (typeof timings)[number] }>) {
              const record = { stopped: false };
              return {
                start() {
                  animations.push(record);
                  timings.push(...children.map((child) => child.record));
                },
                stop() {
                  record.stopped = true;
                },
              };
            },
          },
          AccessibilityInfo: {
            announceForAccessibility: (text: string) => announcements.push(text),
          },
          Easing: { bezier: (...points: number[]) => points },
          Platform: { OS: platform },
          Modal: "Modal",
          Pressable: "Pressable",
          ScrollView: "ScrollView",
          Text: "Text",
          View: "View",
          StyleSheet: { create: (styles: object) => styles, absoluteFill: {} },
          useWindowDimensions: () => ({ width: 320, height: 568, fontScale: 2 }),
        };
      if (name === "lucide-react-native") return { ArrowRight: "ArrowRight" };
      if (name === "react-native-svg")
        return {
          __esModule: true,
          default: "Svg",
          Circle: "Circle",
          Path: "Path",
          Defs: "Defs",
          LinearGradient: "LinearGradient",
          RadialGradient: "RadialGradient",
          Stop: "Stop",
        };
      if (name === "react-native-safe-area-context")
        return { useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }) };
      if (name.includes("LocaleProvider")) return { useLocale: () => ({ locale }) };
      if (name.includes("i18n/techniqueScoreReveal")) return { techniqueScoreRevealCopy };
      if (name.includes("domain/techniqueScoreReveal"))
        return { TECHNIQUE_REVEAL_DURATION_MS, TECHNIQUE_REVEAL_TIMING };
      if (name.includes("palette"))
        return { getPalette: () => ({ bg: "forest", lime: "volt" }) };
      if (name.includes("typography")) return { systemFontFamily: "System" };
      throw Error(`Unexpected dependency ${name}`);
    },
  });
  let tree: Element;
  const props = { score: 75, reducedMotion, onComplete: () => completed++ };
  function render() {
    cursor = 0;
    tree = module.exports.TechniqueScoreReveal(props);
    pending.splice(0).forEach((effect) => effect());
  }
  function nodes(node: Element = tree): Element[] {
    return [
      node,
      ...[node.props.children]
        .flat(5)
        .filter((child) => child && typeof child === "object" && child.props)
        .flatMap((child) => nodes(child)),
    ];
  }
  return {
    render,
    props,
    timings,
    animations,
    announcements,
    nodes,
    timers,
    completed: () => completed,
    advance(ms: number) {
      now += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at > now) continue;
        timers.delete(id);
        timer.callback();
      }
    },
    unmount() {
      slots.forEach((slot) => slot?.cleanup?.());
    },
  };
}

test("score reveal auto-completes at 8.6 seconds even when animation callbacks never finish", () => {
  const view = revealHarness();
  view.render();
  assert.equal(view.timers.size, 1);
  assert.equal(TECHNIQUE_REVEAL_DURATION_MS, 8600);
  view.advance(TECHNIQUE_REVEAL_DURATION_MS - 100);
  let latestCompleted = 0;
  view.props.onComplete = () => latestCompleted++;
  view.render();
  assert.equal(
    view.timers.size,
    1,
    "frequent parent rerenders cannot restart the deadline",
  );
  view.advance(99);
  assert.equal(latestCompleted, 0);
  view.advance(1);
  assert.equal(latestCompleted, 1);
  assert.equal(view.completed(), 0, "completion uses the current callback");
  view.unmount();
});

test("reveal gives the ring time to build, lands the score, then holds before exiting", () => {
  const view = revealHarness();
  view.render();
  assert.deepEqual(
    view.timings.map(({ config }) => [config.delay, config.duration]),
    [
      [0, 220],
      [200, 3200],
      [4400, 600],
      [4500, 800],
      [8400, 200],
    ],
  );
  const settledAt = Math.max(
    TECHNIQUE_REVEAL_TIMING.scoreDelayMs + TECHNIQUE_REVEAL_TIMING.scoreDurationMs,
    TECHNIQUE_REVEAL_TIMING.accentsDelayMs + TECHNIQUE_REVEAL_TIMING.accentsDurationMs,
  );
  const exitAt = TECHNIQUE_REVEAL_DURATION_MS - TECHNIQUE_REVEAL_TIMING.exitDurationMs;
  assert.equal(exitAt - settledAt, 3100, "final score holds for 3.1 seconds");
  view.advance(5300);
  assert.equal(view.completed(), 0);
  view.unmount();
});

test("Continue, system back and accessibility escape each dismiss once without a later timer callback", () => {
  for (const handler of ["button", "back", "escape"]) {
    const view = revealHarness();
    view.render();
    const nodes = view.nodes();
    const dismiss =
      handler === "button"
        ? nodes.find((node) => node.type === "Pressable")!.props.onPress
        : handler === "back"
          ? nodes.find((node) => node.type === "Modal")!.props.onRequestClose
          : nodes.find((node) => node.props.onAccessibilityEscape)!.props
              .onAccessibilityEscape;
    dismiss();
    dismiss();
    view.advance(TECHNIQUE_REVEAL_DURATION_MS);
    assert.equal(view.completed(), 1);
    view.unmount();
  }
});

test("unmount cancels the reveal timer and all native animation work", () => {
  const view = revealHarness();
  view.render();
  view.unmount();
  assert.equal(view.timers.size, 0);
  assert.ok(view.animations.every((animation) => animation.stopped));
  view.advance(TECHNIQUE_REVEAL_DURATION_MS);
  assert.equal(view.completed(), 0);
});

test("reduced motion presents the actual final score immediately without a burst or moving count", () => {
  const view = revealHarness({ reducedMotion: true, locale: "es" });
  view.props.score = 0;
  view.render();
  const nodes = view.nodes();
  assert.ok(
    nodes.some(
      (node) =>
        node.props.accessibilityLabel ===
        "Puntuación de técnica: 0 de 100. Estimación de IA.",
    ),
  );
  assert.equal(
    nodes.filter(
      (node) =>
        node.props.pointerEvents === "none" &&
        Array.isArray(node.props.style) &&
        node.props.style.some((style: any) =>
          style?.transform?.some((entry: any) => entry.translateX),
        ),
    ).length,
    0,
  );
  const reading = nodes.find(
    (node) => node.props.accessibilityElementsHidden && node.type === "Animated.View",
  )!;
  assert.equal(reading.props.style[1].opacity.current, 1);
  assert.equal(reading.props.style[1].transform[0].scale, 1);
  assert.equal(view.timings.length, 3);
  assert.equal(view.timings[1].config.delay, 0);
  assert.equal(view.timings[1].config.duration, 160);
  assert.ok(view.timings.every((timing) => timing.config.useNativeDriver));
  nodes.find((node) => node.type === "Modal")!.props.onShow();
  assert.deepEqual(view.announcements, [
    "Puntuación de técnica: 0 de 100. Estimación de IA.",
  ]);
  assert.ok(
    nodes.some((node) => node.type === "ScrollView"),
    "large text has scroll recovery",
  );
  const button = nodes.find((node) => node.type === "Pressable")!;
  const label = nodes.find((node) => node.props.children === "Ver comentarios")!;
  assert.equal(button.props.style({ pressed: false })[0].maxWidth, "100%");
  assert.equal(label.props.style.flexShrink, 1);
  view.unmount();
});

test("the native transform/opacity reveal also uses the web-compatible animation driver", () => {
  const view = revealHarness({ platform: "web" });
  view.render();
  assert.ok(view.timings.every((timing) => timing.config.useNativeDriver === false));
  assert.equal(
    view.timings.find(
      (timing) => timing.config.duration === TECHNIQUE_REVEAL_TIMING.ringDurationMs,
    )?.config.delay,
    TECHNIQUE_REVEAL_TIMING.ringDelayMs,
  );
  view.unmount();
});

test("the continuous rounded arc uses the actual score, keeps zero empty and reaches a full circle at 100", () => {
  for (const score of [0, 1, 75, 100]) {
    const view = revealHarness({ reducedMotion: true });
    view.props.score = score;
    view.render();
    const arc = view
      .nodes()
      .find((node) => node.props.testID === "technique-score-progress");
    if (score === 0)
      assert.equal(arc, undefined, "zero cannot draw a rounded cap that implies points");
    else {
      assert.ok(arc);
      assert.equal(arc.props.strokeLinecap, "round");
      assert.equal(arc.props.strokeWidth, 11);
      const circumference = 2 * Math.PI * 145;
      assert.equal(arc.props.strokeDashoffset, circumference * (1 - score / 100));
    }
    assert.equal(
      view.nodes().find((node) => node.type === "Text" && node.props.children === score)
        ?.props.children,
      score,
    );
    assert.equal(
      view.nodes().find((node) => node.props.children === "BREAKAWAY"),
      undefined,
    );
    assert.equal(
      view.nodes().find((node) => node.props.children === "Your analysis is ready"),
      undefined,
    );
    assert.equal(
      view.nodes().find((node) => node.props.children === "Opening your feedback…"),
      undefined,
    );
    view.unmount();
  }
});

test("only SVG arc geometry uses the JS driver; score landing and sparse accents remain native", () => {
  const view = revealHarness();
  view.render();
  const arc = view
    .nodes()
    .find((node) => node.props.testID === "technique-score-progress")!;
  assert.ok(arc);
  const circumference = 2 * Math.PI * 145;
  assert.deepEqual(Array.from(arc.props.strokeDashoffset.outputRange), [
    circumference,
    circumference * 0.25,
  ]);
  const geometry = view.timings.filter(
    (timing) => timing.config.useNativeDriver === false,
  );
  assert.equal(geometry.length, 1);
  assert.equal(geometry[0].config.duration, TECHNIQUE_REVEAL_TIMING.ringDurationMs);
  assert.equal(geometry[0].config.delay, TECHNIQUE_REVEAL_TIMING.ringDelayMs);
  assert.equal(view.timings.filter((timing) => timing.config.useNativeDriver).length, 4);
  const accents = view
    .nodes()
    .filter((node) => node.type === "Path" && node.props.fill === "volt");
  assert.equal(accents.length, 2);
  view.unmount();
});

test("gate accepts a score once per actual operation and fences stale or cancelled operations", () => {
  const gate = createTechniqueScoreRevealGate();
  const review = {
    source: "openai",
    subjective: true,
    label: "AI coaching estimate",
    score: 75,
    confidence: "medium",
    shotStyle: "instep",
    summary: "Synthetic observation",
    limitations: "Synthetic evidence",
    categories: ["body_control", "striking_action", "follow_through"].map((id) => ({
      id,
      score: 75,
      reason: "Synthetic evidence",
      timestampSeconds: 1,
    })),
    improvement: null,
    durationSeconds: 2,
    sampledFrames: 4,
  };
  const stale = gate.begin();
  const current = gate.begin();
  assert.equal(gate.complete(stale, review, 2), null);
  assert.equal(gate.complete(current, review, 2), 75);
  assert.equal(gate.complete(current, review, 2), null);
  const cancelled = gate.begin();
  gate.cancel();
  assert.equal(gate.complete(cancelled, review, 2), null);
  const malformed = gate.begin();
  assert.equal(gate.complete(malformed, { ...review, score: 99 }, 2), null);
  assert.equal(gate.complete(malformed, review, 2), null);
  assert.equal(gate.complete(gate.begin(), { ...review, score: NaN }, 2), null);
});
