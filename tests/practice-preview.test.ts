import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import {
  createPracticePreviewStore,
  practicePreviewDrill,
} from "../src/domain/practicePreview";
import {
  createPracticeStartCountdown,
  type PracticeStartCountdownState,
} from "../src/domain/practiceStartCountdown";
import { startPracticeSets } from "../src/domain/practiceSets";
import { advancePractice } from "../src/domain/practiceActions";
import {
  initialData,
  makeSession,
  pause,
  recap,
  tickWithSignals,
} from "../src/domain/model";
import { practiceCountdownClock } from "./helpers/practiceCountdownClock";

function extracted(path: string, name: string, scope: Record<string, unknown>) {
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const declaration = source.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === name,
  )!;
  const code = ts.transpileModule(declaration.getText(source).replace(/^export /, ""), {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return new Function(...Object.keys(scope), `${code}; return ${name}`)(
    ...Object.values(scope),
  );
}

test("preview uses the real three-count then exactly five seconds and a single-drill recap", () => {
  const store = createPracticePreviewStore(1000);
  const clock = practiceCountdownClock();
  const digits: number[] = [];
  let visible: PracticeStartCountdownState | null = null;
  const countdown = createPracticeStartCountdown({
    canContinue: (expected) => store.getSnapshot().active === expected,
    show: (state) => {
      visible = state;
    },
    pulse: (state) => digits.push(state.digit),
    complete: (expected) =>
      store.update((data) => ({
        ...data,
        active: {
          ...startPracticeSets(expected),
          phase: "timer",
          running: true,
          warmed: true,
          last: 1000 + clock.now,
        },
      })),
    schedule: clock.schedule,
    clear: clock.clear,
  });
  const prepared = store.getSnapshot().active!;
  assert.equal(prepared.duration, 5);
  assert.equal(
    prepared.snapshots?.[practicePreviewDrill.id].name,
    practicePreviewDrill.name,
  );
  assert.equal(countdown.begin(prepared), true);
  for (const digit of [3, 2, 1]) {
    assert.equal(visible!.digit, digit);
    assert.equal(store.getSnapshot().active?.elapsed, 0);
    countdown.presented(visible!);
    clock.advance(1000);
  }
  assert.deepEqual(digits, [3, 2, 1]);
  let active = store.getSnapshot().active!;
  assert.equal(active.phase, "timer");
  assert.deepEqual(active.setClock?.work, [5]);
  let step = tickWithSignals(active, 8999);
  assert.ok(step.active.remaining > 0);
  step = tickWithSignals(step.active, 9001);
  assert.equal(step.active.remaining, 0);
  assert.deepEqual(step.signals, ["finish"]);
  assert.deepEqual(tickWithSignals(step.active, 20000).signals, []);
  const command = advancePractice(step.active, step.active, false, 9000)!;
  assert.equal(command.kind, "finish");
  const history = recap(command.active, 9000);
  store.update((data) => ({ ...data, active: null, history: [history] }));
  assert.ok(Math.abs(history.seconds - 5) < 0.001);
  assert.equal(history.done, 1);
  assert.equal(history.completed, true);
  assert.equal(store.getSnapshot().active, null);
  assert.equal(
    advancePractice(store.getSnapshot().active, step.active, false, 9000),
    null,
  );
});

test("preview has an independent lifetime and cannot change paused owner training", () => {
  const owner = {
    ...initialData(),
    onboarded: true,
    active: pause({ ...makeSession(["sole"], 15, 1000), running: true }, 4000),
    history: [recap(makeSession(["inside"], 15, 1000), 1000)],
    profile: { ...initialData().profile, minutes: 30 },
  };
  const before = JSON.stringify(owner);
  const store = createPracticePreviewStore(1000);
  const another = createPracticePreviewStore(2000);
  store.update((data) => ({
    ...data,
    active: null,
    history: [],
    backgroundPractice: true,
  }));
  assert.equal(store.getSnapshot().backgroundPractice, false);
  assert.equal(another.getSnapshot().active?.remaining, 5);
  assert.equal(JSON.stringify(owner), before);
  assert.notEqual(store.getSnapshot().profile, owner.profile);
  assert.notEqual(store.getSnapshot().history, owner.history);
  assert.equal(store.getSnapshot().achievementProgress, undefined);
  assert.equal(store.getSnapshot().assessments, undefined);
});

test("preview checkpoint stays in memory and never resurrects a finished preview", () => {
  const store = createPracticePreviewStore(1000);
  const running = { ...store.getSnapshot().active!, running: true };
  store.update((data) => ({ ...data, active: running }));
  store.checkpointActive({ ...running, remaining: 2 });
  assert.equal(store.getSnapshot().active?.remaining, 2);
  store.update((data) => ({ ...data, active: null }));
  store.checkpointActive(running);
  assert.equal(store.getSnapshot().active, null);
});

test("preview has no persistence or services and does not mount media or ledger actions", () => {
  const store = readFileSync("src/domain/practicePreview.ts", "utf8");
  assert.doesNotMatch(
    store,
    /(?:AsyncStorage|lifetimeStores|notifications|network|fetch)\s*(?:[.(]|["'])/,
  );
  const practice = readFileSync("src/screens/Practice.tsx", "utf8");
  assert.match(practice, /!practicePreview\s*\?\s*\(?\s*<SessionAchievementActions/);
  assert.match(practice, /!practicePreview\s*\?\s*\(?\s*<PracticeDrillVideo/);
  const app = readFileSync("App.tsx", "utf8");
  assert.match(app, /__DEV__\s*\?\s*\(\s*<Stack.Screen\s+name="DevDrillPreview"/);
});

test("the actual preview provider renders with only memory dependencies and rejects every saved-data operation", async () => {
  let store: ReturnType<typeof createPracticePreviewStore> | undefined;
  const provider = extracted("src/state/AppState.tsx", "PracticePreviewProvider", {
    React: { createElement: (_type: unknown, props: unknown) => props },
    Context: { Provider: "memory-context" },
    useState: (create: () => unknown) => [(store ??= create() as typeof store)],
    useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
    createPracticePreviewStore,
    practicePreviewDrill,
  });
  const { value } = provider({ children: "real Practice screen" });
  assert.equal(value.practicePreview, true);
  assert.equal(value.data.active.remaining, 5);
  assert.equal(value.data, value.savedData);
  for (const operation of [
    "reset",
    "exportRecoveryRaw",
    "restoreTrainingBackup",
    "listTrainingRecoveryCopies",
    "readTrainingRecoveryCopy",
    "startFreshPreservingBackup",
    "setBackgroundPractice",
  ])
    await assert.rejects(value[operation](), /unavailable in a preview/);
  value.update((data: ReturnType<typeof initialData>) => ({ ...data, active: null }));
  assert.equal(provider({ children: null }).value.data.active, null);
});

test("the real preview recap leaves ledger actions and owner navigation entirely unmounted", () => {
  const store = createPracticePreviewStore(1000);
  const h = recap(store.getSnapshot().active!, 1000);
  store.update((data) => ({ ...data, active: null, history: [h] }));
  const nodes: { type: string; props: any }[] = [];
  const symbols = Object.fromEntries(
    [
      "Page",
      "Button",
      "CompletionReveal",
      "View",
      "Check",
      "Title",
      "Text",
      "SessionAchievementActions",
      "Chip",
      "Disclosure",
      "Link",
    ].map((name) => [name, name]),
  );
  const render = extracted("src/screens/Practice.tsx", "Recap", {
    ...symbols,
    React: {
      createElement: (type: string, props: any, ...children: unknown[]) => {
        const node = { type, props: { ...props, children } };
        nodes.push(node);
        return node;
      },
    },
    useApp: () => ({
      data: store.getSnapshot(),
      update: store.update,
      catalog: [practicePreviewDrill],
      practicePreview: true,
    }),
    useTheme: () => ({ C: {}, s: {} }),
    useLocale: () => ({ text: (value: string) => value, locale: "en" }),
    usePracticeReducedMotion: () => true,
    presentPracticeSummary: () => undefined,
    time: (value: number) => String(value),
  });
  let closed = false;
  render({
    navigation: {
      popToTop: () => {
        closed = true;
      },
    },
    route: { params: { id: h.id } },
  });
  assert.equal(
    nodes.some((node) => node.type === "SessionAchievementActions"),
    false,
  );
  assert.equal(
    nodes.some((node) => node.type === "Link"),
    false,
  );
  nodes.find((node) => node.type === "Chip")!.props.onPress();
  assert.equal(store.getSnapshot().history[0].effort, "Easy");
  nodes
    .find((node) => node.type === "Button" && node.props.label === "Done")!
    .props.onPress();
  assert.equal(closed, true);
});
