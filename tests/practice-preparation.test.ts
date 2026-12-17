import {
  canAutoStartPractice,
  createPracticeStartCountdown,
  samePreparedPractice,
  type PracticeStartCountdownState,
} from "../src/domain/practiceStartCountdown";
import { practiceCountdownClock } from "./helpers/practiceCountdownClock";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { drills } from "../src/data/drills";
import {
  currentDrillResult,
  initialData,
  makeSession,
  tick,
  time,
  type Active,
  type AppData,
} from "../src/domain/model";
import { sessionAchievementContext } from "../src/domain/achievementContext";
import { practiceDrillDescription } from "../src/i18n/practiceDrillDescription";
import { drillTarget } from "../src/domain/targets";
import { practiceFlowCopy } from "../src/i18n/practiceFlow";
import { practiceSetWork, startPracticeSets } from "../src/domain/practiceSets";
import { keepPracticeTraining, discardPracticeSession } from "../src/domain/practiceExit";
import {
  samePracticeBlock,
  skipPracticeSegment,
  advancePractice,
} from "../src/domain/practiceActions";
import { pause, recap } from "../src/domain/model";
import {
  finalPracticeBlockEnded,
  practiceBlockEnded,
  finalPracticeResult,
  finishPracticeData,
} from "../src/domain/practiceCompletion";
import { practiceControlCopy } from "../src/i18n/practiceControls";
import { trainingChecklistCopy } from "../src/i18n/trainingChecklist";

