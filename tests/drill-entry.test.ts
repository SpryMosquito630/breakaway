import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { drills } from "../src/data/drills";
import {
  allowed,
  getDrillDuration,
  initialData,
  makeSession,
  time,
  type AppData,
  type Drill,
} from "../src/domain/model";
import { adaptDrill } from "../src/domain/planning";
import { profileForToday } from "../src/domain/training";
import { practiceSetWork } from "../src/domain/practiceSets";
import { practiceDrillDescription } from "../src/i18n/practiceDrillDescription";
import { practiceFlowCopy } from "../src/i18n/practiceFlow";
import { trainingChecklistCopy } from "../src/i18n/trainingChecklist";
import { drillName } from "../src/i18n/drillNames";

type Element = { type: string; props: Record<string, any>; children: unknown[] };
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("type" in node)) return [];
  const element = node as Element;
  return [element, ...element.children.flatMap(elements)];
}
const source = ts.createSourceFile(
  "Library.tsx",
  readFileSync("src/screens/Library.tsx", "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
const detail = source.statements.find(
  (node): node is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(node) && node.name?.text === "Detail",
)!;
const script = ts.transpileModule(detail.getText(source).replace(/^export /, ""), {
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
}).outputText;
function harness(
  locale: "en" | "es",
  existing: AppData = initialData(),
  catalog = drills,
) {
  let data = existing;
  let changes = 0;
  const alerts: { title: string; buttons: { text: string; onPress?: () => void }[] }[] =
    [];
  const navigations: { name: string; params?: any }[] = [];
  const scope = {
    React: {
      createElement: (type: string, props: object, ...children: unknown[]) => ({
        type,
        props: props ?? {},
        children,
      }),
    },
    useApp: () => ({
      data,
      catalog,
      update: (change: (value: AppData) => AppData) => {
        data = change(data);
        changes++;
      },
    }),
    useTheme: () => ({ C: {}, s: {} }),
    useLocale: () => ({ locale, text: (value: string) => value }),
    useWindowDimensions: () => ({ width: 390, height: 844 }),
    useRef: (value: unknown) => ({ current: value }),
    practiceFlowCopy,
    trainingChecklistCopy,
    adaptDrill,
    getDrillDuration,
    practiceSetWork,
    practiceDrillDescription,
    profileForToday,
    allowed,
    makeSession,
    drillName,
    time,
    template: (key: string) => key,
    spaceLabel: (value: string) => value,
    gearLabel: (value: string) => value,
    haptic: () => {},
    Alert: {
      alert: (
        title: string,
        _message: string,
        buttons: (typeof alerts)[number]["buttons"],
      ) => alerts.push({ title, buttons }),
    },
    ...Object.fromEntries(
      ["Page", "Title", "Button", "PracticeDrillVideo", "View", "Text", "Play"].map(
        (value) => [value, value],
      ),
    ),
  };
  const renderDetail = new Function(...Object.keys(scope), `${script}; return Detail;`)(
    ...Object.values(scope),
  );
  const navigation = {
    navigate: (name: string, params?: any) => navigations.push({ name, params }),
    popToTop: () => {},
  };
  return {
    get data() {
      return data;
    },
    get changes() {
      return changes;
    },
    alerts,
    navigations,
    replaceData: (next: AppData) => {
      data = next;
    },
    render: (id = "sole") =>
      renderDetail({ navigation, route: { params: { id } } }) as Element,
  };
}
function start(tree: Element) {
  return tree.props.footer.props.onPress as () => void;
}

test("catalog drill opens the same simple preparation without creating or changing active work", () => {
  for (const locale of ["en", "es"] as const) {
    const data = initialData();
    data.active = {
      ...makeSession(["inside"], 5, 1000, drills),
      phase: "timer",
      warmed: true,
      remaining: 246,
      elapsed: 14,
      blockElapsed: 14,
    };
    const app = harness(locale, data);
    const tree = app.render("v-pull");
    assert.equal(app.data, data);
    assert.equal(app.changes, 0);
    assert.deepEqual(app.navigations, []);
    const nodes = elements(tree);
    assert.equal(nodes[1].type, "PracticeDrillVideo");
    const drill = adaptDrill(
      drills.find((item) => item.id === "v-pull")!,
      data.history,
    );
    assert.deepEqual(nodes[2].children, [practiceDrillDescription(drill, locale)]);
    const target = drill.variants?.find(
      (item) => item.difficulty === drill.difficulty,
    )?.target;
    assert.deepEqual(
      nodes.find((item) => item.props.accessibilityRole === "header")?.children,
      [
        practiceFlowCopy(locale).set(
          1,
          practiceSetWork(getDrillDuration(5, 1), target).length,
        ),
      ],
    );
    assert.deepEqual(
      nodes.find((item) => item.props.accessibilityRole === "timer")?.children,
      ["0:00"],
    );
    assert.equal(tree.props.footer.props.label, trainingChecklistCopy(locale).startDrill);
    assert.equal(tree.props.footer.props.feedback, false);
    assert.equal(
      nodes.some((item) =>
        ["Title", "DrillInstructions", "Chip", "IconButton", "Disclosure"].includes(
          item.type,
        ),
      ),
      false,
    );
    start(tree)();
    assert.equal(app.alerts[0].title, "Session in progress");
    assert.deepEqual(
      app.alerts[0].buttons.map((item) => item.text),
      ["Cancel", "Resume"],
    );
    app.alerts[0].buttons[1].onPress!();
    assert.deepEqual(app.navigations, [{ name: "Practice", params: undefined }]);
    assert.equal(app.data.active, data.active);
    assert.equal(app.data.history, data.history);
    assert.equal(app.changes, 0);
  }
});

test("explicit Start creates one frozen session and requests the countdown immediately", () => {
  const data = initialData();
  data.profile = { ...data.profile, gear: [], space: "Small" };
  const app = harness("en", data);
  const tree = app.render("sole");
  assert.equal(app.data, data);
  assert.equal(app.changes, 0);
  start(tree)();
  assert.ok(app.data.active);
  assert.deepEqual(app.data.active.ids, ["sole"]);
  assert.equal(app.data.active.duration, getDrillDuration(5, 1));
  assert.equal(app.data.active.running, false);
  assert.equal(app.data.active.elapsed, 0);
  assert.equal(app.data.active.phase, "setup");
  assert.equal(app.data.history, data.history);
  assert.deepEqual(app.navigations, [
    { name: "Practice", params: { autoStartSessionId: app.data.active.id } },
  ]);
  const active = app.data.active;
  start(tree)();
  assert.equal(
    app.data.active,
    active,
    "A repeated stale tap never replaces the session",
  );
  assert.equal(app.navigations.length, 1);
});

test("setup check is deferred until Start, and its stale confirmation cannot overwrite an active session", () => {
  const data = initialData();
  data.profile = { ...data.profile, gear: [], space: "Small" };
  const app = harness("en", data);
  const tree = app.render("slalom");
  assert.equal(app.alerts.length, 0);
  assert.equal(app.changes, 0);
  start(tree)();
  assert.equal(app.alerts[0].title, "Check your setup");
  assert.equal(app.data.active, null);
  const newer = { ...data, active: makeSession(["inside"], 5, 1000, drills) };
  app.replaceData(newer);
  app.alerts[0].buttons[1].onPress!();
  assert.equal(app.data, newer);
  assert.equal(app.data.active, newer.active);
  assert.equal(app.navigations.length, 0);
  assert.equal(app.alerts[1].title, "Session in progress");
});

test("custom drill preview retains its own instruction and requires no catalog media", () => {
  const custom: Drill = {
    ...drills[0],
    id: "custom-personal",
    name: "My pass",
    cue: "My own cue. Keep this second sentence.",
    variants: undefined,
  };
  const app = harness("es", initialData(), [custom]);
  const tree = app.render(custom.id);
  assert.deepEqual(elements(tree).find((item) => item.type === "Text")?.children, [
    custom.cue,
  ]);
  assert.equal(app.changes, 0);
});
