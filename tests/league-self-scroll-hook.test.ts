import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import {
  createLeagueSelfScrollController,
  leagueSelfScrollKey,
} from "../src/social/leagueSelfScroll";
import { createLeaguePreview } from "./helpers/leagueFixture";
import type { useLeagueSelfScroll } from "../src/hooks/useLeagueSelfScroll";

// Run the actual hook's effect/ref/frame wiring without accessing native or account data.
// Native tab attachment and scroll rendering still need device verification.
const source = ts.createSourceFile(
  "useLeagueSelfScroll.ts",
  readFileSync("src/hooks/useLeagueSelfScroll.ts", "utf8"),
  ts.ScriptTarget.Latest,
  true,
);
const hook = source.statements.find(
  (node): node is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(node) && node.name?.text === "useLeagueSelfScroll",
);
assert.ok(hook);
const script = ts.transpileModule(hook.getText(source).replace(/^export /, ""), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;

function harness() {
  const hooks: any[] = [];
  const frames = new Map<number, () => void>();
  let cursor = 0;
  let frameId = 0;
  let pending: (() => void)[] = [];
  const memo = (make: () => any, deps: unknown[]) => {
    const index = cursor++;
    const previous = hooks[index];
    if (!previous || deps.some((dep, i) => !Object.is(dep, previous.deps[i])))
      hooks[index] = { value: make(), deps };
    return hooks[index].value;
  };
  const scope = {
    useRef: (initial: unknown) => (hooks[cursor++] ??= { current: initial }),
    useMemo: memo,
    useCallback: (callback: Function, deps: unknown[]) => memo(() => callback, deps),
    useLayoutEffect: (run: () => void | (() => void), deps: unknown[]) => {
      const index = cursor++;
      const previous = hooks[index];
      if (!previous || deps.some((dep, i) => !Object.is(dep, previous.deps[i])))
        pending.push(() => {
          previous?.cleanup?.();
          hooks[index] = { deps, cleanup: run() };
        });
    },
    requestAnimationFrame: (callback: () => void) => {
      frames.set(++frameId, callback);
      return frameId;
    },
    cancelAnimationFrame: (id: number) => frames.delete(id),
    createLeagueSelfScrollController,
    leagueSelfScrollKey,
  };
  const renderHook = new Function(
    ...Object.keys(scope),
    `${script}; return useLeagueSelfScroll;`,
  )(...Object.values(scope)) as typeof useLeagueSelfScroll;
  return {
    render(props: Parameters<typeof useLeagueSelfScroll>[0]) {
      cursor = 0;
      const result = renderHook(props);
      const effects = pending;
      pending = [];
      effects.forEach((effect) => effect());
      return result;
    },
    nextFrame() {
      const callbacks = [...frames.values()];
      frames.clear();
      callbacks.forEach((callback) => callback());
    },
    unmount() {
      hooks.forEach((entry) => entry?.cleanup?.());
    },
  };
}

const layout = (y: number, height: number) => ({
  nativeEvent: { layout: { y, height } },
});

test("native-frame alignment waits for row, content, viewport and ref, then repeats on tab entry", () => {
  const fixture = createLeaguePreview();
  const props = { league: fixture.league, selfId: fixture.selfId, focused: true };
  const app = harness();
  let current = app.render(props);
  const scrolls: unknown[] = [];
  const node = { scrollTo: (options: unknown) => scrolls.push(options) } as any;
  current.onViewportLayout(layout(0, 500) as any);
  current.onContentSizeChange(390, 1900);
  app.nextFrame();
  assert.deepEqual(scrolls, []);
  current.onSelfLayout(layout(700, 100) as any);
  app.nextFrame();
  assert.deepEqual(scrolls, []);
  current.scrollRef(node);
  assert.deepEqual(scrolls, [], "ref/layout events must not scroll synchronously");
  app.nextFrame();
  assert.deepEqual(scrolls, [{ y: 500, animated: false }]);
  current.onScrollBeginDrag();
  current = app.render({ ...props, focused: false });
  current = app.render(props);
  assert.equal(scrolls.length, 1, "focus effect must wait for the native frame");
  app.nextFrame();
  assert.deepEqual(scrolls, [
    { y: 500, animated: false },
    { y: 500, animated: false },
  ]);
  app.render({ ...props, league: { ...fixture.league, personalXp: 999 } });
  app.nextFrame();
  assert.equal(scrolls.length, 2, "XP refresh must not restart the visit");
});

test("a manual drag cancels queued alignment and survives asynchronously arriving self data", () => {
  const fixture = createLeaguePreview();
  const props = { league: fixture.league, selfId: fixture.selfId, focused: true };
  const app = harness();
  let current = app.render({ ...props, league: { ...fixture.league, items: [] } });
  const initialKey = current.scrollKey;
  current.scrollRef({
    scrollTo: () => assert.fail("dragged visit must not scroll"),
  } as any);
  current.onViewportLayout(layout(0, 500) as any);
  current.onContentSizeChange(390, 1900);
  current.onScrollBeginDrag();
  current = app.render(props);
  assert.equal(current.scrollKey, initialKey);
  current.onSelfLayout(layout(700, 100) as any);
  app.nextFrame();
});

test("blur, missing self, identity change and unmount cannot issue stale queued scrolls", () => {
  const fixture = createLeaguePreview();
  const props = { league: fixture.league, selfId: fixture.selfId, focused: true };
  const app = harness();
  let current = app.render(props);
  const scrolls: unknown[] = [];
  const node = { scrollTo: (options: unknown) => scrolls.push(options) } as any;
  current.scrollRef(node);
  current.onViewportLayout(layout(0, 500) as any);
  current.onContentSizeChange(390, 1900);
  current.onSelfLayout(layout(700, 100) as any);
  app.render({ ...props, focused: false });
  app.nextFrame();
  assert.deepEqual(scrolls, []);
  app.render({ ...props, league: { ...fixture.league, items: [] } });
  app.nextFrame();
  assert.deepEqual(scrolls, [], "removed self row invalidates cached geometry");
  current = app.render({ ...props, selfId: "another-owner" });
  current.scrollRef(node);
  app.nextFrame();
  assert.deepEqual(scrolls, [], "another owner must not reuse old row geometry");
  current.onViewportLayout(layout(0, 500) as any);
  current.onContentSizeChange(390, 1900);
  current.onSelfLayout(layout(700, 100) as any);
  app.unmount();
  app.nextFrame();
  assert.deepEqual(scrolls, []);
});
