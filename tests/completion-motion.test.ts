import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import {
  COMPLETION_TIMING,
  formatRollingValue,
  rollingCharacterWidthUnits,
  rollingDigitPlan,
  rollingTextWidthUnits,
  type RollingFormat,
} from "../src/domain/completionMotion";

const reference = JSON.parse(
  readFileSync("tests/fixtures/completion/sereno-motion.json", "utf8"),
);
function source(path: string) {
  return ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
}
function extracted(path: string, name: string, scope: Record<string, unknown>) {
  const file = source(path);
  const declaration = file.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === name,
  )!;
  const code = ts.transpileModule(declaration.getText(file).replace(/^export /, ""), {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return new Function(...Object.keys(scope), `${code}; return ${name}`)(
    ...Object.values(scope),
  );
}
const styles = new Proxy({}, { get: (_target, name) => String(name) });
function nodes() {
  const all: any[] = [];
  return {
    all,
    React: {
      Fragment: "Fragment",
      createElement: (type: unknown, props: any, ...children: unknown[]) => {
        const node = { type, props, children };
        all.push(node);
        return node;
      },
    },
  };
}
const layout = {
  narrow: false,
  stacked: false,
  cardWidth: 100,
  fontSize: 22,
  labelLineHeight: 14,
  capHeight: 24,
  cardHeight: 96,
  fontScale: 1,
};
function statHarness(index: number, extra: object = {}) {
  const tree = nodes();
  const calls: unknown[] = [];
  const clock = {
    interpolate: (config: unknown) => {
      calls.push(config);
      return config;
    },
  };
  const stat = extracted(
    "src/components/completion/PracticeCompletionStat.tsx",
    "PracticeCompletionStat",
    {
      React: tree.React,
      styles,
      Animated: { View: "AnimatedView" },
      View: "View",
      Text: "Text",
      COMPLETION_TIMING,
      formatRollingValue,
      rollingTextWidthUnits,
      interpolate: (clock: any, inputRange: number[], outputRange: unknown[]) =>
        clock.interpolate({ inputRange, outputRange, extrapolate: "clamp" }),
      RollingDigits: "RollingDigits",
      CompletionStatIcon: "Icon",
      CompletionStatSpark: "Spark",
    },
  );
  stat({
    label: "XP",
    value: 42,
    icon: "flash",
    clock,
    index,
    still: false,
    palette: {},
    layout: { ...layout, ...extra },
  });
  return { ...tree, calls };
}

test("completion clock and all digit/carry samples match the pinned Sereno source", () => {
  assert.deepEqual(COMPLETION_TIMING, reference.timing);
  for (const sample of reference.digits)
    assert.deepEqual(rollingDigitPlan(sample.value, sample.format), sample.expected);
  const clock = rollingDigitPlan(3605, "time");
  assert.equal(clock.columns.at(-2)?.radix, 6);
  for (const column of clock.columns)
    if (column.positions) {
      assert.equal(column.positions.length, 37);
      assert.ok(
        column.positions.every(
          (position, index, values) => index === 0 || position >= values[index - 1],
        ),
      );
    }
});

test("all three actual card/icon/capsule/halo/shine/spark keyframe plans match Sereno", () => {
  for (let index = 0; index < 3; index++) {
    const actual = statHarness(index);
    assert.deepEqual(actual.calls, reference.statPlans[index]);
    const digits = actual.all.find((node) => node.type === "RollingDigits");
    assert.equal(digits.props.start, 500 + index * 650);
    assert.equal(digits.props.duration, 580);
  }
});

test("the actual 32-piece confetti matches Sereno paths, stars, fade and staggered end times", () => {
  const tree = nodes(),
    calls: unknown[] = [];
  const file = source("src/components/completion/CompletionConfetti.tsx");
  const statement = file.statements.find(
    (node): node is ts.VariableStatement =>
      ts.isVariableStatement(node) &&
      node.declarationList.declarations[0].name.getText(file) === "PIECES",
  )!;
  const pieces = new Function(
    `return (${statement.declarationList.declarations[0].initializer!.getText(file)})`,
  )();
  const component = extracted(
    "src/components/completion/CompletionConfetti.tsx",
    "CompletionConfetti",
    {
      React: tree.React,
      Animated: { View: "AnimatedView" },
      View: "View",
      useState: () => [300, () => {}],
      HEIGHT: 320,
      PIECES: pieces,
      CompletionStatSpark: "Spark",
    },
  );
  const clock = {
    interpolate: (config: unknown) => {
      calls.push(config);
      return config;
    },
  };
  component({ clock, still: false, colors: ["gold", "lime", "teal", "forest"] });
  assert.deepEqual(calls, reference.confetti);
  assert.equal(
    tree.all.filter((node) => node.props?.testID === "completion-confetti-piece").length,
    32,
  );
  assert.equal(tree.all.filter((node) => node.type === "Spark").length, 6);
  tree.all.length = 0;
  assert.equal(component({ clock, still: true, colors: [] }), null);
});

test("native digit columns use two bounded modulo strips, with a 12-row seconds-tens column", () => {
  const tree = nodes(),
    interpolation: any[] = [];
  const component = extracted(
    "src/components/completion/RollingDigits.tsx",
    "DigitColumn",
    {
      React: tree.React,
      styles,
      View: "View",
      Text: "Text",
      useMemo: (create: () => unknown) => create(),
      Animated: {
        View: "AnimatedView",
        modulo: (value: unknown, radix: number) => ({ value, radix }),
        multiply: (value: unknown, scale: number) => ({ value, scale }),
      },
    },
  );
  for (const radix of [10, 6]) {
    tree.all.length = 0;
    const positions = Array.from({ length: 37 }, (_, index) => index);
    component({
      column: { character: "5", radix, positions },
      clock: {
        interpolate: (config: unknown) => {
          interpolation.push(config);
          return config;
        },
      },
      start: 500,
      duration: 580,
      fontSize: 22,
      lineHeight: 29,
      scaledLineHeight: 35,
      digitWidth: 14,
      color: "lime",
      index: 0,
    });
    assert.equal(tree.all.filter((node) => node.type === "Text").length, radix * 2);
    const transform = tree.all.find((node) => node.type === "AnimatedView").props.style
      .transform[0].translateY;
    assert.equal(transform.scale, -35);
    assert.equal(transform.value.radix, radix);
    assert.equal(interpolation.at(-1).inputRange[0], 500);
    assert.equal(interpolation.at(-1).inputRange.at(-1), 1080);
  }
});

test("monospace separators fit actual glyphs and the drill denominator stays static", () => {
  assert.ok(rollingCharacterWidthUnits(":") >= 0.6);
  assert.ok(rollingCharacterWidthUnits("/") >= 0.6);
  const tree = nodes();
  const render = extracted(
    "src/components/completion/RollingDigits.tsx",
    "RollingDigits",
    {
      React: tree.React,
      styles,
      View: "View",
      Text: "Text",
      DigitColumn: "DigitColumn",
      useMemo: (create: () => unknown) => create(),
      rollingDigitPlan,
      rollingCharacterWidthUnits,
      rollingTextWidthUnits,
    },
  );
  render({
    value: 3599,
    format: "time" as RollingFormat,
    clock: {},
    color: "lime",
    fontSize: 22,
    maxWidth: 500,
  });
  const colon = tree.all.find((node) => node.props?.testID === "rolling-separator-2");
  assert.ok(colon.props.style[1].width >= 22 * 0.6);
  tree.all.length = 0;
  render({ value: 3, suffix: "/5", clock: {}, color: "lime" });
  assert.equal(tree.all.filter((node) => node.type === "DigitColumn").length, 1);
  assert.deepEqual(
    tree.all.find((node) => node.props?.testID === "rolling-static-suffix").children,
    ["/5"],
  );
});

test("stacked cards retain their own layout height instead of collapsing onto each other", () => {
  const actual = statHarness(0, { stacked: true, cardHeight: 120 });
  const card = actual.all.find((node) => node.props?.testID === "completion-stat-0");
  assert.deepEqual(card.props.style[1], {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: "auto",
    width: "100%",
    height: 120,
    minHeight: 120,
  });
  const responsive = extracted(
    "src/components/completion/PracticeCompletionStat.tsx",
    "completionStatLayout",
    {},
  );
  assert.equal(responsive(320, 1.2).stacked, true);
  assert.equal(responsive(390, 1).stacked, false);
  assert.ok(responsive(320, 3.57).cardHeight > 96);
});
