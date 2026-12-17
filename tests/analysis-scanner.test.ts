import assert from "node:assert/strict";
import test from "node:test";
import { nativeHookHarness } from "./helpers/nativeHookHarness";
import { getPalette } from "../src/theme/palette";

function setup({ reducedMotion = false, active = true, platform = "ios" } = {}) {
  const listeners = new Set<(state: string) => void>();
  const timings: Array<{ value: Value; config: any }> = [];
  const loops: Array<{ stopped: boolean; child: any }> = [];
  class Value {
    constructor(public current: number) {}
    setValue(value: number) {
      this.current = value;
    }
    interpolate(config: any) {
      return { value: this, ...config };
    }
  }
  const view = nativeHookHarness(
    "src/components/AnalysisScanner.tsx",
    "AnalysisScanner",
    {
      "react-native": {
        Animated: {
          Value,
          View: "Animated.View",
          timing(value: Value, config: any) {
            const record = { value, config };
            timings.push(record);
            return record;
          },
          parallel: (children: any[]) => ({ kind: "parallel", children }),
          sequence: (children: any[]) => ({ kind: "sequence", children }),
          loop(child: any) {
            const record = { stopped: false, child };
            return {
              start: () => loops.push(record),
              stop: () => {
                record.stopped = true;
              },
            };
          },
        },
        View: "View",
        StyleSheet: { create: (styles: any) => styles },
        Easing: {
          linear: "linear",
          cubic: "cubic",
          inOut: (curve: string) => `in-out-${curve}`,
        },
        Platform: { OS: platform },
        AppState: {
          currentState: "active",
          addEventListener(_: string, fn: (state: string) => void) {
            listeners.add(fn);
            return { remove: () => listeners.delete(fn) };
          },
        },
      },
      "expo-image": { Image: "Image" },
      "../../assets/analysis/football-scanner-v1.png": 37,
      "../theme/palette": { getPalette },
    },
  );
  const props = { width: 180, height: 162, reducedMotion, active };
  view.render(props);
  return {
    ...view,
    props,
    loops,
    timings,
    listeners,
    background(state: string) {
      listeners.forEach((fn) => fn(state));
      view.render();
    },
  };
}

test("reference scan uses1.6second cubic legs, directional fading trails and quiet staggered native twinkles", () => {
  const scanner = setup();
  assert.equal(scanner.loops.length, 2);
  const legs = scanner.timings.filter((t) => t.config.duration === 1600);
  assert.deepEqual(
    legs.map((t) => t.config.toValue),
    [0, 1],
  );
  assert.ok(legs.every((t) => t.config.easing === "in-out-cubic"));
  assert.equal(legs[0].value.current, 1, "the reference starts at the lower edge");
  assert.ok(scanner.timings.every((t) => t.config.useNativeDriver));
  assert.equal(
    scanner.nodes().filter((n) => n.props.testID?.startsWith("analysis-scanner-twinkle-"))
      .length,
    2,
  );
  assert.equal(
    scanner.nodes().find((n) => n.props.testID === "analysis-football-scanner")!.props
      .accessibilityElementsHidden,
    true,
  );
  const art = scanner.nodes().find((node) => node.type === "Image")!;
  assert.equal(
    art.props.source,
    37,
    "the bundled GPT image is required as a static asset",
  );
  assert.equal(art.props.contentFit, "contain");
  assert.equal(art.props.style.width, "100%");
  assert.equal(art.props.style.height, "100%");
  assert.equal(
    scanner.nodes().some((node) => ["Svg", "Circle", "Path"].includes(node.type)),
    false,
    "the old hand-drawn subject is removed",
  );
  scanner.unmount();
  assert.ok(scanner.loops.every((loop) => loop.stopped));
  assert.equal(scanner.listeners.size, 0);
});

test("ordinary and finishing rerenders preserve the same scan clock and resized geometry without jumping", () => {
  const scanner = setup();
  const value = scanner.timings.find((t) => t.config.duration === 1600)!.value;
  value.setValue(0.42);
  scanner.render({ ...scanner.props, width: 152, height: 136.8 });
  assert.equal(
    scanner.loops.length,
    2,
    "same active flag across processing/finishing does not restart loops",
  );
  assert.equal(value.current, 0.42);
  scanner.render({ ...scanner.props, active: false });
  assert.ok(scanner.loops.every((loop) => loop.stopped));
  assert.equal(value.current, 0.5, "completed scan settles statically");
  scanner.unmount();
});

test("reduced motion, background and unmount cancel all decorative animation work", () => {
  const reduced = setup({ reducedMotion: true });
  assert.equal(reduced.loops.length, 0);
  assert.equal(reduced.timings.length, 0);
  const line = reduced.nodes().find((n) => n.props.testID === "analysis-scan-line")!;
  assert.equal(line.props.style.transform[0].translateY.value.current, 0.5);
  reduced.unmount();
  const background = setup();
  background.background("inactive");
  assert.ok(background.loops.every((loop) => loop.stopped));
  background.unmount();
  assert.equal(background.listeners.size, 0);
  const change = setup();
  change.props.reducedMotion = true;
  change.render();
  assert.ok(change.loops.every((loop) => loop.stopped));
  assert.equal(change.loops.length, 2);
  change.unmount();
});

test("the web preview uses the compatible JS driver without changing timing or animating the artwork", () => {
  const scanner = setup({ platform: "web" });
  assert.ok(scanner.timings.every((t) => t.config.useNativeDriver === false));
  assert.deepEqual(
    scanner.timings
      .filter((t) => t.config.duration === 1600)
      .map((t) => t.config.toValue),
    [0, 1],
  );
  scanner.unmount();
});
