import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { initialData, type AppData } from "../src/domain/model";
import { localDateKey } from "../src/domain/planning";
import {
  sessionForToday,
  sessionMinutesToday,
  setTodayMinutes,
  todayMinuteChoices,
} from "../src/domain/sessionTime";
import { drills } from "../src/data/drills";
import { trainingWeekLabels } from "../src/i18n/trainingWeek";

const source = ts.createSourceFile(
  "Training.tsx",
  readFileSync("src/screens/Training.tsx", "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
const planner = source.statements.find(
  (node): node is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(node) && node.name?.text === "TrainingPlanner",
);
assert.ok(planner);
const script = ts.transpileModule(planner.getText(source).replace(/^export /, ""), {
  compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
}).outputText;

type Element = { type: string; props: Record<string, any>; children: unknown[] };
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("type" in node)) return [];
  const element = node as Element;
  return [element, ...element.children.flatMap(elements)];
}

const day = new Date(2026, 11, 8, 12);
function harness(locale: "en" | "es" = "en") {
  let data: AppData = { ...initialData(), onboarded: true };
  const navigations: unknown[][] = [];
  let backCount = 0;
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
      update: (mutate: (current: AppData) => AppData) => {
        data = mutate(data);
      },
    }),
    useTheme: () => ({ s: {}, C: {} }),
    useLocale: () => ({ locale, text: (value: string) => value }),
    useState: () => [undefined, () => {}],
    useLocalDay: () => day,
    localDateKey,
    trainingWeekLabels,
    presentWeeklyReview: () => ({ count: 0, target: 3, minutes: 15, seconds: 0 }),
    presentTrainingAdaptation: () => "Adaptation",
    sessionMinutesToday,
    setTodayMinutes,
    todayMinuteChoices,
    Page: "Page",
    Title: "Title",
    Button: "Button",
    View: "View",
    Text: "Text",
    Note: "Note",
    Choices: "Choices",
    Disclosure: "Disclosure",
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    scheduleForDate: () => ({ planned: false }),
    weekdayLabel: (value: string) => value,
    trainingPaths: [],
    template: () => "",
  };
  const render = new Function(
    ...Object.keys(scope),
    `${script}\nreturn TrainingPlanner;`,
  )(...Object.values(scope));
  return {
    get data() {
      return data;
    },
    set data(value: AppData) {
      data = value;
    },
    navigations,
    get backCount() {
      return backCount;
    },
    render(section?: "today" | "week", customize = false) {
      return render({
        route: { params: { section, customize } },
        navigation: {
          navigate: (...args: unknown[]) => navigations.push(args),
          push: (...args: unknown[]) => navigations.push(args),
          goBack: () => backCount++,
        },
      }) as Element;
    },
  };
}

function choice(tree: Element, firstValue: string) {
  const element = elements(tree).find(
    (item) => item.type === "Choices" && item.props.values[0] === firstValue,
  );
  assert.ok(element, `Missing choice group ${firstValue}`);
  return element.props;
}

test("today opens directly on four saved same-day controls in both languages", () => {
  for (const locale of ["en", "es"] as const) {
    const app = harness(locale);
    const tree = app.render("today");
    const nodes = elements(tree);
    assert.equal(tree.props.key, "today");
    assert.equal(
      nodes.find((node) => node.type === "Title")?.props.title,
      trainingWeekLabels(locale).adjustToday,
    );
    assert.equal(nodes.filter((node) => node.type === "Choices").length, 4);
    assert.equal(
      nodes.some((node) => node.type === "Disclosure"),
      false,
    );
    const profile = app.data.profile;
    choice(tree, "Low").onSelect("Low");
    choice(app.render("today"), "markers").onSelect("wall");
    choice(app.render("today"), "Small space").onSelect("Small space");
    choice(app.render("today"), "10").onSelect("30");
    assert.equal(app.data.profile, profile);
    assert.equal(app.data.dailyReadiness?.date, localDateKey(day));
    assert.equal(app.data.dailyReadiness?.energy, "Low");
    assert.equal(app.data.dailyReadiness?.space, "Small space");
    assert.equal(app.data.todaySession?.minutes, 30);
    assert.equal(
      sessionMinutesToday(app.data, day),
      10,
      "Existing low-energy cap applies",
    );
    tree.props.footer.props.onPress();
    assert.equal(app.backCount, 1);
  }
});

test("active sessions hide adjustment controls and reject callbacks from before a session started", () => {
  const app = harness();
  const initial = app.render("today");
  const active = sessionForToday(app.data, drills, day);
  app.data = { ...app.data, active };
  const before = app.data;
  choice(initial, "Low").onSelect("High");
  choice(initial, "10").onSelect("30");
  assert.equal(app.data, before);
  assert.equal(app.data.active, active);
  const nodes = elements(app.render("today"));
  assert.equal(
    nodes.some((node) => node.type === "Choices"),
    false,
  );
  assert.ok(
    nodes.some(
      (node) =>
        node.type === "Note" &&
        node.children.includes(
          "Your active session keeps its original drills and timing. Check in after finishing it.",
        ),
    ),
  );
});

test("weekly planning remains the default and exposes only weekly choices in Week settings", () => {
  const app = harness();
  const tree = app.render();
  const nodes = elements(tree);
  assert.equal(tree.props.key, "week");
  assert.equal(nodes.find((node) => node.type === "Title")?.props.title, "This week");
  const settings = nodes.find(
    (node) => node.type === "Disclosure" && node.props.label === "Week settings",
  );
  assert.ok(settings);
  assert.deepEqual(
    elements(settings)
      .filter((node) => node.type === "Choices")
      .map((node) => node.props.values[0]),
    ["1", "Mon"],
  );
  nodes
    .find((node) => node.type === "Button" && node.props.label === "Adjust today")
    ?.props.onPress();
  assert.deepEqual(app.navigations, [["TrainingPlanner", { section: "today" }]]);
});

test("Train Customize exposes time, equipment and space while preserving saved energy", () => {
  for (const locale of ["en", "es"] as const) {
    const app = harness(locale);
    app.data = {
      ...app.data,
      dailyReadiness: {
        date: localDateKey(day),
        energy: "Low",
        gear: [],
        space: "Small space",
      },
    };
    const tree = app.render("today", true);
    const groups = elements(tree).filter((node) => node.type === "Choices");
    assert.equal(groups.length, 3);
    assert.equal(
      groups.some((node) => node.props.values[0] === "Low"),
      false,
    );
    choice(tree, "markers").onSelect("wall");
    assert.equal(app.data.dailyReadiness?.energy, "Low");
    assert.deepEqual(app.data.dailyReadiness?.gear, ["wall"]);
    assert.equal(app.data.profile.minutes, 15);
  }
});
