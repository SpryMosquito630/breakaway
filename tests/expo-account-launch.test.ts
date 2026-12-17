import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { socialSupabasePublicConfig } from "../src/social/supabasePublicConfig";

const require = createRequire(import.meta.url);
const { accountEnvironment, profileEnvironment } = require("../tools/start-expo.cjs");

test("normal Expo launch uses hosted account configuration despite stale local flags", () => {
  const original = {
    PATH: "/synthetic/bin",
    EXPO_PUBLIC_ACCOUNT_AI_ENABLED: "false",
    EXPO_PUBLIC_COACH_REMOTE_ENABLED: "false",
    EXPO_PUBLIC_COACH_DEV_ENABLED: "true",
    EXPO_PUBLIC_DEVELOPER_FEATURES: "true",
    EXPO_PUBLIC_ANALYSIS_URL: "http://127.0.0.1:8767",
    EXPO_PUBLIC_ANALYSIS_TOKEN: "synthetic-old-laptop-session",
  };
  const env = accountEnvironment(original);
  assert.equal(env.PATH, original.PATH);
  assert.equal(env.EXPO_PUBLIC_ACCOUNT_AI_ENABLED, "true");
  assert.equal(env.EXPO_PUBLIC_COACH_REMOTE_ENABLED, "true");
  assert.equal(env.EXPO_PUBLIC_COACH_DEV_ENABLED, "false");
  assert.equal(env.EXPO_PUBLIC_DEVELOPER_FEATURES, "false");
  assert.equal(env.EXPO_PUBLIC_HOSTED_ANALYSIS_ENABLED, "false");
  assert.equal(env.EXPO_PUBLIC_HOSTED_COACH_ENABLED, "false");
  assert.equal(env.EXPO_PUBLIC_ANALYSIS_URL, "");
  assert.equal(env.EXPO_PUBLIC_ANALYSIS_TOKEN, "");
  assert.equal(env.EXPO_PUBLIC_SUPABASE_URL, socialSupabasePublicConfig.url);
  assert.equal(env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, socialSupabasePublicConfig.key);
  assert.equal(
    env.EXPO_PUBLIC_ACCOUNT_AI_URL,
    profileEnvironment("account-validation").EXPO_PUBLIC_ACCOUNT_AI_URL,
  );
  assert.equal(original.EXPO_PUBLIC_ACCOUNT_AI_ENABLED, "false");
});

test("profile resolution inherits public release restrictions and rejects invalid chains", () => {
  assert.deepEqual(
    profileEnvironment("account", {
      base: { env: { EXPO_PUBLIC_ENABLED: "false" } },
      account: { extends: "base", env: { EXPO_PUBLIC_ENABLED: "true" } },
    }),
    { EXPO_PUBLIC_ENABLED: "true" },
  );
  assert.throws(() => profileEnvironment("missing", {}));
  assert.throws(() => profileEnvironment("loop", { loop: { extends: "loop" } }));
});

test("standard Expo scripts use account launcher while local analysis keeps its own launcher", () => {
  const { scripts } = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  for (const name of ["start", "ios", "android", "web"])
    assert.match(scripts[name], /^node tools\/start-expo\.cjs(?: |$)/);
  assert.equal(
    scripts["start:analysis"],
    "node tools/replay_analysis/start-analysis.cjs",
  );
  assert.equal(scripts["start:coach"], "node tools/replay_analysis/start-coach.cjs");
});
