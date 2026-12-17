import test from "node:test";
import assert from "node:assert/strict";
import { nativeHookHarness } from "./helpers/nativeHookHarness";
import { analysisProgressCopy } from "../src/i18n/analysisProgress";
import { getPalette } from "../src/theme/palette";
import type { AnalysisProgressState } from "../src/domain/analysisProgress";

function setup({
  reducedMotion = false,
  shown = true,
  locale = "en",
  phase = "processing",
  outer = false,
} = {}) {
  const frames = new Map<number, () => void>();
  let frameId = 0;
  const listeners = new Set<(state: string) => void>();
  const animations: Array<{ stopped: boolean }> = [];
  const acknowledgements: number[] = [];
  class Value {
    constructor(public value: number) {}
    setValue(next: number) {
      this.value = next;
    }
    interpolate(config: unknown) {
      return { value: this, config };
    }
  }
  const deps = {
    "react-native": {
      Animated: {
        Value,
        View: "Animated.View",
        timing: (_: unknown, config: unknown) => config,
        sequence: (children: unknown[]) => children,
        loop: () => {
          const record = { stopped: false };
          return {
            start: () => animations.push(record),
            stop: () => {
              record.stopped = true;
            },
          };
        },
      },
      AccessibilityInfo: { announceForAccessibility() {} },
      Easing: { quad: "quad", linear: "linear", inOut: (x: any) => x },
      AppState: {
        currentState: "active",
        addEventListener: (_: string, fn: (s: string) => void) => {
          listeners.add(fn);
          return { remove: () => listeners.delete(fn) };
        },
      },
      Modal: "Modal",
      Pressable: "Pressable",
      ScrollView: "ScrollView",
      Text: "Text",
      View: "View",
      StyleSheet: {
        create: (x: any) => x,
        absoluteFill: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
      },
      Platform: { OS: "ios" },
      useWindowDimensions: () => ({ width: 320, height: 568, fontScale: 1.3 }),
    },
    "expo-video": { VideoView: "VideoView" },
    "lucide-react-native": { Check: "Check" },
    "react-native-safe-area-context": {
      SafeAreaProvider: "SafeAreaProvider",
      useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
    },
    "react-native-svg": {
      __esModule: true,
      default: "Svg",
      Defs: "Defs",
      RadialGradient: "RadialGradient",
      Rect: "Rect",
      Stop: "Stop",
    },
    "../i18n/LocaleProvider": { useLocale: () => ({ locale }) },
    "../i18n/analysisProgress": { analysisProgressCopy },
    "../theme/palette": { getPalette },
    "./TechniqueScoreReveal": { TechniqueScoreReveal: "TechniqueScoreReveal" },
    "./AnalysisScanner": { AnalysisScanner: "AnalysisScanner" },
  };
  const view = nativeHookHarness(
    "src/components/AnalysisProcessing.tsx",
    outer ? "AnalysisProcessing" : "ProcessingContent",
    deps,
    {
      requestAnimationFrame: (fn: () => void) => {
        const id = ++frameId;
        frames.set(id, fn);
        return id;
      },
      cancelAnimationFrame: (id: number) => frames.delete(id),
    },
  );
  const state: AnalysisProgressState = {
    ticket: 1,
    phase: phase as AnalysisProgressState["phase"],
    percent: phase === "complete" ? 100 : 64,
    videoReady: true,
    stage: phase === "complete" || phase === "finishing" ? "feedback" : "checking",
    score: 75,
  };
  let cancelled = 0;
  const props = {
    state,
    reducedMotion,
    shown,
    onPresented: (ticket: number) => acknowledgements.push(ticket),
    onCancel: () => cancelled++,
    onRevealComplete() {},
  };
  view.render(props);
  return {
    ...view,
    props,
    frames,
    animations,
    acknowledgements,
    listeners,
    cancelled: () => cancelled,
    frame() {
      const pending = [...frames];
      frames.clear();
      pending.forEach(([, fn]) => fn());
    },
    background(next: string) {
      listeners.forEach((fn) => fn(next));
      view.render();
    },
  };
}
test("compact football scanner presents one current stage and modest shared accessible progress", () => {
  const app = setup();
  const scanner = app.nodes().find((n) => n.type === "AnalysisScanner")!;
  assert.ok(scanner);
  assert.equal(scanner.props.active, true);
  assert.ok(scanner.props.width <= 192 && scanner.props.height <= 173);
  assert.equal(
    app.nodes().some((n) => n.type === "VideoView"),
    false,
  );
  assert.equal(
    app.nodes().filter((n) => n.props.children === "Checking technique").length,
    1,
  );
  const progress = app.nodes().find((n) => n.props.testID === "analysis-progress")!;
  assert.equal(progress.props.accessibilityValue.now, 64);
  assert.equal(progress.props.accessibilityValue.text, "Estimated progress: 64%.");
  const reading = app
    .nodes()
    .find((n) => Array.isArray(n.props.children) && n.props.children[1] === "%")!;
  assert.ok(reading.props.style.fontSize <= 16);
  app.props.state = { ...app.props.state, phase: "finishing", stage: "feedback" };
  app.render();
  assert.equal(
    app.nodes().find((n) => n.type === "AnalysisScanner")!.props.active,
    true,
    "finishing keeps the same decorative scan running",
  );
  assert.ok(app.nodes().some((n) => n.props.children === "Preparing feedback"));
  app.background("background");
  assert.equal(
    app.nodes().find((n) => n.type === "AnalysisScanner")!.props.active,
    false,
  );
  app.unmount();
  assert.equal(app.listeners.size, 0);
});
test("100 acknowledgement needs completed layout, visible modal and two frames; background/unmount cancel queued frames", () => {
  const app = setup({ phase: "complete", shown: false });
  const progress = app.nodes().find((n) => n.props.testID === "analysis-progress")!;
  progress.props.onLayout();
  app.render();
  assert.equal(app.frames.size, 0);
  app.props.shown = true;
  app.render();
  assert.equal(app.acknowledgements.length, 0);
  app.frame();
  assert.equal(app.acknowledgements.length, 0);
  app.frame();
  assert.deepEqual(app.acknowledgements, [1]);
  app.unmount();
  const background = setup({ phase: "complete" });
  background
    .nodes()
    .find((n) => n.props.testID === "analysis-progress")!
    .props.onLayout();
  background.render();
  background.frame();
  background.background("inactive");
  background.frame();
  assert.deepEqual(background.acknowledgements, []);
  background.unmount();
  assert.equal(background.frames.size, 0);
});
test("processing has no extraAnalyze title or visibleCancel, while nativeback and accessibilityescape still cancel", () => {
  const app = setup({ reducedMotion: true, phase: "complete", locale: "es" });
  assert.ok(app.nodes().some((n) => n.type === "ScrollView"));
  assert.ok(app.nodes().some((n) => n.props.children === "Análisis completo"));
  assert.equal(
    app
      .nodes()
      .some(
        (n) =>
          n.type === "Pressable" ||
          n.props.children === "Analizar" ||
          n.props.children === "Cancelar",
      ),
    false,
  );
  app
    .nodes()
    .find((n) => n.props.onAccessibilityEscape)!
    .props.onAccessibilityEscape();
  assert.equal(app.cancelled(), 1);
  app.unmount();
  const native = setup({ outer: true });
  native
    .nodes()
    .find((n) => n.type === "Modal")!
    .props.onRequestClose();
  assert.equal(native.cancelled(), 1);
  native.unmount();
});

