import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import {
  createTechniqueScoreRevealGate,
  TECHNIQUE_REVEAL_DURATION_MS,
  TECHNIQUE_REVEAL_TIMING,
  TECHNIQUE_REVEAL_READING_HOLD_MS,
  techniqueScoreRevealSchedule,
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
  let stateUpdates = 0;
  class Value {
    listeners = new Map<string, (event: { value: number }) => void>();
    listenerId = 0;
    constructor(public current: number) {}
    setValue(next: number) {
      this.current = next;
      this.listeners.forEach((callback) => callback({ value: next }));
    }
    addListener(callback: (event: { value: number }) => void) {
      const id = String(++this.listenerId);
      this.listeners.set(id, callback);
      return id;
    }
    removeListener(id: string) {
      this.listeners.delete(id);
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
          useState(initial: unknown) {
            const index = cursor++;
            if (!(index in slots)) slots[index] = initial;
            return [
              slots[index],
              (next: unknown) => {
                if (!Object.is(slots[index], next)) stateUpdates++;
                slots[index] = next;
              },
            ];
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
          ScrollView: "ScrollView",
          Text: "Text",
          View: "View",
          StyleSheet: { create: (styles: object) => styles, absoluteFill: {} },
          useWindowDimensions: () => ({ width: 320, height: 568, fontScale: 2 }),
        };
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
        return {
          TECHNIQUE_REVEAL_DURATION_MS,
          TECHNIQUE_REVEAL_TIMING,
          techniqueScoreRevealSchedule,
        };
      if (name.includes("palette"))
        return { getPalette: () => ({ bg: "forest", lime: "volt" }) };
      if (name.includes("typography")) return { systemFontFamily: "System" };
      throw Error(`Unexpected dependency ${name}`);
    },
  });
  let tree: Element;
  const props = {
    score: 75,
    reducedMotion,
    embedded: false,
    onComplete: () => completed++,
  };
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
    stateUpdates: () => stateUpdates,
    number: () =>
      nodes().find((node) => node.props.testID === "technique-score-number")!.props
        .children,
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

