import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { createSheetPresence } from "../src/domain/sheetPresence";
import { initialLeagueLedger, leagueTiers } from "../src/social/practiceLeague";

// Exercise the component's hook/effect wiring without a native renderer. This
// cannot establish native animation feel, focus behavior, or scroll geometry.
const source = ts.createSourceFile(
  "LeagueJourney.tsx",
  readFileSync("src/components/LeagueJourney.tsx", "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
const component = source.statements.find(
  (node): node is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(node) && node.name?.text === "LeagueJourney",
);
assert.ok(component);
const script = ts.transpileModule(component.getText(source).replace(/^export /, ""), {
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
}).outputText;

type Element = { type: string; props: Record<string, any>; children: unknown[] };
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("type" in node)) return [];
  const element = node as Element;
  return [element, ...element.children.flatMap(elements)];
}

function harness(reducedMotion = false, platform = "ios") {
  const state: any[] = [];
  const refs: any[] = [];
  const effects: { deps: unknown[]; cleanup?: () => void }[] = [];
  let cursor = 0;
  let dirty = false;
  let pending: (() => void)[] = [];
  let closeCount = 0;
  const animations: {
    value: { current: number };
    config: { toValue: number; duration: number; useNativeDriver: boolean };
    stopped: boolean;
    finish: (finished: boolean) => void;
  }[] = [];
  const scope = {
    React: {
      createElement: (type: string, props: object, ...children: unknown[]) => ({
        type,
        props: props ?? {},
        children,
      }),
    },
    useState: (initial: unknown) => {
      const index = cursor++;
      if (!(index in state)) state[index] = initial;
      return [
        state[index],
        (next: unknown) => {
          if (!Object.is(state[index], next)) {
            state[index] = next;
            dirty = true;
          }
        },
      ];
    },
    useRef: (initial: unknown) => {
      const index = cursor++;
      return (refs[index] ??= { current: initial });
    },
    useLayoutEffect: (effect: () => (() => void) | undefined, deps: unknown[]) => {
      const index = cursor++;
      const previous = effects[index];
      if (previous && deps.every((value, i) => Object.is(value, previous.deps[i])))
        return;
      pending.push(() => {
        previous?.cleanup?.();
        effects[index] = { deps, cleanup: effect() };
      });
    },
    useTheme: () => ({ C: {}, s: {} }),
    useLocale: () => ({ locale: "en" }),
    useSafeAreaInsets: () => ({ bottom: 0 }),
    useReducedMotion: () => reducedMotion,
    createSheetPresence,
    leagueTiers,
    leagueTierName: (tier: string) => tier,
    socialCopy: (key: string) => key,
    Easing: { bezier: (...values: number[]) => values },
    Platform: { OS: platform },
    StyleSheet: { absoluteFill: {} },
    Animated: {
      View: "Animated.View",
      Value: class {
        constructor(public current: number) {}
        interpolate(config: unknown) {
          return { value: this, config };
        }
      },
      timing: (value: any, config: any) => {
        const animation = {
          value,
          config,
          stopped: false,
          finish: (_finished: boolean) => {},
        };
        animations.push(animation);
        return {
          start: (callback: (event: { finished: boolean }) => void) => {
            animation.finish = (finished) => {
              if (finished) value.current = config.toValue;
              callback({ finished });
            };
          },
          stop: () => (animation.stopped = true),
        };
      },
    },
    Modal: "Modal",
    View: "View",
    Text: "Text",
    Pressable: "Pressable",
    ScrollView: "ScrollView",
    LeagueEmblem: "LeagueEmblem",
    X: "X",
  };
  const renderComponent = new Function(
    ...Object.keys(scope),
    `${script}\nreturn LeagueJourney;`,
  )(...Object.values(scope));
  return {
    animations,
    get closeCount() {
      return closeCount;
    },
    render(selected: string | null) {
      let tree: Element | null;
      do {
        cursor = 0;
        dirty = false;
        pending = [];
        tree = renderComponent({
          selected,
          league: { tier: leagueTiers[0], topThree: 0, ledger: initialLeagueLedger() },
          onClose: () => closeCount++,
        });
        pending.forEach((effect) => effect());
      } while (dirty);
      return tree;
    },
  };
}

function panel(tree: Element | null) {
  const result = elements(tree).find((node) => node.props.onLayout);
  assert.ok(result);
  return result;
}

test("entrance waits for measurement and all dismissal paths work immediately", () => {
  const app = harness();
  const tree = app.render("Silver");
  assert.ok(tree);
  assert.equal(app.animations.length, 0);
  tree.props.onRequestClose();
  panel(tree).props.onAccessibilityEscape();
  elements(tree)
    .filter((node) => node.type === "Pressable")
    .forEach((node) => node.props.onPress());
  assert.equal(app.closeCount, 4);
  panel(tree).props.onLayout({ nativeEvent: { layout: { height: 700 } } });
  app.render("Silver");
  const enter = app.animations.at(-1)!;
  assert.equal(enter.config.duration, 260);
  assert.equal(enter.config.toValue, 1);
  assert.equal(enter.config.useNativeDriver, true);
});

test("close retains the tier until the latest completed exit and reopen retargets", () => {
  const app = harness();
  panel(app.render("Silver")).props.onLayout({
    nativeEvent: { layout: { height: 700 } },
  });
  app.render("Silver");
  const enter = app.animations.at(-1)!;
  enter.value.current = 0.4;
  const closing = app.render(null)!;
  const exit = app.animations.at(-1)!;
  assert.equal(enter.stopped, true);
  assert.equal(exit.value.current, 0.4);
  assert.equal(exit.config.duration, 200);
  assert.ok(elements(closing).some((node) => node.children.includes("Silver")));
  const shade = closing.children[0] as Element;
  assert.equal(shade.props.pointerEvents, "none");
  assert.equal(shade.props.accessibilityElementsHidden, true);
  assert.equal(shade.props.importantForAccessibility, "no-hide-descendants");
  app.render("Gold");
  assert.equal(exit.stopped, true);
  assert.equal(app.animations.at(-1)!.value.current, 0.4);
  exit.finish(true); // A native callback may arrive after cancellation.
  const reopened = app.render("Gold");
  assert.ok(elements(reopened).some((node) => node.children.includes("Gold")));
  assert.equal((reopened!.children[0] as Element).props.pointerEvents, "auto");
  const switched = app.render("Ruby");
  assert.ok(elements(switched).some((node) => node.children.includes("Ruby")));
  app.render(null);
  const latestExit = app.animations.at(-1)!;
  latestExit.finish(false);
  assert.ok(app.render(null));
  latestExit.finish(true);
  assert.equal(app.render(null), null);
});

test("Reduce Motion uses a 160ms opacity-only fade and web uses the JS driver", () => {
  const app = harness(true, "web");
  panel(app.render("Silver")).props.onLayout({
    nativeEvent: { layout: { height: 700 } },
  });
  const tree = app.render("Silver");
  assert.equal(panel(tree).props.style.transform[0].translateY, 0);
  assert.equal(app.animations.at(-1)!.config.duration, 160);
  assert.equal(app.animations.at(-1)!.config.useNativeDriver, false);
  app.render(null);
  assert.equal(app.animations.at(-1)!.config.duration, 160);
});
