import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { practiceFlowCopy } from "../src/i18n/practiceFlow";

type Element = { type: string; props: Record<string, any>; children: unknown[] };
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("type" in node)) return [];
  const element = node as Element;
  return [element, ...element.children.flatMap(elements)];
}
function component(path: string, name: string, scope: Record<string, unknown>) {
  const file = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const declaration = file.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === name,
  );
  assert.ok(declaration);
  const script = ts.transpileModule(declaration.getText(file).replace(/^export /, ""), {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return new Function(...Object.keys(scope), `${script}; return ${name};`)(
    ...Object.values(scope),
  );
}
const react = {
  createElement: (type: string, props: object, ...children: unknown[]) => ({
    type,
    props: props ?? {},
    children,
  }),
};
function video(
  locale: "en" | "es",
  demo?: { kind: string },
  reference?: { eligible: boolean },
) {
  const render = component(
    "src/components/PracticeDrillVideo.tsx",
    "PracticeDrillVideo",
    {
      React: react,
      Text: "Text",
      DrillDemo: "DrillDemo",
      OnlineDrillDemo: "OnlineDrillDemo",
      useApp: () => ({ data: { profile: { ageBand: "adult" } } }),
      useLocale: () => ({ locale }),
      useTheme: () => ({ s: {} }),
      getDrillDemo: () => demo,
      getProfessionalDrillReference: () => reference,
      canEmbedYoutubeDemo: (candidate: { eligible?: boolean }) =>
        candidate.eligible === true,
      practiceFlowCopy,
    },
  );
  return render({ id: "actual-drill" }) as Element;
}

test("Practice prefers existing direct footage and has no photo, guide, details or extra controls", () => {
  for (const kind of ["local", "remote"]) {
    const tree = video("en", { kind }, { eligible: true });
    assert.equal(tree.type, "DrillDemo");
    assert.equal(tree.props.id, "actual-drill");
    assert.equal(tree.props.expanded, true);
    assert.equal(tree.props.compact, true);
    assert.deepEqual(tree.children, []);
  }
});

test("Practice uses eligible online footage through the existing explicit-load player", () => {
  const reference = { eligible: true };
  const tree = video("en", undefined, reference);
  assert.equal(tree.type, "OnlineDrillDemo");
  assert.equal(tree.props.demo, reference);
  assert.equal(tree.props.preferred, true);
  assert.equal(tree.props.compact, true);
});

test("missing or ineligible video has an honest localized unavailable state without substitute imagery", () => {
  for (const locale of ["en", "es"] as const) {
    for (const reference of [undefined, { eligible: false }]) {
      const tree = video(locale, undefined, reference);
      assert.equal(tree.type, "Text");
      assert.deepEqual(tree.children, [practiceFlowCopy(locale).videoUnavailable]);
    }
  }
});

test("catalog instructions keep photo/guide choices, written steps and source attribution", () => {
  const render = component("src/components/DrillInstructions.tsx", "DrillInstructions", {
    React: react,
    useTheme: () => ({ C: {}, s: {} }),
    useLocale: () => ({ locale: "en", text: (value: string) => value }),
    useApp: () => ({ data: { profile: { ageBand: "adult" } } }),
    useState: (initial: unknown) => [initial, () => {}],
    useIsFocused: () => true,
    presentDrill: (drill: unknown) => drill,
    presentDrillInstruction: () => undefined,
    presentDrillMovement: () => undefined,
    expansionDrillReferences: {},
    focusDrillReferences: {},
    drillInstructions: {},
    drillMovements: { actual: { caption: "Actual movement" } },
    drillPhotos: {
      actual: {
        source: 1,
        description: "Real photo",
        credit: "Original source",
        page: "https://example.com/source",
        license: "https://example.com/license",
      },
    },
    getDrillDemo: () => undefined,
    getProfessionalDrillReference: () => undefined,
    ...Object.fromEntries(
      [
        "View",
        "Text",
        "Image",
        "DrillDemo",
        "OnlineDrillDemo",
        "AnimatedDrillGuide",
        "DrillMovement",
        "Disclosure",
        "Chip",
        "Link",
        "Steps",
        "DrillDemoCredit",
      ].map((name) => [name, name]),
    ),
  });
  const tree = render({
    drill: {
      id: "actual",
      cue: "Actual cue.",
      tip: "Actual safety tip.",
      steps: ["Actual instruction."],
    },
  });
  const nodes = elements(tree);
  assert.ok(nodes.some((node) => node.type === "Chip" && node.props.label === "Photo"));
  assert.ok(
    nodes.some((node) => node.type === "Chip" && node.props.label === "Movement guide"),
  );
  assert.ok(
    nodes.some(
      (node) =>
        node.type === "Steps" && node.props.drill.steps[0] === "Actual instruction.",
    ),
  );
  assert.ok(
    nodes.some((node) => node.type === "Link" && node.props.label === "Photo source"),
  );
  assert.ok(
    nodes.some(
      (node) => node.type === "Text" && node.children.includes("Actual safety tip."),
    ),
  );
});
