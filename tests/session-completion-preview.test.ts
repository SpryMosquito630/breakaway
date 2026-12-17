import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { creditedDrillResult } from "../src/domain/model";
import { successfulPractice } from "../src/domain/practiceCompletion";

type Element = { type: string; key: unknown; props: Record<string, any> };

// Execute the actual screen; reject dependencies on player state or persistence.
function harness({ dev = true, locale = "en" } = {}) {
  let replay = 0;
  let backs = 0;
  let tree: Element | null = null;
  const module = { exports: {} as Record<string, any> };
  const jsx = (type: string, props: Element["props"], key: unknown) => ({
    type,
    props,
    key,
  });
  runInNewContext(
    ts.transpileModule(
      readFileSync("src/screens/DevSessionCompletionPreview.tsx", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      },
    ).outputText,
    {
      module,
      exports: module.exports,
      __DEV__: dev,
      require(name: string) {
        if (name === "react")
          return {
            useState: () => [
              replay,
              (next: (value: number) => number) => (replay = next(replay)),
            ],
          };
        if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
        if (name === "lucide-react-native") return { RotateCcw: "RotateCcw" };
        if (name === "../components/PracticeCompletion")
          return { PracticeCompletion: "PracticeCompletion" };
        if (name === "../components/ui") return { Button: "Button" };
        if (name === "../i18n/LocaleProvider") return { useLocale: () => ({ locale }) };
        throw new Error(`Unexpected preview dependency: ${name}`);
      },
    },
  );
  return {
    render() {
      tree = module.exports.DevSessionCompletionPreview({
        navigation: { goBack: () => backs++ },
      });
      return tree;
    },
    backs: () => backs,
  };
}

test("preview uses the real completion with credited samples and immediately available Continue", () => {
  const view = harness();
  const tree = view.render()!;
  assert.equal(tree.type, "PracticeCompletion");
  assert.equal(tree.props.preview, true);
  assert.equal(tree.props.animate, true);
  assert.equal(tree.props.saved, true);
  assert.equal(tree.props.saveError, false);
  assert.equal(tree.props.xp, 36);
  const session = tree.props.session;
  assert.equal(successfulPractice(session), true);
  assert.equal(session.done, session.total);
  assert.equal(session.drills.length, session.done);
  assert.ok(session.drills.every(creditedDrillResult));
  assert.equal(
    session.drills.reduce(
      (seconds: number, drill: { seconds: number }) => seconds + drill.seconds,
      0,
    ),
    session.seconds,
  );
  tree.props.onRetry();
  assert.equal(view.backs(), 0);
  tree.props.onContinue();
  assert.equal(view.backs(), 1);
});

test("Replay remounts the actual completion with a fresh timeline on every tap", () => {
  const view = harness();
  let tree = view.render()!;
  for (let replay = 0; replay < 3; replay++) {
    assert.equal(tree.key, replay);
    assert.equal(tree.props.children.type, "Button");
    assert.equal(tree.props.children.props.label, "Replay animation");
    assert.equal(tree.props.children.props.kind, "secondary");
    const session = tree.props.session;
    tree.props.children.props.onPress();
    tree = view.render()!;
    assert.equal(tree.props.session, session);
  }
  assert.equal(tree.key, 3);
  assert.equal(view.backs(), 0);
});

test("preview, route and Settings entry are development-only with English and Spanish labels", () => {
  assert.equal(harness({ dev: false }).render(), null);
  assert.equal(
    harness({ locale: "es" }).render()!.props.children.props.label,
    "Repetir animación",
  );
  for (const [path, element] of [
    ["App.tsx", "Stack.Screen"],
    ["src/screens/Settings.tsx", "SettingRow"],
  ]) {
    const source = readFileSync(path, "utf8");
    assert.match(
      source,
      new RegExp(
        `__DEV__\\s*\\?\\s*\\(\\s*<${element}[\\s\\S]*?DevSessionCompletionPreview`,
      ),
    );
    assert.ok(source.includes('"Session celebration preview"'));
    assert.ok(source.includes('"Prueba de celebración de sesión"'));
  }
});
