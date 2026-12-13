import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

type Element = { type: string; props: Record<string, any> };

// Execute the real preview controls; unexpected dependencies fail to keep samples isolated.
function harness({ dev = true, locale = "en" } = {}) {
  const state: any[] = [];
  let cursor = 0;
  let tree: Element | null = null;
  const environment = { focused: true, reducedMotion: false };
  const module = { exports: {} as Record<string, any> };
  const jsx = (type: string, props: Element["props"]) => ({ type, props });
  runInNewContext(
    ts.transpileModule(readFileSync("src/screens/DevTechniqueScorePreview.tsx", "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    {
      module,
      exports: module.exports,
      __DEV__: dev,
      require(name: string) {
        if (name === "react")
          return {
            useState(initial: unknown) {
              const index = cursor++;
              if (!(index in state)) state[index] = initial;
              return [state[index], (next: unknown) => (state[index] = next)];
            },
          };
        if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
        if (name === "@react-navigation/native")
          return { useIsFocused: () => environment.focused };
        if (name === "react-native")
          return {
            Pressable: "Pressable",
            Text: "Text",
            View: "View",
            StyleSheet: { create: (styles: unknown) => styles },
          };
        if (name === "lucide-react-native") return { RotateCcw: "RotateCcw" };
        if (name === "../components/TechniqueScoreReveal")
          return { TechniqueScoreReveal: "TechniqueScoreReveal" };
        if (name === "../components/ui")
          return { Button: "Button", Page: "Page", useTheme: () => ({ C: {}, s: {} }) };
        if (name === "../hooks/useReducedMotion")
          return { useReducedMotion: () => environment.reducedMotion };
        if (name === "../i18n/LocaleProvider") return { useLocale: () => ({ locale }) };
        throw new Error(`Unexpected preview dependency: ${name}`);
      },
    },
  );
  function render() {
    cursor = 0;
    tree = module.exports.DevTechniqueScorePreview();
  }
  function nodes(node: Element | null = tree): Element[] {
    if (!node) return [];
    return [
      node,
      ...[node.props.children]
        .flat(5)
        .filter((child) => child && typeof child === "object" && child.props)
        .flatMap((child) => nodes(child)),
    ];
  }
  return {
    environment,
    render,
    nodes,
    reveal: () => nodes().find((node) => node.type === "TechniqueScoreReveal"),
    replay: () => nodes().find((node) => node.type === "Button")!,
  };
}

test("preview opens the real reveal with sample 82 and replays each selected boundary", () => {
  const view = harness();
  view.render();
  assert.equal(view.reveal()!.props.score, 82);
  assert.equal(view.reveal()!.props.reducedMotion, false);
  const samples = view.nodes().filter((node) => node.props.accessibilityRole === "radio");
  assert.deepEqual(
    samples.map((sample) => sample.props.accessibilityLabel),
    ["0 out of 100", "50 out of 100", "82 out of 100", "100 out of 100"],
  );
  for (const [index, score] of [0, 50, 82, 100].entries()) {
    view.reveal()!.props.onComplete();
    view.render();
    assert.equal(view.reveal(), undefined);
    samples[index].props.onPress();
    view.render();
    assert.equal(view.reveal(), undefined);
    assert.equal(
      view.nodes().filter((node) => node.props.accessibilityState?.checked).length,
      1,
    );
    view.replay().props.onPress();
    view.render();
    assert.equal(view.reveal()!.props.score, score);
  }
});

test("preview forwards reduced motion and unmounts its reveal when navigation loses focus", () => {
  const view = harness();
  view.environment.reducedMotion = true;
  view.render();
  assert.equal(view.reveal()!.props.reducedMotion, true);
  view.environment.focused = false;
  view.render();
  assert.equal(view.reveal(), undefined);
});

test("preview is absent in release builds and has Spanish controls", () => {
  const release = harness({ dev: false });
  release.render();
  assert.deepEqual(release.nodes(), []);
  const spanish = harness({ locale: "es" });
  spanish.render();
  assert.equal(spanish.replay().props.label, "Repetir animación");
  assert.ok(
    spanish.nodes().some((node) => node.props.accessibilityLabel === "82 de 100"),
  );
  const app = readFileSync("App.tsx", "utf8");
  const settings = readFileSync("src/screens/Settings.tsx", "utf8");
  assert.match(
    app,
    /__DEV__\s*\?\s*\(\s*<Stack.Screen\s+name="DevTechniqueScorePreview"/,
  );
  assert.match(
    settings,
    /__DEV__\s*\?\s*\(\s*<SettingRow[\s\S]*?navigation.navigate\("DevTechniqueScorePreview"\)/,
  );
});
