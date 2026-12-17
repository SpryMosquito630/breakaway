import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { coachPresentation } from "../src/i18n/coachPresentation";
import { FOX_ART } from "../src/components/mascot/foxArtwork";
import {
  coachConnectionStatus,
  coachTransportFailed,
  type CoachConnectionStatus,
} from "../src/coachAi/connectionStatus";

const path = "src/components/CoachHeader.tsx";
const source = ts.createSourceFile(
  path,
  readFileSync(path, "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
const script = ts.transpileModule(
  source.statements
    .filter((node) => !ts.isImportDeclaration(node))
    .map((node) => node.getText(source).replace(/^export /, ""))
    .join("\n") + "; return CoachHeader({ status });",
  { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 } },
).outputText;

function render(
  locale: "en" | "es",
  fontScale = 1,
  width = 320,
  status: CoachConnectionStatus = "unknown",
) {
  const nodes: any[] = [];
  const scope = {
    React: {
      createElement: (type: string, props: object, ...children: unknown[]) => {
        const node = { type, props, children };
        nodes.push(node);
        return node;
      },
    },
    StyleSheet: { create: (styles: unknown) => styles },
    Text: "Text",
    View: "View",
    SvgXml: "SvgXml",
    FOX_ART,
    systemFontFamily: "System",
    coachPresentation,
    status,
    useTheme: () => ({ C: { deep: "#151E16", ink: "#fff", muted: "#abc" } }),
    useLocale: () => ({ locale }),
    useWindowDimensions: () => ({ width, fontScale }),
  };
  const root = new Function(...Object.keys(scope), script)(...Object.values(scope));
  return { root, nodes };
}

test("Coach contact announces the AI identity once, with a decorative head portrait", () => {
  for (const locale of ["en", "es"] as const) {
    const { root, nodes } = render(locale);
    const subtitle = coachPresentation("AI football coach", locale);
    assert.equal(root.props.accessibilityRole, "header");
    assert.equal(root.props.accessibilityLabel, `Coach Dash, ${subtitle}`);
    const text = nodes.filter((node) => node.type === "Text");
    assert.deepEqual(
      text.map((node) => node.children[0]),
      ["Coach Dash", subtitle],
    );
    assert.ok(text.every((node) => node.props.accessible === false));
    const portrait = nodes.find((node) => node.type === "SvgXml");
    assert.ok(portrait.props.xml.includes(FOX_ART.head));
    assert.ok(portrait.props.xml.includes(FOX_ART.eyes));
    assert.ok(!portrait.props.xml.includes('id="tail"'));
    assert.ok(!portrait.props.xml.includes('id="torso"'));
    const avatar = nodes.find((node) => node.children.includes(portrait));
    assert.equal(avatar.props.accessibilityElementsHidden, true);
    assert.equal(avatar.props.importantForAccessibility, "no-hide-descendants");
  }
});

test("Coach status reflects verified availability and distinguishes pending, auth and transport failures", () => {
  const ready = {
    allowed: true,
    checking: false,
    reachable: true,
    serviceAvailable: true,
    signInRequired: false,
    pairingRequired: false,
  };
  assert.equal(coachConnectionStatus(ready), "online");
  assert.equal(coachConnectionStatus({ ...ready, reachable: null }), "unknown");
  assert.equal(coachConnectionStatus({ ...ready, reachable: false }), "offline");
  assert.equal(
    coachConnectionStatus({ ...ready, checking: true, reachable: false }),
    "connecting",
  );
  assert.equal(coachConnectionStatus({ ...ready, signInRequired: true }), "signIn");
  assert.equal(coachConnectionStatus({ ...ready, allowed: false }), "unknown");
  assert.equal(coachConnectionStatus({ ...ready, pairingRequired: true }), "unknown");
  assert.equal(coachConnectionStatus({ ...ready, serviceAvailable: false }), "unknown");
  assert.equal(coachTransportFailed(new TypeError("Network request failed")), true);
  assert.equal(coachTransportFailed(new TypeError("Failed to fetch")), true);
  assert.equal(coachTransportFailed(new Error("Sign in required")), false);
  assert.equal(
    coachTransportFailed(Object.assign(new Error("Timed out"), { name: "AbortError" })),
    false,
  );
  assert.equal(
    coachTransportFailed(
      Object.assign(new Error("Network request failed"), { name: "ServiceError" }),
    ),
    false,
  );
});

test("Online pills are localized and preserve their status when compact text becomes a dot", () => {
  for (const locale of ["en", "es"] as const) {
    for (const status of ["online", "offline", "connecting", "signIn"] as const) {
      const label = coachPresentation(
        status === "online"
          ? "Online"
          : status === "offline"
            ? "Offline"
            : status === "connecting"
              ? "Connecting…"
              : "Sign in",
        locale,
      );
      for (const fontScale of [1, 2]) {
        const { root, nodes } = render(locale, fontScale, 320, status);
        assert.ok(root.props.accessibilityLabel.endsWith(label));
        assert.ok(
          root.props.accessibilityLabel.includes(
            coachPresentation("AI football coach", locale),
          ),
        );
        const labels = nodes
          .filter((node) => node.type === "Text")
          .map((node) => node.children[0]);
        assert.equal(labels.includes(label), fontScale === 1 && status === "online");
      }
    }
  }
});

test("compact headers reserve settings space and retain AI identity at large text sizes", () => {
  for (const locale of ["en", "es"] as const) {
    for (const fontScale of [1, 1.1, 1.2, 2, 3]) {
      const { root, nodes } = render(locale, fontScale);
      const texts = nodes.filter((node) => node.type === "Text");
      assert.equal(texts.length, fontScale <= 1.1 ? 2 : 1);
      assert.ok(
        root.props.accessibilityLabel.includes(
          coachPresentation("AI football coach", locale),
        ),
      );
      assert.ok(root.props.style[1].width <= 320 - 104);
      assert.equal(texts[0].props.maxFontSizeMultiplier, 1.5);
      assert.equal(texts[0].props.numberOfLines, 1);
    }
  }
});