const source = ts.createSourceFile(
  "Practice.tsx",
  readFileSync("src/screens/Practice.tsx", "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
const functions = ["resolvePracticeDrill", "Practice"].map((name) => {
  const declaration = source.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === name,
  );
  assert.ok(declaration);
  return declaration.getText(source).replace(/^export /, "");
});
const script = ts.transpileModule(functions.join("\n"), {
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
}).outputText;
type Element = { type: string; props: Record<string, any>; children: unknown[] };
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("type" in node)) return [];
  const element = node as Element;
  return [element, ...element.children.flatMap(elements)];
}
function pageFooter(tree: Element) {
  return elements(tree).find((node) => node.type === "Page")?.props.footer;
}
function harness(
  locale: "en" | "es",
  initial?: Active,
  existing: AppData = initialData(),
  requestedStart?: string,
) {
  let active = initial ?? makeSession(["inside", "sole"], 15, 1000, drills);
  let data: AppData = {
    ...existing,
    active: active as Active | null,
    backgroundPractice: false,
  };
  const alerts: {
    title: string;
    message: string;
    buttons: { text: string; onPress?: () => void }[];
    options?: { onDismiss?: () => void };
  }[] = [];
  const dispatches: unknown[] = [];
  let prevent: ((event: { data: { action: object } }) => void) | undefined;
  const refs: { current: any }[] = [];
  let cursor = 0;
  let handoff: (() => void) | undefined;
  let focused = true;
  let now = active.last;
  let pauseDelay = 0;
  const appState = {
    currentState: "active",
    addEventListener: () => ({ remove: () => {} }),
  };
  const route = { params: { autoStartSessionId: requestedStart } };
  const navigation = {
    setParams: (params: object) => Object.assign(route.params, params),
    setOptions: () => {},
    dispatch: (action: object) => dispatches.push(action),
    replace: (name: string, params: object) => {
      const action = { type: "REPLACE", name, params };
      if (prevent) prevent({ data: { action } });
      else dispatches.push(action);
    },
  };
  const timers = practiceCountdownClock();
  const pulses: number[] = [];
  let countdownState: PracticeStartCountdownState | null = null;
  let countdownComplete: (expected: Active) => void = () => {};
  const countdownController = createPracticeStartCountdown({
    canContinue: (expected) => samePreparedPractice(active, expected),
    show: (state) => {
      countdownState = state;
      if (state) countdownController.presented(state);
    },
    pulse: () => pulses.push(timers.now),
    complete: (expected) => countdownComplete(expected),
    schedule: timers.schedule,
    clear: timers.clear,
  });
  let commits = 0;
  const scope = {
    React: {
      createElement: (type: string, props: object, ...children: unknown[]) => ({
        type,
        props: props ?? {},
        children,
      }),
    },
    useApp: () => ({
      data,
      catalog: drills,
      update: (change: (data: AppData) => AppData) => {
        data = change(data);
        active = data.active as Active;
      },
      backgroundClockBusy: false,
      setBackgroundPractice: () => {},
    }),
    useWindowDimensions: () => ({ width: 390, height: 844 }),
    useTheme: () => ({ C: {}, s: {} }),
    useLocale: () => ({ locale, text: (value: string) => value }),
    usePracticeReducedMotion: () => true,
    usePracticeStartCountdown: (options: { onComplete: (expected: Active) => void }) => {
      countdownComplete = options.onComplete;
      return {
        countdown: countdownState,
        busy: countdownState !== null,
        presented: countdownController.presented,
        begin: countdownController.begin,
        cancel: countdownController.cancel,
      };
    },
    samePreparedPractice,
    canAutoStartPractice,
    useIsFocused: () => focused,
    AppState: appState,
    Date: { now: () => now },
    useFinalPracticeCompletion: (options: {
      blocked: boolean;
      current: () => Active | null;
      finish: (active: Active) => boolean;
    }) => {
      handoff = () => {
        const current = options.current();
        if (current && !options.blocked && finalPracticeBlockEnded(current))
          options.finish(current);
      };
      handoff();
    },
    finalPracticeBlockEnded,
    practiceBlockEnded,
    finalPracticeResult,
    finishPracticeData,
    currentDrillResult,
    skipPracticeSegment: (live: Active | null, visible: Active) =>
      skipPracticeSegment(live, visible, now),
    useRef: (value: unknown) => {
      const index = cursor++;
      return (refs[index] ??= { current: value });
    },
    usePreventRemove: (enabled: boolean, callback: typeof prevent) => {
      prevent = enabled ? callback : undefined;
    },
    Alert: {
      alert: (
        title: string,
        message: string,
        buttons: (typeof alerts)[number]["buttons"],
        options?: (typeof alerts)[number]["options"],
      ) => alerts.push({ title, message, buttons, options }),
    },
    haptic: () => {},
    practiceFlowCopy,
    practiceSetWork,
    startPracticeSets,
    keepPracticeTraining: (live: Active | null, paused: Active, wasRunning: boolean) =>
      keepPracticeTraining(live, paused, wasRunning, now),
    discardPracticeSession,
    samePracticeBlock,
    advancePractice,
    recap,
    useEffect: (callback: () => unknown) => {
      callback();
    },
    usePracticeClock: () => ({
      active,
      current: () => (active ? tick(active, Math.max(active.last, now)) : null),
      pauseCurrent: () => {
        now += pauseDelay;
        pauseDelay = 0;
        active = pause(active, Math.max(active.last, now));
        data = { ...data, active };
        return active;
      },
      commit: (next: Active) => {
        active = next;
        data = { ...data, active };
        commits++;
      },
    }),
    practiceControlCopy,
    trainingChecklistCopy,
    sessionAchievementContext,
    drillTarget,
    time,
    practiceDrillDescription,
    presentDrillTarget: () => "Target",
    trainingNeedCue: () => null,
    drillName: (drill: { name: string }) => drill.name,
    gearLabel: (gear: string) => gear,
    spaceLabel: (space: string) => space,
    template: (key: string) => key,
    ...Object.fromEntries(
      [
        "Page",
        "View",
        "BlurTargetView",
        "PracticeStartOverlay",
        "Text",
        "Button",
        "Link",
        "Disclosure",
        "Title",
        "PracticeDrillVideo",
        "PracticeTimerValue",
        "Chip",
        "ArrowRight",
        "Play",
        "Pause",
        "Check",
        "CircleCheck",
        "CompletionReveal",
        "Steps",
      ].map((name) => [name, name]),
    ),
  };
  const handoffSource = ts.createSourceFile(
    "useNextPracticeDrill.ts",
    readFileSync("src/hooks/useNextPracticeDrill.ts", "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const handoffDeclaration = handoffSource.statements.find(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === "useNextPracticeDrill",
  )!;
  const handoffScript = ts.transpileModule(
    handoffDeclaration.getText(handoffSource).replace(/^export /, ""),
    { compilerOptions: { target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  const useNextPracticeDrill = new Function(
    ...Object.keys(scope),
    `${handoffScript}; return useNextPracticeDrill;`,
  )(...Object.values(scope));
  const render = new Function(
    ...Object.keys(scope),
    "useNextPracticeDrill",
    `${script}\nreturn Practice;`,
  )(...Object.values(scope), useNextPracticeDrill);
  return {
    get active() {
      return active;
    },
    get data() {
      return data;
    },
    alerts,
    dispatches,
    timers,
    pulses,
    appState,
    delayPause: (milliseconds: number) => {
      pauseDelay = milliseconds;
    },
    setFocused: (value: boolean) => {
      focused = value;
    },
    advanceTime: (milliseconds: number) => {
      now += milliseconds;
      active = tick(active, Math.max(active.last, now));
      data = { ...data, active };
    },
    back: () => prevent?.({ data: { action: { type: "GO_BACK" } } }),
    handoff: () => handoff?.(),
    setLiveActive: (next: Active) => {
      active = next;
      data = { ...data, active };
    },
    get commits() {
      return commits;
    },
    render: () => {
      cursor = 0;
      return render({ navigation, route }) as Element;
    },
  };
}

test("first preparation opens without starting time; Start drill warms and starts only the real block", () => {
  for (const locale of ["en", "es"] as const) {
    const initial = {
      ...makeSession(["v-pull", "sole"], 15, 1000, drills),
      duration: 260,
      remaining: 260,
    };
    const app = harness(locale, initial);
    const before = app.active;
    const tree = app.render();
    assert.equal(app.active, before);
    assert.equal(app.commits, 0);
    const nodes = elements([tree, pageFooter(tree)]);
    const copy = trainingChecklistCopy(locale);
    const expectedWork = practiceSetWork(
      before.duration,
      before.snapshots?.[before.ids[0]].target,
    );
    assert.equal(expectedWork.length, 7);
    const setHeading = nodes.find((node) => node.props.accessibilityRole === "header");
    assert.ok(setHeading);
    assert.deepEqual(setHeading.children, [
      practiceFlowCopy(locale).set(1, expectedWork.length),
    ]);
    const timer = nodes.find((node) => node.props.accessibilityRole === "timer");
    assert.ok(timer);
    assert.deepEqual(timer.children, ["0:00"]);
    assert.equal(timer.props.accessibilityLabel, practiceFlowCopy(locale).readyTimer);
    assert.equal(
      nodes.some((node) => node.type === "Disclosure" || node.type === "Chip"),
      false,
    );
    assert.equal(
      nodes.some(
        (node) => node.props.label === "Details" || node.props.label === "Detalles",
      ),
      false,
    );
    assert.ok(nodes.some((node) => node.type === "PracticeDrillVideo"));
    const videoIndex = nodes.findIndex((node) => node.type === "PracticeDrillVideo");
    assert.deepEqual(nodes[videoIndex + 1].children, [
      practiceDrillDescription(
        drills.find((drill) => drill.id === "v-pull")!,
        locale,
      ),
    ]);

    assert.equal(
      nodes.some((node) => node.props.label === "Warm-up done"),
      false,
    );
    const start = nodes.find(
      (node) => node.type === "Button" && node.props.label === copy.startDrill,
    );
    assert.ok(start);
    assert.equal(start.props.feedback, false);
    start.props.onPress();
    assert.equal(app.commits, 0);
    assert.equal(app.active, before);
    assert.deepEqual(app.pulses, [0]);
    const pendingTree = app.render();
    assert.ok(
      elements(pendingTree).some(
        (node) =>
          node.type === "PracticeStartOverlay" && node.props.countdown.digit === 3,
      ),
    );
    app.timers.advance(2999);
    assert.equal(app.commits, 0);
    assert.equal(app.active.phase, "setup");
    assert.equal(app.active.elapsed, 0);
    assert.deepEqual(app.pulses, [0, 1000, 2000]);
    app.timers.advance(1);
    assert.equal(app.commits, 1);
    assert.equal(app.active.warmed, true);
    assert.equal(app.active.phase, "timer");
    assert.equal(app.active.running, true);
    assert.equal(app.active.elapsed, 0);
    assert.equal(app.active.blockElapsed, 0);
    assert.equal(app.active.remaining, before.duration);
    assert.ok(app.active.setClock);
    assert.deepEqual(app.active.setClock.work, expectedWork);
    assert.deepEqual(app.active.results, []);
    assert.equal(app.active.snapshots, before.snapshots);
    const afterFiveSeconds = tick(app.active, app.active.last + 5000);
    assert.equal(afterFiveSeconds.elapsed, 5, "No warm-up minutes are credited");
    assert.equal(afterFiveSeconds.remaining, before.duration - 5);
    const activeTree = app.render();
    const activeHeading = elements(activeTree).find(
      (node) => node.props.accessibilityRole === "header",
    )!;
    assert.deepEqual(activeHeading.children, setHeading.children);
    const activeTimer = elements(activeTree).find(
      (node) => node.props.accessibilityRole === "timer",
    )!;
    assert.deepEqual(activeTimer.children, [time(app.active.setClock!.remaining)]);
    assert.notDeepEqual(activeTimer.children, ["0:00"]);
  }
});

test("reopening a frozen paused drill preserves its block and never invokes Start", () => {
  const active: Active = {
    ...makeSession(["inside", "sole"], 15, 1000, drills),
    warmed: true,
    phase: "timer",
    elapsed: 15,
    blockElapsed: 15,
    remaining: 375,
    running: false,
  };
  const app = harness("en", active);
  const tree = app.render();
  assert.equal(app.active, active);
  assert.equal(app.commits, 0);
  const buttons = elements(pageFooter(tree)).filter((node) => node.type === "Button");
  assert.ok(buttons.some((node) => node.props.label === "Resume"));
  assert.equal(
    buttons.some((node) => node.props.label === "Start drill"),
    false,
  );
});

test("native removal pauses before a localized three-action prompt and Keep resumes only previously running work", () => {
  const prepared = makeSession(["inside", "sole"], 15, 1000, drills);
  const started = {
    ...startPracticeSets(prepared, prepared.snapshots?.inside.target),
    warmed: true,
    phase: "timer" as const,
    running: true,
  };
  const rest = tick(started, started.last + started.setClock!.remaining * 1000);
  for (const locale of ["en", "es"] as const) {
    for (const initial of [prepared, started, rest, { ...started, running: false }]) {
      const app = harness(locale, initial);
      app.render();
      app.back();
      assert.equal(app.active.running, false);
      const paused = app.active;
      assert.equal(app.alerts.length, 1);
      const alert = app.alerts[0];
      const copy = practiceFlowCopy(locale);
      assert.equal(alert.title, copy.leaveTitle);
      assert.deepEqual(
        alert.buttons.map((button) => button.text),
        [copy.keep, copy.save, copy.discard],
      );
      app.back();
      assert.equal(app.alerts.length, 1, "Repeated native Back cannot stack prompts");
      alert.buttons[0].onPress!();
      assert.equal(app.active.running, initial.running);
      assert.equal(app.active.remaining, paused.remaining);
      assert.deepEqual(app.active.setClock, paused.setClock);
      assert.equal(app.active.elapsed, initial.elapsed);
      assert.equal(app.dispatches.length, 0);
      const committed = app.commits;
      alert.buttons[0].onPress!();
      assert.equal(
        app.commits,
        committed,
        "A repeated stale dialog callback cannot resume twice",
      );
    }
  }
});

test("Save & exit retains exact resumable prep/work/rest state and never makes history or XP", () => {
  const prepared = makeSession(["inside", "sole"], 15, 1000, drills);
  const started = {
    ...startPracticeSets(prepared, prepared.snapshots?.inside.target),
    warmed: true,
    phase: "timer" as const,
    running: true,
  };
  const rest = tick(started, started.last + started.setClock!.remaining * 1000);
  for (const initial of [prepared, started, rest, { ...started, running: false }]) {
    const app = harness("en", initial);
    const history = app.data.history;
    app.render();
    app.back();
    const paused = app.active;
    const save = app.alerts[0].buttons[1];
    save.onPress!();
    assert.equal(app.active, paused);
    assert.equal(app.data.active, paused);
    assert.equal(app.active.running, false);
    assert.equal(app.data.history, history);
    assert.equal(app.dispatches.length, 1);
    save.onPress!();
    assert.equal(app.dispatches.length, 1);
  }
});

test("Discard removes only the unsaved active session and leaves earned history intact", () => {
  const existing = initialData();
  existing.history = [
    {
      id: "earned",
      date: new Date(0).toISOString(),
      done: 1,
      total: 1,
      seconds: 60,
      skipped: 0,
      completed: true,
    },
  ];
  const initial = {
    ...makeSession(["inside"], 5, 1000, drills),
    elapsed: 15,
    blockElapsed: 15,
    remaining: 165,
    running: true,
    phase: "timer" as const,
    warmed: true,
  };
  const app = harness("en", initial, existing);
  app.render();
  app.back();
  const discard = app.alerts[0].buttons[2];
  discard.onPress!();
  assert.equal(app.active, null);
  assert.equal(app.data.active, null);
  assert.equal(app.data.history, existing.history);
  assert.equal(app.data.achievementProgress, existing.achievementProgress);
  assert.equal(app.dispatches.length, 1);
  discard.onPress!();
  assert.equal(app.dispatches.length, 1);
});

test("completed nonfinal drill automatically opens the next video/setup and waits for Start drill", () => {
  const initial = {
    ...makeSession(["inside", "sole"], 15, 1000, drills),
    remaining: 0,
    elapsed: 390,
    blockElapsed: 390,
    running: false,
    phase: "timer" as const,
    warmed: true,
  };
  const app = harness("en", initial);
  const pending = app.render();
  assert.equal(elements(pending).some((node) => node.type === "Button"), false);
  assert.equal(app.active.index, 1);
  assert.equal(app.active.phase, "setup");
  assert.equal(app.active.running, false);
  assert.equal(app.active.results?.length, 1);
  assert.equal(app.active.results?.[0].status, "done");
  assert.equal(app.active.setClock, undefined);
  const tree = app.render();
  assert.equal(elements(tree).find((node) => node.type === "PracticeDrillVideo")?.props.id, "sole");
  assert.equal(elements(tree).some((node) => node.children.includes("Drill complete")), false);
  const button = elements(pageFooter(tree)).find((node) => node.type === "Button")!;
  assert.equal(button.props.label, "Start drill");
  assert.equal(app.data.history.length, 0);
  app.advanceTime(60000);
  app.render();
  assert.equal(app.active.index, 1);
  assert.equal(app.active.running, false);
  assert.equal(app.active.results?.length, 1);
  assert.equal(app.active.blockElapsed, 0);
  assert.equal(app.pulses.length, 0);
  button.props.onPress();
  app.render();
  app.timers.advance(3000);
  assert.equal(app.active.phase, "timer");
  assert.equal(app.active.running, true);
});

test("last timer hands off without an extra Finish button and cannot duplicate saved history", () => {
  const initial = {
    ...makeSession(["inside"], 5, 1000, drills),
    remaining: 0,
    elapsed: 180,
    blockElapsed: 180,
    running: false,
    phase: "timer" as const,
    warmed: true,
  };
  const app = harness("en", initial);
  const tree = app.render();
  assert.equal(
    elements(tree).some((node) => node.type === "Button"),
    false,
  );
  assert.equal(app.active, null);
  assert.equal(app.data.active, null);
  assert.equal(app.data.history.length, 1);
  assert.equal(app.data.history[0].id, initial.id);
  assert.equal(app.data.history[0].completed, true);
  assert.equal(app.data.history[0].seconds, 180);
  assert.equal(app.data.history[0].drills?.length, 1);
  assert.equal(app.alerts.length, 0, "Finishing bypasses the exit confirmation");
  assert.deepEqual(app.dispatches, [
    { type: "REPLACE", name: "Recap", params: { id: initial.id, celebrate: true } },
  ]);
  app.render();
  assert.equal(app.data.history.length, 1);
  assert.equal(app.dispatches.length, 1);
});

test("a pre-render final-timer callback cannot override Save or Discard from the real Back prompt", () => {
  for (const choice of [0, 1, 2]) {
    const initial = {
      ...makeSession(["inside"], 5, 1000, drills),
      warmed: true,
      phase: "timer" as const,
      running: true,
    };
    const app = harness("en", initial);
    app.render();
    app.setLiveActive(tick(initial, initial.last + initial.duration * 1000));
    app.back();
    app.alerts[0].buttons[choice].onPress!();
    // The listener registered before the alert still has its original props.
    app.handoff();
    if (choice === 0) {
      assert.equal(app.data.history.length, 1);
      assert.equal((app.dispatches[0] as { name: string }).name, "Recap");
    } else {
      assert.equal(app.data.history.length, 0);
      assert.deepEqual(app.dispatches, [{ type: "GO_BACK" }]);
      assert.equal(app.data.active === null, choice === 2);
    }
  }
});

test("Practice preserves a custom frozen instruction verbatim without Details, photos or movement options", () => {
  const initial = makeSession(["inside"], 5, 1000, drills);
  initial.snapshots!.inside.cue =
    "Guide the ball with gentle inside touches. This second sentence stays in the frozen snapshot.";
  const app = harness("en", initial);
  const tree = app.render();
  const nodes = elements(tree);
  const videoIndex = nodes.findIndex((node) => node.type === "PracticeDrillVideo");
  assert.ok(videoIndex >= 0);
  assert.equal(nodes[videoIndex + 1].type, "Text");
  assert.deepEqual(nodes[videoIndex + 1].children, [initial.snapshots!.inside.cue]);
  assert.equal(
    nodes.some((node) =>
      [
        "Disclosure",
        "Chip",
        "DrillInstructions",
        "DrillMovement",
        "AnimatedDrillGuide",
      ].includes(node.type),
    ),
    false,
  );
  assert.equal(
    nodes.some(
      (node) => node.props.label === "Photo" || node.props.label === "Movement guide",
    ),
    false,
  );
  assert.equal(app.active, initial);
  assert.match(app.active.snapshots!.inside.cue!, /second sentence/);
  assert.equal(app.commits, 0);
});

test("Back during the start countdown cancels it before the exit prompt and Keep cannot revive it", () => {
  const app = harness("en");
  let tree = app.render();
  const start = elements(pageFooter(tree)).find((node) => node.type === "Button")!;
  start.props.onPress();
  start.props.onPress();
  assert.deepEqual(app.pulses, [0]);
  app.timers.advance(1000);
  tree = app.render();
  const disabledStart = elements(pageFooter(tree)).find(
    (node) => node.type === "Button",
  )!;
  assert.equal(disabledStart.props.disabled, true);
  app.back();
  assert.equal(app.alerts.length, 1);
  assert.equal(app.active.phase, "setup");
  assert.equal(app.active.running, false);
  assert.equal(app.active.elapsed, 0);
  app.alerts[0].buttons[0].onPress!();
  app.timers.advance(10000);
  assert.equal(app.active.phase, "setup");
  assert.equal(app.active.running, false);
  assert.equal(app.active.elapsed, 0);
  assert.deepEqual(app.pulses, [0, 1000]);
  const reopened = app.render();
  assert.equal(
    elements(reopened).some((node) => node.type === "PracticeStartOverlay"),
    false,
  );
  const timer = elements(reopened).find(
    (node) => node.props.accessibilityRole === "timer",
  )!;
  assert.deepEqual(timer.children, ["0:00"]);
});

test("Skip changes its label with the live segment and an ended skipped set stays honest", () => {
  const prepared = {
    ...makeSession(["inside"], 5, 1000, drills),
    duration: 70,
    remaining: 70,
  };
  const initial = {
    ...startPracticeSets(prepared, "12 touches per 30-second work round."),
    phase: "timer" as const,
    warmed: true,
    running: false,
  };
  const app = harness("en", initial);
  let tree = app.render();
  let footer = elements(pageFooter(tree));
  const primary = footer.find((node) => node.type === "Button")!;
  assert.equal(primary.props.feedback, "light");
  let skip = footer.find((node) => node.type === "Link")!;
  assert.equal(skip.props.label, "Skip set");
  assert.equal(skip.props.feedback, "light");
  skip.props.onPress();
  assert.equal(app.active.setClock?.phase, "work");
  app.alerts.at(-1)!.buttons[1].onPress!();
  assert.equal(app.active.running, false);
  assert.equal(app.active.setClock?.phase, "rest");
  tree = app.render();
  footer = elements(pageFooter(tree));
  skip = footer.find((node) => node.type === "Link")!;
  assert.equal(skip.props.label, "Skip rest");
  assert.equal(
    elements(tree).some(
      (node) =>
        node.type === "Text" &&
        node.children.some(
          (child) => typeof child === "string" && child.startsWith("Next: Set"),
        ),
    ),
    false,
  );
  skip.props.onPress();
  assert.equal(app.active.setClock?.index, 1);
  assert.equal(app.active.running, false);
  tree = app.render();
  footer = elements(pageFooter(tree));
  skip = footer.find((node) => node.type === "Link")!;
  skip.props.onPress();
  app.alerts.at(-1)!.buttons[1].onPress!();
  assert.equal(app.active.remaining, 0);
  assert.equal(currentDrillResult(app.active)?.status, "skipped");
  tree = app.render();
  assert.equal(app.data.active, null);
  assert.equal(app.data.history[0].completed, false);
  assert.equal(app.data.history[0].done, 0);
  assert.equal(
    elements(tree).some((node) => node.type === "CircleCheck"),
    false,
  );
  assert.equal(
    elements(pageFooter(tree)).some((node) => node.type === "Link"),
    false,
  );
});

function skipConfirmationSession(running = true): Active {
  const prepared = {
    ...makeSession(["inside"], 5, 1000, drills),
    duration: 70,
    remaining: 70,
  };
  return {
    ...startPracticeSets(prepared, "Work for up to 30 seconds, then rest"),
    phase: "timer",
    warmed: true,
    running,
  };
}

test("Skip set pauses before its localized prompt; cancel, dismiss and confirm exclude dialog time and resolve once", () => {
  for (const locale of ["en", "es"] as const) {
    for (const running of [true, false]) {
      for (const choice of ["cancel", "dismiss", "confirm"] as const) {
        const app = harness(locale, skipConfirmationSession(running));
        const tree = app.render();
        const skip = elements(pageFooter(tree)).find((node) => node.type === "Link")!;
        app.advanceTime(5000);
        skip.props.onPress();
        const paused = app.active;
        assert.equal(paused.running, false);
        assert.equal(paused.elapsed, running ? 5 : 0);
        assert.equal(paused.setClock?.phase, "work");
        assert.equal(paused.setClock?.remaining, running ? 25 : 30);
        assert.equal(paused.skippedWork, undefined);
        const copy = practiceFlowCopy(locale);
        const prompt = app.alerts[0];
        assert.equal(prompt.title, copy.skipSetTitle);
        assert.equal(prompt.message, copy.skipSetMessage);
        assert.deepEqual(
          prompt.buttons.map((button) => button.text),
          [copy.keep, copy.skipSet],
        );
        skip.props.onPress();
        app.back();
        assert.equal(app.alerts.length, 1, "Skip and Back cannot stack prompts");
        app.advanceTime(120000);
        assert.equal(app.active.remaining, paused.remaining);
        assert.equal(app.active.elapsed, paused.elapsed);
        if (choice === "dismiss") prompt.options!.onDismiss!();
        else prompt.buttons[choice === "confirm" ? 1 : 0].onPress!();
        assert.equal(app.active.running, running);
        assert.equal(app.active.elapsed, paused.elapsed);
        assert.equal(app.active.setClock?.phase, choice === "confirm" ? "rest" : "work");
        assert.equal(
          app.active.setClock?.remaining,
          choice === "confirm" ? 10 : paused.setClock?.remaining,
        );
        assert.deepEqual(
          app.active.skippedWork,
          choice === "confirm" ? [paused.setClock!.remaining, 0] : undefined,
        );
        const resolved = app.active;
        const commits = app.commits;
        prompt.options!.onDismiss!();
        prompt.buttons[0].onPress!();
        prompt.buttons[1].onPress!();
        assert.equal(app.active, resolved);
        assert.equal(app.commits, commits);
        app.advanceTime(2000);
        assert.equal(
          app.active.elapsed,
          paused.elapsed + (running && choice !== "confirm" ? 2 : 0),
        );
        assert.equal(
          app.active.setClock?.remaining,
          resolved.setClock!.remaining - (running ? 2 : 0),
        );
      }
    }
  }
});

test("confirmed last-set skip opens the next setup once, preserves partial credit, and rejects old skip callbacks", () => {
  for (const seconds of [0, 5]) {
    const start = { ...skipConfirmationSession(), ids: ["inside", "sole"] };
    const rest = tick(start, start.last + 30000);
    const last = tick(rest, rest.last + 10000);
    const initial = tick(last, last.last + seconds * 1000);
    const app = harness("en", initial);
    const skip = elements(pageFooter(app.render())).find((node) => node.type === "Link")!;
    skip.props.onPress();
    const prompt = app.alerts[0];
    app.advanceTime(120000);
    app.render();
    assert.equal(app.active.index, 0, "a pending confirmation cannot advance");
    prompt.buttons[1].onPress!();
    app.render();
    assert.equal(app.active.index, 1);
    assert.equal(app.active.phase, "setup");
    assert.equal(app.active.running, false);
    assert.equal(app.active.results?.length, 1);
    assert.equal(app.active.results?.[0].seconds, 30 + seconds);
    assert.equal(app.active.results?.[0].fullDrill, false);
    assert.equal(app.data.history.length, 0);
    const prepared = app.active;
    const commits = app.commits;
    prompt.buttons[0].onPress!();
    prompt.buttons[1].onPress!();
    prompt.options!.onDismiss!();
    skip.props.onPress();
    app.render();
    assert.equal(app.active, prepared);
    assert.equal(app.commits, commits);
    assert.equal(app.alerts.length, 1);
    assert.equal(app.pulses.length, 0);
  }
});

test("a natural last-set end reached while pausing opens next setup without a skip prompt", () => {
  const start = { ...skipConfirmationSession(), ids: ["inside", "sole"] };
  const rest = tick(start, start.last + 30000);
  const last = tick(rest, rest.last + 10000);
  const app = harness("en", last);
  const skip = elements(pageFooter(app.render())).find((node) => node.type === "Link")!;
  app.delayPause(30000);
  skip.props.onPress();
  assert.equal(app.alerts.length, 0);
  app.render();
  assert.equal(app.active.index, 1);
  assert.equal(app.active.phase, "setup");
  assert.equal(app.active.running, false);
  assert.equal(app.active.results?.[0].fullDrill, true);
});

test("skip callbacks cannot act on replacements or resume in background or on another screen", () => {
  for (const choice of [0, 1]) {
    for (const state of ["replaced", "background", "unfocused"] as const) {
      const app = harness("en", skipConfirmationSession());
      const skip = elements(pageFooter(app.render())).find(
        (node) => node.type === "Link",
      )!;
      skip.props.onPress();
      if (state === "replaced") app.setLiveActive({ ...app.active, id: "replacement" });
      if (state === "background") app.appState.currentState = "background";
      if (state === "unfocused") {
        app.setFocused(false);
        app.render();
      }
      const before = app.active;
      app.alerts[0].buttons[choice].onPress!();
      assert.equal(app.active.running, false);
      assert.equal(app.active.elapsed, 0);
      if (state === "replaced") assert.equal(app.active, before);
      else assert.equal(app.active.setClock?.phase, choice === 1 ? "rest" : "work");
    }
  }
});

test("a work boundary reached before or while pausing never prompts for or skips the following rest", () => {
  for (const duringPause of [false, true]) {
    const app = harness("en", skipConfirmationSession());
    const skip = elements(pageFooter(app.render())).find((node) => node.type === "Link")!;
    if (duringPause) app.delayPause(30000);
    else app.advanceTime(30000);
    skip.props.onPress();
    assert.equal(app.alerts.length, 0);
    assert.equal(app.active.running, true);
    assert.equal(app.active.elapsed, 30);
    assert.equal(app.active.setClock?.phase, "rest");
    assert.equal(app.active.setClock?.remaining, 10);
    assert.equal(app.active.skippedWork, undefined);
  }
});

test("cancelled skip restores normal Back behavior; exit prompts block stale skip controls", () => {
  const app = harness("en", skipConfirmationSession());
  const skip = elements(pageFooter(app.render())).find((node) => node.type === "Link")!;
  skip.props.onPress();
  app.alerts[0].buttons[0].onPress!();
  app.back();
  assert.equal(app.alerts[1].title, practiceFlowCopy("en").leaveTitle);
  skip.props.onPress();
  assert.equal(app.alerts.length, 2);
  assert.equal(app.active.running, false);
  app.alerts[1].buttons[1].onPress!();
  app.alerts[0].buttons[1].onPress!();
  assert.equal(app.active.running, false);
  assert.equal(app.active.skippedWork, undefined);
  assert.deepEqual(app.dispatches, [{ type: "GO_BACK" }]);
});

test("confirmed last and legacy sets finish once with only pre-prompt work credited", () => {
  const multi = skipConfirmationSession();
  const rest = tick(multi, multi.last + 30000);
  const last = tick(rest, rest.last + 10000);
  const legacy = { ...multi, setClock: undefined };
  for (const initial of [last, legacy]) {
    const app = harness("en", initial);
    const skip = elements(pageFooter(app.render())).find((node) => node.type === "Link")!;
    app.advanceTime(5000);
    skip.props.onPress();
    app.advanceTime(120000);
    app.alerts[0].buttons[1].onPress!();
    assert.equal(app.active.remaining, 0);
    assert.equal(app.active.running, false);
    assert.equal(app.active.elapsed, (initial.elapsed ?? 0) + 5);
    const ended = app.active;
    app.alerts[0].buttons[1].onPress!();
    assert.equal(app.active, ended);
    app.render();
    assert.equal(app.data.history.length, 1);
    assert.equal(app.data.history[0].seconds, (initial.elapsed ?? 0) + 5);
    assert.equal(app.dispatches.length, 1);
  }
});

test("explicit catalog Start hands off to one countdown and consumes its navigation request", () => {
  const initial = makeSession(["sole"], 5, 1000, drills);
  const app = harness("en", initial, initialData(), initial.id);
  app.render();
  assert.deepEqual(app.pulses, [0]);
  assert.equal(app.commits, 0);
  app.render();
  assert.deepEqual(app.pulses, [0], "Re-render cannot replay the route intent");
  app.timers.advance(2999);
  assert.equal(app.active, initial);
  assert.equal(app.active.elapsed, 0);
  app.timers.advance(1);
  assert.equal(app.active.running, true);
  assert.equal(app.active.phase, "timer");
  assert.equal(app.active.elapsed, 0);
  assert.equal(app.commits, 1);
  app.render();
  app.timers.advance(3000);
  assert.equal(app.commits, 1);
  assert.deepEqual(app.pulses, [0, 1000, 2000]);
});

test("a stale catalog handoff cannot start or resume different, used or restored work", () => {
  const initial = makeSession(["sole"], 5, 1000, drills);
  const paused: Active = {
    ...initial,
    phase: "timer",
    warmed: true,
    elapsed: 15,
    blockElapsed: 15,
    remaining: initial.duration - 15,
  };
  for (const [active, request] of [
    [initial, "another-session"],
    [paused, paused.id],
    [{ ...initial, elapsed: 1 }, initial.id],
    [{ ...initial, index: 1 }, initial.id],
  ] as const) {
    const app = harness("en", active, initialData(), request);
    app.render();
    app.timers.advance(3000);
    assert.equal(app.active, active);
    assert.equal(app.commits, 0);
    assert.deepEqual(app.pulses, []);
  }
});

test("Back cancels an automatic catalog countdown; Keep does not replay the consumed request", () => {
  const initial = makeSession(["sole"], 5, 1000, drills);
  const app = harness("en", initial, initialData(), initial.id);
  app.render();
  app.back();
  app.alerts[0].buttons[0].onPress!();
  app.render();
  app.timers.advance(10000);
  assert.equal(app.active.phase, "setup");
  assert.equal(app.active.running, false);
  assert.equal(app.active.elapsed, 0);
  assert.deepEqual(app.pulses, [0]);
});
