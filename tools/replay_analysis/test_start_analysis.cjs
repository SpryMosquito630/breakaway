const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  localEnvironment,
  engineEnvironment,
  readySession,
} = require("./start-analysis.cjs");

test("local body tracking launcher overrides disabled flags and removes provider credentials and stale endpoint", () => {
  const original = {
    PATH: "/test/bin",
    OPENAI_API_KEY: "synthetic",
    GEMINI_API_KEY: "synthetic",
    GOOGLE_API_KEY: "synthetic",
    SUPABASE_URL: "https://synthetic.invalid",
    ALLOW_DEV_AI: "1",
    COACH_DEV_PAIRING: "1",
    EXPO_PUBLIC_ANALYSIS_URL: "http://10.0.0.247:8086/api/replay",
    EXPO_PUBLIC_SHOT_POSE_ANALYSIS: "false",
    EXPO_PUBLIC_DEVELOPER_FEATURES: "true",
    EXPO_PUBLIC_HOSTED_ANALYSIS_ENABLED: "true",
    EXPO_PUBLIC_HOSTED_COACH_ENABLED: "true",
    EXPO_PUBLIC_COACH_REMOTE_ENABLED: "true",
    EXPO_PUBLIC_COACH_DEV_ENABLED: "true",
  };
  const env = localEnvironment(original);
  assert.equal(env.PATH, original.PATH);
  assert.equal(env.EXPO_PUBLIC_SHOT_POSE_ANALYSIS, "true");
  assert.equal(env.EXPO_PUBLIC_ANALYSIS_URL, "");
  for (const name of [
    "EXPO_PUBLIC_DEVELOPER_FEATURES",
    "EXPO_PUBLIC_HOSTED_ANALYSIS_ENABLED",
    "EXPO_PUBLIC_HOSTED_COACH_ENABLED",
    "EXPO_PUBLIC_COACH_REMOTE_ENABLED",
    "EXPO_PUBLIC_COACH_DEV_ENABLED",
  ])
    assert.equal(env[name], "false");
  for (const name of [
    "OPENAI_API_KEY",
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "SUPABASE_URL",
    "ALLOW_DEV_AI",
    "COACH_DEV_PAIRING",
  ])
    assert.equal(env[name], undefined);
  assert.equal(original.EXPO_PUBLIC_SHOT_POSE_ANALYSIS, "false");
});

