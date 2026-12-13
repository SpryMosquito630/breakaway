import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

type Element = { type: string; props: Record<string, any> };

// Exercise the actual modal handlers/effects. Native feel and focus still need a device.
function harness(reduced = false, platform = "ios", locale = "en") {
  const slots: any[] = [];
  let cursor = 0;
  let pending: Array<() => void> = [];
  let continued = 0;
  let appListener: ((state: string) => void) | undefined;
  let removed = 0;
  const animations: Array<{ stopped: boolean; started: boolean }> = [];
  const configs: Array<Record<string, any>> = [];
  const announcements: string[] = [];
  class Value {
    constructor(public current: number) {}
    setValue(next: number) {
      this.current = next;
    }
    interpolate(config: unknown) {
      return { value: this, config };
    }
  }
  const jsx = (type: any, props: Element["props"]) =>
    typeof type === "function" ? type(props) : { type, props };
  const module = { exports: {} as Record<string, any> };
  const script = ts.transpileModule(
    readFileSync("src/components/RankUnlock.tsx", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  runInNewContext(script, {
    module,
    exports: module.exports,
    require(name: string) {
      if (name === "react")
        return {
          useRef(initial: unknown) {
            return (slots[cursor++] ??= { current: initial });
          },
          useState(initial: unknown) {
            const index = cursor++;
            if (!(index in slots)) slots[index] = initial;
            return [
              slots[index],
              (next: unknown) => {
                slots[index] = next;
              },
            ];
          },
          useEffect(run: () => unknown, deps: unknown[]) {
            const index = cursor++;
            const previous = slots[index];
            if (!previous || deps.some((item, i) => !Object.is(item, previous.deps[i])))
              pending.push(() => {
                previous?.cleanup?.();
                slots[index] = { deps, cleanup: run() };
              });
          },
        };
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
      if (name === "react-native")
        return {
          Animated: {
            View: "Animated.View",
            Value,
            spring(_value: Value, config: object) {
              configs.push(config);
              return {};
            },
            timing(_value: Value, config: object) {
              configs.push(config);
              return {};
            },
            parallel() {
              const record = { stopped: false, started: false };
              animations.push(record);
              return {
                start() {
                  record.started = true;
                },
                stop() {
                  record.stopped = true;
                },
              };
            },
          },
          AppState: {
            currentState: "active",
            addEventListener(_event: string, fn: typeof appListener) {
              appListener = fn;
              return {
                remove() {
                  removed++;
                  appListener = undefined;
                },
              };
            },
          },
          AccessibilityInfo: {
            announceForAccessibility: (text: string) => announcements.push(text),
          },
          Easing: { bezier: () => null },
          Platform: { OS: platform },
          Modal: "Modal",
          Pressable: "Pressable",
          ScrollView: "ScrollView",
          Text: "Text",
          View: "View",
          StyleSheet: { create: (styles: object) => styles, absoluteFillObject: {} },
          useWindowDimensions: () => ({ width: 320, height: 568, fontScale: 2 }),
        };
      if (name === "lucide-react-native") return { ArrowRight: "ArrowRight" };
      if (name.includes("safe-area"))
        return {
          SafeAreaProvider: "SafeAreaProvider",
          useSafeAreaInsets: () => ({ top: 44, bottom: 34, left: 0, right: 0 }),
        };
      if (name.includes("useReducedMotion")) return { useReducedMotion: () => reduced };
      if (name.includes("LocaleProvider")) return { useLocale: () => ({ locale }) };
      if (name.includes("i18n/social"))
        return { leagueTierName: () => (locale === "es" ? "Plata" : "Silver") };
      if (name.includes("palette"))
        return { getPalette: () => ({ bg: "forest", lime: "volt" }) };
      if (name.includes("typography")) return { systemFontFamily: "System" };
      if (name.includes("LeagueEmblem")) return { LeagueEmblem: "LeagueEmblem" };
      throw Error(name);
    },
  });
  let tree: Element;
  function render() {
    cursor = 0;
    tree = module.exports.RankUnlock({ tier: "Silver", onContinue: () => continued++ });
    pending.splice(0).forEach((run) => run());
  }
  function nodes(node: Element = tree): Element[] {
    return [
      node,
      ...[node.props.children]
        .flat(5)
        .filter((child) => child && typeof child === "object" && child.props)
        .flatMap((child) => nodes(child)),
    ];
  }
  render();
  return {
    render,
    nodes,
    animations,
    configs,
    announcements,
    continued: () => continued,
    removed: () => removed,
    background: () => appListener?.("background"),
    motion(value: boolean) {
      reduced = value;
      render();
    },
    unmount() {
      slots.forEach((slot) => slot?.cleanup?.());
    },
    show() {
      tree.props.onShow();
      render();
    },
  };
}

test("unlock starts when the modal is shown, stays dismissible, and acknowledges once", () => {
  const view = harness();
  assert.equal(view.animations.length, 0);
  view.show();
  assert.equal(view.animations[0].started, true);
  assert.ok(view.configs.every((config) => config.useNativeDriver === true));
  assert.deepEqual(view.announcements, ["League unlocked. Silver."]);
  assert.equal(view.continued(), 0, "animation does not dismiss itself");
  view
    .nodes()
    .find((node) => node.type === "Pressable")!
    .props.onPress();
  view.nodes()[0].props.onRequestClose();
  view
    .nodes()
    .find((node) => node.props.onAccessibilityEscape)!
    .props.onAccessibilityEscape();
  assert.equal(view.continued(), 1);
  view.unmount();
  assert.equal(view.animations[0].stopped, true);
  assert.equal(view.removed(), 1);
});

test("backgrounding settles the finite sequence and reduced motion removes spatial accents", () => {
  const view = harness();
  view.show();
  view.background();
  assert.equal(view.animations[0].stopped, true);
  const emblem = view.nodes().find((node) => node.props.testID === "rank-unlock-emblem")!;
  assert.equal(emblem.props.style.opacity.current, 1);
  view.motion(true);
  assert.equal(view.animations.at(-1)!.started, false);
  assert.equal(
    view.nodes().some((node) => node.props.testID === "rank-unlock-pulse"),
    false,
  );
  assert.deepEqual(
    Array.from(
      view.nodes().find((node) => node.props.testID === "rank-unlock-emblem")!.props.style
        .transform,
      (value: object) => JSON.stringify(value),
    ),
    ['{"scale":1}', '{"rotate":"0deg"}'],
  );
  view.unmount();
});

test("Spanish and the web fallback keep the same controls without native driver", () => {
  const view = harness(false, "web", "es");
  view.show();
  assert.ok(view.configs.every((config) => config.useNativeDriver === false));
  assert.deepEqual(view.announcements, ["Liga desbloqueada. Plata."]);
  assert.ok(
    view
      .nodes()
      .some((node) => node.type === "Text" && node.props.children === "Continuar"),
  );
  view.unmount();
});

test("preview is dev-only, offers every real tier, and does not load player stores", () => {
  const preview = readFileSync("src/screens/DevRankUnlockPreview.tsx", "utf8");
  const app = readFileSync("App.tsx", "utf8");
  const settings = readFileSync("src/screens/Settings.tsx", "utf8");
  assert.match(preview, /if \(!__DEV__\) return null/);
  assert.match(preview, /leagueTiers\.map/);
  assert.match(preview, /useState<LeagueTier>\("Silver"\)/);
  assert.match(preview, /setVisible\(true\)/);
  assert.doesNotMatch(preview, /useApp|useSocial|AsyncStorage|localStore|update\(/);
  assert.match(app, /__DEV__\s*\?\s*\(\s*<Stack.Screen\s+name="DevRankUnlockPreview"/);
  assert.match(settings, /navigation.navigate\("DevRankUnlockPreview"\)/);
});
