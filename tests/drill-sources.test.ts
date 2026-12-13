import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

type Element = { type: string; props: Record<string, any>; children: unknown[] };
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("type" in node)) return [];
  const value = node as Element;
  return [value, ...value.children.flatMap(elements)];
}

test("quiet source view retains actual creator, license, changes and reference links while deduplicating shared footage", () => {
  const source = ts.createSourceFile(
    "DrillSources.tsx",
    readFileSync("src/screens/DrillSources.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const node = source.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === "DrillSources",
  )!;
  const script = ts.transpileModule(node.getText(source).replace(/^export /, ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
  }).outputText;
  const opened: string[] = [];
  const scope = {
    React: {
      createElement: (type: string, props: object, ...children: unknown[]) => ({
        type,
        props: props ?? {},
        children,
      }),
    },
    useState: () => ["", () => {}],
    useApp: () => ({
      catalog: [
        { id: "one", name: "First drill" },
        { id: "two", name: "Second drill" },
      ],
    }),
    useLocale: () => ({ locale: "en", text: (value: string) => value }),
    useTheme: () => ({ C: {}, s: {} }),
    getDrillDemo: () => ({
      title: "Footage title",
      credit: "Actual creator",
      page: "https://example.com/video",
      kind: "local",
      license: {
        name: "Actual license",
        url: "https://example.com/license",
        changes: "Trimmed, resized and muted.",
      },
    }),
    getProfessionalDrillReference: () => ({
      title: "Online original",
      credit: "Online creator",
      page: "https://example.com/online",
    }),
    drillPhotos: {
      one: {
        credit: "Photo creator · cropped/resized",
        page: "https://example.com/photo",
        license: "https://example.com/photo-license",
      },
    },
    expansionDrillReferences: {
      one: { publisher: "Training reference", url: "https://example.com/reference" },
    },
    focusDrillReferences: {},
    drillName: (drill: { name: string }) => drill.name,
    Linking: {
      openURL: (url: string) => {
        opened.push(url);
        return Promise.resolve();
      },
    },
    ...Object.fromEntries(
      ["Page", "Text", "View", "Disclosure", "Link"].map((name) => [name, name]),
    ),
  };
  const render = new Function(...Object.keys(scope), `${script}; return DrillSources;`)(
    ...Object.values(scope),
  );
  const nodes = elements(render());
  assert.equal(
    nodes.filter(
      (item) => item.type === "Disclosure" && item.props.label === "Footage title",
    ).length,
    1,
  );
  assert.equal(
    nodes.filter(
      (item) => item.type === "Disclosure" && item.props.label === "Online original",
    ).length,
    1,
  );
  for (const copy of [
    "Actual creator",
    "Trimmed, resized and muted.",
    "Photo creator · cropped/resized",
    "Online creator",
    "Training reference",
  ]) {
    assert.ok(nodes.some((item) => item.type === "Text" && item.children.includes(copy)));
  }
  for (const link of nodes.filter((item) => item.type === "Link")) link.props.onPress();
  for (const url of [
    "https://example.com/video",
    "https://example.com/license",
    "https://example.com/online",
    "https://example.com/photo",
    "https://example.com/photo-license",
    "https://example.com/reference",
  ])
    assert.ok(opened.includes(url));
});
