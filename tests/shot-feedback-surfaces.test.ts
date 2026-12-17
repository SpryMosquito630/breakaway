import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import ts from "typescript";

function renderComponent(name: string, props: Record<string, unknown>) {
  const filename = path.resolve(`src/components/${name}.tsx`);
  const module = { exports: {} as Record<string, any> };
  const jsx = (type: unknown, props: unknown) => ({ type, props });
  const mocks: Record<string, unknown> = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Text: "Text",
      Pressable: "Pressable",
      StyleSheet: { create: (s: unknown) => s },
    },
    "./ui": { useTheme: () => ({ C: {}, s: {} }), Disclosure: "Disclosure" },
    "../i18n/LocaleProvider": { useLocale: () => ({ locale: "en" }) },
  };
  const code = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  new Function("require", "module", "exports", code)(
    (specifier: string) => mocks[specifier] ?? createRequire(filename)(specifier),
    module,
    module.exports,
  );
  return module.exports[name](props);
}
function nodes(node: any): any[] {
  return !node || typeof node !== "object" || !node.props
    ? []
    : [node, ...[node.props.children].flat(5).flatMap(nodes)];
}
function display(nodes: any[]) {
  return nodes
    .flatMap((n) => [
      n.props.accessibilityLabel,
      n.props.label,
      typeof n.props.children === "string" ? n.props.children : "",
    ])
    .join(" ");
}
const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/shot-review-score-contract.json", import.meta.url),
    "utf8",
  ),
);

test("review moment buttons expose useful prose without timecodes or capture diagnostics and keep exact seeks", () => {
  const review = structuredClone(fixture.success);
  for (const category of review.categories)
    category.reason = "At 0.200s the player is blurry. You keep your body steady.";
  review.improvement.text = "Keep your standing knee soft.";
  const seeks: number[] = [];
  const tree = nodes(
    renderComponent("ShotEvidence", {
      review,
      duration: fixture.duration,
      onSeek: (time: number) => seeks.push(time),
    }),
  );
  assert.doesNotMatch(
    display(tree),
    /seconds|0\.200s|player|blurry|sampled|confidence|uncertain/i,
  );
  assert.match(display(tree), /You keep your body steady/);
  const buttons = tree.filter((n) => n.type === "Pressable");
  buttons.forEach((n) => n.props.onPress());
  assert.deepEqual(
    seeks,
    [
      ...review.categories.map((c: any) => c.timestampSeconds),
      review.improvement.timestampSeconds,
    ].sort((a, b) => a - b),
  );
});

test("body observations omit unsupported rows and capture diagnostics while preserving evidence seeking", () => {
  const seeks: number[] = [];
  const props = {
    association: { frames: [{ timestampSeconds: 0.2, status: "lost" }] },
    time: 0.2,
    regions: [
      { region: "head", observation: null, timestampSeconds: null },
      {
        region: "torso",
        observation: "It was not captured clearly.",
        timestampSeconds: 0.2,
      },
      {
        region: "hips",
        observation: "At 0.200s the player is blurry. You keep your hips level.",
        timestampSeconds: 0.2,
      },
    ],
    onSeek: (time: number) => seeks.push(time),
  };
  const tree = nodes(renderComponent("ShotTargetEvidence", props));
  assert.doesNotMatch(
    display(tree),
    /seconds|0\.200s|player|blur|captur|lost|not visible|confidence/i,
  );
  assert.match(display(tree), /You keep your hips level/);
  tree.filter((n) => n.type === "Pressable").forEach((n) => n.props.onPress());
  assert.deepEqual(seeks, [0.2]);
  assert.equal(
    renderComponent("ShotTargetEvidence", {
      ...props,
      regions: props.regions.slice(0, 2),
    }),
    null,
  );
});
