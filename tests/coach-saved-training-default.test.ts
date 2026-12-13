import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { permissionFor } from "../src/coachAi/permission";
import { coachPermissionCopy } from "../src/i18n/coachPermission";
import { guardianCoachCopy } from "../src/i18n/guardianCoach";

const popupSource = ts.createSourceFile(
  "CoachPermissionPopup.tsx",
  readFileSync("src/components/CoachPermissionPopup.tsx", "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
const declaration = popupSource.statements.find(
  (node): node is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(node) && node.name?.text === "CoachPermissionPopup",
)!;
const script = ts.transpileModule(
  declaration.getText(popupSource).replace(/^export /, ""),
  {
    compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
  },
).outputText;
type Element = { type: string; props: any; children: any[] };

// Run the actual permission component, its controls, and async save handler with
// a lightweight JSX tree. All stored permissions and account IDs are synthetic.
function harness(ageBand: "adult" | "13to17", locale: "en" | "es" = "en") {
  let cursor = 0;
  const slots: any[] = [];
  const effects: (() => void)[] = [];
  const records: any[] = [];
  const guardianDecisions: unknown[] = [];
  const delivered: string[] = [];
  const scope = {
    React: {
      createElement: (type: string, props: any, ...children: any[]) => ({
        type,
        props: props ?? {},
        children,
      }),
    },
    useState: (initial: unknown) => {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [
        slots[index],
        (next: any) => {
          slots[index] = typeof next === "function" ? next(slots[index]) : next;
        },
      ];
    },
    useRef: (initial: unknown) => (slots[cursor++] ??= { current: initial }),
    useLayoutEffect: (effect: () => void, dependencies: unknown[]) => {
      const index = cursor++;
      if (!slots[index] || dependencies.some((value, i) => value !== slots[index][i])) {
        slots[index] = dependencies;
        effects.push(effect);
      }
    },
    useLocale: () => ({ locale }),
    useTheme: () => ({ C: {}, s: {} }),
    coachPermissionCopy,
    guardianCoachCopy,
    permissionFor,
    coachPermissionStore: {
      save: async (record: unknown) => {
        records.push(record);
        return true;
      },
      getSnapshot: () => ({ revision: 0 }),
      clear: async () => {},
    },
    styles: {},
    Modal: "Modal",
    SafeAreaView: "SafeAreaView",
    View: "View",
    Text: "Text",
    ScrollView: "ScrollView",
    Switch: "Switch",
    Button: "Button",
    Link: "Link",
    Pressable: "Pressable",
    Check: "Check",
  };
  const component = new Function(
    ...Object.keys(scope),
    `${script};return CoachPermissionPopup;`,
  )(...Object.values(scope));
  const render = () => {
    cursor = 0;
    const tree: Element = component({
      visible: true,
      ageBand,
      onlineReady: true,
      accountId: "11111111-1111-4111-8111-111111111111",
      onDone: (result: string) => delivered.push(result),
      ...(ageBand === "13to17"
        ? {
            onGuardianDecision: async (...args: unknown[]) => {
              guardianDecisions.push(args);
            },
          }
        : {}),
    });
    effects.splice(0).forEach((effect) => effect());
    return tree;
  };
  return { render, records, guardianDecisions, delivered };
}
function elements(tree: unknown): Element[] {
  if (Array.isArray(tree)) return tree.flatMap(elements);
  if (!tree || typeof tree !== "object") return [];
  const node = tree as Element;
  return [node, ...node.children.flatMap(elements)];
}
async function settle() {
  for (let tick = 0; tick < 8; tick++) await Promise.resolve();
}

test("adult permission has no training switch and includes the plan only after explicit Allow", async () => {
  for (const locale of ["en", "es"] as const) {
    const h = harness("adult", locale);
    const tree = h.render();
    const nodes = elements(tree);
    assert.equal(
      nodes.some((node) => node.type === "Switch"),
      false,
    );
    const copy = JSON.stringify(tree);
    assert.match(
      copy,
      locale === "en"
        ? /your saved plan and recent training progress/
        : /tu plan guardado y progreso reciente/,
    );
    assert.doesNotMatch(copy, /self-reported tests|pruebas autodeclaradas/);
    assert.equal(h.records.length, 0);
    nodes
      .find(
        (node) =>
          node.type === "Button" &&
          node.props.label === coachPermissionCopy("Allow OpenAI", locale),
      )!
      .props.onPress();
    await settle();
    assert.equal(h.records.length, 1);
    assert.equal(h.records[0].decision, "allowed");
    assert.equal(h.records[0].savedTrainingAllowed, true);
    assert.deepEqual(h.delivered, ["allowed"]);
  }
});

test("adult refusal saves no saved-data authorization", async () => {
  const h = harness("adult");
  elements(h.render())
    .find((node) => node.type === "Button" && node.props.label === "Not now")!
    .props.onPress();
  await settle();
  assert.equal(h.records[0].decision, "declined");
  assert.equal(h.records[0].savedTrainingAllowed, false);
});

test("guardian saved-data approval remains separate, optional and initially off", async () => {
  for (const saved of [false, true]) {
    const h = harness("13to17");
    let nodes = elements(h.render());
    const training = nodes.find((node) => node.type === "Switch")!;
    assert.equal(training.props.value, false);
    const allow = nodes.find(
      (node) => node.type === "Button" && node.props.label === "Allow OpenAI",
    )!;
    assert.equal(allow.props.disabled, true);
    nodes
      .find(
        (node) =>
          node.type === "Pressable" && node.props.accessibilityRole === "checkbox",
      )!
      .props.onPress();
    if (saved) training.props.onValueChange(true);
    nodes = elements(h.render());
    nodes
      .find((node) => node.type === "Button" && node.props.label === "Allow OpenAI")!
      .props.onPress();
    await settle();
    assert.deepEqual(h.guardianDecisions, [["allowed", saved]]);
    assert.deepEqual(h.delivered, ["allowed"]);
  }
});

test("Coach conversation and question disclosure contain no saved-training choice", () => {
  const coach = ts.createSourceFile(
    "Coach.tsx",
    readFileSync("src/screens/Coach.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const switches: ts.Node[] = [];
  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
      node.tagName.getText(coach) === "Switch"
    )
      switches.push(node);
    ts.forEachChild(node, visit);
  };
  visit(coach);
  assert.equal(switches.length, 0);
  assert.doesNotMatch(coach.text, /Include saved training|turn it off for a chat/);
});
