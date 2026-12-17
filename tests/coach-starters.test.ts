import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { coachPresentation } from "../src/i18n/coachPresentation";

// Render only the actual empty-conversation section, with no native or AI service.
const source = ts.createSourceFile(
  "Coach.tsx",
  readFileSync("src/screens/Coach.tsx", "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
let starter: ts.ConditionalExpression | undefined;
let suggestions: ts.VariableDeclaration | undefined;
function find(node: ts.Node) {
  if (
    ts.isConditionalExpression(node) &&
    node.condition.getText(source) === "!turns.length"
  )
    starter = node;
  if (ts.isVariableDeclaration(node) && node.name.getText(source) === "suggestions")
    suggestions = node;
  ts.forEachChild(node, find);
}
find(source);
assert.ok(starter);
assert.ok(suggestions);
const script = ts.transpileModule(
  `const ${suggestions.getText(source)}; return (${starter.getText(source)});`,
  { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 } },
).outputText;

type Element = { type: string; props: Record<string, any>; children: any[] };
function render(locale: "en" | "es", paused = false, turns: unknown[] = []) {
  const edits: string[] = [];
  const haptics: string[] = [];
  const scope = {
    React: {
      createElement: (type: string, props: object, ...children: any[]) => ({
        type,
        props,
        children: children.flat(),
      }),
    },
    View: "View",
    Text: "Text",
    ScalePressable: "ScalePressable",
    FoxMascot: "FoxMascot",
    Ionicons: "Ionicons",
    ClipboardList: "ClipboardList",
    CalendarDays: "CalendarDays",
    ChevronRight: "ChevronRight",
    styles: {},
    s: {},
    C: {},
    coachPresentation,
    locale,
    paused,
    turns,
    editMessage: (question: string) => edits.push(question),
    haptic: (kind: string) => haptics.push(kind),
  };
  const tree = new Function(...Object.keys(scope), script)(...Object.values(scope));
  const nodes: Element[] = [];
  const walk = (node: any) => {
    if (!node || typeof node !== "object") return;
    nodes.push(node);
    node.children?.forEach(walk);
  };
  walk(tree);
  return { tree, nodes, edits, haptics };
}

test("Coach starter rows fill the composer in either locale and stay hidden during a conversation", () => {
  for (const locale of ["en", "es"] as const) {
    const result = render(locale);
    const rows = result.nodes.filter((node) => node.type === "ScalePressable");
    const labels = [
      "Improve my first touch",
      "Help with today’s training",
      "Prepare for match day",
    ].map((label) =>
      coachPresentation(label as Parameters<typeof coachPresentation>[0], locale),
    );
    assert.deepEqual(
      rows.map((row) => row.props.accessibilityLabel),
      labels,
    );
    assert.deepEqual(result.edits, []);
    rows.forEach((row) => {
      assert.equal(row.props.disabled, false);
      row.props.onPress();
    });
    assert.deepEqual(result.edits, labels);
    assert.deepEqual(result.haptics, ["selection", "selection", "selection"]);
    assert.equal(render(locale, false, [{}]).tree, null);
  }
});

test("Coach welcome fox is modest, decorative and confined to the empty conversation", () => {
  const result = render("en");
  const foxes = result.nodes.filter((node) => node.type === "FoxMascot");
  assert.equal(foxes.length, 1);
  assert.deepEqual(foxes[0].props, { size: 140 });
  const wrapper = result.nodes.find((node) => node.children.includes(foxes[0]));
  assert.equal(wrapper?.props.accessible, false);
  assert.equal(wrapper?.props.accessibilityElementsHidden, true);
  assert.equal(wrapper?.props.importantForAccessibility, "no-hide-descendants");
  assert.ok(
    result.nodes.indexOf(foxes[0]) <
      result.nodes.findIndex((node) => node.props?.accessibilityRole === "header"),
  );
  assert.equal(render("en", false, [{}]).nodes.length, 0);
  assert.deepEqual(result.edits, []);
  assert.deepEqual(result.haptics, []);
});

test("Coach starter rows cannot replace a draft while the existing paused gate is active", () => {
  const result = render("en", true);
  const rows = result.nodes.filter((node) => node.type === "ScalePressable");
  for (const row of rows) {
    assert.equal(row.props.disabled, true);
    assert.deepEqual(row.props.accessibilityState, { disabled: true });
    row.props.onPress();
  }
  assert.deepEqual(result.edits, []);
  assert.deepEqual(result.haptics, []);
});
