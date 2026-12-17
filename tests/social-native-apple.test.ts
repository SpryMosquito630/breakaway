import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { createSocialConnection } from "../src/social/networkCore";
import {
  appleNeedsInstalledApp,
  createAppleProof,
  type NativeAppleRuntime,
  type NativeAppleCredential,
} from "../src/social/nativeAppleCore";
import { oauthIssue } from "../src/social/oauthCore";

const user = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "player@example.test",
  email_confirmed_at: "2026-12-13T00:00:00Z",
  is_anonymous: false,
};
const credentials = {
  user,
  access_token: "synthetic-access",
  refresh_token: "synthetic-refresh",
  expires_in: 3600,
};
const rawNonce = "a".repeat(64);
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const proof = { rawNonce, hashedNonce: hash(rawNonce), state: "b".repeat(64) };
const credential = {
  identityToken: "synthetic-apple-identity-token",
  state: proof.state,
};
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status });
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}
function fixture() {
  let raw: string | null = null,
    opens = 0,
    dismisses = 0,
    writes = 0;
  let respond = async (path: string) =>
    json(
      path.endsWith("/settings")
        ? { external: { apple: true } }
        : path.endsWith("/user")
          ? user
          : credentials,
    );
  let native = async (): Promise<NativeAppleCredential> => credential;
  let beforeWrite = async (_value: string) => {};
  const requests: { path: string; body: any; headers: Headers }[] = [];
  const auth = createSocialConnection({
    endpoint: "https://synthetic.example",
    apiKey: "sb_publishable_synthetic",
    read: async () => raw,
    write: async (value) => {
      writes++;
      await beforeWrite(value);
      raw = value;
    },
    remove: async () => {
      raw = null;
    },
    send: (async (url, init) => {
      const path = String(url).replace("https://synthetic.example", "");
      requests.push({
        path,
        body: JSON.parse(String(init?.body ?? "{}")),
        headers: new Headers(init?.headers),
      });
      return respond(path);
    }) as typeof fetch,
  });
  auth.setAllowed(true);
  const runtime: NativeAppleRuntime = {
    createProof: async () => proof,
    authenticate: async (value, assertCurrent) => {
      assertCurrent();
      assert.deepEqual(value, { hashedNonce: proof.hashedNonce, state: proof.state });
      opens++;
      return native();
    },
    dismiss: () => {
      dismisses++;
    },
  };
  return {
    auth,
    runtime,
    requests,
    raw: () => raw,
    opens: () => opens,
    dismisses: () => dismisses,
    writes: () => writes,
    respond: (value: typeof respond) => {
      respond = value;
    },
    native: (value: typeof native) => {
      native = value;
    },
    beforeWrite: (value: typeof beforeWrite) => {
      beforeWrite = value;
    },
  };
}

