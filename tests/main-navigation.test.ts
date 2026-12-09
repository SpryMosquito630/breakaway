import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { socialCopy } from "../src/i18n/social";

const source = ts.createSourceFile(
  "App.tsx",
  readFileSync("App.tsx", "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
const main = source.statements.find(
  (node): node is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(node) && node.name?.text === "Main",
);
assert.ok(main, "The main tab navigator must exist");
const script = ts.transpileModule(main.getText(source), {
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
}).outputText;

function renderTabs(localPreview: boolean, hostedAnalysis: boolean, developer: boolean) {
  const scope = {
    React: {
      createElement: (type: unknown, props: object, ...children: unknown[]) => ({
        type,
        props,
        children,
      }),
    },
    useLocale: () => ({ text: (value: string) => value, locale: "en" }),
    socialCopy,
    useTheme: () => ({ C: {} }),
    useSafeAreaInsets: () => ({ bottom: 0 }),
    useEffect: () => {},
    NavigationRouteContext: { Provider: "RouteProvider" },
    Tab: { Navigator: "TabNavigator", Screen: "TabScreen" },
    TrainingHome: "TrainingHome",
    ShotAnalysis: "ShotAnalysis",
    Coach: "Coach",
    League: "League",
    Progress: "Progress",
    LOCAL_SERVICE_PREVIEW: localPreview,
    HOSTED_ANALYSIS_CONFIG: hostedAnalysis ? { base: "https://example.invalid" } : null,
    DEVELOPER_FEATURES: developer,
  };
  const render = new Function(
    ...Object.keys(scope),
    `${script}\nreturn Main({ navigation: {}, route: { params: {} } });`,
  );
  return render(...Object.values(scope))
    .children[0].children.flat()
    .filter(Boolean);
}

test("Coach and Analyze remain working tab destinations with every service flag combination", () => {
  for (const localPreview of [false, true])
    for (const hostedAnalysis of [false, true])
      for (const developer of [false, true]) {
        const tabs = renderTabs(localPreview, hostedAnalysis, developer);
        assert.deepEqual(
          tabs.map(({ props }: { props: { name: string; component: string } }) => [
            props.name,
            props.component,
          ]),
          [
            ["Today", "TrainingHome"],
            ["Analyze", "ShotAnalysis"],
            ["Coach", "Coach"],
            ["League", "League"],
            ["Progress", "Progress"],
          ],
          `localPreview=${localPreview}, hostedAnalysis=${hostedAnalysis}, developer=${developer}`,
        );
      }
});

test("permanent service tabs load their real screens instead of release-disabled aliases", () => {
  const imports = new Map<string, string[]>();
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name)) continue;
      const paths: string[] = [];
      const visit = (node: ts.Node) => {
        if (
          ts.isCallExpression(node) &&
          node.expression.kind === ts.SyntaxKind.ImportKeyword &&
          ts.isStringLiteral(node.arguments[0])
        )
          paths.push(node.arguments[0].text);
        ts.forEachChild(node, visit);
      };
      visit(declaration);
      imports.set(declaration.name.text, paths);
    }
  }
  assert.deepEqual(imports.get("ShotAnalysis"), ["./src/screens/ShotAnalysis"]);
  assert.deepEqual(imports.get("Coach"), ["./src/screens/Coach"]);
});
