import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { trackCopy } from "../src/i18n/achievementTracks";
import type { ReplayTakeawayDraft } from "../src/components/ReplayTakeaway";

type Element = { type: string; props: Record<string, any> };
function takeawayHarness(initial = "Saved observation") {
  let cursor = 0;
  let dirty = false;
  let id = "first";
  let failSave = false;
  let releaseSave: (() => void) | null = null;
  let saveGate: Promise<void> | null = null;
  const slots: any[] = [];
  const effects: (() => void)[] = [];
  const edits: { id: string; takeaway: string }[] = [];
  const actions: any[] = [];
  const draftRef = { current: null as ReplayTakeawayDraft | null };
  const react = {
    useRef(value: unknown) {
      return (slots[cursor++] ??= { current: value });
    },
    useState(value: unknown) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = value;
      return [
        slots[index],
        (next: unknown) => {
          if (!Object.is(slots[index], next)) dirty = true;
          slots[index] = next;
        },
      ];
    },
    useEffect(run: () => unknown, deps: unknown[]) {
      const index = cursor++;
      const previous = slots[index];
      if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i])))
        effects.push(() => {
          previous?.cleanup?.();
          slots[index] = { deps, cleanup: run() };
        });
    },
  };
  const module = { exports: {} as Record<string, any> };
  const jsx = (type: string, props: Element["props"]) => ({ type, props });
  const compiled = ts.transpileModule(
    readFileSync("src/components/ReplayTakeaway.tsx", "utf8"),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  runInNewContext(compiled, {
    module,
    exports: module.exports,
    Error,
    require(name: string) {
      if (name === "react") return react;
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "Fragment" };
      if (name === "react-native")
        return { Text: "Text", TextInput: "TextInput", View: "View" };
      if (name === "./ui")
        return { Button: "Button", useTheme: () => ({ C: {}, s: {} }) };
      if (name.includes("LocaleProvider")) return { useLocale: () => ({ locale: "en" }) };
      if (name.includes("achievementTracks")) return { trackCopy };
      if (name.includes("lifetimeStores"))
        return {
          achievementTrackStore: { useStore: () => ({ ready: true, data: {} }) },
          achievementActionToken: () => "explicit-save",
          recordAchievementAction: async (action: unknown) => {
            actions.push(action);
            return true;
          },
        };
      if (name.includes("achievementTrackLedger"))
        return { hasAchievementAction: () => false };
      if (name.includes("replays/storage"))
        return {
          replays: {
            list: async () => [
              { id: "first", takeaway: initial },
              { id: "second", takeaway: "Second saved" },
            ],
            edit: async (clipId: string, metadata: { takeaway: string }) => {
              edits.push({ id: clipId, takeaway: metadata.takeaway });
              if (saveGate) await saveGate;
              if (failSave) throw Error("Storage failed");
            },
          },
        };
      throw Error(`Unexpected import ${name}`);
    },
  });
  let tree: Element;
  const render = () => {
    let count = 0;
    do {
      assert.ok(count++ < 12);
      dirty = false;
      cursor = 0;
      tree = module.exports.ReplayTakeaway({ id, draftRef });
      effects.splice(0).forEach((run) => run());
    } while (dirty);
  };
  const nodes = (node: Element = tree): Element[] => [
    node,
    ...[node.props.children]
      .flat(5)
      .filter((child) => child && typeof child === "object" && child.props)
      .flatMap((child) => nodes(child)),
  ];
  const input = () => nodes().find((node) => node.type === "TextInput")!;
  async function settle() {
    await new Promise(setImmediate);
    render();
  }
  return {
    render,
    settle,
    draftRef,
    edits,
    actions,
    input,
    change: (value: string) => input().props.onChangeText(value),
    saveFails: () => {
      failSave = true;
    },
    holdSave: () => {
      saveGate = new Promise<void>((resolve) => {
        releaseSave = resolve;
      });
    },
    releaseSave: () => releaseSave!(),
    changeId: () => {
      id = "second";
      render();
    },
    unmount: () => slots.forEach((slot) => slot?.cleanup?.()),
  };
}

test("takeaway draft guard sees the last keystroke before render and discard restores saved text", async () => {
  const view = takeawayHarness();
  view.render();
  assert.equal(view.draftRef.current!.isDirty(), false, "loading has no editable draft");
  await view.settle();
  assert.equal(view.draftRef.current!.isDirty(), false);
  view.change("Unsaved observation");
  assert.equal(
    view.draftRef.current!.isDirty(),
    true,
    "guard must not wait for an effect",
  );
  view.draftRef.current!.discard();
  view.render();
  assert.equal(view.input().props.value, "Saved observation");
  assert.equal(view.draftRef.current!.isDirty(), false);
  assert.equal(view.edits.length, 0);
  assert.equal(view.actions.length, 0);
});

test("explicit guard save reuses durable save once; failures retain editable draft", async () => {
  for (const fails of [false, true]) {
    const view = takeawayHarness();
    view.render();
    await view.settle();
    view.change("My next practice cue");
    if (fails) view.saveFails();
    view.holdSave();
    const first = view.draftRef.current!.save();
    const repeated = view.draftRef.current!.save();
    view.releaseSave();
    assert.equal(await first, !fails);
    assert.equal(await repeated, !fails);
    await view.settle();
    assert.equal(view.edits.length, 1);
    assert.equal(view.actions.length, fails ? 0 : 1);
    assert.equal(view.draftRef.current!.isDirty(), fails);
    assert.equal(view.input().props.value, "My next practice cue");
    assert.equal(view.input().props.editable, true);
  }
});

test("explicitly saving an erased takeaway clears text without recording a review", async () => {
  const view = takeawayHarness();
  view.render();
  await view.settle();
  view.change("");
  assert.equal(await view.draftRef.current!.save(), true);
  assert.equal(view.edits[0].takeaway, "");
  assert.equal(view.actions.length, 0);
  assert.equal(view.draftRef.current!.isDirty(), false);
});

test("stale handles and pending saves cannot save or award against a newer clip", async () => {
  const view = takeawayHarness();
  view.render();
  await view.settle();
  view.change("First clip draft");
  const oldHandle = view.draftRef.current!;
  view.holdSave();
  const pending = oldHandle.save();
  view.changeId();
  await view.settle();
  view.releaseSave();
  assert.equal(await pending, false);
  assert.equal(await oldHandle.save(), false);
  oldHandle.discard();
  view.render();
  assert.equal(view.input().props.value, "Second saved");
  assert.equal(view.actions.length, 0);
  assert.deepEqual(
    view.edits.map((edit) => edit.id),
    ["first"],
  );
  const current = view.draftRef.current!;
  view.unmount();
  assert.equal(view.draftRef.current, null);
  assert.equal(await current.save(), false);
});
