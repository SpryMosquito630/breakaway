import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { drills } from "../src/data/drills";
import { initialData, makeSession, time, type AppData } from "../src/domain/model";
import { adaptDrill, localDateKey } from "../src/domain/planning";
import { programCatalog, programProgress } from "../src/domain/trainingProgram";
import { trainingChecklist } from "../src/domain/trainingChecklist";
import {
  currentTrainingWeek,
  projectTrainingDay,
  trainingPositionLabel,
  positionProgramId,
  canEnrollPositionProgram,
  enrollPositionProgram,
} from "../src/domain/trainingWeekPlan";
import { scheduleForDate } from "../src/domain/trainingSchedule";
import { sessionForToday, sessionMinutesToday } from "../src/domain/sessionTime";
import { trainingChecklistCopy } from "../src/i18n/trainingChecklist";
import {
  trainingWeekPlanCopy,
  trainingDrillMinutes,
  translatedTrainingPosition,
} from "../src/i18n/trainingWeekPlan";
import { goalLabel } from "../src/i18n/domainLabels";
import { programName } from "../src/i18n/presentProgram";
import { drillName } from "../src/i18n/drillNames";

function script(path: string, name: string) {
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
  );
  assert.ok(declaration);
  return ts.transpileModule(declaration.getText(source).replace(/^export /, ""), {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}
const homeScript = script("src/screens/Home.tsx", "Today");
const selectorScript = script(
  "src/components/TrainingWeekSelector.tsx",
  "TrainingWeekSelector",
);
type Element = { type: string; props: Record<string, any>; children: unknown[] };
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("type" in node)) return [];
  const element = node as Element;
  return [element, ...element.children.flatMap(elements)];
}
const now = new Date(2026, 11, 12, 12);
function harness(locale: "en" | "es" = "en") {
  let data: AppData = {
    ...initialData(),
    onboarded: true,
    profile: {
      ...initialData().profile,
      position: "Defender",
      days: ["Mon", "Wed", "Fri", "Sat", "Sun"],
    },
  };
  let clockDate = now;
  let wallClock: Date | undefined;
  let stateIndex = 0;
  let viewport = { width: 393, fontScale: 1 };
  const states: unknown[] = [];
  const navigations: unknown[][] = [];
  const scope = {
    Date: class extends Date {
      constructor(value?: string | number) {
        super(value ?? (wallClock ?? clockDate).getTime());
      }
      static now() {
        return (wallClock ?? clockDate).getTime();
      }
    },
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
      update: (mutate: (current: AppData) => AppData) => {
        data = mutate(data);
      },
    }),
    useTheme: () => ({ s: {}, C: {} }),
    useLocale: () => ({ locale, text: (value: string) => value }),
    useLocalDay: () => clockDate,
    useWindowDimensions: () => viewport,
    useState: (initial?: unknown) => {
      const index = stateIndex++;
      if (!(index in states)) states[index] = initial;
      return [
        states[index],
        (value: unknown) => {
          states[index] =
            typeof value === "function"
              ? (value as (state: unknown) => unknown)(states[index])
              : value;
        },
      ];
    },
    currentTrainingWeek,
    projectTrainingDay,
    trainingPositionLabel,
    positionProgramId,
    canEnrollPositionProgram,
    enrollPositionProgram,
    trainingChecklist,
    scheduleForDate,
    programCatalog,
    programProgress,
    adaptDrill,
    localDateKey,
    sessionForToday,
    sessionMinutesToday,
    trainingChecklistCopy,
    trainingWeekPlanCopy,
    trainingDrillMinutes,
    translatedTrainingPosition,
    goalLabel,
    programName,
    drillName,
    time,
    haptic: () => {},
    styles: {},
    DEVELOPER_FEATURES: false,
    ...Object.fromEntries(
      [
        "Page",
        "View",
        "Text",
        "Pressable",
        "Note",
        "Button",
        "SettingRow",
        "TrainingWeekSelector",
        "MinimalDrillFigure",
        "SlidersHorizontal",
        "ChevronDown",
        "ChevronRight",
        "Play",
        "ArrowRight",
        "Svg",
        "Path",
        "CircleDot",
        "Minus",
        "Check",
        "LockKeyhole",
      ].map((name) => [name, name]),
    ),
  };
  const render = new Function(...Object.keys(scope), `${homeScript}\nreturn Today;`)(
    ...Object.values(scope),
  );
  return {
    get data() {
      return data;
    },
    set data(value: AppData) {
      data = value;
    },
    set wallClock(value: Date) {
      wallClock = value;
    },
    set now(value: Date) {
      clockDate = value;
    },
    set viewport(value: { width: number; fontScale: number }) {
      viewport = value;
    },
    navigations,
    render() {
      stateIndex = 0;
      return render({
        navigation: { navigate: (...args: unknown[]) => navigations.push(args) },
      }) as Element;
    },
    select(date: Date) {
      const selector = elements(this.render()).find(
        (node) => node.type === "TrainingWeekSelector",
      );
      assert.ok(selector);
      selector.props.onSelect(date);
    },
  };
}
function pressableText(tree: Element, value: string) {
  const found = elements(tree).find(
    (node) =>
      node.type === "Pressable" &&
      elements(node).some(
        (child) => child.type === "Text" && child.children.includes(value),
      ),
  );
  assert.ok(found, `Missing ${value}`);
  return found;
}