test("startup requires a live local pose engine, rejecting stale runtime, HTML 200 and unavailable model", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "breakaway-analysis-start-"));
  let response = {
    available: true,
    jointViewAvailable: true,
    authentication: "dev_session_token",
  };
  const upstream = http.createServer((_req, res) => {
    res.writeHead(200);
    res.end(typeof response === "string" ? response : JSON.stringify(response));
  });
  try {
    assert.equal(await readySession(root), null);
    await new Promise((resolve) => upstream.listen(0, "127.0.0.1", resolve));
    fs.mkdirSync(path.join(root, "work/replay-service"), { recursive: true });
    const runtime = {
      port: upstream.address().port,
      token: "synthetic-session".repeat(3),
    };
    const file = path.join(root, "work/replay-service/runtime.json");
    fs.writeFileSync(file, JSON.stringify(runtime));
    assert.deepEqual(await readySession(root), runtime);
    response = "<!doctype html><title>Expo preview</title>";
    assert.equal(await readySession(root), null);
    response = {
      available: true,
      jointViewAvailable: false,
      authentication: "dev_session_token",
    };
    assert.equal(await readySession(root), null);
    response = {
      available: true,
      jointViewAvailable: true,
      authentication: "unrelated_server",
    };
    assert.equal(await readySession(root), null);
    fs.writeFileSync(file, JSON.stringify({ ...runtime, port: 80 }));
    assert.equal(await readySession(root), null);
    fs.writeFileSync(file, JSON.stringify(runtime));
    await new Promise((resolve) => upstream.close(resolve));
    assert.equal(await readySession(root), null);
  } finally {
    if (upstream.listening) await new Promise((resolve) => upstream.close(resolve));
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("explicit private Coach mode enables its routes without sharing server keys with Metro", () => {
  const env = localEnvironment(
    {
      OPENAI_API_KEY: "synthetic",
      GEMINI_API_KEY: "synthetic",
      EXPO_PUBLIC_HOSTED_COACH_ENABLED: "true",
    },
    { coach: true },
  );
  assert.equal(env.OPENAI_API_KEY, undefined);
  assert.equal(env.GEMINI_API_KEY, undefined);
  assert.equal(env.EXPO_PUBLIC_COACH_REMOTE_ENABLED, "true");
  assert.equal(env.EXPO_PUBLIC_COACH_DEV_ENABLED, "true");
  assert.equal(env.EXPO_PUBLIC_HOSTED_COACH_ENABLED, "false");
  assert.equal(env.EXPO_PUBLIC_DEVELOPER_FEATURES, "false");
  assert.equal(env.ALLOW_DEV_AI, "1");
  assert.equal(env.COACH_DEV_PAIRING, "1");
});

test("combined startup accepts only a ready paired OpenAI service and leaves existing runtime unchanged", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "breakaway-coach-start-"));
  const file = path.join(root, "work/replay-service/runtime.json");
  const runtime = { port: 8767, token: "synthetic-session".repeat(3) };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(runtime));
  const health = {
    available: true,
    jointViewAvailable: true,
    authentication: "dev_session_token",
    chatAvailable: true,
    chatProvider: "openai",
    shotReviewAvailable: true,
    shotReviewProvider: "openai",
    chatDevAllowed: true,
    chatPairRequired: true,
  };
  const check = (body) =>
    readySession(root, async () => ({ ok: true, json: async () => body }), {
      coach: true,
    });
  try {
    assert.deepEqual(await check(health), runtime);
    const accountHealth = {
      ...health,
      chatAuthentication: "account",
      chatDevAllowed: false,
      chatPairRequired: false,
    };
    assert.deepEqual(await check(accountHealth), runtime);
    assert.equal(await check({ ...accountHealth, chatAuthentication: undefined }), null);
    assert.equal(await check({ ...accountHealth, chatPairRequired: true }), null);
    assert.equal(await check({ ...accountHealth, chatDevAllowed: true }), null);
    for (const invalid of [
      { chatAvailable: false },
      { chatProvider: "gemini" },
      { shotReviewAvailable: false },
      { shotReviewProvider: "gemini" },
      { shotReviewProvider: undefined },
      { chatDevAllowed: false },
      { chatPairRequired: false },
    ])
      assert.equal(await check({ ...health, ...invalid }), null);
    assert.equal(fs.readFileSync(file, "utf8"), JSON.stringify(runtime));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("private launch preserves inherited account verification in Python without exposing it to Metro", () => {
  const original = {
    SUPABASE_URL: "https://account.invalid",
    SUPABASE_PUBLISHABLE_KEY: "synthetic-public",
    ANALYSIS_UNLIMITED_USER_ID: "a1234567-1234-4234-9234-123456789abc",
    OPENAI_API_KEY: "synthetic",
  };
  const engine = engineEnvironment(original, { coach: true });
  assert.equal(engine.SUPABASE_URL, original.SUPABASE_URL);
  assert.equal(engine.SUPABASE_PUBLISHABLE_KEY, original.SUPABASE_PUBLISHABLE_KEY);
  assert.equal(engine.ANALYSIS_UNLIMITED_USER_ID, original.ANALYSIS_UNLIMITED_USER_ID);
  assert.equal(engine.OPENAI_API_KEY, undefined);
  assert.equal(localEnvironment(original, { coach: true }).SUPABASE_URL, undefined);
  assert.equal(
    localEnvironment(original, { coach: true }).ANALYSIS_UNLIMITED_USER_ID,
    undefined,
  );
  assert.equal(engineEnvironment(original).SUPABASE_URL, undefined);
  assert.equal(engineEnvironment(original).ANALYSIS_UNLIMITED_USER_ID, undefined);
});