test("score reveal auto-completes after build plus one-second hold and exit even without animation callbacks", () => {
  const view = revealHarness();
  view.render();
  assert.equal(view.timers.size, 1);
  assert.equal(TECHNIQUE_REVEAL_DURATION_MS, 6500);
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

test("score counts with the base arc before one neon sweep, then holds before exiting", () => {
  const view = revealHarness();
  view.render();
  assert.deepEqual(
    view.timings.map(({ config }) => [config.delay, config.duration]),
    [
      [0, 220],
      [200, 3200],
      [3600, 1000],
      [0, 200],
      [4500, 800],
      [6300, 200],
    ],
  );
  const settledAt = Math.max(
    TECHNIQUE_REVEAL_TIMING.sweepDelayMs + TECHNIQUE_REVEAL_TIMING.sweepDurationMs,
    TECHNIQUE_REVEAL_TIMING.accentsDelayMs + TECHNIQUE_REVEAL_TIMING.accentsDurationMs,
  );
  const exitAt = TECHNIQUE_REVEAL_DURATION_MS - TECHNIQUE_REVEAL_TIMING.exitDurationMs;
  assert.equal(
    exitAt - settledAt,
    TECHNIQUE_REVEAL_READING_HOLD_MS,
    "final score holds for exactly one second",
  );
  view.advance(5300);
  assert.equal(view.completed(), 0);
  view.unmount();
});

test("system back and accessibility escape each dismiss once without a later timer callback", () => {
  for (const handler of ["back", "escape"]) {
    const view = revealHarness();
    view.render();
    const nodes = view.nodes();
    const dismiss =
      handler === "back"
        ? nodes.find((node) => node.type === "Modal")!.props.onRequestClose
        : nodes.find((node) => node.props.onAccessibilityEscape)!.props
            .onAccessibilityEscape;
    dismiss();
    dismiss();
    const ring = view.timings.find(
      ({ config }) => config.duration === TECHNIQUE_REVEAL_TIMING.ringDurationMs,
    )!.value;
    const updates = view.stateUpdates();
    ring.setValue(0.8);
    assert.equal(
      view.stateUpdates(),
      updates,
      "dismissed counters ignore further frames",
    );
    view.advance(TECHNIQUE_REVEAL_DURATION_MS);
    assert.equal(view.completed(), 1);
    view.unmount();
    assert.equal(ring.listeners.size, 0);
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
      (node) => node.props.accessibilityLabel === "Puntuación de técnica: 0 de 100.",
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
  assert.deepEqual(view.announcements, ["Puntuación de técnica: 0 de 100."]);
  assert.ok(
    nodes.some((node) => node.type === "ScrollView"),
    "large text has scroll recovery",
  );
  assert.equal(
    nodes.some((node) => node.props.accessibilityRole === "button"),
    false,
  );
  assert.equal(
    nodes.some((node) => node.props.children === "Estimación de IA"),
    false,
  );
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

test("only the two SVG arc passes use the JS driver; score landing and sparse accents remain native", () => {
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
  assert.equal(geometry.length, 2);
  assert.equal(geometry[0].config.duration, TECHNIQUE_REVEAL_TIMING.ringDurationMs);
  assert.equal(geometry[0].config.delay, TECHNIQUE_REVEAL_TIMING.ringDelayMs);
  assert.equal(geometry[1].config.duration, TECHNIQUE_REVEAL_TIMING.sweepDurationMs);
  assert.equal(geometry[1].config.delay, TECHNIQUE_REVEAL_TIMING.sweepDelayMs);
  assert.equal(view.timings.filter((timing) => timing.config.useNativeDriver).length, 4);
  const accents = view
    .nodes()
    .filter((node) => node.type === "Path" && node.props.fill === "volt");
  assert.equal(accents.length, 2);
  view.unmount();
});

test("the visible number follows the base arc's exact progress, rounds, and never overshoots or regresses", () => {
  for (const score of [0, 1, 25, 82, 100]) {
    const view = revealHarness();
    view.props.score = score;
    view.render();
    assert.equal(view.number(), 0);
    const ring = view.timings.find(
      ({ config }) => config.duration === TECHNIQUE_REVEAL_TIMING.ringDurationMs,
    )!.value;
    if (score > 0) {
      const arc = view
        .nodes()
        .find((node) => node.props.testID === "technique-score-progress")!;
      assert.equal(arc.props.strokeDashoffset.value, ring);
      assert.equal(arc.props.strokeDashoffset.extrapolate, "clamp");
    }
    let previous = 0;
    for (const progress of [-0.1, 0, 0.125, 0.5, 0.501, 0.75, 0.25, 1, 1.2]) {
      ring.setValue(progress);
      view.render();
      previous = Math.max(
        previous,
        Math.round(score * Math.min(1, Math.max(0, progress))),
      );
      assert.equal(view.number(), previous);
    }
    assert.equal(view.number(), score);
    const updates = view.stateUpdates();
    ring.setValue(1);
    ring.setValue(NaN);
    view.render();
    assert.equal(
      view.stateUpdates(),
      updates,
      "unchanged integers do not schedule React updates",
    );
    assert.equal(
      view.timings.length,
      score === 0 ? 5 : 6,
      "counter rerenders never restart the sequence",
    );
    view.unmount();
  }
});

test("the neon sweep starts after the base fill and stays bounded by the earned arc", () => {
  for (const score of [0, 25, 82, 100]) {
    const view = revealHarness();
    view.props.score = score;
    view.render();
    const sweep = view
      .nodes()
      .find((node) => node.props.testID === "technique-score-sweep");
    if (score === 0) assert.equal(sweep, undefined);
    else {
      assert.ok(sweep);
      const circumference = 2 * Math.PI * 145;
      assert.deepEqual(Array.from(sweep.props.strokeDashoffset.outputRange), [
        circumference,
        circumference * (1 - score / 100),
      ]);
      assert.equal(sweep.props.strokeDashoffset.extrapolate, "clamp");
      assert.equal(
        sweep.props.opacity.outputRange[0],
        0,
        "no bright cap appears before the sweep",
      );
      const core = view
        .nodes()
        .find((node) => node.props.testID === "technique-score-sweep-core")!;
      assert.equal(core.props.stroke, "#F4FFD9");
      assert.equal(core.props.strokeDashoffset.value, sweep.props.strokeDashoffset.value);
    }
    view.unmount();
  }
  assert.ok(
    TECHNIQUE_REVEAL_TIMING.sweepDelayMs >
      TECHNIQUE_REVEAL_TIMING.ringDelayMs + TECHNIQUE_REVEAL_TIMING.ringDurationMs,
  );
});

test("unmount and a reduced-motion change remove the count listener and fence queued frames", () => {
  for (const changePreference of [false, true]) {
    const view = revealHarness();
    view.render();
    const ring = view.timings.find(
      ({ config }) => config.duration === TECHNIQUE_REVEAL_TIMING.ringDurationMs,
    )!.value;
    assert.equal(ring.listeners.size, 1);
    const queued = [...ring.listeners.values()][0];
    ring.setValue(0.5);
    view.render();
    assert.equal(view.number(), 38);
    if (changePreference) {
      view.props.reducedMotion = true;
      view.render();
      assert.equal(view.number(), 75);
      assert.equal(
        view.nodes().find((node) => node.props.testID === "technique-score-sweep"),
        undefined,
      );
    } else view.unmount();
    assert.equal(ring.listeners.size, 0);
    const updates = view.stateUpdates();
    queued({ value: 1 });
    assert.equal(view.stateUpdates(), updates);
    assert.equal(view.animations[0].stopped, true);
    view.unmount();
  }
});

test("ambient glow builds from the same arc and pulses once with the sweep; reduced motion stays static", () => {
  for (const reducedMotion of [false, true]) {
    const view = revealHarness({ reducedMotion });
    view.render();
    const glow = view
      .nodes()
      .find((node) => node.props.testID === "technique-score-ambient")!;
    const pulse = view
      .nodes()
      .find((node) => node.props.testID === "technique-score-ambient-pulse")!;
    if (reducedMotion) {
      assert.equal(glow.props.style.opacity, 0.45);
      assert.equal(pulse.props.style.transform[0].scale, 1);
      assert.equal(pulse.props.style.opacity, 1);
    } else {
      const [ring, sweep] = view.timings.filter(({ config }) => !config.useNativeDriver);
      assert.equal(glow.props.style.opacity.value, ring.value);
      assert.equal(pulse.props.style.transform[0].scale.value, sweep.value);
      assert.deepEqual(
        Array.from(pulse.props.style.transform[0].scale.outputRange),
        [1, 1.06, 1],
      );
    }
    view.unmount();
  }
});

test("glow and sparks use the full-screen background, outside the padded scrolling content", () => {
  const view = revealHarness();
  view.render();
  const screen = view.nodes().find((node) => node.props.accessibilityViewIsModal)!;
  const children = [screen.props.children].flat(2) as Element[];
  const canvas = children.find(
    (node) => node?.props?.testID === "technique-score-effects",
  )!;
  const scroll = children.find((node) => node?.type === "ScrollView")!;
  assert.ok(children.indexOf(canvas) < children.indexOf(scroll));
  assert.equal(canvas.props.pointerEvents, "none");
  assert.equal(canvas.props.accessibilityElementsHidden, true);
  assert.equal(canvas.props.importantForAccessibility, "no-hide-descendants");
  assert.equal(canvas.props.style.position, "absolute");
  for (const edge of ["top", "right", "bottom", "left"])
    assert.equal(canvas.props.style[edge], 0);
  assert.equal(canvas.props.style.overflow, "hidden");
  assert.equal(
    view.nodes(scroll).find((node) => node.props.testID === "technique-score-ambient"),
    undefined,
  );
  const glow = view
    .nodes(canvas)
    .find((node) => node.props.testID === "technique-score-ambient")!;
  assert.equal(glow.props.style.left + glow.props.style.width / 2, 160);
  assert.equal(glow.props.style.top + glow.props.style.height / 2, 568 * 0.47);
  assert.ok(
    glow.props.style.left < 0,
    "glow can extend beyond content padding to the screen edge",
  );
  view.unmount();
});

test("six decorative sparks move outward once with the finite settle animation and disappear", () => {
  for (const reducedMotion of [false, true]) {
    const view = revealHarness({ reducedMotion });
    view.render();
    const sparks = view
      .nodes()
      .filter((node) => node.props.testID?.startsWith("technique-score-spark-"));
    assert.equal(sparks.length, reducedMotion ? 0 : 6);
    if (!reducedMotion) {
      const settle = view.timings.find(
        ({ config }) => config.duration === TECHNIQUE_REVEAL_TIMING.accentsDurationMs,
      )!;
      assert.equal(settle.config.useNativeDriver, true);
      for (const spark of sparks) {
        const style = spark.props.style;
        assert.equal(style.opacity.value, settle.value);
        assert.deepEqual(Array.from(style.opacity.outputRange), [0, 0.8, 0.65, 0]);
        assert.equal(style.backgroundColor, "volt");
        assert.ok(style.width <= 3 && style.height < 7);
        const x = style.transform[0].translateX;
        const y = style.transform[1].translateY;
        assert.equal(x.value, settle.value);
        assert.equal(y.value, settle.value);
        assert.ok(Math.abs(x.outputRange[1]) > Math.abs(x.outputRange[0]));
        assert.ok(
          Math.abs(y.outputRange[1]) < 100,
          "sparks stay beside the medallion, away from title and footer",
        );
      }
      assert.equal(
        view.timings.length,
        6,
        "sparks reuse the sequence without an extra timer or loop",
      );
    }
    view.unmount();
    assert.ok(view.animations.every((animation) => animation.stopped));
  }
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

test("embedded reveal shares its parent surface and preserves the exact score deadline and accessibility", () => {
  const view = revealHarness({ reducedMotion: true });
  view.props.embedded = true;
  view.render();
  assert.equal(
    view.nodes().some((node) => node.type === "Modal"),
    false,
  );
  assert.equal(view.announcements.length, 1);
  view.advance(techniqueScoreRevealSchedule(true).durationMs - 1);
  assert.equal(view.completed(), 0);
  view.advance(1);
  assert.equal(view.completed(), 1);
  view.unmount();
  assert.equal(view.timers.size, 0);
});

test("reduced motion holds one second after its short visual build, then exits without waiting for the full ring timeline", () => {
  const view = revealHarness({ reducedMotion: true });
  view.render();
  const schedule = techniqueScoreRevealSchedule(true);
  assert.equal(schedule.buildEndMs, 220);
  assert.equal(schedule.exitStartMs, 1220);
  assert.equal(schedule.durationMs, 1420);
  const exit = view.timings.at(-1)!;
  assert.equal(exit.config.delay, schedule.exitStartMs);
  assert.equal(exit.config.duration, 200);
  view.advance(schedule.durationMs - 1);
  assert.equal(view.completed(), 0);
  view.advance(1);
  assert.equal(view.completed(), 1);
  view.unmount();
  assert.equal(view.timers.size, 0);
});

test("a motion-preference change replaces its deadline once; ordinary rerenders cannot extend the reading beat", () => {
  const view = revealHarness();
  view.render();
  view.advance(2000);
  view.props.reducedMotion = true;
  view.render();
  assert.equal(view.timers.size, 1);
  assert.equal(view.animations[0].stopped, true);
  view.advance(1000);
  view.render();
  assert.equal(view.timers.size, 1);
  view.advance(techniqueScoreRevealSchedule(true).durationMs - 1000 - 1);
  assert.equal(view.completed(), 0);
  view.advance(1);
  assert.equal(view.completed(), 1);
  view.advance(TECHNIQUE_REVEAL_DURATION_MS);
  assert.equal(view.completed(), 1);
  view.unmount();
});

test("manual navigation remains immediate across a motion change and unmount fences late deadlines", () => {
  const view = revealHarness();
  view.render();
  view
    .nodes()
    .find((node) => node.props.onAccessibilityEscape)!
    .props.onAccessibilityEscape();
  assert.equal(view.completed(), 1);
  view.props.reducedMotion = true;
  view.render();
  assert.equal(view.timers.size, 0, "a dismissed reveal never rearms its deadline");
  view.advance(TECHNIQUE_REVEAL_DURATION_MS);
  assert.equal(view.completed(), 1);
  view.unmount();
  const reduced = revealHarness({ reducedMotion: true });
  reduced.render();
  reduced.advance(500);
  reduced.props.reducedMotion = false;
  reduced.render();
  assert.equal(reduced.timers.size, 1);
  reduced.unmount();
  reduced.advance(TECHNIQUE_REVEAL_DURATION_MS);
  assert.equal(reduced.completed(), 0);
  assert.equal(reduced.timers.size, 0);
});