test("selected previews cannot start or customize and Back to today restores the real date", () => {
  for (const locale of ["en", "es"] as const) {
    const app = harness(locale);
    const active = {
      ...makeSession(["inside", "sole"], 15, now.getTime(), drills),
      warmed: true,
      phase: "timer" as const,
      elapsed: 15,
      remaining: 375,
      blockElapsed: 15,
    };
    app.data = { ...app.data, active };
    const before = JSON.stringify(app.data);
    app.select(new Date(2026, 11, 13, 12));
    let tree = app.render();
    const labels = trainingWeekPlanCopy(locale);
    assert.equal(
      elements(tree).some(
        (node) => node.type === "Text" && node.children.includes(labels.customize),
      ),
      false,
    );
    assert.equal(elements(tree).filter((node) => node.type === "Play").length, 0);
    assert.ok(
      elements(tree).some(
        (node) => node.type === "Text" && node.children.includes(labels.upcoming),
      ),
    );
    pressableText(tree, labels.backToday).props.onPress();
    tree = app.render();
    const selector = elements(tree).find((node) => node.type === "TrainingWeekSelector");
    assert.equal(selector?.props.selected, localDateKey(now));
    assert.equal(
      elements(tree).filter((node) => node.type === "Play").length,
      1,
      "Only the next actual drill presents a play action",
    );
    const drill = elements(tree).find(
      (node) =>
        node.type === "Pressable" &&
        String(node.props.accessibilityLabel).includes(
          trainingChecklistCopy(locale).resume,
        ),
    );
    assert.ok(drill);
    drill.props.onPress();
    assert.deepEqual(app.navigations, [["Practice"]]);
    assert.equal(JSON.stringify(app.data), before);
    assert.equal(app.data.active, active);
  }
});

test("past days show saved attempts only, and no history stays empty", () => {
  const app = harness();
  app.select(new Date(2026, 11, 11, 12));
  assert.ok(
    elements(app.render()).some((node) =>
      node.children.includes("No saved practice for this day."),
    ),
  );
  app.data = {
    ...app.data,
    history: [
      {
        id: "saved",
        date: new Date(2026, 11, 11, 17).toISOString(),
        seconds: 17,
        done: 0,
        skipped: 1,
        total: 3,
        completed: false,
        drills: [
          { id: "inside", status: "partial", seconds: 17, version: 1, difficulty: 1 },
        ],
      },
    ],
  };
  const tree = app.render();
  assert.equal(elements(tree).filter((node) => node.type === "CircleDot").length, 1);
  assert.ok(
    elements(tree).some(
      (node) => node.type === "Text" && node.children.includes("<1 min · Partial"),
    ),
  );
  assert.equal(elements(tree).filter((node) => node.type === "Play").length, 0);
});

test("the daily flow opens Customize without a redundant warm-up gate", () => {
  const app = harness();
  const before = JSON.stringify(app.data);
  const tree = app.render();
  assert.equal(
    elements(tree).some(
      (node) =>
        node.type === "Pressable" &&
        node.props.accessibilityState?.expanded !== undefined,
    ),
    false,
  );
  assert.equal(
    elements(tree).some((node) => node.type === "MinimalDrillFigure"),
    false,
  );
  pressableText(tree, "Customize").props.onPress();
  assert.deepEqual(app.navigations, [
    ["TrainingPlanner", { section: "today", customize: true }],
  ]);
  assert.equal(JSON.stringify(app.data), before);
});

