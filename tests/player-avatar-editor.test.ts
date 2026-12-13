import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import {
  avatarHairStyles,
  avatarJerseyColors,
  avatarSkinColors,
} from "../src/avatar/preset";

test("every editor radio exposes the same selected state to native and web accessibility", () => {
  const source = ts.createSourceFile(
    "editor.tsx",
    readFileSync("src/components/AvatarEditorSheet.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const fn = source.statements.find(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === "AvatarEditorSheet",
  )!;
  const script = ts.transpileModule(fn.getText(source).replace("export ", ""), {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  type Element = { type: string; props: Record<string, any>; children: unknown[] };
  const scope = {
    React: {
      createElement: (type: string, props: object, ...children: unknown[]) => ({
        type,
        props: props ?? {},
        children,
      }),
    },
    useState: (value: unknown) => [value, () => {}],
    useTheme: () => ({ C: {}, s: {} }),
    useLocale: () => ({ locale: "en" }),
    useReducedMotion: () => true,
    useSafeAreaInsets: () => ({ bottom: 0 }),
    avatarSkinColors,
    avatarHairStyles,
    avatarJerseyColors,
    styles: {},
    StyleSheet: { absoluteFill: {} },
    Modal: "Modal",
    View: "View",
    Text: "Text",
    Pressable: "Pressable",
    ScrollView: "ScrollView",
    PlayerAvatar: "PlayerAvatar",
    Button: "Button",
    Check: "Check",
    X: "X",
  };
  const render = new Function(
    ...Object.keys(scope),
    `${script};return AvatarEditorSheet;`,
  )(...Object.values(scope));
  const tree = render({
    initial: { skin: 5, hair: 4, jersey: 3 },
    hasPhoto: false,
    onClose: () => {},
    onSave: async () => true,
    onChoosePhoto: async () => null,
    onUsePhoto: async () => true,
  });
  const radios: Element[] = [];
  function visit(value: any) {
    if (Array.isArray(value)) value.forEach(visit);
    else if (value?.type) {
      if (value.props.accessibilityRole === "radio") radios.push(value);
      visit(value.children);
    }
  }
  visit(tree);
  assert.equal(radios.length, 18);
  assert.deepEqual(
    radios
      .map((radio, index) => (radio.props["aria-checked"] ? index : -1))
      .filter((index) => index >= 0),
    [5, 10, 15],
  );
  for (const radio of radios)
    assert.equal(radio.props["aria-checked"], radio.props.accessibilityState.checked);
});
