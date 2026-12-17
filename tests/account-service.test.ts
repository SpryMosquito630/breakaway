import test from "node:test";
import assert from "node:assert/strict";
import {
  accountServiceMatches,
  accountAuthorization,
} from "../src/coachAi/accountServiceContract";
import { COACH_PERMISSION_POLICY } from "../src/coachAi/permission";
import { readHostedAnalysisConfig } from "../src/config/hostedAnalysis";
import { readFileSync } from "node:fs";

const health = {
  hosted: true,
  authentication: "supabase_account",
  accountApiVersion: 1,
  chatAuthentication: "account",
  chatConsentPolicyVersion: COACH_PERMISSION_POLICY,
  chatGuardianConsent: "declared-parent-account-v1",
  chatProvider: "openai",
  shotReviewProvider: "openai",
  aiLimits: {
    scope: "verified_account",
    coachDaily: 10,
    analysisDaily: 2,
    sharedSafetyDaily: 50,
  },
};
test("account endpoint requires exact guardian, provider and per-account quota contracts", () => {
  assert.equal(accountServiceMatches(health), true);
  for (const change of [
    { authentication: "firebase" },
    { chatProvider: "gemini" },
    { shotReviewProvider: "gemini" },
    { chatGuardianConsent: null },
    { chatConsentPolicyVersion: "older" },
    { aiLimits: { ...health.aiLimits, scope: "firebase_uid" } },
    { aiLimits: { ...health.aiLimits, sharedSafetyDaily: 60 } },
  ])
    assert.equal(accountServiceMatches({ ...health, ...change }), false);
  assert.equal(accountServiceMatches(null), false);
});
test("account requests send only a current player bearer with no bundled capability", () => {
  assert.deepEqual(accountAuthorization("synthetic-current-player-token"), {
    Authorization: "Bearer synthetic-current-player-token",
  });
  assert.throws(() => accountAuthorization(undefined));
  assert.throws(() => accountAuthorization("x".repeat(8193)));
});
test("account validation profile selects HTTPS and keeps development and Firebase disabled", () => {
  const eas = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8"));
  const profile = eas.build["account-validation"];
  const env = { ...eas.build.production.env, ...profile.env };
  assert.equal(profile.environment, "production");
  assert.equal(profile.ios.resourceClass, "medium");
  assert.equal(env.EXPO_PUBLIC_ACCOUNT_AI_ENABLED, "true");
  assert.equal(env.EXPO_PUBLIC_COACH_REMOTE_ENABLED, "true");
  for (const name of [
    "EXPO_PUBLIC_DEVELOPER_FEATURES",
    "EXPO_PUBLIC_COACH_DEV_ENABLED",
    "EXPO_PUBLIC_HOSTED_ANALYSIS_ENABLED",
    "EXPO_PUBLIC_HOSTED_COACH_ENABLED",
  ])
    assert.equal(env[name], "false");
  assert.ok(readHostedAnalysisConfig("true", env.EXPO_PUBLIC_ACCOUNT_AI_URL));
  assert.match(env.EXPO_PUBLIC_ACCOUNT_AI_URL, /^https:\/\/[^/]+\.run\.app\/account$/);
  assert.equal(
    readHostedAnalysisConfig("true", "http://10.0.0.19:8088/api/replay"),
    null,
  );
  assert.equal(
    Object.keys(env).some((key) => /API_KEY|TOKEN|SECRET/.test(key)),
    false,
  );
});
