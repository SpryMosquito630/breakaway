import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { drills } from "../src/data/drills";
import { presentDrill } from "../src/i18n/presentDrill";
import { spaceLabel } from "../src/i18n/domainLabels";
import {
  analysisCoachText,
  analysisCoachStatus,
  analysisCoachFormat,
} from "../src/i18n/analysisCoachCopy";

// Exercise the actual card's catalog lookup and callbacks without an AI request.
const source = ts.createSourceFile(
  "Coach.tsx",
  readFileSync("src/screens/Coach.tsx", "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
let cards: ts.FunctionDeclaration | undefined;
function find(node: ts.Node) {
  if (ts.isFunctionDeclaration(node) && node.name?.text === "drillCards") cards = node;
  ts.forEachChild(node, find);
}
find(source);
assert.ok(cards);
const script = ts.transpileModule(`${cards.getText(source)}; return drillCards(ids);`, {
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
}).outputText;
type Element = { type: string; props: Record<string, any>; children: any[] };
function render(ids: string[], locale: "en" | "es" = "en", planned: string[] = []) {
  const navigations: unknown[] = [];
  const additions: string[] = [];
  const undo: string[] = [];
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
    Play: "Play",
    DrillArtwork: "DrillArtwork",
    Check: "Check",
    Plus: "Plus",
    styles: {},
    s: {},
    C: {},
    ids,
    locale,
    catalog: drills,
    data: {},
    trainingPlanToday: () => planned,
    presentDrill,
    spaceLabel,
    copy: (key: Parameters<typeof analysisCoachText>[0]) =>
      analysisCoachText(key, locale),
    statusCopy: (value: string) => analysisCoachStatus(value, locale),
    format: (key: Parameters<typeof analysisCoachFormat>[0], ...args: string[]) =>
      analysisCoachFormat(key, locale, ...args),
    haptic: () => {},
    navigation: { navigate: (...args: unknown[]) => navigations.push(args) },
    addToPlan: (id: string) => additions.push(id),
    undoPlan: (id: string) => undo.push(id),
    planUndo: { id: "sole" },
    planNotice: null,
  };
  const tree = new Function(...Object.keys(scope), script)(...Object.values(scope));
  const nodes: Element[] = [];
  const walk = (node: any) => {
    if (!node || typeof node !== "object") return;
    nodes.push(node);
    node.children?.forEach(walk);
  };
  tree.forEach(walk);
  return { tree, nodes, navigations, additions, undo };
}

test("suggested drills come only from distinct available reply IDs", () => {
  assert.equal(render([]).nodes.length, 0);
  assert.equal(render(["not-a-real-drill"]).nodes.length, 0);
  const result = render(["sole", "wall", "sole", "missing"]);
  const starts = result.nodes.filter((node) =>
    node.props?.accessibilityLabel?.startsWith("Start drill:"),
  );
  assert.equal(starts.length, 2);
  assert.deepEqual(result.navigations, []);
  assert.deepEqual(result.additions, []);
  starts.forEach((node) => node.props.onPress());
  assert.deepEqual(result.navigations, [
    ["Detail", { id: "sole" }],
    ["Detail", { id: "wall" }],
  ]);
  assert.deepEqual(result.additions, [], "opening preparation never edits the plan");
});

test("cards use localized catalog names and real requirements with no invented rewards", () => {
  for (const locale of ["en", "es"] as const) {
    const result = render(["sole"], locale);
    const labels = result.nodes
      .filter((node) => node.type === "Text")
      .flatMap((node) => node.children)
      .join(" ");
    const drill = drills.find((row) => row.id === "sole")!;
    const artwork = result.nodes.find((node) => node.type === "DrillArtwork")!;
    assert.equal(artwork.props.drill, drill);
    assert.equal(artwork.props.showPlayBadge, false);
    assert.ok(labels.includes(presentDrill(drill, locale).name));
    assert.ok(labels.includes(spaceLabel(drill.space, locale)));
    assert.ok(
      labels.includes(locale === "es" ? "Ejercicio sugerido" : "Suggested drill"),
    );
    assert.ok(labels.includes(locale === "es" ? "Iniciar ejercicio" : "Start drill"));
    assert.doesNotMatch(labels, /\bXP\b|\bmin\b/);
  }
});

test("secondary Add to plan and Undo keep the exact drill ID, and planned cards show status", () => {
  const result = render(["sole"]);
  result.nodes
    .find((node) => node.props?.accessibilityLabel === "Add Sole rolls to my plan")!
    .props.onPress();
  result.nodes
    .find((node) => node.props?.accessibilityLabel === "Undo adding Sole rolls")!
    .props.onPress();
  assert.deepEqual(result.additions, ["sole"]);
  assert.deepEqual(result.undo, ["sole"]);
  const planned = render(["sole"], "en", ["sole"]);
  assert.ok(
    planned.nodes.some(
      (node) => node.props?.accessibilityLabel === "Sole rolls is in your plan",
    ),
  );
  assert.ok(
    !planned.nodes.some(
      (node) => node.props?.accessibilityLabel === "Add Sole rolls to my plan",
    ),
  );
});
