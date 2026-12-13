import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";
import React from "react";
import ts from "typescript";
import { coachLoadingLabel } from "../src/i18n/coachLoading";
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
    readFileSync("src/components/CoachLoadingSkeleton.tsx", "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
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
        };
      if (name.endsWith("LocaleProvider")) return { useLocale: () => ({ locale }) };
      if (name.endsWith("ThemeProvider"))
        return { useTheme: () => ({ C: getPalette(theme) }) };
      if (name.endsWith("coachLoading")) return { coachLoadingLabel };
      throw new Error(`Unexpected skeleton dependency: ${name}`);
    },
  });
  return module.exports.CoachLoadingSkeleton() as Element;
}

test("Coach loading is one localized busy status with inert, static placeholders", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const locale of ["en", "es"] as const) {
      const tree = renderSkeleton(locale, theme);
      const nodes = elements(tree);
      const statuses = nodes.filter((node) => node.props.accessible);
      assert.equal(statuses.length, 1);
      assert.equal(statuses[0].props.accessibilityRole, "progressbar");
      assert.equal(
        statuses[0].props.accessibilityLabel,
        locale === "es" ? "Cargando Coach" : "Loading Coach",
      );
      assert.equal(statuses[0].props.accessibilityState.busy, true);
      assert.equal(statuses[0].props.pointerEvents, "none");
      const decorations = tree.props.children as Element;
      assert.equal(decorations.props.accessibilityElementsHidden, true);
      assert.equal(decorations.props.importantForAccessibility, "no-hide-descendants");
      assert.equal(decorations.props["aria-hidden"], true);
      assert.ok(nodes.length > 12, "Loading reserves the suggestions and composer");
      assert.ok(
        nodes.every((node) => node.type === "View" || node.type === "ScrollView"),
        "Static views add no motion, media, interactive controls or fabricated chat",
      );
      assert.equal(
        Object.assign({}, ...tree.props.style).backgroundColor,
        getPalette(theme).bg,
      );
    }
  }
});

test("Coach uses its eager skeleton only while its lazy module is pending", async () => {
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
          ts.isIdentifier(declaration.name) && declaration.name.text === "Coach",
      )
    );
  });
  assert.equal(selected.length, 2);
  assert.ok(
    app.statements.some(
      (node) =>
        ts.isImportDeclaration(node) &&
        ts.isStringLiteral(node.moduleSpecifier) &&
        node.moduleSpecifier.text === "./src/components/CoachLoadingSkeleton",
    ),
    "The fallback must load eagerly outside the Coach module",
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
    ActivityIndicator: () => React.createElement("span", null, "Generic spinner"),
    CoachLoadingSkeleton: () => React.createElement("span", null, "Coach bones"),
  };
  const route = new Function(...Object.keys(scope), `${compiled}\nreturn Coach;`)(
    ...Object.values(scope),
  );
  const render = (marker: string) =>
    renderToStaticMarkup(React.createElement(route, { marker }));
  assert.match(render("Ready"), /Coach bones/);
  assert.doesNotMatch(render("Ready"), /Generic spinner/);
  ready({ default: ({ marker }) => React.createElement("span", null, marker) });
  await pending;
  for (const marker of ["Offline guide", "Awaiting reply", "Connection failed"])
    assert.equal(render(marker), `<span>${marker}</span>`);
});
