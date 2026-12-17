import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { analysisCoachFormat } from "../src/i18n/analysisCoachCopy";
import { clipLimits } from "../src/coachAi/clipValidation";

type Element = { type: string; props: Record<string, any> };
function workspace(savedCount = 2, pickResult: any = { canceled: true, assets: [] }) {
  let cursor = 0;
  const slots: any[] = [];
  const effects: (() => void)[] = [];
  let headerOptions: any = {};
  const destinations: string[] = [];
  const removed: string[] = [];
  const confirmations: any[][] = [];
  const navigation = {
    setOptions: (options: any) => {
      headerOptions = options;
    },
    navigate: (destination: string) => destinations.push(destination),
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
  let records = Array.from({ length: savedCount }, (_, index) => ({
    ...record,
    id: index === 0 ? record.id : `replay-${index}`,
  }));
  let refresh = () => {};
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
          Platform: { OS: "ios" },
          Alert: { alert: (...args: any[]) => confirmations.push(args) },
          useWindowDimensions: () => ({ fontScale: 1 }),
        };
      if (name === "@react-navigation/native") return { useIsFocused: () => true };
      if (name.includes("LocaleProvider")) return { useLocale: () => ({ locale: "en" }) };
      if (name.includes("analysisCoachCopy"))
        return {
          analysisCoachText: (key: string) => key,
          analysisCoachStatus: (key: string) => key,
          analysisCoachFormat,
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
            list: async () => records,
            subscribe: (listener: () => void) => {
              refresh = listener;
              return () => {};
            },
            open: () => opening,
            remove: async (id: string) => {
              removed.push(id);
              records = records.filter((item) => item.id !== id);
              refresh();
            },
            release: (uri: string) => released.push(uri),
          },
        };
      if (name === "expo-image-picker")
        return {
          launchImageLibraryAsync: async () => pickResult,
          VideoExportPreset: { H264_1280x720: "h264" },
        };
      if (name === "../coachAi/service")
        return {
          CLIP_LIMITS: clipLimits(true),
          validateClipAsset: async () => {},
          ClipValidationError: class extends Error {},
        };
      if (name.includes("haptics")) return { haptic() {} };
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
    header: () => headerOptions.headerRight(),
    destinations,
    removed,
    confirmations,
    options: () =>
      nodes().find(
        (node) =>
          node.props.accessibilityLabel === "Report options" ||
          node.props.accessibilityLabel === "Close report options",
      )!,
    released,
    finishOpen,
    node: (type: string) =>
      nodes().find(
        (node) =>
          node.type === type ||
          (typeof node.type === "function" && (node.type as Function).name === type),
      )!,
    button: (label: string) => nodes().find((node) => node.props.label === label)!,
    capture: (label: string) =>
      nodes().find((node) => node.props.accessibilityLabel === label)!,
    text: (part: string) =>
      nodes().find(
        (node) =>
          typeof node.props.children === "string" && node.props.children.includes(part),
      ),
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
    view.options().props.onPress();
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
  view.options().props.onPress();
  view.render();
  view.button("Compare saved clips").props.onPress();
  view.render();
  view.node("ShotComparison").props.onClose();
  view.render();
  assert.equal(view.node("AnalysisPanes").props.pane, "reports");
  assert.equal(view.node("AnalysisPanes").props.active, true);
});

test("Settings keeps the same gear and destination across report options and workspaces", async () => {
  const view = workspace();
  view.render();
  await Promise.resolve();
  view.render();
  const assertSettings = () => {
    const header = view.header();
    assert.equal(header.props.label, "Settings");
    assert.equal(header.props.icon, "Settings2");
    header.props.onPress();
    assert.equal(view.destinations.at(-1), "Settings");
  };
  assertSettings();
  view.node("AnalysisPanes").props.onChange("reports");
  view.render();
  assertSettings();
  assert.equal(view.options().props.accessibilityState.expanded, false);
  view.options().props.onPress();
  view.render();
  assert.equal(view.options().props.accessibilityState.expanded, true);
  assert.equal(view.node("ShotReplayLibrary").props.manage, true);
  assert.equal(view.button("Settings"), undefined, "No duplicate Settings row");
  assertSettings();
  view.button("Compare saved clips").props.onPress();
  view.render();
  assertSettings();
  view.node("ShotComparison").props.onClose();
  view.render();
  view.options().props.onPress();
  view.render();
  assert.equal(view.node("ShotReplayLibrary").props.manage, false);
  assert.equal(view.button("Compare saved clips"), undefined);
  const task = view.node("ShotReplayLibrary").props.onOpen(view.record);
  view.finishOpen("blob:settings-check");
  await task;
  view.render();
  assertSettings();
});