test("the real day rolls over while an explicitly selected date stays Past", () => {
  const app = harness();
  app.select(now);
  app.now = new Date(2026, 11, 13, 0, 1);
  let selector = elements(app.render()).find(
    (node) => node.type === "TrainingWeekSelector",
  );
  assert.equal(
    selector?.props.selected,
    "2026-12-13",
    "Today selection follows actual today",
  );
  app.select(new Date(2026, 11, 12, 12));
  const tree = app.render();
  selector = elements(tree).find((node) => node.type === "TrainingWeekSelector");
  assert.equal(selector?.props.selected, "2026-12-12");
  assert.ok(
    elements(tree).some((node) => node.type === "Text" && node.children.includes("Past")),
  );
});

test("seven date buttons keep Today on the real day independently of selection", () => {
  const chosen: Date[] = [];
  let calendarLocale: "en" | "es" = "en";
  const scope = {
    React: {
      createElement: (type: string, props: object, ...children: unknown[]) => ({
        type,
        props: props ?? {},
        children,
      }),
    },
    useTheme: () => ({ C: {} }),
    useLocale: () => ({ locale: calendarLocale }),
    useWindowDimensions: () => ({ width: 320 }),
    localDateKey,
    currentTrainingWeek,
    scheduleForDate,
    haptic: () => {},
    styles: {},
    Pressable: "Pressable",
    ScrollView: "ScrollView",
    View: "View",
    Text: "Text",
    Check: "Check",
  };
  const render = new Function(
    ...Object.keys(scope),
    `${selectorScript}\nreturn TrainingWeekSelector;`,
  )(...Object.values(scope));
  const tree = render({
    data: initialData(),
    now,
    selected: "2026-12-13",
    onSelect: (date: Date) => chosen.push(date),
  }) as Element;
  const buttons = elements(tree).filter((node) => node.type === "Pressable");
  assert.equal(buttons.length, 7);
  assert.equal(
    buttons.filter((node) => node.props.accessibilityState.selected).length,
    1,
  );
  assert.ok(buttons[5].props.accessibilityLabel.includes(", Today"));
  assert.equal(buttons[6].props.accessibilityLabel.includes(", Today"), false);
  assert.equal(buttons[6].props.accessibilityState.selected, true);
  assert.equal(buttons[0].props.style({ pressed: false }).at(-1).width, 44);
  for (const button of buttons) button.props.onPress();
  assert.deepEqual(chosen.map(localDateKey), currentTrainingWeek(now).map(localDateKey));
  const visible = (node: Element, value: string) =>
    elements(node).some((item) => item.type === "Text" && item.children.includes(value));
  assert.equal(
    visible(buttons[5], "Today"),
    false,
    "Today stays in accessibility, not the visual activity label",
  );
  assert.equal(visible(buttons[5], "Rest"), true);
  assert.equal(
    visible(buttons[6], "Rest") || visible(buttons[6], "Train"),
    false,
    "Selecting Sunday does not move Saturday's activity label",
  );
  const restData = { ...initialData(), active: makeSession(["inside"], 15) };
  for (const language of ["en", "es"] as const) {
    calendarLocale = language;
    const cases = [
      {
        data: restData,
        expected: language === "es" ? "Descanso" : "Rest",
        spoken: language === "es" ? "Descanso" : "Rest",
      },
      {
        data: { ...restData, profile: { ...restData.profile, days: ["Sat"] } },
        expected: language === "es" ? "Entrenar" : "Train",
        spoken: language === "es" ? "Entrenamiento" : "Training",
      },
      {
        data: {
          ...restData,
          trainingPreferences: { weeklyTarget: 3, matchDays: ["Sat"] },
        },
        expected: language === "es" ? "Entrenar" : "Train",
        spoken: language === "es" ? "Partido" : "Match",
      },
    ];
    for (const entry of cases) {
      const result = render({
        data: entry.data,
        now,
        selected: "2026-12-13",
        onSelect: () => {},
      }) as Element;
      const today = elements(result).filter((item) => item.type === "Pressable")[5];
      assert.ok(visible(today, entry.expected));
      assert.ok(
        today.props.accessibilityLabel.includes(language === "es" ? ", Hoy" : ", Today"),
      );
      assert.ok(today.props.accessibilityLabel.endsWith(entry.spoken));
    }
  }
});

