import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import {
  FOX_CELEBRATION_DURATION,
  FOX_MOTION,
  FOX_TRACKS,
  foxPose,
} from "../src/domain/foxMotion";

function extracted(name: string, scope: Record<string, unknown>) {
  const path = "src/components/FoxMascot.tsx";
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

test("captain motion anticipates, hops, raises both paws, swishes the tail and lands inside the existing completion timeline", () => {
  assert.equal(FOX_CELEBRATION_DURATION, 2800);
  assert.ok(foxPose(FOX_TRACKS.body, 336)[0] > 0);
  assert.ok(foxPose(FOX_TRACKS.body, 1120)[0] < -40);
  assert.ok(foxPose(FOX_TRACKS.armLeft, 840)[0] > 110);
  assert.ok(foxPose(FOX_TRACKS.armRight, 1260)[0] < -25);
  assert.ok(foxPose(FOX_TRACKS.tail, 1484)[0] < 0);
  assert.ok(foxPose(FOX_TRACKS.tail, 1960)[0] > 0);
  assert.deepEqual(foxPose(FOX_TRACKS.body, 3200), [0, 1, 1]);
  assert.deepEqual(foxPose(FOX_TRACKS.eyes, 3200), [1]);
  assert.deepEqual(foxPose(FOX_TRACKS.blink, 3200), [0]);
});

test("all native interpolation plans are bounded and finite, with separate articulated pivots", () => {
  for (const plan of Object.values(FOX_MOTION)) {
    assert.equal(plan.inputRange[0], 0);
    assert.equal(plan.inputRange.at(-1), 2800);
    assert.ok(
      plan.inputRange.every(
        (time, index, values) => index === 0 || time > values[index - 1],
      ),
    );
    for (const values of Object.values(plan.channels)) {
      assert.equal(values!.length, plan.inputRange.length);
      assert.ok(values!.every(Number.isFinite));
    }
  }
  assert.notDeepEqual(FOX_MOTION.armLeft.origin, FOX_MOTION.armRight.origin);
  assert.notDeepEqual(FOX_MOTION.tail.origin, FOX_MOTION.head.origin);
});

test("native part transforms scale travel to display size and rotate around the actual shoulder", () => {
  const partStyle = extracted("partStyle", { FOX_MOTION });
  const clock = { interpolate: (config: unknown) => config };
  const body = partStyle("body", 200, clock);
  const jump = body.transform.find(
    (value: any) => typeof value.translateY === "object",
  ).translateY;
  assert.ok(Math.min(...jump.outputRange) > -17);
  assert.ok(Math.min(...jump.outputRange) < -16);
  const arm = partStyle("armLeft", 600, clock);
  assert.deepEqual(arm.transform.slice(0, 2), [{ translateX: -64 }, { translateY: 54 }]);
  assert.deepEqual(arm.transform.slice(-2), [{ translateX: 64 }, { translateY: -54 }]);
  assert.ok(arm.transform.some((value: any) => value.rotate));
  assert.ok(Object.keys(arm).every((name) => name === "transform" || name === "opacity"));
});

test("default and reduced-motion foxes are static and decorative; animated parts share only the supplied owner clock", () => {
  const nodes: any[] = [],
    calls: unknown[] = [];
  const fox = extracted("FoxMascot", {
    React: {
      createElement: (type: unknown, props: any, ...children: unknown[]) => {
        const node = { type, props: props ?? {}, children };
        nodes.push(node);
        return node;
      },
    },
    useMemo: (create: () => unknown) => create(),
    View: "View",
    Animated: { View: "AnimatedView" },
    Artwork: "Artwork",
    styles: { layer: "absolute-fill" },
    FOX_MOTION,
    partStyle: (name: string, size: number, clock: unknown) => {
      calls.push(clock);
      return { name, size };
    },
  });
  fox({ size: 140 });
  assert.equal(calls.length, 0);
  const root = nodes.find((node) => node.props.testID === "fox-mascot");
  assert.equal(root.props.accessible, false);
  assert.equal(root.props.pointerEvents, "none");
  assert.equal(root.props.style.width, 140);
  assert.equal(
    nodes.find((node) => node.props.testID === "fox-blink").props.style[1].opacity,
    0,
  );
  const clock = {};
  fox({ size: 220, clock, still: true });
  assert.equal(calls.length, 0);
  fox({ size: 220, clock, still: false });
  assert.equal(calls.length, Object.keys(FOX_MOTION).length);
  assert.ok(calls.every((value) => value === clock));
});