test("native Apple sends hashed nonce/state to Apple and raw nonce only to the existing Supabase ID-token grant", async () => {
  const h = fixture();
  await h.auth.signInWithApple(h.runtime);
  assert.deepEqual(
    h.requests.map((x) => x.path),
    ["/auth/v1/settings", "/auth/v1/token?grant_type=id_token", "/auth/v1/user"],
  );
  assert.deepEqual(h.requests[1].body, {
    provider: "apple",
    id_token: credential.identityToken,
    nonce: proof.rawNonce,
  });
  assert.equal(h.requests[2].headers.get("Authorization"), "Bearer synthetic-access");
  assert.equal(h.auth.getSnapshot().user?.verified, true);
  assert.equal((await h.auth.getAiCredential()).userId, user.id);
  assert.ok(h.raw());
  assert.equal(h.raw()!.includes(credential.identityToken), false);
  assert.equal(h.raw()!.includes(rawNonce), false);
});
test("nonce generation produces independent 256-bit lowercase-hex values and SHA256 of raw nonce", async () => {
  let index = 0;
  const generated = await createAppleProof(
    () => ["1".repeat(64), "2".repeat(64)][index++],
    async (value) => hash(value),
  );
  assert.equal(generated.rawNonce, "1".repeat(64));
  assert.equal(generated.state, "2".repeat(64));
  assert.equal(generated.hashedNonce, hash(generated.rawNonce));
  assert.notEqual(generated.rawNonce, generated.state);
  for (const bad of ["", "a".repeat(63), "A".repeat(64), "g".repeat(64)])
    await assert.rejects(
      createAppleProof(
        () => bad,
        async () => hash(bad),
      ),
      { code: "oauth_callback_invalid" },
    );
});
test("provider disabled, age gate and malformed local proof cannot open Apple's prompt", async () => {
  const h = fixture();
  h.respond(async () => json({ external: { apple: false } }));
  await assert.rejects(h.auth.signInWithApple(h.runtime), {
    code: "oauth_provider_unavailable",
  });
  assert.equal(h.opens(), 0);
  h.auth.setAllowed(false);
  await assert.rejects(h.auth.signInWithApple(h.runtime), /13 or older/);
  assert.equal(h.requests.length, 1);
  const malformed = fixture();
  malformed.runtime.createProof = async () => ({ ...proof, hashedNonce: "bad" });
  await assert.rejects(malformed.auth.signInWithApple(malformed.runtime), {
    code: "oauth_callback_invalid",
  });
  assert.equal(malformed.opens(), 0);
  assert.equal(malformed.raw(), null);
});
test("Apple cancellation, mismatched state and missing or oversized token never mint a session", async () => {
  const cancelled = fixture();
  cancelled.native(async () => {
    throw oauthIssue("oauth_cancelled");
  });
  await assert.rejects(cancelled.auth.signInWithApple(cancelled.runtime), {
    code: "oauth_cancelled",
  });
  assert.equal(cancelled.auth.getSnapshot().loading, false);
  assert.equal(cancelled.raw(), null);
  for (const bad of [
    { ...credential, state: "wrong" },
    { ...credential, state: null },
    { ...credential, identityToken: null },
    { ...credential, identityToken: "" },
    { ...credential, identityToken: "x".repeat(16385) },
  ]) {
    const h = fixture();
    h.native(async () => bad);
    await assert.rejects(h.auth.signInWithApple(h.runtime), {
      code: "oauth_callback_invalid",
    });
    assert.equal(h.requests.length, 1);
    assert.equal(h.raw(), null);
  }
  await cancelled.auth.signInWithApple({
    ...cancelled.runtime,
    authenticate: async () => credential,
  });
  assert.equal(cancelled.auth.getSnapshot().user?.verified, true);
});
test("backend invalid signature/audience/nonce or expiry rejection leaves auth and draft untouched", async () => {
  const h = fixture();
  const draft = { ageBand: "adult", answers: { name: "Player" }, gear: ["wall"] };
  const before = structuredClone(draft);
  h.respond(async (path) =>
    path.endsWith("/settings")
      ? json({ external: { apple: true } })
      : json(
          { error_code: "validation_failed", message: "Synthetic invalid nonce" },
          400,
        ),
  );
  await assert.rejects(h.auth.signInWithApple(h.runtime));
  assert.deepEqual(draft, before);
  assert.equal(h.raw(), null);
  assert.equal(h.auth.getSnapshot().user, null);
  assert.equal(h.writes(), 0);
});
test("authoritative Apple user must match and be confirmed, nonanonymous and have email, including private relay", async () => {
  for (const bad of [
    { ...user, id: "22222222-2222-4222-8222-222222222222" },
    { ...user, email_confirmed_at: null },
    { ...user, email_confirmed_at: "" },
    { ...user, is_anonymous: true },
    { ...user, email: "" },
  ]) {
    const h = fixture();
    h.respond(async (path) =>
      json(
        path.endsWith("/settings")
          ? { external: { apple: true } }
          : path.endsWith("/user")
            ? bad
            : credentials,
      ),
    );
    await assert.rejects(h.auth.signInWithApple(h.runtime), {
      code: "oauth_session_invalid",
    });
    assert.equal(h.raw(), null);
    assert.equal(h.writes(), 0);
  }
  const relay = fixture();
  relay.respond(async (path) =>
    json(
      path.endsWith("/settings")
        ? { external: { apple: true } }
        : path.endsWith("/user")
          ? { ...user, email: "synthetic@privaterelay.appleid.com" }
          : credentials,
    ),
  );
  await relay.auth.signInWithApple(relay.runtime);
  assert.equal(
    relay.auth.getSnapshot().user?.email,
    "synthetic@privaterelay.appleid.com",
  );
});
test("Back, lease release and signout fence a late native sheet result and refuse duplicate provider launches", async () => {
  for (const action of ["back", "age", "signout"]) {
    const h = fixture();
    h.auth.setAllowed(false);
    const release = h.auth.grantOnboardingAccess("adult");
    const native = deferred<NativeAppleCredential>(),
      opened = deferred<void>();
    h.native(() => {
      opened.resolve();
      return native.promise;
    });
    const pending = h.auth.signInWithApple(h.runtime);
    await opened.promise;
    await assert.rejects(h.auth.signInWithApple(h.runtime), {
      code: "request_in_progress",
    });
    if (action === "back") h.auth.cancelOAuth();
    else if (action === "age") release();
    else await h.auth.signOut();
    native.resolve(credential);
    await assert.rejects(pending);
    assert.equal(h.raw(), null);
    assert.equal(h.requests.length, 1);
    assert.equal(h.dismisses(), 1);
  }
});
test("signout during Apple's token exchange or /user validation prevents stale writes", async () => {
  for (const stage of ["grant_type=id_token", "/user"]) {
    const h = fixture();
    const waiting = deferred<Response>(),
      started = deferred<void>();
    h.respond(async (path) => {
      if (path.includes(stage)) {
        started.resolve();
        return waiting.promise;
      }
      return json(
        path.endsWith("/settings") ? { external: { apple: true } } : credentials,
      );
    });
    const pending = h.auth.signInWithApple(h.runtime);
    await started.promise;
    await h.auth.signOut();
    waiting.resolve(json(stage === "/user" ? user : credentials));
    await assert.rejects(pending);
    assert.equal(h.raw(), null);
    assert.equal(h.writes(), 0);
  }
});
test("cancelled tentative Apple storage restores prior auth; accepted final-write failure keeps live session honestly", async () => {
  const h = fixture();
  const writing = deferred<void>(),
    resume = deferred<void>();
  h.beforeWrite(async () => {
    writing.resolve();
    await resume.promise;
  });
  const pending = h.auth.signInWithApple(h.runtime);
  await writing.promise;
  assert.equal(h.auth.cancelOAuth(), "cancelled");
  resume.resolve();
  await assert.rejects(pending);
  assert.equal(h.raw(), null);
  assert.equal(h.auth.getSnapshot().user, null);
  const accepted = fixture();
  let writes = 0;
  accepted.beforeWrite(async () => {
    if (++writes === 2) {
      assert.equal(accepted.auth.cancelOAuth(), "accepted");
      throw Error("synthetic storage failure");
    }
  });
  await accepted.auth.signInWithApple(accepted.runtime);
  assert.equal(accepted.auth.getSnapshot().user?.verified, true);
  assert.equal(accepted.auth.getSnapshot().sessionPersistenceIssue, true);
});

