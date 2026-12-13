import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";
import React from "react";
import ts from "typescript";
import { analysisLoadingLabel } from "../src/i18n/analysisLoading";
import { getPalette, type ThemeName } from "../src/theme/palette";

const { renderToStaticMarkup } = createRequire(import.meta.url)("react-dom/server") as {
  renderToStaticMarkup: (node: React.ReactNode) => string;
};

type Element = { type: string; props: Record<string, any> };
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("type" in node)) return [];
  const element = node as Element;
  return [element, ...elements(element.props.children)];
}

function renderSkeleton(locale: "en" | "es", theme: ThemeName) {
  const module = { exports: {} as Record<string, any> };
  const jsx = (type: string, props: Element["props"]) => ({ type, props });
  const compiled = ts.transpileModule(
    readFileSync("src/components/AnalysisLoadingSkeleton.tsx", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  runInNewContext(compiled, {
    module,
    exports: module.exports,
    require: (name: string) => {
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name === "react-native")
        return {
          View: "View",
          ScrollView: "ScrollView",
          StyleSheet: { create: (styles: object) => styles },
          useWindowDimensions: () => ({ fontScale: 1 }),
        };
      if (name.endsWith("LocaleProvider")) return { useLocale: () => ({ locale }) };
      if (name.endsWith("ThemeProvider"))
        return { useTheme: () => ({ C: getPalette(theme) }) };
      if (name.endsWith("analysisLoading")) return { analysisLoadingLabel };
      throw new Error(`Unexpected skeleton dependency: ${name}`);
    },
  });
  return module.exports.AnalysisLoadingSkeleton() as Element;
}

test("Analyze loading is one localized busy status with inert, hidden placeholders", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const locale of ["en", "es"] as const) {
      const tree = renderSkeleton(locale, theme);
      const nodes = elements(tree);
      const statuses = nodes.filter((node) => node.props.accessible);
      assert.equal(statuses.length, 1);
      assert.equal(statuses[0].props.accessibilityRole, "progressbar");
      assert.equal(
        statuses[0].props.accessibilityLabel,
        locale === "es" ? "Cargando análisis" : "Loading Analyze",
      );
      assert.equal(statuses[0].props.accessibilityState.busy, true);
      assert.equal(statuses[0].props.pointerEvents, "none");
      const decorations = tree.props.children as Element;
      assert.equal(decorations.props.accessibilityElementsHidden, true);
      assert.equal(decorations.props.importantForAccessibility, "no-hide-descendants");
      assert.equal(decorations.props["aria-hidden"], true);
      assert.ok(nodes.length > 8, "The initial body includes real placeholder content");
      assert.ok(
        nodes.every((node) => node.type === "View" || node.type === "ScrollView"),
        "The fallback adds no interactive actions, fabricated content or media",
      );
      assert.equal(
        Object.assign({}, ...tree.props.style).backgroundColor,
        getPalette(theme).bg,
      );
    }
  }
});

test("Analyze shows its eager skeleton during lazy loading and replaces it when ready", async () => {
  const app = ts.createSourceFile(
    "App.tsx",
    readFileSync("App.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const selected = app.statements.filter((node) => {
    if (ts.isFunctionDeclaration(node)) return node.name?.text === "developerScreen";
    return (
      ts.isVariableStatement(node) &&
      node.declarationList.declarations.some(
        (declaration) =>
          ts.isIdentifier(declaration.name) &&
          ["ShotAnalysis", "Replay"].includes(declaration.name.text),
      )
    );
  });
  assert.equal(selected.length, 3);
  assert.ok(
    app.statements.some(
      (node) =>
        ts.isImportDeclaration(node) &&
        ts.isStringLiteral(node.moduleSpecifier) &&
        node.moduleSpecifier.text === "./src/components/AnalysisLoadingSkeleton",
    ),
    "The fallback must be imported eagerly, outside the Analyze module",
  );
  let ready!: (module: { default: React.ComponentType<any> }) => void;
  const pending = new Promise<{ default: React.ComponentType<any> }>(
    (resolve) => (ready = resolve),
  );
  const compiled = ts.transpileModule(
    selected.map((node) => node.getText(app)).join("\n"),
    { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  const scope = {
    React,
    lazy: () => React.lazy(() => pending),
    Suspense: React.Suspense,
    ActivityIndicator: ({ accessibilityLabel }: { accessibilityLabel: string }) =>
      React.createElement("span", null, accessibilityLabel),
    AnalysisLoadingSkeleton: () => React.createElement("span", null, "Analyze bones"),
  };
  const routes = new Function(
    ...Object.keys(scope),
    `${compiled}\nreturn { ShotAnalysis, Replay };`,
  )(...Object.values(scope));
  const renderAnalyze = () =>
    renderToStaticMarkup(React.createElement(routes.ShotAnalysis, { marker: "Ready" }));
  assert.match(renderAnalyze(), /Analyze bones/);
  assert.doesNotMatch(renderAnalyze(), /Loading screen/);
  assert.match(
    renderToStaticMarkup(React.createElement(routes.Replay)),
    /Loading screen/,
    "Other lazy routes retain their existing loading indicator",
  );
  ready({ default: ({ marker }) => React.createElement("span", null, marker) });
  await pending;
  assert.equal(renderAnalyze(), "<span>Ready</span>");
});
