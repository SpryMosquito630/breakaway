import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  onboardingAccountReady,
  onboardingAccountRequired,
} from "../src/domain/onboardingAccount";
import {
  adjacentFlowStepIndex,
  flowSteps,
  flowStepsForDraft,
} from "../src/domain/onboardingFlow";

test("eligible players accept the revealed plan, sign in, then see the unchanged final consent", () => {
  for (const ageBand of ["adult", "13to17"] as const) {
    const draft = { ageBand };
    const plan = flowSteps.indexOf("plan"),
      account = flowSteps.indexOf("account"),
      consent = flowSteps.indexOf("beforeStart");
    assert.equal(onboardingAccountRequired(ageBand), true);
    assert.equal(adjacentFlowStepIndex(plan, draft, 1), account);
    assert.equal(adjacentFlowStepIndex(account, draft, 1), consent);
    assert.equal(adjacentFlowStepIndex(account, draft, -1), plan);
    assert.equal(adjacentFlowStepIndex(consent, draft, -1), account);
  }
});
test("under-13 keeps local onboarding and replay keeps final consent without requiring a new account", () => {
  for (const ageBand of [undefined, "under13", "adult", "13to17"]) {
    const replay = ageBand === "adult" || ageBand === "13to17";
    assert.equal(onboardingAccountRequired(ageBand, replay), false);
    const draft = { ageBand: ageBand as "adult" | "13to17" | "under13" | undefined };
    assert.equal(flowStepsForDraft(draft, replay).includes("account"), false);
    assert.equal(
      adjacentFlowStepIndex(flowSteps.indexOf("plan"), draft, 1, replay),
      flowSteps.indexOf("beforeStart"),
    );
  }
});
test("a draft, pending verification, loading restoration and failed restoration cannot satisfy required auth", () => {
  const account = { user: null, loading: false, error: "" };
  for (const age of ["adult", "13to17"]) {
    assert.equal(onboardingAccountReady(age, account), false);
    assert.equal(
      onboardingAccountReady(age, { ...account, user: { verified: false } }),
      false,
    );
    assert.equal(
      onboardingAccountReady(age, {
        ...account,
        user: { verified: true },
        loading: true,
      }),
      false,
    );
    assert.equal(
      onboardingAccountReady(age, {
        ...account,
        user: { verified: true },
        error: "failed",
      }),
      false,
    );
    assert.equal(
      onboardingAccountReady(age, { ...account, user: { verified: true } }),
      true,
    );
  }
  assert.equal(onboardingAccountReady("under13", account), true);
  assert.equal(onboardingAccountReady("adult", account, true), true);
});
test("the scoped account lease is released on scope changes, and no auth identity enters the training draft", () => {
  const hook = readFileSync("src/social/useOnboardingAccount.ts", "utf8");
  assert.match(hook, /grantOnboardingAccess\(ageBand\)/);
  assert.match(hook, /return release/);
  assert.match(hook, /\[ageBand, eligible\]/);
  const screen = readFileSync("src/screens/Onboarding.tsx", "utf8");
  assert.match(screen, /focused && \(step === "account" \|\| step === "beforeStart"\)/);
  assert.match(screen, /socialConnection\.getSnapshot\(\)/);
  assert.match(screen, /step !== "account" &&/);
});
