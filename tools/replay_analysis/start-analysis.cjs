#!/usr/bin/env node
// Local body tracking by default; explicit Coach mode loads credentials only in Python.
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const root = path.resolve(__dirname, "../..");

function localEnvironment(env, { coach = false } = {}) {
  const clean = { ...env };
  for (const key of Object.keys(clean))
    if (
      /^(OPENAI_|GEMINI_|SUPABASE_|COACH_)/.test(key) ||
      [
        "GOOGLE_API_KEY",
        "ALLOW_DEV_AI",
        "EXPO_PUBLIC_ANALYSIS_URL",
        "ANALYSIS_UNLIMITED_USER_ID",
      ].includes(key)
    )
      delete clean[key];
  return {
    ...clean,
    // An existing blank value also prevents Expo's .env loader restoring a stale URL.
    EXPO_PUBLIC_ANALYSIS_URL: "",
    EXPO_PUBLIC_SHOT_POSE_ANALYSIS: "true",
    EXPO_PUBLIC_DEVELOPER_FEATURES: "false",
    EXPO_PUBLIC_HOSTED_ANALYSIS_ENABLED: "false",
    EXPO_PUBLIC_HOSTED_COACH_ENABLED: "false",
    EXPO_PUBLIC_COACH_REMOTE_ENABLED: String(coach),
    EXPO_PUBLIC_COACH_DEV_ENABLED: String(coach),
    ...(coach ? { ALLOW_DEV_AI: "1", COACH_DEV_PAIRING: "1" } : {}),
  };
}

function engineEnvironment(env, options) {
  const clean = localEnvironment(env, options);
  // Account verification remains authoritative even in a requested private launch.
  // These settings go to Python only, never to Metro.
  if (options?.coach)
    for (const key of [
      "SUPABASE_URL",
      "SUPABASE_PUBLISHABLE_KEY",
      "ANALYSIS_UNLIMITED_USER_ID",
    ])
      if (env[key]) clean[key] = env[key];
  return clean;
}

async function readySession(projectRoot = root, send = fetch, { coach = false } = {}) {
  let runtime;
  try {
    runtime = JSON.parse(
      fs.readFileSync(path.join(projectRoot, "work/replay-service/runtime.json")),
    );
  } catch {
    return null;
  }
  if (
    !Number.isInteger(runtime.port) ||
    runtime.port < 1024 ||
    runtime.port > 65535 ||
    typeof runtime.token !== "string" ||
    runtime.token.length < 32
  )
    return null;
  try {
    const response = await send(`http://127.0.0.1:${runtime.port}/health`, {
      signal: AbortSignal.timeout(2000),
      redirect: "error",
    });
    const health = await response.json();
    return response.ok &&
      health.available === true &&
      health.jointViewAvailable === true &&
      health.authentication === "dev_session_token" &&
      (!coach ||
        (health.chatAvailable === true &&
          health.chatProvider === "openai" &&
          health.shotReviewAvailable === true &&
          health.shotReviewProvider === "openai" &&
          ((health.chatDevAllowed === true && health.chatPairRequired === true) ||
            (health.chatAuthentication === "account" &&
              health.chatDevAllowed === false &&
              health.chatPairRequired === false))))
      ? runtime
      : null;
  } catch {
    return null;
  }
}

async function main({ coach = false } = {}) {
  const env = localEnvironment(process.env, { coach });
  const ready = () => readySession(root, fetch, { coach });
  let engine;
  let metro;
  let stopping = false;
  const stop = () => {
    stopping = true;
    // Only children started by this launcher are stopped. A reused engine survives.
    metro?.kill("SIGTERM");
    engine?.kill("SIGINT");
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  process.on("SIGHUP", stop);
  try {
    if (!(await ready())) {
      if (coach && (await readySession()))
        throw Error(
          "The running analysis session is not configured for private OpenAI Coach and technique feedback. Stop its owning launcher before starting npm run start:coach; the current session was left unchanged.",
        );
      const python =
        process.env.BREAKAWAY_ANALYSIS_PYTHON ||
        [
          "work/replay-service/.venv/bin/python",
          "work/analysis-prototype/.venv313/bin/python",
        ]
          .map((candidate) => path.join(root, candidate))
          .find((candidate) => fs.existsSync(candidate));
      if (!python)
        throw Error(
          "Install the local analysis Python dependencies and verified models first; see tools/replay_analysis/README.md. Set BREAKAWAY_ANALYSIS_PYTHON for a custom interpreter.",
        );
      engine = spawn(
        python,
        [
          path.join(__dirname, coach ? "start-coach.py" : "server.py"),
          ...(coach ? ["--provider", "openai"] : []),
        ],
        {
          cwd: root,
          env: engineEnvironment(process.env, { coach }),
          stdio: "inherit",
        },
      );
      let failed = false;
      engine.on("error", () => {
        failed = true;
      });
      const deadline = Date.now() + 15000;
      while (!stopping && !failed && engine.exitCode === null && Date.now() < deadline) {
        if (await ready()) break;
        await delay(250);
      }
      if (stopping) return;
      if (!(await ready()))
        throw Error(
          coach
            ? "Coach and body tracking did not become ready. Check the ignored coaching env file, explicit private pairing flags, Python dependencies, verified pose model, and port 8767. Metro was not started."
            : "Body tracking engine did not become ready. Check Python dependencies, verified pose model, and port 8767. Metro was not started.",
        );
    }
    if (stopping) return;
    metro = spawn(
      process.execPath,
      [path.join(__dirname, "start-expo.cjs"), ...process.argv.slice(2)],
      {
        cwd: root,
        env,
        stdio: "inherit",
      },
    );
    const code = await new Promise((resolve, reject) => {
      metro.once("error", reject);
      metro.once("exit", (value) => resolve(value ?? 0));
      engine?.once("exit", () => {
        if (!stopping) {
          console.error(
            `The local engine stopped. Restart npm run start:${coach ? "coach" : "analysis"}.`,
          );
          metro.kill("SIGTERM");
          process.exitCode = 1;
        }
      });
    });
    process.exitCode ||= code;
  } finally {
    stop();
  }
}

module.exports = { localEnvironment, engineEnvironment, readySession, main };
if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
