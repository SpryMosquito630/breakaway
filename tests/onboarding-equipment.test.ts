import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { drills } from "../src/data/drills";
import { allowed, initialData } from "../src/domain/model";
import {
  adjacentFlowStepIndex,
  autoAdvanceSteps,
  equipmentChoices,
  finishOnboardingDraft,
  flowSteps,
  hasEligiblePriorityDrill,
  isFlowStepReady,
  patchFlowDraft,
  toggleEquipment,
  trainingLocations,
  trainingSetupForLocation,
  type FlowDraft,
  type FlowStep,
} from "../src/domain/onboardingFlow";
import { feedbackAfterAnswer } from "../src/domain/onboardingFeedback";
import { createQuestionAdvance } from "../src/domain/questionAdvance";
import { restoreAppData } from "../src/domain/storage";
import { profileForToday, trainingPlanToday } from "../src/domain/training";
import { needsCopy } from "../src/i18n/trainingNeeds";

type Element = { type: string; props: Record<string, any>; children: unknown[] };
const source = ts.createSourceFile(
  "Onboarding.tsx",
  readFileSync("src/screens/Onboarding.tsx", "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
function findNode<T extends ts.Node>(predicate: (node: ts.Node) => node is T): T {
  let found: T | undefined;
  function visit(node: ts.Node) {
    if (predicate(node)) found ??= node;
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(found);
  return found;
}
const variable = (name: string) =>
  findNode(
    (node): node is ts.VariableDeclaration =>
      ts.isVariableDeclaration(node) && node.name.getText(source) === name,
  ).initializer!.getText(source);
const equipmentCase = findNode(
  (node): node is ts.CaseClause =>
    ts.isCaseClause(node) && node.expression.getText(source) === '"equipment"',
);
const primary = findNode(
  (node): node is ts.JsxOpeningElement =>
    ts.isJsxOpeningElement(node) &&
    node.tagName.getText(source) === "ScalePressable" &&
    node.attributes.properties.some(
      (prop) =>
        ts.isJsxAttribute(prop) &&
        prop.name.getText(source) === "accessibilityLabel" &&
        prop.initializer?.getText(source) === "{buttonLabel}",
    ),
);
const transpile = (code: string) =>
  ts.transpileModule(code, {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("type" in node)) return [];
  const element = node as Element;
  return [element, ...element.children.flatMap(elements)];
}
const located = (): FlowDraft => ({
  ageBand: "adult",
  position: "Midfielder",
  goal: "Passing",
  experience: "Some experience",
  days: ["Tue"],
  minutes: 15,
  ...trainingSetupForLocation("Park or field"),
  answers: {
    trainingLocation: "Park or field",
    helpAreas: ["passing"],
    priority: "passing",
    obstacles: ["pass-off-target"],
  },
});

// Execute the actual TSX rows and draft/Continue handlers with batched React updates.
function harness(initial = located(), initialStep: FlowStep = "equipment") {
  let draft = initial;
  let index = flowSteps.indexOf(initialStep);
  const liveDraft = { current: draft };
  const currentIndex = { current: index };
  const scheduled: (() => void)[] = [];
  const updates: ((current: FlowDraft) => FlowDraft)[] = [];
  const pendingAdvance = createQuestionAdvance((callback) => {
    scheduled.push(callback);
    return () => {};
  });
  const render = () => {
    const scope = {
      React: {
        createElement: (type: string, props: object, ...children: unknown[]) => ({
          type,
          props: props ?? {},
          children,
        }),
      },
      View: "View",
      Option: "Option",
      Text: "Text",
      ScalePressable: "ScalePressable",
      draft,
      index,
      liveDraft,
      currentIndex,
      step: flowSteps[index],
      automatic: autoAdvanceSteps.includes(flowSteps[index]),
      mounted: { current: true },
      focus: { current: true },
      foreground: { current: true },
      transitionBusy: { current: false },
      reduceMotion: { current: false },
      focused: true,
      replay: false,
      reducedMotionEnabled: false,
      purpleScreen: false,
      styles: {},
      colors: {},
      ready: isFlowStepReady(draft, flowSteps[index], drills),
      buttonLabel: "Continue",
      setDraft: (update: (current: FlowDraft) => FlowDraft) => updates.push(update),
      patchFlowDraft,
      toggleEquipment,
      equipmentChoices,
      feedbackAfterAnswer,
      feedbackAfterContinue: () => null,
      setFeedback: () => {},
      haptic: () => {},
      pendingAdvance,
      adjacentFlowStepIndex,
      hasEligiblePriorityDrill,
      drills,
      needText: needsCopy.en,
      goalLabel: (goal: string) => goal,
      locale: "en",
      goTo: (next: number) => {
        index = next;
        currentIndex.current = next;
      },
    };
    const equipment = equipmentCase.statements[0].getText(source);
    const code = transpile(`
      const patch = ${variable("patch")};
      const advance = ${variable("advance")};
      let content;
      ${equipment}
      return { patch, options: content, button: ${primary.getText(source).replace(/>$/, "/> ")} };
    `);
    const rendered = new Function(...Object.keys(scope), code)(...Object.values(scope));
    return {
      options: elements(rendered.options).filter((node) => node.type === "Option"),
      button: rendered.button as Element,
      patch: rendered.patch as (change: Partial<FlowDraft>) => void,
    };
  };
  return {
    render,
    flush() {
      for (const update of updates.splice(0)) draft = update(draft);
      liveDraft.current = draft;
    },
    get draft() {
      return draft;
    },
    get step() {
      return flowSteps[index];
    },
    scheduled,
  };
}

test("equipment rows accumulate rapid choices, show checks, deselect and wait for Continue", () => {
  const screen = harness();
  const first = screen.render();
  assert.equal(first.button.props.disabled, true);
  assert.deepEqual(
    first.options.map((row) => row.props.label),
    ["A ball", "Markers or cones", "A suitable wall", "A partner"],
  );
  assert.ok(first.options.every((row) => row.props.multiple && !row.props.selected));
  first.options[0].props.onPress();
  first.options[1].props.onPress();
  first.options[2].props.onPress();
  first.options[3].props.onPress();
  screen.flush();
  assert.deepEqual(screen.draft.gear, ["markers", "wall", "partner"]);
  assert.equal(screen.step, "equipment");
  assert.equal(screen.scheduled.length, 0, "equipment never schedules auto-advance");
  const selected = screen.render();
  assert.deepEqual(
    selected.options.map((row) => row.props.selected),
    [true, true, true, true],
  );
  assert.equal(selected.button.props.accessibilityLabel, "Continue");
  assert.equal(selected.button.props.disabled, false);
  selected.options[2].props.onPress();
  screen.flush();
  assert.deepEqual(screen.draft.gear, ["markers", "partner"]);
  screen.render().button.props.onPress();
  assert.equal(screen.step, "days");
  assert.deepEqual(screen.draft.gear, ["markers", "partner"]);
});

test("ball is the base equipment choice and stays selected alongside extras", () => {
  const screen = harness({ ...located(), gear: ["markers", "wall"] });
  assert.equal(screen.render().options[0].props.selected, true);
  screen.render().options[0].props.onPress();
  screen.flush();
  assert.equal(screen.draft.gear, undefined, "removing the base ball clears the setup");
  assert.equal(screen.render().button.props.disabled, true);
  screen.render().options[0].props.onPress();
  screen.flush();
  assert.deepEqual(screen.draft.gear, [], "the ball requires no extra gear IDs");
  assert.deepEqual(
    screen.render().options.map((row) => row.props.selected),
    [true, false, false, false],
  );
  assert.equal(screen.render().button.props.disabled, false);
  screen.render().options[0].props.onPress();
  screen.flush();
  assert.equal(screen.draft.gear, undefined);
  assert.equal(screen.render().button.props.disabled, true);
  screen.render().options[2].props.onPress();
  screen.flush();
  assert.deepEqual(screen.draft.gear, ["wall"]);
  assert.equal(screen.render().options[0].props.selected, true);
  screen.render().options[2].props.onPress();
  screen.flush();
  assert.deepEqual(screen.draft.gear, [], "removing the last extra keeps the ball");
  assert.equal(screen.render().options[0].props.selected, true);
  assert.equal(screen.render().button.props.disabled, false);
});

test("all equipment combinations persist and constrain the real planner and catalog", () => {
  for (let mask = 0; mask < 8; mask++) {
    const screen = harness();
    const rows = screen.render().options;
    const expected = equipmentChoices.filter((_, index) => mask & (1 << index));
    if (!expected.length) rows[0].props.onPress();
    for (const gear of expected) rows[equipmentChoices.indexOf(gear) + 1].props.onPress();
    screen.flush();
    const finished = finishOnboardingDraft(initialData(), screen.draft, drills)!;
    assert.ok(finished);
    const restored = restoreAppData(JSON.stringify(finished), drills);
    assert.deepEqual(restored.profile.gear, expected);
    const catalog = drills.filter((drill) => allowed(drill, profileForToday(restored)));
    assert.deepEqual(
      catalog.map((drill) => drill.id),
      drills
        .filter((drill) =>
          drill.gear.every((gear) =>
            expected.includes(gear as (typeof equipmentChoices)[number]),
          ),
        )
        .map((drill) => drill.id),
    );
    const plan = trainingPlanToday(restored, drills);
    assert.ok(plan.length > 0);
    for (const id of plan) assert.ok(catalog.some((drill) => drill.id === id));
    assert.deepEqual(screen.draft.gear, expected, "finishing does not mutate the draft");
  }
});

test("finishing enables the actual Continue button for every truthful location and equipment selection", () => {
  for (const location of trainingLocations)
    for (let mask = 0; mask < 8; mask++) {
      const screen = harness({
        ...located(),
        goal: "Finishing",
        space: location.space,
        answers: {
          trainingLocation: location.label,
          helpAreas: ["finishing"],
          priority: "finishing",
          obstacles: ["shot-weak"],
        },
      });
      const expected = equipmentChoices.filter((_, i) => mask & (1 << i));
      const first = screen.render();
      assert.equal(first.button.props.disabled, true, "an equipment answer is required");
      if (!expected.length) first.options[0].props.onPress();
      for (const gear of expected)
        first.options[equipmentChoices.indexOf(gear) + 1].props.onPress();
      screen.flush();
      const selected = screen.render();
      assert.equal(
        selected.button.props.disabled,
        false,
        `${location.label}/${expected}`,
      );
      selected.button.props.onPress();
      assert.equal(screen.step, "days");
      assert.deepEqual(screen.draft.gear, expected);
      assert.equal(screen.draft.space, location.space);
      assert.equal(screen.draft.answers?.priority, "finishing");
    }
});

test("equipment changes preserve location and other question navigation contracts", () => {
  const before = located();
  const screen = harness(before);
  screen.render().options[1].props.onPress();
  screen.flush();
  assert.equal(screen.draft.space, before.space);
  assert.deepEqual(screen.draft.answers, before.answers);
  assert.deepEqual(autoAdvanceSteps, [
    "position",
    "experience",
    "trainingLocation",
    "identity",
  ]);
  assert.equal(flowSteps.filter((step) => step === "measurements").length, 1);
  assert.equal(flowSteps[1], "name");
  assert.equal(
    adjacentFlowStepIndex(flowSteps.indexOf("equipment"), screen.draft, -1),
    flowSteps.indexOf("trainingLocation"),
  );
});

test("ordinary single-choice answers retain their delayed automatic advance", () => {
  const screen = harness(located(), "identity");
  const choice = screen.render();
  choice.patch({ ageBand: "13to17" });
  choice.patch({ ageBand: "under13" });
  screen.flush();
  assert.equal(screen.draft.ageBand, "13to17");
  assert.equal(screen.step, "identity");
  assert.equal(screen.scheduled.length, 1);
  screen.scheduled[0]();
  assert.equal(screen.step, "measurements");
});

test("shared option exposes equipment checkbox state and retains single-choice radio semantics", () => {
  const option = findNode(
    (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === "Option",
  );
  const scope = {
    React: {
      createElement: (type: string, props: object, ...children: unknown[]) => ({
        type,
        props: props ?? {},
        children,
      }),
    },
    Pressable: "Pressable",
    View: "View",
    Copy: "Copy",
    Check: "Check",
    styles: {},
    colors: {},
    haptic: () => {},
  };
  const render = new Function(
    ...Object.keys(scope),
    transpile(`${option.getText(source)}; return Option;`),
  )(...Object.values(scope));
  for (const selected of [false, true]) {
    const row = render({
      label: "A suitable wall",
      multiple: true,
      selected,
      onPress: () => {},
    });
    assert.equal(row.props.accessibilityRole, "checkbox");
    assert.equal(row.props.accessibilityLabel, "A suitable wall");
    assert.deepEqual(row.props.accessibilityState, { checked: selected, selected });
    assert.equal(row.props["aria-checked"], selected);
  }
  assert.equal(
    render({ label: "Adult", selected: true }).props.accessibilityRole,
    "radio",
  );
});