test("the encouraging starter cap never changes completed counts and previews retain actual progress", () => {
  const app = harness();
  const ids = ["inside", "sole", "weak"];
  app.data = { ...app.data, active: makeSession(ids, 15, now.getTime(), drills) };
  const progress = (tree: Element) => {
    const bar = elements(tree).find(
      (node) => node.props.accessibilityRole === "progressbar",
    );
    assert.ok(bar);
    const fill = bar.children[0] as Element;
    return {
      value: bar.props.accessibilityValue,
      width: Number.parseFloat(fill.props.style.width),
    };
  };
  let tree = app.render();
  assert.deepEqual(progress(tree).value, { min: 0, max: 3, now: 0 });
  assert.ok(
    elements(tree).some(
      (node) => node.type === "Text" && node.children.join("") === "0/3",
    ),
  );
  assert.equal(
    progress(tree).width,
    5,
    "Today gets an encouraging cap without crediting a drill",
  );
  app.data = {
    ...app.data,
    active: {
      ...app.data.active!,
      index: 1,
      done: 1,
      results: [{ id: ids[0], version: 1, difficulty: 1, status: "done", seconds: 20 }],
    },
  };
  tree = app.render();
  assert.equal(progress(tree).value.now, 1);
  assert.ok(
    Math.abs(progress(tree).width - 100 / 3) < 0.0001,
    "Earned progress uses the exact completed fraction",
  );
  app.select(new Date(2026, 11, 13, 12));
  tree = app.render();
  assert.equal(progress(tree).value.now, 0);
  assert.equal(progress(tree).width, 0, "Preview progress receives no starter cap");
  app.select(now);
  const fresh = { ...app.data, active: null, history: [] };
  const planned = projectTrainingDay(fresh, drills, now, now).ids;
  app.data = {
    ...fresh,
    history: [
      {
        id: "complete",
        date: new Date(now.getTime() - 1000).toISOString(),
        seconds: 60,
        done: planned.length,
        skipped: 0,
        total: planned.length,
        completed: true,
        drills: planned.map((id) => ({
          id,
          status: "done",
          seconds: 20,
          version: 1,
          difficulty: 1,
        })),
      },
    ],
  };
  tree = app.render();
  assert.equal(progress(tree).value.now, planned.length);
  assert.equal(progress(tree).width, 100);
});

test("daily nodes distinguish done, partial, skipped, current and upcoming from frozen evidence", () => {
  for (const locale of ["en", "es"] as const) {
    const app = harness(locale);
    const ids = ["inside", "sole", "weak", "turn", "wall"];
    const results = [
      { id: ids[0], version: 1, difficulty: 1, status: "done" as const, seconds: 20 },
      { id: ids[1], version: 1, difficulty: 1, status: "partial" as const, seconds: 7 },
      { id: ids[2], version: 1, difficulty: 1, status: "skipped" as const, seconds: 0 },
    ];
    const active = {
      ...makeSession(ids, 15, now.getTime(), drills),
      index: 3,
      done: 1,
      skipped: 2,
      results,
    };
    app.data = { ...app.data, active };
    const copy = trainingChecklistCopy(locale);
    for (const viewport of [
      { width: 393, fontScale: 1 },
      { width: 320, fontScale: 1 },
      { width: 393, fontScale: 1.6 },
    ]) {
      app.viewport = viewport;
      const tree = app.render();
      const nodes = elements(tree);
      assert.equal(nodes.filter((node) => node.type === "Check").length, 1);
      assert.equal(nodes.filter((node) => node.type === "CircleDot").length, 1);
      assert.equal(nodes.filter((node) => node.type === "Minus").length, 1);
      assert.equal(nodes.filter((node) => node.type === "Play").length, 1);
      assert.ok(
        nodes.some(
          (node) => node.type === "Text" && node.children.includes(copy.startDrill),
        ),
      );
      assert.ok(
        nodes.some((node) => node.type === "Text" && node.children.join("") === "5"),
      );
      const bar = nodes.find((node) => node.props.accessibilityRole === "progressbar");
      assert.equal(bar?.props.accessibilityValue.now, 1);
      assert.equal(bar?.props.accessibilityValue.max, 5);
      assert.ok(
        nodes.some(
          (node) =>
            node.type === "Pressable" &&
            String(node.props.accessibilityLabel).includes(copy.upcoming),
        ),
      );
      assert.equal(app.data.active, active);
    }
  }
});