test("report options require a saved report and Compare needs two reports", async () => {
  for (const savedCount of [0, 1, 2]) {
    const view = workspace(savedCount);
    view.render();
    await Promise.resolve();
    view.render();
    view.node("AnalysisPanes").props.onChange("reports");
    view.render();
    assert.equal(view.button("Compare saved clips"), undefined);
    if (savedCount === 0) {
      assert.equal(view.options(), undefined);
      assert.equal(view.node("ShotReplayLibrary").props.manage, false);
      assert.equal(view.header().props.label, "Settings");
      view.header().props.onPress();
      assert.equal(view.destinations.at(-1), "Settings");
      view.button("New clip").props.onPress();
      view.render();
      assert.equal(view.node("AnalysisPanes").props.pane, "new");
      continue;
    }
    assert.ok(view.options());
    const style = view.options().props.style({ pressed: false })[0];
    assert.ok(style.minHeight >= 48);
    assert.ok(style.minWidth >= 48);
    assert.equal(style.maxWidth, "100%");
    view.options().props.onPress();
    view.render();
    assert.equal(view.node("ShotReplayLibrary").props.manage, true);
    assert.equal(Boolean(view.button("Compare saved clips")), savedCount >= 2);
    view.node("AnalysisPanes").props.onChange("new");
    view.render();
    assert.equal(view.node("ShotReplayLibrary").props.manage, false);
  }
});

test("report deletion still requires the destructive confirmation", async () => {
  const view = workspace(1);
  view.render();
  await Promise.resolve();
  view.render();
  view.node("AnalysisPanes").props.onChange("reports");
  view.render();
  view.options().props.onPress();
  view.render();
  view.node("ShotReplayLibrary").props.onDelete(view.record);
  const [title, , actions] = view.confirmations[0];
  assert.equal(title, "Delete replay?");
  assert.equal(actions.find((action: any) => action.text === "Cancel").style, "cancel");
  assert.deepEqual(view.removed, []);
  const confirm = actions.find((action: any) => action.text === "Delete");
  assert.equal(confirm.style, "destructive");
  confirm.onPress();
  await Promise.resolve();
  view.render();
  assert.deepEqual(view.removed, [view.record.id]);
  assert.equal(view.options(), undefined);
  assert.equal(view.node("ShotReplayLibrary").props.manage, false);
  assert.ok(view.button("New clip"));
});

test("a cancelled capture picker never opens analysis", async () => {
  const view = workspace(0);
  view.render();
  view.capture("Choose video").props.onPress();
  await new Promise(setImmediate);
  view.render();
  assert.equal(view.node("ShotReview"), undefined);
});

test("only a successfully chosen new clip carries capture upload consent", async () => {
  const view = workspace(0, {
    canceled: false,
    assets: [{ uri: "file:///synthetic.mp4", width: 192, height: 108, duration: 1400 }],
  });
  view.render();
  view.capture("Choose video").props.onPress();
  await new Promise(setImmediate);
  view.render();
  assert.equal(view.node("ShotReview").props.clip.uploadConsent, "openai");
  const saved = workspace(1);
  saved.render();
  const task = saved.node("ShotReplayLibrary").props.onOpen(saved.record);
  saved.finishOpen("blob:saved-consent-test");
  await task;
  await new Promise(setImmediate);
  saved.render();
  assert.equal(saved.node("ShotReview").props.clip.uploadConsent, undefined);
});

test("the feedback return action opens My reports without adding a save step", async () => {
  const view = workspace(0, {
    canceled: false,
    assets: [
      { uri: "file:///return-reports.mp4", width: 192, height: 108, duration: 1400 },
    ],
  });
  view.render();
  view.capture("Choose video").props.onPress();
  await new Promise(setImmediate);
  view.render();
  view.node("ShotReview").props.onClose("reports");
  view.render();
  assert.equal(view.node("ShotReview"), undefined);
  assert.equal(view.node("AnalysisPanes").props.pane, "reports");
  assert.equal(view.node("AnalysisPanes").props.active, true);
});