function runtimeModule(platform = "ios", environment = "standalone") {
  let available = true,
    availabilityCalls = 0,
    signIns = 0;
  let availability = async () => available;
  let native = async (_options: any) => credential;
  const module = { exports: {} as any };
  const options: any[] = [];
  runInNewContext(
    ts.transpileModule(readFileSync("src/social/nativeApple.ts", "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText,
    {
      module,
      exports: module.exports,
      require(path: string) {
        if (path === "react-native") return { Platform: { OS: platform } };
        if (path === "expo-constants")
          return { __esModule: true, default: { executionEnvironment: environment } };
        if (path === "expo-crypto")
          return {
            getRandomBytes: (size: number) => new Uint8Array(size).fill(7),
            CryptoDigestAlgorithm: { SHA256: "SHA256" },
            CryptoEncoding: { HEX: "hex" },
            digestStringAsync: async (_algorithm: string, value: string) => hash(value),
          };
        if (path === "expo-apple-authentication")
          return {
            isAvailableAsync: async () => {
              availabilityCalls++;
              return availability();
            },
            AppleAuthenticationScope: { EMAIL: 0 },
            signInAsync: async (value: any) => {
              signIns++;
              options.push(value);
              return native(value);
            },
          };
        if (path === "./oauthCore") return { oauthIssue };
        if (path === "./nativeAppleCore")
          return { appleNeedsInstalledApp, createAppleProof };
        throw Error(path);
      },
    },
  );
  return {
    runtime: () => module.exports.accountAppleRuntime() as NativeAppleRuntime,
    options,
    signIns: () => signIns,
    availabilityCalls: () => availabilityCalls,
    unavailable: () => {
      available = false;
    },
    native: (fn: typeof native) => {
      native = fn;
    },
    availability: (fn: typeof availability) => {
      availability = fn;
    },
  };
}
test("actual native adapter blocks Expo Go, Android and browser before native calls without widening audience", () => {
  for (const [platform, environment] of [
    ["web", "standalone"],
    ["android", "standalone"],
    ["ios", "storeClient"],
  ]) {
    const h = runtimeModule(platform, environment);
    assert.throws(h.runtime, { code: "apple_requires_installed_ios" });
    assert.equal(h.availabilityCalls(), 0);
    assert.equal(h.signIns(), 0);
  }
  const config = JSON.parse(readFileSync("app.json", "utf8")).expo;
  assert.equal(config.ios.bundleIdentifier, "com.sprymosquito630.breakaway");
  assert.equal(config.ios.usesAppleSignIn, true);
  assert.equal(config.plugins.includes("expo-apple-authentication"), true);
  assert.equal(
    readFileSync("src/social/nativeApple.ts", "utf8").includes("host.exp.Exponent"),
    false,
  );
});
test("actual native adapter uses email-only scope with hashed nonce and maps native cancellation", async () => {
  const h = runtimeModule(),
    runtime = h.runtime();
  const generated = await runtime.createProof();
  assert.equal(generated.hashedNonce, hash(generated.rawNonce));
  await runtime.authenticate(
    { hashedNonce: proof.hashedNonce, state: proof.state },
    () => {},
  );
  assert.equal(h.options[0].nonce, proof.hashedNonce);
  assert.equal(h.options[0].state, proof.state);
  assert.deepEqual(Array.from(h.options[0].requestedScopes), [0]);
  h.native(async () => {
    throw { code: "ERR_REQUEST_CANCELED" };
  });
  await assert.rejects(
    runtime.authenticate(proof, () => {}),
    { code: "oauth_cancelled" },
  );
  h.unavailable();
  await assert.rejects(
    runtime.authenticate(proof, () => {}),
    { code: "apple_unavailable" },
  );
});
test("Back during native availability preflight cannot open an obsolete Apple sheet", async () => {
  const h = runtimeModule(),
    waiting = deferred<boolean>();
  h.availability(() => waiting.promise);
  const runtime = h.runtime();
  let current = true;
  const pending = runtime.authenticate(proof, () => {
    if (!current) throw Error("synthetic cancelled revision");
  });
  current = false;
  waiting.resolve(true);
  await assert.rejects(pending, /cancelled revision/);
  assert.equal(h.signIns(), 0);
});

test("official Apple CONTINUE button appears only after availability and respects theme and busy state", async () => {
  for (const isDark of [false, true])
    for (const busy of [false, true]) {
      let value = false,
        availability = 0,
        presses = 0;
      let effect: (() => void | (() => void)) | undefined;
      const module = { exports: {} as any };
      const jsx = (type: any, props: any) => ({ type, props });
      runInNewContext(
        ts.transpileModule(
          readFileSync("src/components/useAppleAccountButton.tsx", "utf8"),
          {
            compilerOptions: {
              module: ts.ModuleKind.CommonJS,
              target: ts.ScriptTarget.ES2022,
              jsx: ts.JsxEmit.ReactJSX,
              esModuleInterop: true,
            },
          },
        ).outputText,
        {
          module,
          exports: module.exports,
          require(path: string) {
            if (path === "react/jsx-runtime") return { jsx, jsxs: jsx };
            if (path === "react")
              return {
                useState: () => [
                  value,
                  (next: boolean) => {
                    value = next;
                  },
                ],
                useEffect: (fn: typeof effect) => {
                  effect = fn;
                },
              };
            if (path === "react-native")
              return {
                Platform: { OS: "ios" },
                View: "View",
                useWindowDimensions: () => ({ fontScale: 1.3 }),
              };
            if (path === "expo-constants")
              return {
                __esModule: true,
                default: { executionEnvironment: "standalone" },
              };
            if (path === "expo-apple-authentication")
              return {
                isAvailableAsync: async () => {
                  availability++;
                  return true;
                },
                AppleAuthenticationButton: "AppleNativeButton",
                AppleAuthenticationButtonType: { CONTINUE: 2 },
                AppleAuthenticationButtonStyle: { WHITE: 0, WHITE_OUTLINE: 1 },
              };
            if (path.endsWith("nativeAppleCore")) return { appleNeedsInstalledApp };
            if (path.endsWith("ThemeProvider")) return { useTheme: () => ({ isDark }) };
            throw Error(path);
          },
        },
      );
      const hook = () =>
        module.exports.useAppleAccountButton(busy, () => {
          presses++;
        });
      assert.equal(hook(), undefined);
      const cleanup = effect!();
      await Promise.resolve();
      await Promise.resolve();
      const view = hook(),
        button = view.props.children;
      assert.equal(availability, 1);
      assert.equal(button.type, "AppleNativeButton");
      assert.equal(button.props.buttonType, 2);
      assert.equal(button.props.buttonStyle, isDark ? 0 : 1);
      assert.equal(button.props.cornerRadius, 10);
      assert.equal(button.props.style.height, 62.400000000000006);
      assert.equal(button.props.accessibilityState.disabled, busy);
      assert.equal(view.props.pointerEvents, busy ? "none" : "auto");
      button.props.onPress();
      assert.equal(presses, busy ? 0 : 1);
      if (typeof cleanup === "function") cleanup();
    }
});