test("naturally finished current drill offers review with actual credit and no restart", () => {
  for (const locale of ["en", "es"] as const) {
    const app = harness(locale);
    const active = {
      ...makeSession(["inside", "sole"], 15, now.getTime(), drills),
      warmed: true,
      phase: "timer" as const,
      remaining: 0,
      elapsed: 390,
      blockElapsed: 390,
    };
    app.data = { ...app.data, active };
    const copy = trainingChecklistCopy(locale);
    const tree = app.render();
    const nodes = elements(tree);
    assert.ok(
      nodes.some(
        (node) => node.type === "Text" && node.children.includes(copy.reviewAction),
      ),
    );
    assert.equal(nodes.filter((node) => node.type === "Check").length, 0);
    assert.equal(nodes.filter((node) => node.type === "Play").length, 0);
    assert.equal(
      nodes.find((node) => node.props.accessibilityRole === "progressbar")?.props
        .accessibilityValue.now,
      1,
    );
    const button = nodes.find(
      (node) =>
        node.type === "Pressable" &&
        String(node.props.accessibilityLabel).includes(copy.finish),
    );
    assert.ok(button);
    button.props.onPress();
    assert.deepEqual(app.navigations, [["Practice"]]);
    assert.equal(app.data.active, active);
    assert.equal(active.running, false);
    assert.equal(active.remaining, 0);
  }
});

test("fresh daily-flow Start drill opens frozen preparation without starting practice time", () => {
  for (const locale of ["en", "es"] as const) {
    const app = harness(locale);
    app.data = {
      ...app.data,
      planCustomized: true,
      plan: ["inside", "weak"],
      profile: { ...app.data.profile, days: ["Sat"] },
    };
    const history = app.data.history;
    const profile = app.data.profile;
    const tree = app.render();
    assert.equal(app.data.active, null, "Viewing the flow does not create a session");
    const button = pressableText(tree, trainingChecklistCopy(locale).startDrill);
    button.props.onPress();
    assert.deepEqual(app.navigations, [["Practice"]]);
    const active = (app.data as AppData).active;
    assert.ok(active);
    assert.deepEqual(active.ids, ["inside", "weak"]);
    assert.equal(active.phase, "setup");
    assert.equal(active.running, false);
    assert.equal(active.warmed, false);
    assert.equal(active.elapsed, 0);
    assert.equal(active.blockElapsed, 0);
    assert.deepEqual(active.results, []);
    assert.equal(app.data.history, history);
    assert.equal(app.data.profile, profile);
  }
});

test("list minute labels round planned and saved work without changing precise session time", () => {
  for (const locale of ["en", "es"] as const) {
    for (const [seconds, recorded, expected] of [
      [260, false, "4 min"],
      [340, false, "6 min"],
      [340, true, "6 min"],
      [17, true, "<1 min"],
      [59, true, "<1 min"],
      [0, true, "0 min"],
      [17, false, "1 min"],
    ] as const)
      assert.equal(trainingDrillMinutes(seconds, locale, recorded), expected);
    const app = harness(locale);
    const active = {
      ...makeSession(["inside", "weak"], 15, now.getTime(), drills),
      duration: 260,
      remaining: 246,
      elapsed: 15,
      blockElapsed: 15,
      warmed: true,
      phase: "timer" as const,
    };
    app.data = { ...app.data, active };
    const tree = app.render();
    assert.ok(
      elements(tree).some(
        (node) => node.type === "Text" && node.children.includes("4 min"),
      ),
    );
    assert.equal(
      elements(tree).some(
        (node) => node.type === "Text" && node.children.includes("4:20"),
      ),
      false,
    );
    assert.equal(app.data.active, active);
    assert.equal(active.remaining, 246);
    assert.equal(active.duration, 260);
    assert.equal(active.elapsed, 15);
  }
});