test("reveal completion hides the retained over-full-screen host without exposing a white backdrop", () => {
  for (const reducedMotion of [false, true]) {
    const app = setup({ outer: true, phase: "reveal", reducedMotion });
    const modal = () => app.nodes().find((node) => node.type === "Modal")!;
    assert.equal(modal().props.visible, true);
    assert.equal(modal().props.transparent, true);
    assert.equal(modal().props.presentationStyle, "overFullScreen");
    const backdrop = app.nodes().find((node) => node.type === "SafeAreaProvider")!;
    assert.equal(backdrop.props.style.backgroundColor, "#07110B");
    const revealed = app.nodes().find((node) => node.type === "TechniqueScoreReveal")!;
    const completed: number[] = [];
    app.props.onRevealComplete = () => completed.push(1);
    app.render();
    app
      .nodes()
      .find((node) => node.type === "TechniqueScoreReveal")!
      .props.onComplete();
    assert.equal(completed.length, 1);
    const next = { ...app.props.state, ticket: 2, phase: "processing" };
    (app.props as { state: AnalysisProgressState | null }).state = null;
    app.render();
    assert.equal(modal().props.visible, false);
    assert.equal(
      app.nodes().find((node) => node.type === "TechniqueScoreReveal")!.props.score,
      revealed.props.score,
      "content stays attached while iOS dismisses the host",
    );
    // Android/web do not emit onDismiss; another run must still work immediately.
    app.props.state = next as AnalysisProgressState;
    app.render();
    assert.equal(modal().props.visible, true);
    assert.equal(
      app.nodes().some((node) => node.type === "TechniqueScoreReveal"),
      false,
    );
    app.unmount();
  }
});
