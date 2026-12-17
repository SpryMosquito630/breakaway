import test from "node:test";
import assert from "node:assert/strict";
import { createSocialConnection } from "../src/social/networkCore";
import {
  oauthCodeFromCallback,
  oauthNeedsInstalledApp,
  type OAuthRuntime,
} from "../src/social/oauthCore";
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
const proof = {
  verifier: "v".repeat(64),
  challenge: "c".repeat(43),
  state: "s".repeat(64),
};
const callback = `breakaway://auth/callback?breakaway_state=${proof.state}&code=synthetic-code`;
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status });
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}
function fixture() {
  let raw: string | null = null;
  let enabled = true,
    opens = 0,
    dismisses = 0;
  let respond = async (path: string) =>
    json(
      path.endsWith("/settings")
        ? { external: { google: enabled, apple: enabled } }
        : path.endsWith("/user")
          ? user
          : credentials,
    );
  let browser = async () => ({ type: "success", url: callback });
  let beforeWrite = async () => {};
  const requests: { path: string; body: any; headers: Headers }[] = [];
  const auth = createSocialConnection({
    endpoint: "https://synthetic.example",
    apiKey: "sb_publishable_synthetic",
    read: async () => raw,
    write: async (value) => {
      await beforeWrite();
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
  const runtime: OAuthRuntime = {
    redirectUri: "breakaway://auth/callback",
    createProof: async () => proof,
    open: async (url, redirect) => {
      opens++;
      const target = new URL(url);
      assert.equal(redirect, runtime.redirectUri);
      assert.equal(target.origin, "https://synthetic.example");
      assert.equal(target.pathname, "/auth/v1/authorize");
      assert.equal(target.searchParams.get("code_challenge"), proof.challenge);
      assert.equal(target.searchParams.get("code_challenge_method"), "s256");
      assert.equal(
        new URL(target.searchParams.get("redirect_to")!).searchParams.get(
          "breakaway_state",
        ),
        proof.state,
      );
      return browser();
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
    disable: () => {
      enabled = false;
    },
    respond: (fn: typeof respond) => {
      respond = fn;
    },
    browser: (fn: typeof browser) => {
      browser = fn;
    },
    beforeWrite: (fn: typeof beforeWrite) => {
      beforeWrite = fn;
    },
  };
}
test("Google and Apple use PKCE, authoritative /user, and the existing secure account session", async () => {
  for (const provider of ["google", "apple"] as const) {
    const h = fixture();
    await h.auth.signInWithOAuth(provider, h.runtime);
    assert.deepEqual(
      h.requests.map((x) => x.path),
      ["/auth/v1/settings", "/auth/v1/token?grant_type=pkce", "/auth/v1/user"],
    );
    assert.deepEqual(h.requests[1].body, {
      auth_code: "synthetic-code",
      code_verifier: proof.verifier,
    });
    assert.equal(h.requests[2].headers.get("Authorization"), "Bearer synthetic-access");
    assert.equal(h.auth.getSnapshot().user?.verified, true);
    assert.equal((await h.auth.getAiCredential()).userId, user.id);
    assert.ok(h.raw());
  }
});
test("disabled providers and forbidden age never open a browser, mint sessions or write auth", async () => {
  const h = fixture();
  h.disable();
  await assert.rejects(h.auth.signInWithOAuth("google", h.runtime), {
    code: "oauth_provider_unavailable",
  });
  assert.equal(h.opens(), 0);
  assert.equal(h.raw(), null);
  assert.equal(h.requests.length, 1);
  h.auth.setAllowed(false);
  await assert.rejects(h.auth.signInWithOAuth("apple", h.runtime), /13 or older/);
  assert.equal(h.requests.length, 1);
});
test("callback validation rejects wrong destination, wrong state, duplicates, fragments and errors before token exchange", async () => {
  const h = fixture();
  for (const url of [
    callback.replace("auth/callback", "evil/callback"),
    callback.replace("breakaway:", "other:"),
    callback.replace(proof.state, "wrong"),
    callback + "&code=second",
    callback + "&breakaway_state=other",
    callback + "#access_token=bad",
    callback + "&error=denied",
    callback.replace("code=synthetic-code", "code="),
    "bad",
  ]) {
    h.browser(async () => ({ type: "success", url }));
    await assert.rejects(h.auth.signInWithOAuth("google", h.runtime));
  }
  assert.ok(h.requests.every((x) => x.path === "/auth/v1/settings"));
  assert.equal(h.raw(), null);
  assert.equal(
    oauthCodeFromCallback(callback, "breakaway://auth/callback", proof.state),
    "synthetic-code",
  );
});
test("browser cancellation is recoverable and never changes the training draft or saves an account", async () => {
  const h = fixture();
  const draft = {
    ageBand: "adult",
    answers: { name: "Synthetic player" },
    gear: ["wall"],
  };
  const before = structuredClone(draft);
  h.browser(async () => ({ type: "cancel", url: "" }));
  await assert.rejects(h.auth.signInWithOAuth("google", h.runtime), {
    code: "oauth_cancelled",
  });
  assert.deepEqual(draft, before);
  assert.equal(h.auth.getSnapshot().loading, false);
  assert.equal(h.auth.getSnapshot().user, null);
  assert.equal(h.raw(), null);
  h.browser(async () => ({ type: "success", url: callback }));
  await h.auth.signInWithOAuth("apple", h.runtime);
  assert.equal(h.auth.getSnapshot().user?.verified, true);
});
test("Back, lease release, under-age change and signout fence a late OAuth browser response", async () => {
  for (const reason of ["back", "release", "age", "signout"]) {
    const h = fixture();
    h.auth.setAllowed(false);
    const release = h.auth.grantOnboardingAccess("adult");
    const browser = deferred<{ type: string; url: string }>();
    const opened = deferred<boolean>();
    h.browser(() => {
      opened.resolve(true);
      return browser.promise;
    });
    const pending = h.auth.signInWithOAuth("google", h.runtime);
    await opened.promise;
    if (reason === "back") h.auth.cancelOAuth();
    else if (reason === "release" || reason === "age") release();
    else await h.auth.signOut();
    browser.resolve({ type: "success", url: callback });
    await assert.rejects(pending);
    assert.equal(h.raw(), null);
    assert.equal(h.auth.getSnapshot().user, null);
    assert.equal(h.dismisses(), 1);
    assert.equal(
      h.requests.some((x) => x.path.includes("grant_type=pkce")),
      false,
    );
  }
});
test("unverified, anonymous, missing or mismatched OAuth identities never reach durable storage", async () => {
  for (const badUser of [
    { ...user, id: "22222222-2222-4222-8222-222222222222" },
    { ...user, email_confirmed_at: null },
    { ...user, is_anonymous: true },
    { ...user, email: "" },
  ]) {
    const h = fixture();
    h.respond(async (path) =>
      json(
        path.endsWith("/settings")
          ? { external: { google: true } }
          : path.endsWith("/user")
            ? badUser
            : credentials,
      ),
    );
    await assert.rejects(h.auth.signInWithOAuth("google", h.runtime), {
      code: "oauth_session_invalid",
    });
    assert.equal(h.raw(), null);
    assert.equal(h.auth.getSnapshot().user, null);
  }
});
test("duplicate OAuth launches are refused; a cancelled staging write cannot save candidate credentials", async () => {
  const h = fixture();
  const writing = deferred<boolean>(),
    resume = deferred<void>();
  h.beforeWrite(async () => {
    writing.resolve(true);
    await resume.promise;
  });
  const pending = h.auth.signInWithOAuth("google", h.runtime);
  await writing.promise;
  await assert.rejects(h.auth.signInWithOAuth("apple", h.runtime), {
    code: "request_in_progress",
  });
  assert.equal(h.auth.cancelOAuth(), "cancelled");
  resume.resolve();
  await assert.rejects(pending);
  assert.equal(h.raw(), null);
  assert.equal(h.auth.getSnapshot().user, null);
});
test("scoped draft eligibility survives SocialProvider false, then releases without changing saved-profile eligibility", () => {
  const h = fixture();
  h.auth.setAllowed(false);
  assert.throws(() => h.auth.grantOnboardingAccess("under13"), /13 or older/);
  const release = h.auth.grantOnboardingAccess("13to17");
  h.auth.setAllowed(false);
  assert.equal(h.auth.isAllowed(), true);
  release();
  assert.equal(h.auth.isAllowed(), false);
  h.auth.setAllowed(true);
  const release2 = h.auth.grantOnboardingAccess("adult");
  release2();
  assert.equal(h.auth.isAllowed(), true);
});

test("actual OAuth adapter guards web and Expo Go before settings or popup work; native builds remain eligible", () => {
  assert.equal(oauthNeedsInstalledApp("web", "standalone"), true);
  assert.equal(oauthNeedsInstalledApp("ios", "storeClient"), true);
  assert.equal(oauthNeedsInstalledApp("android", "storeClient"), true);
  assert.equal(oauthNeedsInstalledApp("ios", "standalone"), false);
  assert.equal(oauthNeedsInstalledApp("android", "bare"), false);
});
