import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { drills } from "../src/data/drills";
import { initialData } from "../src/domain/model";
import {
  adjacentFlowStepIndex,
  finishOnboardingDraft,
  flowSteps,
  isFlowStepReady,
  type FlowDraft,
  type FlowStep,
} from "../src/domain/onboardingFlow";
import {
  onboardingAcknowledged,
  onboardingCoachAllowed,
  type OnboardingAcknowledgement,
  type OnboardingCoachChoice,
} from "../src/domain/onboardingAcknowledgement";
import { permissionFor } from "../src/coachAi/permission";
import { onboardingAcknowledgementCopy } from "../src/i18n/onboardingAcknowledgement";

const sourceText = readFileSync("src/screens/Onboarding.tsx", "utf8");
const source = ts.createSourceFile(
  "Onboarding.tsx",
  sourceText,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
function initializer(name: string) {
  let value: ts.Expression | undefined;
  function visit(node: ts.Node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === name)
      value = node.initializer;
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(value, name);
  return value.getText(source);
}
function evaluate<T>(name: string, scope: Record<string, unknown>): T {
  const code = ts.transpileModule(`const value = ${initializer(name)};`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return new Function(...Object.keys(scope), `${code}\nreturn value;`)(
    ...Object.values(scope),
  ) as T;
}
const checked: OnboardingAcknowledgement = { trainingSafety: true, aiLimitations: true };
const noSharing: OnboardingCoachChoice = {
  allowOpenAi: false,
  savedTrainingAllowed: false,
};
const draft: FlowDraft = {
  ageBand: "adult",
  position: "Midfielder",
  goal: "Passing",
  experience: "Some experience",
  days: ["Tue"],
  minutes: 15,
  gear: [],
  space: "Small space",
  answers: {
    helpAreas: ["passing"],
    priority: "passing",
    obstacles: ["pass-off-target"],
  },
};

/** Actual onboarding handlers, isolated from owner storage, sign-in and native modules. */
function harness({
  accountReady = true,
  loseAccountDuringSave = false,
  acknowledgement = checked,
  choice = noSharing,
  age = "adult",
  step = "beforeStart",
  saveSuccess = true,
  changeAgeDuringSave = false,
  permissionNotice = null,
  interruptDuringSave,
}: {
  accountReady?: boolean;
  loseAccountDuringSave?: boolean;
  acknowledgement?: OnboardingAcknowledgement;
  choice?: OnboardingCoachChoice;
  age?: FlowDraft["ageBand"];
  step?: FlowStep;
  saveSuccess?: boolean;
  changeAgeDuringSave?: boolean;
  permissionNotice?: string | null;
  interruptDuringSave?: "blur" | "background" | "unmount" | "back";
} = {}) {
  const activeDraft: FlowDraft = { ...draft, ageBand: age };
  const events: unknown[] = [];
  const liveDraft = { current: activeDraft };
  const index = flowSteps.indexOf(step);
  const scope = {
    currentAccountReady: () => accountReady,
    acknowledgement,
    onboardingAcknowledged,
    onboardingCoachAllowed,
    coachChoice: choice,
    finishingOnboarding: { current: false },
    mounted: { current: true },
    focus: { current: true },
    foreground: { current: true },
    currentIndex: { current: index },
    index,
    step,
    profile: activeDraft,
    permissionDraftAge: { current: undefined as FlowDraft["ageBand"] },
    liveDraft,
    checkingCoachPermission: { current: false },
    completionAttempt: { current: 0 },
    draft: activeDraft,
    permissionFor,
    consentCopy: onboardingAcknowledgementCopy.en,
    coachPermissionNotice: permissionNotice,
    coachPermissionStore: {
      async save(record: ReturnType<typeof permissionFor>) {
        events.push({ permission: record });
        if (loseAccountDuringSave) accountReady = false;
        if (changeAgeDuringSave)
          liveDraft.current = { ...activeDraft, ageBand: "13to17" };
        if (interruptDuringSave === "blur") scope.focus.current = false;
        if (interruptDuringSave === "background") scope.foreground.current = false;
        if (interruptDuringSave === "unmount") scope.mounted.current = false;
        if (interruptDuringSave === "back") scope.currentIndex.current -= 1;
        return saveSuccess;
      },
      async clear() {
        events.push("clear-provider-permission");
        return true;
      },
    },
    setSavingCoachChoice: () => {},
    setCoachChoice: () => {},
    setCoachPermissionNotice: (notice: string | null) => {
      if (notice) events.push({ notice });
    },
    adjacentFlowStepIndex,
    goTo: (next: number) => events.push({ screen: flowSteps[next] }),
    continueAfterCoachChoice: () => {},
    commitOnboarding: () => {},
    finishWithCoachChoice: async (_allow?: boolean) => {},
    haptic: () => {},
    update: (updater: (value: ReturnType<typeof initialData>) => unknown) =>
      events.push({ saved: updater(initialData()) }),
    finishOnboardingDraft,
    isFlowStepReady,
    drills,
    replay: false,
    remindersRequested: false,
    reminders: { setEnabled: async () => {} },
    onComplete: () => events.push("complete"),
  };
  const commit = evaluate<() => void>("commitOnboarding", scope);
  scope.commitOnboarding = commit;
  scope.continueAfterCoachChoice = evaluate("continueAfterCoachChoice", scope);
  const review = evaluate<(allow?: boolean) => Promise<void>>(
    "finishWithCoachChoice",
    scope,
  );
  scope.finishWithCoachChoice = review;
  return {
    scope,
    events,
    review,
    commit,
    advance: evaluate<() => void>("advance", {
      ...scope,
      transitionBusy: { current: false },
      pendingAdvance: { cancel() {} },
      commitOnboarding: commit,
      feedbackAfterContinue: () => null,
      setFeedback: () => {},
    }),
  };
}
function savedPermission(events: unknown[]) {
  return events.find(
    (event): event is { permission: NonNullable<ReturnType<typeof permissionFor>> } =>
      !!event && typeof event === "object" && "permission" in event,
  )?.permission;
}

test("required acknowledgements gate completion after the actual plan preview", async () => {
  assert.equal(flowSteps[flowSteps.indexOf("plan") + 1], "account");
  assert.equal(flowSteps[flowSteps.indexOf("account") + 1], "beforeStart");
  assert.equal(flowSteps.at(-1), "beforeStart");
  assert.equal((flowSteps as readonly string[]).includes("playerCard"), false);
  assert.doesNotMatch(sourceText, /CoachPermissionPopup/);
  for (const trainingSafety of [false, true])
    for (const aiLimitations of [false, true]) {
      const acknowledgement = { trainingSafety, aiLimitations };
      assert.equal(
        evaluate("ready", {
          isFlowStepReady,
          draft,
          step: "beforeStart",
          drills,
          invalidWeekTime: false,
          acknowledgement,
          onboardingAcknowledged,
          savingCoachChoice: false,
          accountReady: true,
        }),
        trainingSafety && aiLimitations,
      );
      if (!onboardingAcknowledged(acknowledgement)) {
        const run = harness({ acknowledgement });
        await run.review();
        assert.deepEqual(run.events, []);
        const final = harness({ acknowledgement });
        final.advance();
        assert.deepEqual(final.events, []);
      }
    }
});

test("unchecked sharing and Not now decline without a guardian declaration or blocking training", async () => {
  for (const age of ["adult", "13to17"] as const) {
    for (const notNow of [false, true]) {
      const run = harness({
        age,
        choice: notNow ? { allowOpenAi: true, savedTrainingAllowed: true } : noSharing,
      });
      if (notNow) await run.review(false);
      else await run.review();
      const grant = savedPermission(run.events)!;
      assert.equal(grant.decision, "declined");
      assert.equal(grant.declarant, "none");
      assert.equal(grant.guardianDeclarationVersion, undefined);
      assert.equal(grant.savedTrainingAllowed, false);
      assert.equal(grant.accountId, undefined);
      assert.equal(run.events.at(-1), "complete");
    }
  }
});

test("fresh adult and guardian grants preserve the exact optional scope without binding an account", async () => {
  for (const age of ["adult", "13to17"] as const)
    for (const savedTrainingAllowed of [false, true]) {
      const run = harness({ age, choice: { allowOpenAi: true, savedTrainingAllowed } });
      await run.review();
      const grant = savedPermission(run.events)!;
      assert.equal(grant.decision, "allowed");
      assert.equal(grant.savedTrainingAllowed, savedTrainingAllowed);
      assert.equal(grant.accountId, undefined);
      assert.equal(
        grant.declarant,
        age === "adult" ? "self" : "declared_parent_guardian",
      );
      assert.equal(
        grant.guardianDeclarationVersion,
        age === "13to17" ? "on-device-parent-2026-12-v1" : undefined,
      );
      assert.equal(run.events.at(-1), "complete");
    }
});

test("under-13 and unknown ages cannot create an OpenAI grant even with forged selected state", async () => {
  for (const age of ["under13", undefined] as const) {
    assert.equal(
      onboardingCoachAllowed(age, { allowOpenAi: true, savedTrainingAllowed: true }),
      false,
    );
    const run = harness({
      age,
      choice: { allowOpenAi: true, savedTrainingAllowed: true },
    });
    run.scope.draft.ageBand = age;
    run.scope.liveDraft.current.ageBand = age;
    await run.review();
    assert.equal(savedPermission(run.events), undefined);
    assert.equal(run.events.includes("clear-provider-permission"), true);
  }
});

test("failed saves stay visible and an explicit no-Coach action finishes even if storage keeps failing", async () => {
  const failed = harness({
    choice: { allowOpenAi: true, savedTrainingAllowed: false },
    saveSuccess: false,
  });
  await failed.review();
  assert.equal(failed.events.includes("clear-provider-permission"), true);
  assert.equal(failed.events.includes("complete"), false);
  assert.deepEqual(failed.events.at(-1), {
    notice: onboardingAcknowledgementCopy.en.saveFailed,
  });
  const explicit = harness({
    permissionNotice: onboardingAcknowledgementCopy.en.saveFailed,
    saveSuccess: false,
  });
  await explicit.review();
  assert.equal(explicit.events.includes("clear-provider-permission"), true);
  assert.equal(savedPermission(explicit.events), undefined);
  assert.equal(explicit.events.at(-1), "complete");
});

test("an age change or interruption during permission saving cancels the old completion", async () => {
  const changed = harness({
    choice: { allowOpenAi: true, savedTrainingAllowed: false },
    changeAgeDuringSave: true,
  });
  await changed.review();
  assert.equal(changed.events.includes("clear-provider-permission"), true);
  assert.equal(
    changed.events.some(
      (event) => !!event && typeof event === "object" && "screen" in event,
    ),
    false,
  );
  const final = harness();
  final.scope.liveDraft.current = { ...draft, ageBand: "13to17" };
  final.commit();
  assert.deepEqual(final.events, []);
  for (const interruptDuringSave of ["blur", "background", "unmount", "back"] as const) {
    const interrupted = harness({
      interruptDuringSave,
      choice: { allowOpenAi: true, savedTrainingAllowed: true },
    });
    await interrupted.review();
    assert.equal(
      interrupted.events.includes("clear-provider-permission"),
      true,
      interruptDuringSave,
    );
    assert.equal(interrupted.events.includes("complete"), false, interruptDuringSave);
    assert.equal(
      interrupted.events.some(
        (event) => !!event && typeof event === "object" && "saved" in event,
      ),
      false,
      interruptDuringSave,
    );
  }
});

test("the plan preview only navigates to final acknowledgements without saving setup or permissions", () => {
  const run = harness({
    step: "plan",
    acknowledgement: { trainingSafety: false, aiLimitations: false },
  });
  run.advance();
  assert.deepEqual(run.events, [{ screen: "account" }]);
  run.commit();
  assert.deepEqual(run.events, [{ screen: "account" }]);
});

test("the final explicit choice commits once and never adds acknowledgements to training data", async () => {
  const run = harness();
  run.commit();
  assert.equal(run.events.length, 0);
  await run.review();
  await run.review();
  assert.equal(run.events.filter((event) => event === "complete").length, 1);
  const saved = run.events.find(
    (event): event is { saved: ReturnType<typeof initialData> } =>
      !!event && typeof event === "object" && "saved" in event,
  )!.saved;
  assert.equal(saved.onboarded, true);
  assert.equal("acknowledgement" in saved, false);
});

type Element = { type: string; props: Record<string, any> };
function renderComponent(
  ageBand: FlowDraft["ageBand"],
  locale: "en" | "es",
  coachChoice = noSharing,
) {
  const jsx = (type: string | Function, props: Record<string, any>): Element =>
    typeof type === "function" ? type(props) : { type, props };
  const code = ts.transpileModule(
    readFileSync("src/components/OnboardingAcknowledgement.tsx", "utf8"),
    {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const exports: Record<string, any> = {};
  const require = (name: string) => {
    if (name === "react/jsx-runtime") return { jsx, jsxs: jsx };
    if (name === "react") return { useState: () => [false, () => {}] };
    if (name === "react-native")
      return {
        View: "View",
        Text: "Text",
        Pressable: "Pressable",
        StyleSheet: { create: (styles: unknown) => styles },
      };
    if (name === "lucide-react-native") return { Check: "Check" };
    if (name.includes("i18n/onboardingAcknowledgement"))
      return { onboardingAcknowledgementCopy };
    throw Error(name);
  };
  new Function("require", "exports", code)(require, exports);
  return exports.OnboardingAcknowledgement({
    value: { trainingSafety: false, aiLimitations: false },
    onToggle: () => {},
    ageBand,
    coachChoice,
    onCoachToggle: () => {},
    locale,
    colors: {
      background: "#080F0B",
      line: "#35432F",
      lime: "#B6FF3B",
      white: "#F7FAF2",
      muted: "#ADB7A8",
    },
  });
}
function flatten(node: unknown): unknown[] {
  if (Array.isArray(node)) return node.flatMap(flatten);
  if (node && typeof node === "object" && "props" in node) {
    const element = node as Element;
    return [element, ...flatten(element.props.children)];
  }
  return [node];
}

test("actual EN/ES slide shows guardian instructions only for teens and no sharing controls below the age gate", () => {
  for (const locale of ["en", "es"] as const)
    for (const age of ["adult", "13to17", "under13", undefined] as const) {
      const elements = flatten(renderComponent(age, locale));
      const text = elements.filter((node) => typeof node === "string").join(" ");
      const checkboxes = elements.filter(
        (node): node is Element =>
          !!node &&
          typeof node === "object" &&
          "props" in node &&
          (node as Element).props.accessibilityRole === "checkbox",
      );
      assert.equal(checkboxes.length, age === "adult" || age === "13to17" ? 3 : 2);
      assert.equal(
        checkboxes.every((node) => node.props.accessibilityState.checked === false),
        true,
      );
      assert.equal(
        text.includes(onboardingAcknowledgementCopy[locale].guardianHandoff),
        age === "13to17",
      );
      assert.equal(
        text.includes(onboardingAcknowledgementCopy[locale].guardianAllow),
        age === "13to17",
      );
      if (age !== "13to17")
        assert.doesNotMatch(text, /guardian|tutor|parent|madre|padre/i);
      if (age === "under13" || age === undefined) assert.doesNotMatch(text, /OpenAI/);
    }
  const saved = flatten(
    renderComponent("13to17", "en", { allowOpenAi: true, savedTrainingAllowed: false }),
  ).find(
    (node): node is Element =>
      !!node &&
      typeof node === "object" &&
      "props" in node &&
      (node as Element).props.accessibilityLabel ===
        onboardingAcknowledgementCopy.en.savedTraining,
  )!;
  assert.equal(saved.props.accessibilityState.checked, false);
});

test("both final actions require a currently verified account and signout during consent save cannot finish", async () => {
  const denied = harness({ accountReady: false });
  denied.commit();
  await denied.review();
  assert.equal(denied.events.length, 0);
  const lost = harness({ loseAccountDuringSave: true });
  await lost.review();
  assert.equal(lost.events.includes("complete"), false);
});