test("rest day hides saved practice without changing it and offers it on the next training day", () => {
  for (const locale of ["en", "es"] as const) {
    const app = harness(locale);
    app.data = { ...app.data, profile: { ...app.data.profile, days: ["Mon"] } };
    const labels = trainingWeekPlanCopy(locale);
    let tree = app.render();
    assert.ok(elements(tree).some((node) => node.children.includes(labels.rest)));
    assert.equal(
      elements(tree).some((node) => node.props.accessibilityRole === "progressbar"),
      false,
    );
    assert.equal(elements(tree).filter((node) => node.type === "Play").length, 0);
    const active = {
      ...makeSession(["v-pull"], 15, now.getTime(), drills),
      phase: "timer" as const,
      remaining: 246,
      duration: 260,
      elapsed: 15,
      blockElapsed: 15,
    };
    app.data = { ...app.data, active };
    const before = JSON.stringify(app.data);
    tree = app.render();
    const resume = elements(tree).find(
      (node) => node.type === "Button" && node.props.label === labels.resumeSession,
    );
    assert.equal(resume, undefined);
    assert.deepEqual(app.navigations, []);
    assert.equal(app.data.active, active);
    assert.equal(JSON.stringify(app.data), before);
    assert.equal(
      elements(tree).some((node) => node.props.accessibilityRole === "progressbar"),
      false,
    );
    assert.equal(elements(tree).filter((node) => node.type === "Play").length, 0);
    app.now = new Date(2026, 11, 14, 12);
    tree = app.render();
    const savedDrill = elements(tree).find(
      (node) =>
        node.props.accessibilityRole === "button" &&
        String(node.props.accessibilityLabel ?? "").includes(
          trainingChecklistCopy(locale).resume,
        ),
    );
    assert.ok(savedDrill);
    savedDrill.props.onPress();
    assert.deepEqual(app.navigations, [["Practice"]]);
    assert.equal(app.data.active, active);
    assert.equal(JSON.stringify(app.data), before);
  }
});

test("newly saved completion is visible without refocusing the mounted day screen", () => {
  const app = harness();
  const later = new Date(now.getTime() + 60000);
  app.render();
  app.wallClock = later;
  app.data = {
    ...app.data,
    history: [
      {
        id: "fresh-save",
        date: later.toISOString(),
        seconds: 90,
        done: 3,
        total: 3,
        skipped: 0,
        completed: true,
        drills: ["inside", "weak", "sole"].map((id) => ({
          id,
          status: "done",
          seconds: 30,
          version: 1,
          difficulty: 1,
        })),
      },
    ],
  };
  const tree = app.render();
  const bar = elements(tree).find(
    (node) => node.props.accessibilityRole === "progressbar",
  );
  assert.deepEqual(bar?.props.accessibilityValue, { min: 0, max: 3, now: 3 });
  assert.equal(elements(tree).filter((node) => node.type === "Play").length, 0);
});

test("latest standalone evidence names its saved session instead of claiming a daily aggregate", () => {
  const app = harness();
  const later = new Date(now.getTime() - 1000);
  app.data = {
    ...app.data,
    history: [
      {
        id: "earlier",
        date: new Date(now.getTime() - 2000).toISOString(),
        seconds: 90,
        done: 3,
        total: 3,
        skipped: 0,
        completed: true,
        drills: ["inside", "weak", "sole"].map((id) => ({
          id,
          status: "done",
          seconds: 30,
          version: 1,
          difficulty: 1,
        })),
      },
      {
        id: "optional",
        date: later.toISOString(),
        seconds: 10,
        done: 0,
        total: 1,
        skipped: 0,
        completed: false,
        drills: [
          { id: "turn", status: "partial", seconds: 10, version: 1, difficulty: 1 },
        ],
      },
    ],
  };
  const tree = app.render();
  assert.ok(
    elements(tree).some(
      (node) => node.type === "Text" && node.children.includes("Session saved"),
    ),
  );
  assert.deepEqual(
    elements(tree).find((node) => node.props.accessibilityRole === "progressbar")?.props
      .accessibilityValue,
    { min: 0, max: 1, now: 0 },
  );
});

test("today's saved evidence never labels future previews logged or changes past recorded minutes", () => {
  const app = harness();
  const entry = (id: string, date: Date, seconds: number) => ({
    id,
    date: date.toISOString(),
    seconds,
    done: 1,
    total: 1,
    skipped: 0,
    completed: true,
    drills: [
      { id: "inside", status: "done" as const, seconds, version: 1, difficulty: 1 },
    ],
  });
  app.data = {
    ...app.data,
    history: [
      entry("today", new Date(now.getTime() - 1000), 600),
      entry("yesterday", new Date(2026, 11, 11, 12), 60),
    ],
  };
  app.select(new Date(2026, 11, 13, 12));
  let tree = app.render();
  assert.equal(
    elements(tree).some(
      (node) => node.type === "Text" && node.children.join("").includes("logged"),
    ),
    false,
  );
  app.select(new Date(2026, 11, 11, 12));
  tree = app.render();
  assert.ok(
    elements(tree).some(
      (node) =>
        node.type === "Text" && node.children.join("") === "1 min · 1 drill · logged",
    ),
  );
});
