import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

type Element = { type: string; props: Record<string, any> };
function workspace() {
  let cursor = 0;
  const slots: any[] = [];
  const effects: (() => void)[] = [];
  let headerOptions: any = {};
  const navigation = {
    setOptions: (options: any) => {
      headerOptions = options;
    },
    navigate() {},
  };
  const released: string[] = [];
  let finishOpen!: (uri: string) => void;
  const opening = new Promise<string>((resolve) => (finishOpen = resolve));
  const record = {
    id: "replay-fixture",
    title: "Fixture",
    analysis: { width: 192, height: 108, duration: 1.4 },
    report: { version: 1 },
  };
  const react = {
    useRef: (value: unknown) => {
      const index = cursor++;
      return (slots[index] ??= { current: value });
    },
    useState: (value: unknown) => {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof value === "function" ? value() : value;
      return [
        slots[index],
        (next: any) => {
          slots[index] = typeof next === "function" ? next(slots[index]) : next;
        },
      ];
    },
    useMemo: (make: () => unknown) => {
      const index = cursor++;
      if (!(index in slots)) slots[index] = make();
      return slots[index];
    },
    useEffect: (effect: () => unknown, deps?: unknown[]) => {
      const index = cursor++;
      const previous = slots[index];
      if (
        !previous ||
        !deps ||
        deps.some((value, i) => !Object.is(value, previous.deps?.[i]))
      ) {
        effects.push(() => {
          previous?.cleanup?.();
          slots[index] = { deps, cleanup: effect() };
        });
      }
    },
  };
  const module = { exports: {} as Record<string, any> };
  const jsx = (type: string, props: Element["props"]) => ({ type, props });
  const compiled = ts.transpileModule(
    readFileSync("src/screens/ShotAnalysis.tsx", "utf8"),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  const fallback = new Proxy({}, { get: (_target, name) => String(name) });
  runInNewContext(compiled, {
    module,
    exports: module.exports,
    require: (name: string) => {
      if (name === "react") return react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name === "react-native")
        return {
          ...fallback,
          View: "View",
          Text: "Text",
          StyleSheet: { create: (value: object) => value },
          AppState: { addEventListener: () => ({ remove() {} }) },
          Platform: { OS: "web" },
          useWindowDimensions: () => ({ fontScale: 1 }),
        };
      if (name === "@react-navigation/native") return { useIsFocused: () => true };
      if (name.includes("LocaleProvider")) return { useLocale: () => ({ locale: "en" }) };
      if (name.includes("analysisCoachCopy"))
        return {
          analysisCoachText: (key: string) => key,
          analysisCoachStatus: (key: string) => key,
        };
      if (name === "../components/ui")
        return {
          Button: "Button",
          IconButton: "IconButton",
          Page: "Page",
          useTheme: () => ({ C: {}, s: {} }),
        };
      if (name.includes("replays/storage"))
        return {
          replays: {
            list: async () => [record, { ...record, id: "replay-second" }],
            subscribe: () => () => {},
            open: () => opening,
            release: (uri: string) => released.push(uri),
          },
        };
      if (name.includes("clipUrlOwner"))
        return {
          createClipUrlOwner: () => ({
            acquire() {},
            release: (uri: string) => released.push(uri),
            clear() {},
          }),
        };
      return fallback;
    },
  });
  let tree: Element;
  const render = () => {
    cursor = 0;
    tree = module.exports.ShotAnalysis({ navigation });
    effects.splice(0).forEach((effect) => effect());
    return tree;
  };
  const nodes = (node: Element = tree): Element[] => [
    node,
    ...[node.props.children, node.props.newClip, node.props.reports]
      .flat(3)
      .filter((child) => child && typeof child === "object" && child.props)
      .flatMap((child) => nodes(child)),
  ];
  return {
    render,
    record,
    menu: () => headerOptions.headerRight().props.onPress(),
    released,
    finishOpen,
    node: (type: string) =>
      nodes().find(
        (node) =>
          node.type === type ||
          (typeof node.type === "function" && (node.type as Function).name === type),
      )!,
    button: (label: string) => nodes().find((node) => node.props.label === label)!,
  };
}

test("late saved replay open cannot override a newer pane or comparison destination", async () => {
  for (const destination of ["new", "compare"]) {
    const view = workspace();
    view.render();
    await Promise.resolve();
    view.render();
    view.node("AnalysisPanes").props.onChange("reports");
    view.render();
    view.menu();
    view.render();
    const task = view.node("ShotReplayLibrary").props.onOpen(view.record);
    if (destination === "new") view.node("AnalysisPanes").props.onChange("new");
    else view.button("Compare saved clips").props.onPress();
    view.render();
    view.finishOpen("blob:late-open");
    await task;
    await new Promise(setImmediate);
    view.render();
    assert.deepEqual(view.released, ["blob:late-open"]);
    assert.equal(view.node("ShotReview"), undefined);
    if (destination === "new") {
      assert.equal(view.node("AnalysisPanes").props.pane, "new");
      assert.equal(view.node("AnalysisPanes").props.active, true);
    } else {
      assert.ok(view.node("ShotComparison"));
      assert.equal(view.node("AnalysisPanes").props.active, false);
    }
  }
});

test("saved replay and comparison close return to reports with the landing library retained", async () => {
  const view = workspace();
  view.render();
  await Promise.resolve();
  view.render();
  view.node("AnalysisPanes").props.onChange("reports");
  view.render();
  const task = view.node("ShotReplayLibrary").props.onOpen(view.record);
  view.finishOpen("blob:saved");
  await task;
  await new Promise(setImmediate);
  view.render();
  assert.equal(view.node("AnalysisPanes").props.active, false);
  assert.ok(view.node("ShotReplayLibrary"));
  // Child close owns flushReport/save guards; parent keeps the originating pane.
  const review = [view.render().props.children]
    .flat(3)
    .find((node: any) => node?.type === "Page");
  const child = [review.props.children]
    .flat()
    .find((node: any) => typeof node?.type === "function");
  child.props.onClose();
  view.render();
  assert.equal(view.node("AnalysisPanes").props.pane, "reports");
  assert.equal(view.node("AnalysisPanes").props.active, true);
  assert.deepEqual(view.released, ["blob:saved"]);
  view.menu();
  view.render();
  view.button("Compare saved clips").props.onPress();
  view.render();
  view.node("ShotComparison").props.onClose();
  view.render();
  assert.equal(view.node("AnalysisPanes").props.pane, "reports");
  assert.equal(view.node("AnalysisPanes").props.active, true);
});
