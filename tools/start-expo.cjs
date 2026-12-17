#!/usr/bin/env node
// Expo does not load EAS profile environments. Use the verified account profile
// and the same public player-account configuration as the app's social login.
const path = require("node:path");
const { spawn } = require("node:child_process");
const eas = require("../eas.json");
const account = require("../src/social/supabasePublicConfig.json");
const root = path.resolve(__dirname, "..");

function profileEnvironment(name, profiles = eas.build, seen = new Set()) {
  if (seen.has(name) || !profiles[name])
    throw Error("Expo account profile is missing or has circular inheritance.");
  seen.add(name);
  const profile = profiles[name];
  return {
    ...(profile.extends ? profileEnvironment(profile.extends, profiles, seen) : {}),
    ...profile.env,
  };
}

function accountEnvironment(env = process.env) {
  const profile = profileEnvironment("account-validation");
  if (Object.keys(profile).some((name) => !name.startsWith("EXPO_PUBLIC_")))
    throw Error("The Expo account profile may contain only public configuration.");
  const endpoint = new URL(profile.EXPO_PUBLIC_ACCOUNT_AI_URL);
  const auth = new URL(account.url);
  if (
    profile.EXPO_PUBLIC_ACCOUNT_AI_ENABLED !== "true" ||
    profile.EXPO_PUBLIC_COACH_REMOTE_ENABLED !== "true" ||
    endpoint.protocol !== "https:" ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash ||
    auth.protocol !== "https:" ||
    !account.key.startsWith("sb_publishable_")
  )
    throw Error("Expo requires the configured HTTPS player-account AI service.");
  return {
    ...env,
    ...profile,
    EXPO_PUBLIC_SUPABASE_URL: account.url,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: account.key,
    // An explicit cloud launch never uses a stale laptop session or URL.
    EXPO_PUBLIC_ANALYSIS_URL: "",
    EXPO_PUBLIC_ANALYSIS_TOKEN: "",
  };
}

function main() {
  const cli = require.resolve("expo/bin/cli", { paths: [root] });
  const child = spawn(process.execPath, [cli, "start", ...process.argv.slice(2)], {
    cwd: root,
    stdio: "inherit",
    env: accountEnvironment(),
  });
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => child.kill(signal));
  child.on("exit", (code) => process.exit(code ?? 1));
}

if (require.main === module) main();
module.exports = { accountEnvironment, profileEnvironment };
