import test from "node:test";
import assert from "node:assert/strict";
import { createSocialConnection } from "../src/social/networkCore";
import { readSocialConfig, socialAgeAllowed } from "../src/social/networkConfig";
import { syncSharedPractice } from "../src/social/networkSync";
import type { PracticeEvent } from "../src/progression/engine";
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};
const user = {
  id: "11111111-1111-1111-1111-111111111111",
  email: "a@example.test",
  email_confirmed_at: "2026-12-01T00:00:00Z",
};
const tokens = {
  user,
  access_token: "id-1",
  refresh_token: "refresh-1",
  expires_in: 3600,
};
function fixture(signupPending: boolean | "bare" = false) {
  let raw: string | null = null;
  const requests: {
    url: string;
    body: Record<string, unknown>;
    headers: HeadersInit | undefined;
    method: string | undefined;
  }[] = [];
  const connection = createSocialConnection({
    apiKey: "sb_publishable_test",
    endpoint: "https://social.example",
    read: async () => raw,
    write: async (v) => {
      raw = v;
    },
    remove: async () => {
      raw = null;
    },
    now: () => 1000,
    send: (async (url, options) => {
      const body = JSON.parse(String(options?.body ?? "{}"));
      requests.push({
        url: String(url),
        body,
        headers: options?.headers,
        method: options?.method,
      });
      const data = String(url).includes("/auth/v1/signup")
        ? signupPending === "bare"
          ? { ...user, email_confirmed_at: null }
          : signupPending
            ? { user: { ...user, email_confirmed_at: null } }
            : tokens
        : String(url).includes("/auth/v1/token") ||
            String(url).includes("/auth/v1/verify")
          ? tokens
          : String(url).includes("/auth/v1/user")
            ? user
            : String(url).includes("/rest/v1/")
              ? { items: [], nextCursor: null }
              : {};
      return new Response(JSON.stringify(data), { status: 200 });
    }) as typeof fetch,
  });
  return { connection, requests, raw: () => raw };
}
test("social config accepts only HTTPS publishable project config and age gate fails closed", () => {
  assert.ok(readSocialConfig("https://social.example", "sb_publishable_test"));
  for (const url of [
    "http://social.example",
    "https://user:password@social.example",
    "https://social.example/private",
  ])
    assert.equal(readSocialConfig(url, "sb_publishable_test"), null);
  assert.equal(readSocialConfig("https://social.example", "service_role"), null);
  for (const age of [undefined, "under13", "invalid"])
    assert.equal(socialAgeAllowed(age), false);
  assert.equal(socialAgeAllowed("adult"), true);
  assert.equal(socialAgeAllowed("13to17"), true);
});
test("Auth errors prefer a string error_code over the numeric HTTP code", async () => {
  for (const body of [
    { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" },
    { code: "400", error_code: "invalid_credentials", msg: "Invalid login credentials" },
    { code: "invalid_credentials", message: "Invalid login credentials" },
  ]) {
    const connection = createSocialConnection({
      apiKey: "sb_publishable_test",
      endpoint: "https://social.example",
      read: async () => null,
      write: async () => {},
      remove: async () => {},
      send: (async () =>
        new Response(JSON.stringify(body), { status: 400 })) as typeof fetch,
    });
    connection.setAllowed(true);
    await assert.rejects(
      connection.signIn("qa@example.test", "incorrect-test-password"),
      /^Error: Check your email and password\.$/,
    );
  }
});
test("no auth/network before eligibility; real login checks server user and uses named RPC", async () => {
  const f = fixture();
  await assert.rejects(f.connection.signIn("a@example.test", "password"), /13 or older/);
  assert.equal(f.requests.length, 0);
  f.connection.setAllowed(true);
  assert.equal((await f.connection.signIn("a@example.test", "password")).verified, true);
  assert.equal(
    f.requests.some((r) => r.url.includes("/signup")),
    false,
  );
  await f.connection.call("searchPlayers", { query: "A" });
  assert.equal(f.requests.at(-1)?.body.action, "searchPlayers");
  assert.deepEqual(f.requests.at(-1)?.body.body, { query: "A" });
  assert.equal(
    (f.requests.at(-1)?.headers as Record<string, string>).Authorization,
    "Bearer id-1",
  );
  assert.equal(
    (f.requests.at(-1)?.headers as Record<string, string>).apikey,
    "sb_publishable_test",
  );
});
test("signup confirmation is pending without credentials; code verification establishes session", async () => {
  const f = fixture(true);
  f.connection.setAllowed(true);
  const pending = await f.connection.signUp("a@example.test", "password");
  assert.equal(pending.verified, false);
  assert.equal(f.raw(), null);
  await assert.rejects(f.connection.call("searchPlayers", {}), /Sign in/);
  await f.connection.resendVerification();
  assert.equal(f.requests.at(-1)?.body.type, "signup");
  const verified = await f.connection.verifyEmail("a@example.test", "123456");
  assert.equal(verified.verified, true);
  assert.ok(f.raw());
  assert.equal(
    f.requests.some((r) => r.url.includes("savePublicProfile")),
    false,
  );
});
test("raw GoTrue bare-user signup enters pending verification without a session", async () => {
  const f = fixture("bare");
  f.connection.setAllowed(true);
  const pending = await f.connection.signUp("a@example.test", "password");
  assert.deepEqual(pending, { id: user.id, email: user.email, verified: false });
  assert.deepEqual(f.connection.getSnapshot().user, pending);
  assert.equal(f.raw(), null);
  assert.equal(f.requests.length, 1);
  assert.ok(f.requests[0].url.endsWith("/auth/v1/signup"));
  await assert.rejects(f.connection.call("searchPlayers", {}), /Sign in/);
});
test("recovery verifies email code before password update and keeps authoritative identity", async () => {
  const f = fixture();
  f.connection.setAllowed(true);
  await f.connection.resetPassword("a@example.test");
  assert.ok(f.requests.at(-1)?.url.endsWith("/recover"));
  await f.connection.recoverPassword("a@example.test", "123456", "new-password");
  const verify = f.requests.findIndex((r) => r.url.endsWith("/verify"));
  const update = f.requests.findIndex((r) => r.method === "PUT");
  assert.ok(update > verify);
  assert.equal(f.requests[verify].body.type, "recovery");
  assert.equal(f.requests[update].body.password, "new-password");
  assert.equal(f.connection.getSnapshot().user?.id, user.id);
});
test("sign out fences pending authentication and leaves no persisted session", async () => {
  const response = deferred<Response>();
  let raw: string | null = null;
  const c = createSocialConnection({
    apiKey: "public-test",
    endpoint: "https://social.example",
    read: async () => raw,
    write: async (v) => {
      raw = v;
    },
    remove: async () => {
      raw = null;
    },
    send: (async () => response.promise) as typeof fetch,
  });
  c.setAllowed(true);
  const pending = c.signIn("a@example.test", "password");
  await c.signOut();
  response.resolve(new Response(JSON.stringify(tokens)));
  await assert.rejects(pending, /account changed/);
  assert.equal(c.getSnapshot().user, null);
  assert.equal(raw, null);
});
test("queued credential writes cannot revive a session after signout", async () => {
  const wait = deferred<void>();
  let started = false,
    raw: string | null = null;
  const c = createSocialConnection({
    apiKey: "public-test",
    endpoint: "https://social.example",
    read: async () => raw,
    write: async (v) => {
      started = true;
      await wait.promise;
      raw = v;
    },
    remove: async () => {
      raw = null;
    },
    send: (async () => new Response(JSON.stringify(tokens))) as typeof fetch,
  });
  c.setAllowed(true);
  const pending = c.signIn("a@example.test", "password");
  while (!started) await new Promise((r) => setImmediate(r));
  const clearing = c.signOut();
  wait.resolve();
  await clearing;
  await assert.rejects(pending, /account changed/);
  assert.equal(raw, null);
  assert.equal(c.getSnapshot().user, null);
});
test("age revocation clears visible account and prevents RPC dispatch", async () => {
  const f = fixture();
  f.connection.setAllowed(true);
  await f.connection.signIn("a@example.test", "password");
  f.connection.setAllowed(false);
  await assert.rejects(f.connection.call("searchPlayers", {}), /13 or older/);
  assert.equal(f.connection.getSnapshot().user, null);
  assert.equal(
    f.requests.some((r) => r.url.includes("/rest/v1/")),
    false,
  );
});
test("whole practice upload is fenced to originating account across batches", async () => {
  let revision = 1,
    calls = 0;
  const events = Array.from({ length: 201 }, (_, i) => ({
    id: String(i),
    date: new Date("2026-12-01T12:00:00Z"),
    day: "2026-12-01",
    drill: "sole",
    seconds: 60,
    skill: "Ball control",
    difficulty: 1,
  })) as PracticeEvent[];
  const active = {
    getRevision: () => revision,
    assertAccess: (scope: number) => {
      if (scope !== revision) throw Error("account changed");
    },
    call: async <T>() => {
      calls++;
      revision++;
      return { accepted: 200, weeklyXp: 200 } as T;
    },
  };
  await assert.rejects(syncSharedPractice(active, events), /account changed/);
  assert.equal(calls, 1);
});

test("returning unverified accounts can resend and verify without an in-memory signup", async () => {
  const f = fixture(true);
  f.connection.setAllowed(true);
  await f.connection.resendVerification("a@example.test");
  assert.equal(f.requests.at(-1)?.body.email, "a@example.test");
  assert.equal(f.requests.at(-1)?.body.type, "signup");
  assert.equal(f.connection.getSnapshot().user, null);
  await f.connection.verifyEmail("a@example.test", "123456");
  assert.equal(f.connection.getSnapshot().user?.verified, true);
});
